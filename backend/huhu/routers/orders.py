import json
import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from fastapi.responses import Response

from ..auth import TEAM, current_member, optional_member
from ..db import db, log, now_iso
from ..models import OrderIn, QuoteIn, VerifyIn
from ..security import rate_limit
from ..services import fulfilment, notify, offers, payments, referrals
from ..services.invoice import build_invoice
from ..services import campaigns as cmp
from ..services.pricing import quote
from .outfits import looks as outfit_looks
from .store import LIVE, get_settings

router = APIRouter(prefix="/api")


def vkey(color: str, size: str) -> str:
    return f"{color}|{size}"


async def reserve(items: list) -> bool:
    done = []
    for it in items:
        k = f"stock.{vkey(it['color'], it['size'])}"
        r = await db.products.update_one({"id": it["product_id"], k: {"$gte": it["qty"]}}, {"$inc": {k: -it["qty"], "sold": it["qty"]}})
        if r.modified_count == 0:
            await restock(done)
            return False
        done.append(it)
    return True


async def restock(items: list):
    for it in items:
        k = f"stock.{vkey(it['color'], it['size'])}"
        await db.products.update_one({"id": it["product_id"]}, {"$inc": {k: it["qty"], "sold": -it["qty"]}})
        await db.products.update_one({"id": it["product_id"], "sold": {"$lt": 0}}, {"$set": {"sold": 0}})


async def after_placed(order: dict):
    """Order-confirmed receipt email; failures are logged, never block the order."""
    await db.carts.update_one({"user_id": order["user_id"]}, {"$set": {"items": [], "converted_at": now_iso()}})
    if order.get("marketing") and notify.recipient(order):
        await notify.subscribe(notify.recipient(order), "checkout")
    await notify.order_email(order, "placed")
    await fulfilment.auto_send(order)


async def price_lines(raw: list, strict: bool = True) -> list:
    """Live catalogue prices for bag lines; strict mode rejects unavailable or short-stock lines."""
    items = []
    fields = {"_id": 0, "id": 1, "slug": 1, "name": 1, "category": 1, "collections": 1, "price": 1, "mrp": 1, "stock": 1, "colors": 1, "images": {"$slice": 1}}
    found = {p["id"]: p async for p in db.products.find({"id": {"$in": list({it.product_id for it in raw})}, **LIVE}, fields)}
    for it in raw:
        p = found.get(it.product_id)
        left = p.get("stock", {}).get(vkey(it.color, it.size)) if p else None
        if not strict:
            if p and left:
                items.append({"product_id": p["id"], "name": p["name"], "category": p["category"], "collections": p.get("collections", []), "price": p["price"], "qty": min(it.qty, left)})
            continue
        if not p:
            raise HTTPException(400, "A product in your bag is no longer available")
        if left is None:
            raise HTTPException(400, f"{p['name']} isn't available in {it.color} / {it.size}")
        if left < it.qty:
            raise HTTPException(400, f"Only {left} left of {p['name']} in {it.color} / {it.size}")
        img = next((c.get("image") for c in p["colors"] if c["name"] == it.color and c.get("image")), p["images"][0])
        items.append({"product_id": p["id"], "slug": p["slug"], "name": p["name"], "image": img, "color": it.color,
                      "category": p["category"], "collections": p.get("collections", []), "size": it.size, "qty": it.qty, "price": p["price"], "mrp": p["mrp"]})
    return items


async def coupon_gate(c, member, ref) -> tuple:
    """(coupon, reason): the coupon if this shopper may use it, else None plus why. Signed-out shoppers see the discount provisionally."""
    if not c:
        return c, ""
    c = offers.with_defaults(c, notify.WELCOME_CODE)
    paid = await db.orders.count_documents({"user_id": member["user_id"], "payment_status": "paid"}) if member and c.get("first_order_only") else 0
    ref_ok = c.get("requires") == "referral" and (member is None or bool(await referrals.referrer_for(ref, member)))
    reason = offers.coupon_block(c, member=member, paid_orders=paid, ref_ok=ref_ok, student_ok=offers.student_active(member, now_iso()), now=now_iso())
    return (None, reason) if reason else (c, "")


