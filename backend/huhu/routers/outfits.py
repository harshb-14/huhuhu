"""Full Fit outfits (top + bottom sets) and the 'looks' that unlock the complete-the-look discount."""
import hashlib
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field, field_validator

from ..auth import admin_only
from ..db import db, now_iso
from ..security import client_ip, rate_limit
from .store import get_settings

router = APIRouter(prefix="/api")
LIVE = {"active": {"$ne": False}}


class OutfitIn(BaseModel):
    title: str = Field(min_length=3, max_length=60)
    slug: str = Field("", max_length=60)
    tagline: str = Field("", max_length=140)
    image: str = Field("", max_length=500)
    products: List[str] = Field(min_length=2, max_length=3)
    active: bool = True
    sort: int = 0

    @field_validator("products", mode="before")
    @classmethod
    def _dedupe(cls, v):
        return list(dict.fromkeys(x.strip() for x in v if isinstance(x, str) and x.strip())) if isinstance(v, list) else v


CARD = {"_id": 0, "id": 1, "slug": 1, "name": 1, "price": 1, "mrp": 1, "category": 1, "images": {"$slice": 1}, "colors": 1, "sizes": 1, "stock": 1}


async def _products(ids: list) -> dict:
    return {p["id"]: p async for p in db.products.find({"id": {"$in": ids}, **LIVE}, CARD)}


async def looks() -> list:
    """Every complete-the-look set shoppers can unlock: Full Fits, blog posts and Instagram posts (2+ live pieces each)."""
    out = []
    async for o in db.outfits.find({"active": True}, {"_id": 0, "title": 1, "slug": 1, "products": 1}).sort("sort", 1).limit(100):
        out.append({"title": o["title"], "products": o["products"], "link": "/#full-fits"})
    async for p in db.posts.find({"status": "published", "products.1": {"$exists": True}}, {"_id": 0, "title": 1, "slug": 1, "products": 1}).limit(200):
        out.append({"title": p["title"], "products": p["products"], "link": f"/blog/{p['slug']}"})
    slugs = {}
    async for u in db.ugc.find({"active": True, "product_slugs.1": {"$exists": True}}, {"_id": 0, "handle": 1, "product_slugs": 1}).limit(100):
        slugs[u["handle"] + "|" + ",".join(u["product_slugs"])] = u
    if slugs:
        idmap = {p["slug"]: p["id"] async for p in db.products.find({"slug": {"$in": [s for u in slugs.values() for s in u["product_slugs"]]}}, {"slug": 1, "id": 1})}
        for u in slugs.values():
            out.append({"title": f"{u['handle']}'s look", "products": [idmap[s] for s in u["product_slugs"] if s in idmap], "link": "/#insta"})
    live = {p["id"] async for p in db.products.find({"id": {"$in": list({i for lk in out for i in lk["products"]})}, **LIVE}, {"id": 1})}
    return [{**lk, "products": [i for i in lk["products"] if i in live]} for lk in out if len([i for i in lk["products"] if i in live]) >= 2]


