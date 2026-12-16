"""Customer emails: idempotent order updates, welcome, and marketing consent."""
import asyncio
import os
import re
import secrets

from pymongo.errors import DuplicateKeyError

from ..db import db, log, now_iso
from . import templates as t
from .email import send_email

ORDER_KINDS = ("placed", "shipped", "out_for_delivery", "delivered", "cancelled")
WELCOME_CODE = "WELCOME100"


def site() -> str:
    return os.environ.get("SITE_URL", "")


MAX_ATTEMPTS = 6
PACE = 1.5  # seconds between sends in loops, to stay under the provider's rate limit


def _track(html: str, tid: str) -> str:
    """Adds an open pixel and tags store links with ?em=<tid> so opens, clicks and orders can be credited to this email."""
    base = site().rstrip("/")
    if not base:
        return html
    def tag(m):
        href = m.group(1)
        if "/unsubscribe" in href:
            return m.group(0)
        return f'href="{href}{"&amp;" if "?" in href else "?"}em={tid}"'
    html = re.sub(r'href="(' + re.escape(base) + r'[^"#]*)"', tag, html)
    pixel = f'<img src="{(os.environ.get("API_PUBLIC_URL") or base).rstrip("/")}/api/e/o/{tid}.gif" width="1" height="1" alt="" style="display:block;border:0">'
    return html.replace("</body>", pixel + "</body>") if "</body>" in html else html + pixel


async def _send(kind: str, to: str, subject: str, html: str) -> bool:
    """Up to 3 tries with backoff (rate limits are short-lived)."""
    for wait in (0, 3, 10):
        await asyncio.sleep(wait)
        try:
            if await send_email(to=to, subject=subject, html=html):
                return True
        except Exception as exc:
            log.warning("email %s failed: %s", kind, exc)
    return False


async def _once(ref: str, kind: str, to: str, subject: str, html: str) -> bool:
    """Sends a given (ref, kind) email at most once; failures are kept for retry_failed."""
    if not to:
        return False
    key = {"order_id": ref, "kind": kind, "channel": "email"}
    tid = secrets.token_urlsafe(9)
    html = _track(html, tid)
    try:
        await db.notifications.insert_one({**key, "tid": tid, "to": to, "subject": subject, "status": "sending", "attempts": 0, "created_at": now_iso()})
    except DuplicateKeyError:
        claimed = await db.notifications.update_one({**key, "status": "failed", "attempts": {"$lt": MAX_ATTEMPTS}}, {"$set": {"status": "sending"}})
        if not claimed.modified_count:
            return False
    return await _finish(key, kind, to, subject, html)


async def _finish(key: dict, kind: str, to: str, subject: str, html: str) -> bool:
    ok = await _send(kind, to, subject, html)
    upd = {"$set": {"status": "sent", "sent_at": now_iso()}, "$unset": {"html": ""}} if ok else {"$set": {"status": "failed", "html": html, "failed_at": now_iso()}}
    await db.notifications.update_one(key, {**upd, "$inc": {"attempts": 1}})
    if ok and kind == "restock":
        _, pid, color, size, email = key["order_id"].split("|", 4)
        await db.stock_alerts.update_one({"product_id": pid, "color": color, "size": size, "email": email, "notified_at": None}, {"$set": {"notified_at": now_iso()}})
    return ok


async def retry_failed(limit: int = 100) -> dict:
    """Re-sends stored failed emails (cron + admin button), paced to avoid rate limits."""
    sent = failed = 0
    async for n in db.notifications.find({"channel": "email", "status": "failed", "attempts": {"$lt": MAX_ATTEMPTS}, "html": {"$exists": True}}, {"_id": 0}).limit(limit):
        key = {"order_id": n["order_id"], "kind": n["kind"], "channel": "email"}
        claimed = await db.notifications.update_one({**key, "status": "failed"}, {"$set": {"status": "sending"}})
        if not claimed.modified_count:
            continue
        if await _finish(key, n["kind"], n["to"], n["subject"], n["html"]):
            sent += 1
        else:
            failed += 1
        await asyncio.sleep(PACE)
    return {"sent": sent, "failed": failed}


