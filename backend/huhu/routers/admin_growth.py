"""Admin: festival campaigns (with templates, insights, forecast) and the Instagram shop feed."""
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument

from ..auth import admin_only
from ..db import db, now_iso
from ..models import CampaignIn, UgcIn
from ..seed import THEMES
from ..services import campaigns as cmp

router = APIRouter(prefix="/api/admin", dependencies=[Depends(admin_only)])


def _slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def _ist(v: str) -> str:
    try:
        d = datetime.fromisoformat(v)
    except ValueError:
        raise HTTPException(400, f"Invalid date: {v}")
    return (d.replace(tzinfo=cmp.IST) if d.tzinfo is None else d.astimezone(cmp.IST)).isoformat()


@router.get("/campaigns")
async def list_campaigns():
    rows = await db.campaigns.find({}, {"_id": 0}).sort("starts_at", -1).to_list(200)
    return [{**c, "status": cmp.status(c)} for c in rows]


@router.get("/campaigns/templates")
async def campaign_templates():
    tpls = cmp.templates()
    return [{**t, "forecast": await cmp.forecast(t["template"].split("-")[0])} for t in tpls]


@router.post("/campaigns")
async def save_campaign(body: CampaignIn, slug: Optional[str] = None):
    if body.theme not in THEMES:
        raise HTTPException(400, "Unknown theme")
    data = body.model_dump()
    data.update(slug=_slug(body.slug or body.name), starts_at=_ist(body.starts_at), ends_at=_ist(body.ends_at))
    if data["ends_at"] <= data["starts_at"]:
        raise HTTPException(400, "End must be after start")
    if await db.campaigns.find_one({"slug": data["slug"], **({"slug": {"$eq": data["slug"], "$ne": slug}} if slug else {})}):
        raise HTTPException(409, "Another campaign already uses this name")
    if slug:
        res = await db.campaigns.find_one_and_update({"slug": slug}, {"$set": data}, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
        if not res:
            raise HTTPException(404, "Not found")
        return res
    await db.campaigns.insert_one({**data, "id": str(uuid.uuid4()), "created_at": now_iso()})
    return {k: v for k, v in data.items() if k != "_id"}


@router.delete("/campaigns/{slug}")
async def archive_campaign(slug: str):
    if (await db.campaigns.update_one({"slug": slug}, {"$set": {"active": False}})).matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@router.get("/campaigns/{slug}/insights")
async def campaign_insights(slug: str):
    c = await db.campaigns.find_one({"slug": slug}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Not found")
    return {**await cmp.insights(c), "meter": await cmp.meter(c), "forecast": await cmp.forecast((c.get("template") or slug).split("-")[0])}


@router.get("/ugc")
async def list_ugc():
    return await db.ugc.find({}, {"_id": 0}).sort([("sort", 1), ("created_at", -1)]).to_list(200)


@router.post("/ugc")
async def save_ugc(body: UgcIn, pid: Optional[str] = None):
    data = {**body.model_dump(), "handle": "@" + body.handle.lstrip("@")}
    known = {p["slug"] async for p in db.products.find({"slug": {"$in": data["product_slugs"]}}, {"slug": 1})}
    data["product_slugs"] = [s for s in data["product_slugs"] if s in known]  # keep order, drop unknown
    if pid:
        res = await db.ugc.find_one_and_update({"id": pid}, {"$set": data}, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
        if not res:
            raise HTTPException(404, "Not found")
        return res
    doc = {**data, "id": str(uuid.uuid4()), "created_at": now_iso()}
    await db.ugc.insert_one(dict(doc))
    return doc


FUNNEL = ["page_view", "view_item", "add_to_cart", "begin_checkout", "purchase"]


@router.get("/analytics")
async def analytics(days: int = 7):
    since = datetime.now(timezone.utc) - timedelta(days=max(1, min(days, 90)))
    m = {"at": {"$gte": since}}
    steps = []
    for t in FUNNEL:
        n = await db.events.aggregate([{"$match": {**m, "type": t}}, {"$group": {"_id": "$session"}}, {"$count": "n"}]).to_list(1)
        steps.append({"step": t, "sessions": n[0]["n"] if n else 0})
    top = await db.events.aggregate([{"$match": {**m, "type": "view_item"}}, {"$group": {"_id": "$product_id", "views": {"$sum": 1}}},
                                     {"$sort": {"views": -1}}, {"$limit": 8}]).to_list(8)
    carts = {d["_id"]: d["n"] for d in await db.events.aggregate([{"$match": {**m, "type": "add_to_cart"}}, {"$group": {"_id": "$product_id", "n": {"$sum": 1}}}]).to_list(200)}
    names = {p["id"]: p["name"] async for p in db.products.find({"id": {"$in": [t["_id"] for t in top]}}, {"_id": 0, "id": 1, "name": 1})}
    pages = await db.events.aggregate([{"$match": {**m, "type": "page_view"}}, {"$group": {"_id": "$path", "views": {"$sum": 1}}},
                                       {"$sort": {"views": -1}}, {"$limit": 8}]).to_list(8)
    daily = await db.events.aggregate([{"$match": {**m, "type": "page_view"}},
                                       {"$group": {"_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$at", "timezone": "Asia/Kolkata"}}, "s": {"$addToSet": "$session"}}},
                                       {"$project": {"sessions": {"$size": "$s"}}}, {"$sort": {"_id": 1}}]).to_list(100)
    return {"days": days, "funnel": steps,
            "top_products": [{"name": names.get(t["_id"], "Archived"), "views": t["views"], "adds": carts.get(t["_id"], 0)} for t in top],
            "top_pages": [{"path": p["_id"], "views": p["views"]} for p in pages],
            "daily": [{"day": d["_id"], "sessions": d["sessions"]} for d in daily]}
