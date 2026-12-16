"""Real social proof, live presence, Instagram feed and festival drops (public)."""
from datetime import datetime, timedelta, timezone

import base64

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field

from ..db import db, now_iso
from ..models import EventIn, EarlyAccessIn, PresenceIn, StockAlertIn
from ..security import hit, rate_limit
from ..services import campaigns as cmp

router = APIRouter(prefix="/api")
PAID = {"payment_status": "paid", "status": {"$ne": "cancelled"}}
LIVE_WINDOW = timedelta(minutes=2)


def _since(**kw) -> str:
    return (datetime.now(timezone.utc) - timedelta(**kw)).isoformat()


@router.post("/presence", dependencies=[Depends(rate_limit("presence", 600, 600))])
async def presence(body: PresenceIn):
    scope = body.product_id or "site"
    await db.presence.update_one({"session": body.session, "scope": scope}, {"$set": {"at": datetime.now(timezone.utc)}}, upsert=True)
    return {"ok": True}


async def _live(scope_filter: dict) -> int:
    return len(await db.presence.distinct("session", {**scope_filter, "at": {"$gt": datetime.now(timezone.utc) - LIVE_WINDOW}}))


@router.get("/proof/site")
async def site_proof():
    return {"shopping_now": await _live({}), "orders_week": await db.orders.count_documents({**PAID, "created_at": {"$gte": _since(days=7)}})}


@router.get("/proof/product/{product_id}")
async def product_proof(product_id: str):
    async def units(since):
        m = {**PAID, "items.product_id": product_id, **({"created_at": {"$gte": since}} if since else {})}
        r = await db.orders.aggregate([{"$match": m}, {"$unwind": "$items"}, {"$match": {"items.product_id": product_id}},
                                       {"$group": {"_id": None, "n": {"$sum": "$items.qty"}}}]).to_list(1)
        return r[0]["n"] if r else 0
    return {"viewing": await _live({"scope": product_id}), "bought_24h": await units(_since(hours=24)), "sold_total": await units(None)}


@router.get("/proof/recent")
async def recent_orders():
    """Latest real purchases, first name + city only (no surnames, phones or addresses)."""
    out = []
    async for o in db.orders.find({**PAID, "created_at": {"$gte": _since(days=7)}}, {"_id": 0, "address": 1, "items": 1, "created_at": 1}).sort("created_at", -1).limit(8):
        if not o.get("items"):
            continue
        i = o["items"][0]
        at = datetime.fromisoformat(o["created_at"])
        mins = int((datetime.now(timezone.utc) - (at if at.tzinfo else at.replace(tzinfo=timezone.utc))).total_seconds() // 60)
        first = ((o.get("address") or {}).get("name") or "Someone").split()[0].title()
        out.append({"who": f'{first}, {((o.get("address") or {}).get("city") or "India").title()}', "name": i.get("name", ""), "slug": i.get("slug", ""),
                    "image": i["image"], "mins": max(1, mins)})
    return out


@router.get("/ugc")
async def ugc_feed():
    posts = await db.ugc.find({"active": True}, {"_id": 0}).sort([("sort", 1), ("created_at", -1)]).to_list(24)
    slugs = {s for p in posts for s in p["product_slugs"]}
    prods = {p["slug"]: p async for p in db.products.find({"slug": {"$in": list(slugs)}, "active": {"$ne": False}}, {"_id": 0})}  # full docs: the shop sheet reuses ProductCard
    return [{**p, "products": [prods[s] for s in p["product_slugs"] if s in prods]} for p in posts]


@router.get("/campaigns/current")
async def current_campaign():
    return {"live": await cmp.live_campaign(), "upcoming": await cmp.upcoming_campaign()}


@router.get("/campaigns/{slug}")
async def campaign_page(slug: str):
    c = await db.campaigns.find_one({"slug": slug, "active": True}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Drop not found")
    prods = await db.products.find({"slug": {"$in": c.get("featured_slugs", [])}, "active": {"$ne": False}}, {"_id": 0}).to_list(50)
    if not prods:
        prods = await db.products.find({"category": {"$in": c.get("discount_categories") or ["tees", "hoodies"]}, "active": {"$ne": False}}, {"_id": 0}).sort("sold", -1).to_list(12)
    return {"campaign": c, "status": cmp.status(c), "products": prods, "meter": await cmp.meter(c),
            "signups": await db.early_access.count_documents({"campaign": slug})}


@router.post("/campaigns/{slug}/early-access", dependencies=[Depends(rate_limit("early", 20, 3600))])
async def early_access(slug: str, body: EarlyAccessIn):
    if not await db.campaigns.find_one({"slug": slug, "active": True, "early_access": True}, {"_id": 1}):
        raise HTTPException(404, "Drop not found")
    await db.early_access.update_one({"campaign": slug, "email": body.email.lower()},
                                     {"$setOnInsert": {"campaign": slug, "email": body.email.lower(), "created_at": now_iso()}, "$set": {"phone": body.phone}}, upsert=True)
    return {"ok": True, "signups": await db.early_access.count_documents({"campaign": slug})}


@router.post("/events", dependencies=[Depends(rate_limit("events", 300, 600))])
async def track_event(body: EventIn):
    """First-party funnel events that power Admin → Analytics."""
    await hit(f"events-session|{body.session}", 600, 86400)
    await hit("events-all", 300_000, 86400)  # hard daily ceiling so a botnet can't fill storage
    await db.events.insert_one({**body.model_dump(), "at": datetime.now(timezone.utc)})
    return {"ok": True}


@router.post("/stock-alerts", dependencies=[Depends(rate_limit("stock-alerts", 20, 600))])
async def stock_alert(body: StockAlertIn):
    """Back-in-stock request; emailed automatically when admin restocks that colour/size."""
    p = await db.products.find_one({"id": body.product_id, "active": {"$ne": False}}, {"_id": 0, "stock": 1})
    if not p:
        raise HTTPException(404, "Product not found")
    if f"{body.color}|{body.size}" not in p.get("stock", {}):
        raise HTTPException(422, "That colour and size doesn't exist for this design")
    key = {"product_id": body.product_id, "color": body.color, "size": body.size, "email": body.email.lower(), "notified_at": None}
    await db.stock_alerts.update_one(key, {"$setOnInsert": {**key, "created_at": now_iso()}}, upsert=True)
    return {"ok": True}


PIXEL = base64.b64decode("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")


@router.get("/e/o/{tid}.gif")
async def email_open(tid: str):
    """Open pixel. Some mail apps preload images, so opens are an estimate; clicks and orders are the reliable signals."""
    if len(tid) <= 20:
        await db.notifications.update_one({"tid": tid}, {"$inc": {"opens": 1}, "$min": {"opened_at": now_iso()}})
    return Response(PIXEL, media_type="image/gif", headers={"Cache-Control": "no-store, max-age=0"})


class EmailClickIn(BaseModel):
    tid: str = Field(min_length=6, max_length=20, pattern=r"^[A-Za-z0-9_-]+$")


@router.post("/e/click", dependencies=[Depends(rate_limit("email-click", 60, 600))])
async def email_click(body: EmailClickIn):
    res = await db.notifications.update_one({"tid": body.tid}, {"$inc": {"clicks": 1}, "$min": {"clicked_at": now_iso()}})
    return {"ok": bool(res.matched_count)}
