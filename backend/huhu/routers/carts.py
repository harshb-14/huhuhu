import asyncio
import hmac
import os
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from pymongo.errors import DuplicateKeyError

from ..auth import current_member
from ..db import db, now_iso
from ..models import CartSyncIn
from ..security import rate_limit
from .orders import release_expired_holds
from . import instagram
from ..services import campaigns as cmp
from ..services import fulfilment, notify
from ..services import templates as tpl
from .orders import price_lines

router = APIRouter(prefix="/api")
REMIND_AFTER = timedelta(hours=1)
GIVE_UP_AFTER = timedelta(hours=48)
CODE = "COMEBACK10"


@router.post("/cart/sync", dependencies=[Depends(rate_limit("cart-sync", 60, 600))])
async def sync_cart(body: CartSyncIn, member: dict = Depends(current_member)):
    lines = await price_lines(body.items, strict=False)
    contact = {k: v for k, v in {"phone": body.phone, "email": body.email, "name": body.name}.items() if v}
    await db.carts.update_one({"user_id": member["user_id"]}, {"$set": {"items": lines, "wishlist": list(dict.fromkeys(body.wishlist)), "sizes": body.sizes, "updated_at": now_iso(), **contact},
                                                               "$setOnInsert": {"email_fallback": member.get("email")}}, upsert=True)
    return {"ok": True}


async def remind_abandoned():
    now = datetime.now(timezone.utc)
    q = {"items.0": {"$exists": True}, "updated_at": {"$lt": (now - REMIND_AFTER).isoformat(), "$gt": (now - GIVE_UP_AFTER).isoformat()},
         "$or": [{"nudged_at": {"$exists": False}}, {"nudged_at": {"$lt": (now - GIVE_UP_AFTER).isoformat()}}]}
    site = notify.site()
    async for cart in db.carts.find(q, {"_id": 0}).limit(200):
        sub = await notify.consented(cart.get("email") or cart.get("email_fallback") or "")
        if not sub:
            continue  # reminders only go to shoppers who agreed to drops and offers
        await db.carts.update_one({"user_id": cart["user_id"]}, {"$set": {"nudged_at": now_iso()}})
        ids = [i["product_id"] for i in cart["items"]]
        live = {p["id"] async for p in db.products.find({"id": {"$in": ids}, "active": {"$ne": False}}, {"id": 1})}
        cart["items"] = [i for i in cart["items"] if i["product_id"] in live]  # never advertise archived designs
        if not cart["items"]:
            continue
        name = (cart.get("name") or "there").split()[0]
        subject, html = tpl.cart_reminder(cart, name, CODE, site, notify.unsub_link(sub))
        await notify._once(f"cart:{cart['user_id']}:{cart['updated_at']}", "cart_reminder", sub["email"], subject, html)
        await asyncio.sleep(notify.PACE)
    await notify.retry_failed()


LOW_STOCK = 3


async def low_stock_wishlist():
    """Nudges signed-in shoppers (who agreed to offers) when a wishlisted design has only 1-3 left in their usual size; once per design a week."""
    week = "{}-W{:02d}".format(*datetime.now(timezone.utc).isocalendar()[:2])
    site = notify.site()
    async for cart in db.carts.find({"wishlist.0": {"$exists": True}, "sizes": {"$exists": True, "$ne": {}}},
                                    {"_id": 0, "user_id": 1, "wishlist": 1, "sizes": 1, "email": 1, "email_fallback": 1, "name": 1}).limit(1000):
        sub = await notify.consented(cart.get("email") or cart.get("email_fallback") or "")
        if not sub:
            continue
        items = []
        async for p in db.products.find({"id": {"$in": cart["wishlist"]}, "active": {"$ne": False}}, {"_id": 0, "id": 1, "slug": 1, "name": 1, "category": 1, "colors": 1, "stock": 1, "images": {"$slice": 1}}):
            size = cart["sizes"].get("top" if p["category"] in ("tees", "hoodies") else p["category"])
            low = sorted((p["stock"].get(f'{c["name"]}|{size}', 0), c["name"]) for c in p["colors"] if 0 < p["stock"].get(f'{c["name"]}|{size}', 0) <= LOW_STOCK)
            if size and low and not await db.low_stock_nudges.find_one({"user_id": cart["user_id"], "product_id": p["id"], "size": size, "week": week}, {"_id": 1}):
                items.append({**p, "left": low[0][0], "color": low[0][1], "size": size})
        if not items:
            continue
        items = items[:4]
        name = (cart.get("name") or "there").split()[0]
        subject, html = tpl.low_stock_wishlist(items, name, site, notify.unsub_link(sub))
        ref = f'lowstock|{cart["user_id"]}|{week}|' + ",".join(sorted(i["id"] for i in items))
        await db.low_stock_nudges.insert_many([{"user_id": cart["user_id"], "product_id": i["id"], "size": i["size"], "week": week, "at": now_iso()} for i in items])
        if await notify._once(ref, "low_stock_wishlist", sub["email"], subject, html):
            await asyncio.sleep(notify.PACE)