async def _quote(lines: list, code, gift_wrap: bool = False, member: Optional[dict] = None, ref: str = "") -> dict:
    code = (code or "").strip().upper() or None
    c = await db.coupons.find_one({"code": code}, {"_id": 0}) if code else None
    c, reason = await coupon_gate(c, member, ref)
    q = quote(lines, c, code, await get_settings(), await cmp.live_campaign(), gift_wrap, await outfit_looks())
    if reason:
        q["coupon_error"] = reason
    if q.get("fit_need"):  # one half of a fit in the bag: the fit builder beats named looks (those pieces may land in combos)
        cats = ["sweatpants"] if q["fit_need"] == "bottom" else ["hoodies", "tees"]
        ids = [p["id"] async for p in db.products.find({"category": {"$in": cats}, **LIVE}, {"id": 1}).sort("sold", -1).limit(2)]
        if ids:
            q["look_hint"] = {"title": "Build your fit", "missing": ids, "link": "/fit-builder"}
    if q.get("look_hint"):  # turn missing ids into tappable pieces
        found = {p["id"]: p async for p in db.products.find({"id": {"$in": q["look_hint"]["missing"]}}, {"_id": 0, "id": 1, "slug": 1, "name": 1, "price": 1, "images": {"$slice": 1}})}
        q["look_hint"]["missing"] = [{"slug": found[i]["slug"], "name": found[i]["name"], "price": found[i]["price"], "image": (found[i].get("images") or [""])[0]} for i in q["look_hint"]["missing"] if i in found]
    return q


@router.post("/cart/quote", dependencies=[Depends(rate_limit("quote", 400, 600))])
async def cart_quote(body: QuoteIn, member: Optional[dict] = Depends(optional_member)):
    return await _quote(await price_lines(body.items, strict=False), body.coupon, body.gift_wrap, member, body.ref)


async def build_order(body: OrderIn, member: dict) -> dict:
    items = await price_lines(body.items)
    code = (body.coupon or "").strip().upper()
    raw = await db.coupons.find_one({"code": code}, {"_id": 0}) if code else None
    c, reason = await coupon_gate(raw, member, body.ref)
    if reason:  # not allowed to use it (used already, not a first order, no invite...): say so instead of charging the full price silently
        raise HTTPException(400, reason)
    q = await _quote(items, body.coupon, body.gift_wrap, member, body.ref)
    referred_by = ref_code = None
    if c and q["coupon"]:
        phone = body.address.phone
        if c.get("first_order_only") and await db.orders.count_documents({"address.phone": phone, "payment_status": "paid"}):
            raise HTTPException(400, "This code is for first orders only")  # same number already ordered, even from another account
        if c.get("requires") == "referral":
            ref = await referrals.referrer_for(body.ref, member)
            if not ref or await referrals.blocked_self_referral(ref, member, phone):
                raise HTTPException(400, "This invite can't be used on your account")
            referred_by, ref_code = ref["user_id"], ref["referral_code"]
    return {"referred_by": referred_by, "ref_code": ref_code, "student_discount": bool(q["coupon"] == offers.STUDENT_CODE), "id": str(uuid.uuid4()), "order_number": f"HU{uuid.uuid4().int % 10**8:08d}", "user_id": member["user_id"],
            "email": member.get("email"), "items": items, "address": body.address.model_dump(), "subtotal": q["subtotal"],
            "combo_discount": q["combo_discount"], "combos": q["combos"], "festival_discount": q["festival_discount"], "festival": q["festival"], "look_discount": q["look_discount"], "looks": q["looks"],
            "gift_wrap": q["gift_wrap"], "gift_wrap_fee": q["gift_wrap_fee"], "gift_note": body.gift_note.strip() if q["gift_wrap"] else "", "gift_card": body.gift_card.strip() if q["gift_wrap"] and q.get("gift_wrap_festive") else "", "gift_wrap_festive": q.get("gift_wrap_festive"), "email_ref": body.email_ref, "marketing": body.marketing, "discount": q["discount"], "coupon": q["coupon"],
            "shipping": q["shipping"], "total": q["total"], "payment_method": "razorpay", "payment_status": "pending",
            "status": "pending", "created_at": now_iso()}


@router.post("/orders", dependencies=[Depends(rate_limit("order", 15, 600))])
async def create_order(body: OrderIn, member: dict = Depends(current_member)):
    order = await build_order(body, member)
    if not payments.client():
        raise HTTPException(400, "Online payments are being set up. Please check back in a little while.")
    async for old in db.orders.find({"user_id": member["user_id"], "payment_status": "pending", "stock_held": True}, {"_id": 0, "id": 1}):
        await release_hold(old["id"])  # retrying checkout: free the previous attempt's pieces first
    if not await reserve(order["items"]):
        raise HTTPException(409, "Someone just grabbed the last piece of something in your bag. Refresh your bag and try again.")
    order["stock_held"] = True
    try:
        ro = payments.create_order(order["total"], order["order_number"])
    except Exception:
        await restock(order["items"])
        raise
    order["razorpay_order_id"] = ro["id"]
    await db.orders.insert_one(dict(order))
    return {"order": order, "razorpay": {"key_id": os.environ["RAZORPAY_KEY_ID"], "order_id": ro["id"], "amount": ro["amount"], "currency": "INR"}}