@router.get("/outfits")
async def public_outfits():
    pct = (await get_settings()).get("look_discount_percent", 0)
    fits = await db.outfits.find({"active": True}, {"_id": 0}).sort("sort", 1).to_list(50)
    prods = await _products(list({i for f in fits for i in f["products"]}))
    out = []
    for f in fits:
        pieces = [prods[i] for i in f["products"] if i in prods]
        if len(pieces) < 2:
            continue
        full = sum(p["price"] for p in pieces)
        out.append({**f, "pieces": pieces, "price": full, "set_price": full - sum(p["price"] * pct // 100 for p in pieces), "percent": pct})
    return out


TOPS, BOTTOMS = {"tees", "hoodies"}, {"sweatpants"}


class FitShareIn(BaseModel):
    top: str = Field(min_length=1, max_length=60)
    bottom: str = Field(min_length=1, max_length=60)


def _week(d: datetime) -> str:
    y, w, _ = d.isocalendar()
    return f"{y}-W{w:02d}"


@router.post("/fits/share", dependencies=[Depends(rate_limit("fitshare", 30, 3600))])
async def fit_shared(body: FitShareIn, request: Request):
    """Counts a real share of a built fit; one count per visitor, pair and day so the weekly pick can't be spammed."""
    prods = await _products([body.top, body.bottom])
    if prods.get(body.top, {}).get("category") not in TOPS or prods.get(body.bottom, {}).get("category") not in BOTTOMS:
        raise HTTPException(422, "Pick a top and sweatpants")
    ip = client_ip(request)
    now = datetime.now(timezone.utc)
    key = hashlib.sha256(f"{ip}|{body.top}|{body.bottom}|{now.date()}".encode()).hexdigest()
    if (await db.fit_share_hits.update_one({"key": key}, {"$setOnInsert": {"key": key, "at": now}}, upsert=True)).upserted_id is None:
        return {"ok": True, "counted": False}
    for coll, key in ((db.fit_shares, {"week": _week(now)}), (db.fit_shares_month, {"month": now.strftime("%Y-%m")})):
        await coll.update_one({**key, "top": body.top, "bottom": body.bottom}, {"$inc": {"count": 1}, "$set": {"updated_at": now_iso()}}, upsert=True)
    return {"ok": True, "counted": True}


@router.get("/fits/week")
async def fit_of_week():
    """Most-shared fit this ISO week (falls back to last week, then to the first styled Full Fit, labelled as our pick)."""
    now = datetime.now(timezone.utc)
    fits, look = await _looks()
    for source, week in (("this_week", _week(now)), ("last_week", _week(now - timedelta(days=7)))):
        async for row in db.fit_shares.find({"week": week}, {"_id": 0}).sort("count", -1).limit(5):
            prods = await _products([row["top"], row["bottom"]])
            if len(prods) == 2:
                return await _week_fit(prods[row["top"]], prods[row["bottom"]], row["count"], source, fits, look)
    for f in fits:
        prods = await _products(f["products"][:2])
        if len(prods) == 2:
            return await _week_fit(prods[f["products"][0]], prods[f["products"][1]], 0, "pick", fits, look)
    return None


@router.get("/fits/top")
async def fit_leaderboard():
    """Top 5 most-shared Fit Builder combos this calendar month (real share counts only)."""
    fits, look = await _looks()
    rows = await db.fit_shares_month.find({"month": datetime.now(timezone.utc).strftime("%Y-%m")}, {"_id": 0}).sort([("count", -1), ("updated_at", 1)]).limit(30).to_list(30)
    prods = await _products(list({i for r in rows for i in (r["top"], r["bottom"])}))
    out = []
    for r in rows:
        if r["top"] in prods and r["bottom"] in prods and len(out) < 5:
            out.append({k: v for k, v in (await _week_fit(prods[r["top"]], prods[r["bottom"]], r["count"], "month", fits, look)).items() if k != "percent"})
    return out


async def _looks():
    fits = await db.outfits.find({"active": True, "image": {"$nin": ["", None]}}, {"_id": 0, "image": 1, "products": 1}).sort("sort", 1).to_list(50)
    look = {}
    for f in fits:
        for i in f["products"][:2]:
            look.setdefault(i, f["image"])
    return fits, look


async def _week_fit(top, bottom, shares, source, fits, look):
    pct = (await get_settings()).get("look_discount_percent", 0)
    photo = next((f["image"] for f in fits if f["products"][:2] == [top["id"], bottom["id"]]), None)
    return {"top": top, "bottom": bottom, "shares": shares, "source": source, "percent": pct, "photo": photo,
            "top_look": look.get(top["id"]), "bottom_look": look.get(bottom["id"])}


@router.get("/admin/outfits", dependencies=[Depends(admin_only)])
async def admin_outfits():
    return await db.outfits.find({"active": {"$in": [True, False]}}, {"_id": 0}).sort("sort", 1).to_list(200)


@router.post("/admin/outfits", dependencies=[Depends(admin_only)])
async def save_outfit(body: OutfitIn, oid: str = ""):
    known = await _products(body.products)
    if len([i for i in body.products if i in known]) < 2:
        raise HTTPException(422, "Pick at least 2 live products for a full fit")
    slug = body.slug.strip().lower() or re.sub(r"[^a-z0-9]+", "-", body.title.lower()).strip("-")
    if await db.outfits.find_one({"slug": slug, "id": {"$ne": oid}, "active": {"$ne": "archived"}}, {"_id": 1}):
        raise HTTPException(409, "Another full fit already uses this link name")
    data = {**body.model_dump(), "slug": slug, "products": [i for i in body.products if i in known], "updated_at": now_iso()}
    if oid:
        res = await db.outfits.find_one_and_update({"id": oid}, {"$set": data}, projection={"_id": 0}, return_document=True)
        if not res:
            raise HTTPException(404, "Not found")
        return res
    doc = {"id": str(uuid.uuid4()), "created_at": now_iso(), **data}
    await db.outfits.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.delete("/admin/outfits/{oid}", dependencies=[Depends(admin_only)])
async def archive_outfit(oid: str):
    """Soft delete: archived fits disappear from the store and admin list but stay in the database."""
    res = await db.outfits.update_one({"id": oid}, [{"$set": {"active": "archived", "archived_at": now_iso(), "slug": {"$concat": ["$slug", "-archived-", {"$substr": ["$id", 0, 6]}]}}}])
    if not res.matched_count:
        raise HTTPException(404, "Not found")
    return {"ok": True}
