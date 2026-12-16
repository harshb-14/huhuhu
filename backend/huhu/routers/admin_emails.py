"""Admin: email previews, test sends to yourself, delivery log and subscriber list."""
from datetime import datetime, timedelta, timezone
import csv
import io
import re

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse, Response

from ..auth import admin_only
from ..db import db, now_iso
from ..services import email as mail
from ..services import notify
from ..services import templates as t

router = APIRouter(prefix="/api/admin/emails", dependencies=[Depends(admin_only)])

KINDS = {
    "placed": ("Order confirmed + receipt", "Sent the moment payment succeeds: items, photos, price breakdown, address and invoice link."),
    "shipped": ("Shipped", "When you mark an order shipped or book it with Shiprocket. Includes courier, tracking number and link."),
    "out_for_delivery": ("Out for delivery", "When you set an order to out for delivery."),
    "delivered": ("Delivered + review ask", "When you mark it delivered. Asks for a review on the product page."),
    "cancelled": ("Cancelled / refund", "When you cancel an order. Mentions the refund for paid orders."),
    "welcome": ("Welcome + first-order code", "Once, when a new customer creates an account."),
    "welcome_sub": ("Signup welcome + bag-ready code", "Once, when someone joins the email list. The button opens their bag with WELCOME100 applied."),
    "cart_reminder": ("Unfinished bag reminder", "An hour after someone leaves items in their bag, only if they agreed to drops and offers."),
    "restock": ("Back in stock", "When a sold-out size they asked about is restocked."),
    "drop_live": ("Festival drop is live", "To early-access signups when their drop opens."),
    "wishlist_restock": ("Wishlist back in your size", "When a wishlisted design that was sold out in a shopper's usual size is restocked (signed-in, agreed to offers)."),
    "low_stock_wishlist": ("Wishlist almost gone", "Up to once a week per design, when a wishlisted design has 1-3 left in a shopper's usual size (signed-in, agreed to offers)."),
    "ticket_opened": ("Support ticket received", "When a shopper raises a ticket: number, category and the 48-hour promise."),
    "ticket_reply": ("Support ticket reply", "When your team replies to a ticket in admin."),
    "ticket_resolved": ("Support ticket resolved", "When a ticket is marked resolved."),
    "wishlist_sale": ("Wishlist on sale", "Once per festival sale, to signed-in shoppers who agreed to offers and saved designs that are now discounted."),
}

SAMPLE_ITEMS = [{"name": "Peeking Hoodie Guy Hoodie", "color": "Jet Black", "size": "L", "qty": 1, "price": 1799, "slug": "peeking-hoodie-guy-hoodie", "image": ""},
                {"name": "Kaleshi Tee", "color": "Off White", "size": "M", "qty": 1, "price": 849, "slug": "kaleshi-tee", "image": ""}]
SAMPLE_ORDER = {"id": "sample", "order_number": "HU000000", "created_at": "2026-12-01T10:00:00+00:00", "items": SAMPLE_ITEMS, "subtotal": 2648, "combo_discount": 0,
                "festival_discount": 0, "discount": 100, "coupon": "WELCOME100", "gift_wrap": True, "gift_wrap_fee": 0, "gift_note": "Happy birthday, legend!",
                "shipping": 0, "total": 2548, "payment_status": "paid", "awb": "SR123456789", "courier": "Delhivery",
                "address": {"name": "Aarav Sharma", "phone": "9876543210", "line1": "12, MG Road", "line2": "Near Metro", "city": "Bengaluru", "state": "Karnataka", "pincode": "560001"}}


async def _sample_order() -> dict:
    o = await db.orders.find_one({"status": {"$nin": ["pending"]}, "items.0.image": {"$regex": "^https://"}}, {"_id": 0}, sort=[("created_at", -1)])
    if o:
        return {**o, "awb": o.get("awb") or SAMPLE_ORDER["awb"], "courier": o.get("courier") or SAMPLE_ORDER["courier"]}
    prods = await db.products.find({"active": {"$ne": False}}, {"_id": 0, "name": 1, "slug": 1, "images": 1}).limit(2).to_list(2)
    items = [{**SAMPLE_ITEMS[i], "name": p["name"], "slug": p["slug"], "image": p["images"][0]} for i, p in enumerate(prods)]
    return {**SAMPLE_ORDER, "items": items or SAMPLE_ITEMS}