async def mark_paid(order: dict, payment_id: str) -> bool:
    res = await db.orders.update_one({"id": order["id"], "payment_status": {"$ne": "paid"}},
                                     {"$set": {"payment_status": "paid", "status": "placed", "razorpay_payment_id": payment_id}})
    if res.modified_count:
        if order.get("coupon"):
            await db.coupons.update_one({"code": order["coupon"]}, {"$inc": {"uses": 1}})
        await referrals.record_paid(order)
        if not order.get("stock_held") and not await reserve(order["items"]):  # hold had expired before payment landed
            log.warning("paid order %s oversold; review stock", order["order_number"])
        return True
    return False


async def release_hold(order_id: str, status: str = "") -> bool:
    """Returns an unpaid order's held pieces to stock exactly once."""
    upd = {"stock_held": False, **({"payment_status": status} if status else {})}
    o = await db.orders.find_one_and_update({"id": order_id, "payment_status": {"$ne": "paid"}, "stock_held": True}, {"$set": upd}, {"_id": 0, "items": 1})
    if o:
        await restock(o["items"])
    return bool(o)


HOLD_MINUTES = 30


async def release_expired_holds() -> int:
    """Checkouts left unpaid for HOLD_MINUTES give their pieces back (late payments still go through, see mark_paid)."""
    cutoff = (datetime.now(timezone.utc) - timedelta(minutes=HOLD_MINUTES)).isoformat()
    n = 0
    async for o in db.orders.find({"payment_status": {"$in": ["pending", "failed"]}, "stock_held": True, "created_at": {"$lt": cutoff}}, {"_id": 0, "id": 1}):
        n += await release_hold(o["id"], "expired")
    return n


@router.post("/orders/{order_id}/verify")
async def verify_payment(order_id: str, body: VerifyIn, bg: BackgroundTasks, member: dict = Depends(current_member)):
    order = await db.orders.find_one({"id": order_id, "user_id": member["user_id"]}, {"_id": 0})
    if not order or order.get("razorpay_order_id") != body.razorpay_order_id:
        raise HTTPException(404, "Not found")
    if not payments.verify_payment(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature):
        await db.orders.update_one({"id": order_id, "payment_status": "pending"}, {"$set": {"payment_status": "failed"}})
        await release_hold(order_id)
        raise HTTPException(400, "Payment verification failed")
    if await mark_paid(order, body.razorpay_payment_id):
        order.update(payment_status="paid", status="placed")
        bg.add_task(after_placed, order)
    return {"ok": True, "order_id": order_id}


@router.post("/payments/razorpay/webhook")
async def razorpay_webhook(request: Request, bg: BackgroundTasks):
    raw = await request.body()
    if not payments.verify_webhook(raw, request.headers.get("x-razorpay-signature", "")):
        raise HTTPException(400, "Bad signature")
    evt = json.loads(raw)
    if evt.get("event") in ("payment.captured", "order.paid"):
        ent = evt["payload"]["payment"]["entity"]
        order = await db.orders.find_one({"razorpay_order_id": ent.get("order_id")}, {"_id": 0})
        if order and await mark_paid(order, ent["id"]):
            order.update(payment_status="paid", status="placed")
            bg.add_task(after_placed, order)
    return {"ok": True}


@router.get("/orders/mine")
async def my_orders(member: dict = Depends(current_member)):
    # `fulfilment` holds supplier ids and internal error text: never sent to customers.
    return await db.orders.find({"user_id": member["user_id"], "status": {"$ne": "pending"}}, {"_id": 0, "fulfilment": 0}).sort("created_at", -1).to_list(200)


async def _owned(order_id: str, member: dict) -> dict:
    scope = {} if member["role"] in TEAM else {"user_id": member["user_id"]}
    o = await db.orders.find_one({"id": order_id, **scope}, {"_id": 0})
    if not o:
        raise HTTPException(404, "Not found")
    return o


@router.get("/orders/{order_id}")
async def get_order(order_id: str, member: dict = Depends(current_member)):
    o = await _owned(order_id, member)
    if member["role"] not in TEAM:
        o.pop("fulfilment", None)
    return o


@router.get("/orders/{order_id}/invoice")
async def invoice(order_id: str, member: dict = Depends(current_member)):
    o = await _owned(order_id, member)
    if o["status"] == "pending":
        raise HTTPException(400, "Invoice is ready once the order is placed")
    pdf = build_invoice(o, await get_settings())
    return Response(pdf, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="HuHuHu-{o["order_number"]}.pdf"'})