async def restock_alerts(p: dict, keys: list):
    """Emails open back-in-stock alerts for variants that are available again."""
    for k in keys:
        color, size = k.split("|", 1)
        subject, html = t.restock(p, f"{color} / Size {size}", site())
        async for a in db.stock_alerts.find({"product_id": p["id"], "color": color, "size": size, "notified_at": None}, {"_id": 0}):
            await _once(f'restock|{p["id"]}|{color}|{size}|{a["email"]}', "restock", a["email"], subject, html)
            await asyncio.sleep(PACE)
        await wishlist_restock(p, color, size)


async def wishlist_restock(p: dict, color: str, size: str):
    """Signed-in shoppers (who agreed to offers) with this design wishlisted and this as their usual size hear it's back, once per restock day."""
    group = "top" if p.get("category") in ("tees", "hoodies") else p.get("category")
    day = now_iso()[:10]
    async for cart in db.carts.find({"wishlist": p["id"], f"sizes.{group}": size}, {"_id": 0, "user_id": 1, "email": 1, "email_fallback": 1, "name": 1}).limit(1000):
        sub = await consented(cart.get("email") or cart.get("email_fallback") or "")
        if not sub or await db.stock_alerts.find_one({"product_id": p["id"], "color": color, "size": size, "email": sub["email"]}, {"_id": 1}):
            continue  # direct back-in-stock signups already got their own email
        subject, html = t.wishlist_restock(p, f"{color} / Size {size}", (cart.get("name") or "there").split()[0], site(), unsub_link(sub))
        if await _once(f'wishrestock|{p["id"]}|{color}|{size}|{cart["user_id"]}|{day}', "wishlist_restock", sub["email"], subject, html):
            await asyncio.sleep(PACE)


def recipient(o: dict) -> str:
    return (o.get("address") or {}).get("email") or o.get("email") or ""


def render_order(o: dict, kind: str) -> tuple:
    return t.order_confirmed(o, site()) if kind == "placed" else t.order_update(o, kind, site())


async def order_email(o: dict, kind: str) -> bool:
    subject, html = render_order(o, kind)
    return await _once(o["id"], kind, recipient(o), subject, html)


async def welcome_email(member: dict) -> bool:
    name = (member.get("name") or "there").split()[0]
    subject, html = t.welcome(name, WELCOME_CODE, site())
    return await _once(f'user:{member["user_id"]}', "welcome", member.get("email", ""), subject, html)


async def subscribe(email: str, source: str) -> dict:
    email = email.strip().lower()
    res = await db.subscribers.update_one({"email": email}, {"$setOnInsert": {"email": email, "created_at": now_iso(), "token": secrets.token_urlsafe(24)},
                                                       "$set": {"consent": True, "source": source, "consent_at": now_iso()}, "$unset": {"unsubscribed_at": ""}}, upsert=True)
    sub = await db.subscribers.find_one({"email": email}, {"_id": 0})
    if res.upserted_id is not None:
        sub["_new"] = True
    return sub


async def welcome_sub_email(sub: dict) -> bool:
    subject, html = t.welcome_sub(WELCOME_CODE, site(), unsub_link(sub))
    return await _once(f'sub:{sub["email"]}', "welcome_sub", sub["email"], subject, html)


async def consented(email: str):
    """Subscriber doc if this email agreed to marketing and hasn't unsubscribed."""
    if not email:
        return None
    return await db.subscribers.find_one({"email": email.lower(), "consent": True, "unsubscribed_at": {"$exists": False}}, {"_id": 0})


def unsub_link(sub: dict) -> str:
    return t.url(site(), f'/unsubscribe?token={sub["token"]}')