async def _render(kind: str, me: dict, origin: str = "") -> tuple:
    site = notify.site() or origin  # previews fall back to the admin's own store address
    if kind in notify.ORDER_KINDS:
        o = await _sample_order()
        return t.order_confirmed(o, site) if kind == "placed" else t.order_update(o, kind, site)
    if kind == "welcome":
        return t.welcome((me.get("name") or "there").split()[0], notify.WELCOME_CODE, site)
    if kind == "welcome_sub":
        return t.welcome_sub(notify.WELCOME_CODE, site, t.url(site, "/unsubscribe?token=preview-only-token"))
    o = await _sample_order()
    if kind == "cart_reminder":
        return t.cart_reminder({"items": o["items"]}, "Aarav", "COMEBACK10", site, t.url(site, "/unsubscribe?token=preview-only-token"))
    if kind.startswith("ticket_"):
        tk = {"number": "TKT000123", "name": "Aarav Sharma", "email": "aarav@example.com", "category": "exchange", "subject": "Need a size up", "order_number": "HU000123", "messages": [{"text": "The L fits a bit snug, can I exchange for XL?"}] + ([{"text": "Done! Your exchange pickup is booked for tomorrow."}] if kind == "ticket_reply" else [])}
        return t.ticket_email(tk, kind, site)
    if kind == "low_stock_wishlist":
        p = await db.products.find_one({"active": {"$ne": False}}, {"_id": 0, "name": 1, "slug": 1, "images": {"$slice": 1}}) or {"name": "Kaleshi Tee", "slug": "kaleshi-tee", "images": [""]}
        return t.low_stock_wishlist([{**p, "left": 2, "color": "Jet Black", "size": "M"}], "Aarav", site, t.url(site, "/unsubscribe?token=preview-only-token"))
    if kind == "wishlist_restock":
        p = await db.products.find_one({"active": {"$ne": False}}, {"_id": 0, "name": 1, "slug": 1, "images": 1}) or {"name": "Kaleshi Tee", "slug": "kaleshi-tee", "images": [""]}
        return t.wishlist_restock(p, "Jet Black / Size M", "Aarav", site, t.url(site, "/unsubscribe?token=preview-only-token"))
    if kind == "restock":
        p = await db.products.find_one({"active": {"$ne": False}}, {"_id": 0, "name": 1, "slug": 1, "images": 1}) or {"name": "Kaleshi Tee", "slug": "kaleshi-tee", "images": [""]}
        return t.restock(p, "Jet Black / Size M", site)
    c = await db.campaigns.find_one({}, {"_id": 0}, sort=[("starts_at", -1)]) or {"name": "Diwali Drop", "slug": "diwali", "subheadline": ""}
    if kind == "wishlist_sale":
        prods = await db.products.find({"active": {"$ne": False}, "category": {"$in": c.get("discount_categories") or ["tees", "hoodies"]}},
                                       {"_id": 0, "slug": 1, "name": 1, "price": 1, "mrp": 1, "images": {"$slice": 1}}).limit(3).to_list(3)
        return t.wishlist_sale({**c, "discount_percent": c.get("discount_percent") or 20}, prods, "Aarav", site, t.url(site, "/unsubscribe?token=preview-only-token"))
    return t.drop_live(c, site)