async def _accept_cron(request: Request, job: str) -> bool:
    """Bearer-checks a platform cron call; False if this run was already handled."""
    secret = os.environ.get("WEBHOOK_CRON_SECRET", "")
    auth = request.headers.get("authorization", "")
    if not secret or not auth.startswith("Bearer ") or not hmac.compare_digest(auth[7:], secret):
        raise HTTPException(401, "Unauthorized")
    try:
        body = await request.json()
    except ValueError:
        body = {}
    run_id = request.headers.get("x-webhook-id") or (body if isinstance(body, dict) else {}).get("run_id") or now_iso()
    try:
        await db.cron_runs.insert_one({"run_id": f"{job}:{run_id}", "job": job, "created_at": now_iso()})
    except DuplicateKeyError:
        return False
    return True


@router.post("/cron/abandoned-carts")
async def cron_abandoned(request: Request, bg: BackgroundTasks):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    if not await _accept_cron(request, "abandoned-carts"):
        return {"ok": True, "duplicate": True}
    bg.add_task(release_expired_holds)
    bg.add_task(remind_abandoned)
    bg.add_task(low_stock_wishlist)
    return {"ok": True}


async def alert_drop_signups():
    """Tells every early-access signup once, as soon as their festival drop is live."""
    live = await cmp.live_campaign()
    if not live:
        return
    async for su in db.early_access.find({"campaign": live["slug"], "alerted_at": {"$exists": False}}, {"_id": 0}).limit(500):
        res = await db.early_access.update_one({"campaign": live["slug"], "email": su["email"], "alerted_at": {"$exists": False}}, {"$set": {"alerted_at": now_iso()}})
        if not res.modified_count:
            continue
        subject, html = tpl.drop_live(live, notify.site())
        await notify._once(f'drop:{live["slug"]}:{su["email"]}', "drop_live", su["email"], subject, html)
        await asyncio.sleep(notify.PACE)
    await alert_wishlist_sale(live)


async def alert_wishlist_sale(live: dict):
    """Once per festival sale: tells signed-in shoppers (who agreed to offers) that designs on their wishlist are now on sale."""
    pct, cats = live.get("discount_percent") or 0, live.get("discount_categories") or []
    if not pct or not cats:
        return
    site = notify.site()
    async for cart in db.carts.find({"wishlist.0": {"$exists": True}}, {"_id": 0, "user_id": 1, "wishlist": 1, "email": 1, "email_fallback": 1, "name": 1}).limit(1000):
        sub = await notify.consented(cart.get("email") or cart.get("email_fallback") or "")
        if not sub:
            continue
        items = [p async for p in db.products.find({"id": {"$in": cart["wishlist"]}, "category": {"$in": cats}, "active": {"$ne": False}},
                                                  {"_id": 0, "slug": 1, "name": 1, "price": 1, "mrp": 1, "images": {"$slice": 1}}).limit(6)]
        if not items:
            continue
        name = (cart.get("name") or "there").split()[0]
        subject, html = tpl.wishlist_sale(live, items, name, site, notify.unsub_link(sub))
        if await notify._once(f'wish:{live["slug"]}:{cart["user_id"]}', "wishlist_sale", sub["email"], subject, html):
            await asyncio.sleep(notify.PACE)


@router.post("/cron/instagram-refresh")
async def cron_instagram_refresh(request: Request, bg: BackgroundTasks):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    if not await _accept_cron(request, "instagram-refresh"):
        return {"ok": True, "duplicate": True}
    bg.add_task(instagram.refresh_token)
    return {"ok": True}


@router.post("/cron/drop-alerts")
async def cron_drop_alerts(request: Request, bg: BackgroundTasks):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    if not await _accept_cron(request, "drop-alerts"):
        return {"ok": True, "duplicate": True}
    bg.add_task(alert_drop_signups)
    return {"ok": True}


@router.post("/cron/qikink-sync")
async def cron_qikink_sync(request: Request, bg: BackgroundTasks):
    # Qikink has no webhooks: poll open orders, and re-send ones that failed on an outage.
    if not await _accept_cron(request, "qikink-sync"):
        return {"ok": True, "duplicate": True}
    bg.add_task(fulfilment.retry_failed)
    bg.add_task(fulfilment.sync_open)
    return {"ok": True}