@router.get("")
async def overview():
    stats = {d["_id"]: d for d in await db.notifications.aggregate([{"$match": {"channel": "email"}}, {"$group": {
        "_id": "$kind", "sent": {"$sum": {"$cond": [{"$eq": ["$status", "sent"]}, 1, 0]}}, "failed": {"$sum": {"$cond": [{"$eq": ["$status", "failed"]}, 1, 0]}},
        "tracked": {"$sum": {"$cond": [{"$and": [{"$eq": ["$status", "sent"]}, {"$gt": ["$tid", None]}]}, 1, 0]}},
        "opened": {"$sum": {"$cond": [{"$gt": ["$opens", 0]}, 1, 0]}}, "clicked": {"$sum": {"$cond": [{"$gt": ["$clicks", 0]}, 1, 0]}}}}]).to_list(50)}
    sales = {d["_id"]: d for d in await db.orders.aggregate([
        {"$match": {"email_ref": {"$nin": ["", None]}, "payment_status": "paid", "status": {"$ne": "cancelled"}}},
        {"$lookup": {"from": "notifications", "localField": "email_ref", "foreignField": "tid", "as": "n"}}, {"$unwind": "$n"},
        {"$group": {"_id": "$n.kind", "orders": {"$sum": 1}, "revenue": {"$sum": "$total"}}}]).to_list(50)}
    for k, v in stats.items():
        v.update(orders=sales.get(k, {}).get("orders", 0), revenue=sales.get(k, {}).get("revenue", 0))
    ist = timezone(timedelta(hours=5, minutes=30))
    month = datetime.now(ist).replace(day=1, hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc).isoformat()  # this month in IST
    best = await db.orders.aggregate([
        {"$match": {"email_ref": {"$nin": ["", None]}, "payment_status": "paid", "status": {"$ne": "cancelled"}, "created_at": {"$gte": month}}},
        {"$lookup": {"from": "notifications", "localField": "email_ref", "foreignField": "tid", "as": "n"}}, {"$unwind": "$n"},
        {"$match": {"n.kind": {"$nin": list(notify.ORDER_KINDS)}}},
        {"$group": {"_id": "$n.kind", "revenue": {"$sum": "$total"}}}, {"$sort": {"revenue": -1}}, {"$limit": 1}]).to_list(1)
    top = best[0] if best and best[0]["revenue"] > 0 else None
    log = await db.notifications.find({"channel": "email"}, {"_id": 0, "kind": 1, "to": 1, "subject": 1, "status": 1, "created_at": 1}).sort("created_at", -1).limit(30).to_list(30)
    return {"enabled": mail.enabled(), "kinds": [{"kind": k, "title": v[0], "when": v[1], "sent": stats.get(k, {}).get("sent", 0), "failed": stats.get(k, {}).get("failed", 0),
                                                 **{m: stats.get(k, {}).get(m, 0) for m in ("tracked", "opened", "clicked", "orders", "revenue")}, "sells": k not in notify.ORDER_KINDS, "top_seller": bool(top and top["_id"] == k), "month_revenue": top["revenue"] if top and top["_id"] == k else 0} for k, v in KINDS.items()],
            "log": log, "subscribers": await db.subscribers.count_documents({"consent": True, "unsubscribed_at": {"$exists": False}}),
            "unsubscribed": await db.subscribers.count_documents({"unsubscribed_at": {"$exists": True}}),
            "retryable": await db.notifications.count_documents({"channel": "email", "status": "failed", "attempts": {"$lt": notify.MAX_ATTEMPTS}, "html": {"$exists": True}})}


@router.post("/retry")
async def retry():
    return await notify.retry_failed(limit=40)


@router.get("/preview/{kind}", response_class=HTMLResponse)
async def preview(kind: str, site: str = "", me: dict = Depends(admin_only)):
    """`site` is the admin's own store origin, used only to draw links/logo in this preview."""
    if kind not in KINDS:
        raise HTTPException(404, "Unknown email")
    ok = re.fullmatch(r"https://[a-z0-9.-]+(:\d+)?", site or "")
    subject, html = await _render(kind, me, site if ok else "")
    return HTMLResponse(f"<title>{subject}</title>{html}")


@router.post("/test/{kind}")
async def send_test(kind: str, me: dict = Depends(admin_only)):
    """Sends a sample of this email to the signed-in admin only."""
    if kind not in KINDS:
        raise HTTPException(404, "Unknown email")
    if not mail.enabled():
        raise HTTPException(400, "Email isn't switched on for this app yet")
    subject, html = await _render(kind, me)
    if not await notify._once(f"test:{now_iso()}", f"test_{kind}", me["email"], f"[Test] {subject}", html):
        raise HTTPException(502, "The email service didn't accept the test. Try again in a minute.")
    return {"ok": True, "to": me["email"]}


@router.get("/subscribers")
async def subscribers():
    return await db.subscribers.find({}, {"_id": 0, "token": 0}).sort("created_at", -1).to_list(1000)


def _cell(v) -> str:
    """Spreadsheet-safe cell: values starting with = + - @ tab or CR are prefixed so they never run as formulas."""
    v = str(v or "")
    return "'" + v if v[:1] in ("=", "+", "-", "@", "\t", "\r") else v


@router.get("/subscribers.csv")
async def subscribers_csv():
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["email", "source", "agreed_at", "unsubscribed_at"])
    async for s in db.subscribers.find({}, {"_id": 0, "email": 1, "source": 1, "consent_at": 1, "unsubscribed_at": 1}).sort("created_at", -1).limit(100000):
        w.writerow([_cell(v) for v in (s["email"], s.get("source", ""), s.get("consent_at", ""), s.get("unsubscribed_at", ""))])
    return Response(buf.getvalue(), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=huhuhu-subscribers.csv"})
