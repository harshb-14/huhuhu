"""Admin clean-up powers: permanent deletes (with guard rails), referral oversight and manual student status."""
import json
import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..auth import admin_only, owner_only
from ..db import db, now_iso
from ..services import offers
from .orders import release_hold

router = APIRouter(prefix="/api")
ADMIN = [Depends(admin_only)]
SYSTEM_COUPONS = {offers.FRIEND_CODE, offers.STUDENT_CODE}  # referrals and the student discount need these; turn them off instead


async def tombstone(kind: str, key: str):
    """Remembers a deliberate delete so startup seeding never brings the item back."""
    await db.tombstones.update_one({"kind": kind, "key": key}, {"$set": {"at": now_iso()}}, upsert=True)


@router.delete("/admin/collections/{slug}", dependencies=ADMIN)
async def delete_collection(slug: str):
    if not (await db.collections.delete_one({"slug": slug})).deleted_count:
        raise HTTPException(404, "Not found")
    res = await db.products.update_many({"collections": slug}, {"$pull": {"collections": slug}})  # products stay, they just leave this story
    return {"ok": True, "products_updated": res.modified_count}


@router.delete("/admin/coupons/{code}", dependencies=ADMIN)
async def delete_coupon(code: str):
    code = code.strip().upper()
    if code in SYSTEM_COUPONS:
        raise HTTPException(400, f"{code} powers the referral/student offers. Turn it off instead of deleting it.")
    if not (await db.coupons.delete_one({"code": code})).deleted_count:
        raise HTTPException(404, "Not found")
    await tombstone("coupon", code)
    return {"ok": True}


@router.delete("/admin/products/{pid}/forever", dependencies=ADMIN)
async def delete_product_forever(pid: str):
    p = await db.products.find_one({"id": pid}, {"_id": 0, "name": 1, "active": 1})
    if not p:
        raise HTTPException(404, "Not found")
    if p.get("active") is not False:
        raise HTTPException(400, "Archive the product first, then delete it forever.")
    async for o in db.outfits.find({}, {"_id": 0, "title": 1, "top": 1, "bottom": 1, "products": 1}):
        if pid in json.dumps(o, default=str):
            raise HTTPException(400, f"It's part of the full fit “{o.get('title', '')}”. Remove it there first.")
    await db.products.delete_one({"id": pid})  # past orders keep their own copy of name, price and size
    await db.carts.update_many({}, {"$pull": {"items": {"product_id": pid}}})
    return {"ok": True}


@router.delete("/admin/orders/{oid}", dependencies=[Depends(owner_only)])
async def delete_order(oid: str):
    """Only unpaid checkouts (abandoned or failed payments). Paid orders are records you must keep: cancel those instead."""
    o = await db.orders.find_one({"id": oid}, {"_id": 0, "payment_status": 1})
    if not o:
        raise HTTPException(404, "Not found")
    if o.get("payment_status") == "paid":
        raise HTTPException(400, "This order is paid, so it must stay in your books. Cancel it instead.")
    await release_hold(oid)
    await db.orders.delete_one({"id": oid, "payment_status": {"$ne": "paid"}})
    return {"ok": True}


@router.delete("/admin/tickets/{number}", dependencies=ADMIN)
async def delete_ticket(number: str):
    if not (await db.tickets.delete_one({"number": number})).deleted_count:
        raise HTTPException(404, "Not found")
    await db.ticket_files.delete_many({"ticket": number})
    return {"ok": True}


@router.delete("/admin/campaigns/{slug}/forever", dependencies=ADMIN)
async def delete_campaign_forever(slug: str):
    if not (await db.campaigns.delete_one({"slug": slug})).deleted_count:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@router.delete("/admin/ugc/{pid}", dependencies=ADMIN)
async def delete_ugc(pid: str):
    if not (await db.ugc.delete_one({"id": pid})).deleted_count:
        raise HTTPException(404, "Not found")
    return {"ok": True}


# ---- referrals and students
@router.get("/admin/referrals", dependencies=ADMIN)
async def referrals_overview():
    rows = await db.referrals.find({}, {"_id": 0}).sort("created_at", -1).limit(300).to_list(300)
    ids = {x for r in rows for x in (r["referrer_id"], r["friend_id"])}
    names = {u["user_id"]: u async for u in db.users.find({"user_id": {"$in": list(ids)}}, {"_id": 0, "user_id": 1, "name": 1, "email": 1})}
    label = lambda i: (names.get(i, {}).get("name") or names.get(i, {}).get("email") or i)  # noqa: E731
    stats = {s: await db.referrals.count_documents({"status": s}) for s in ("pending", "rewarded", "capped")}
    students = await db.users.find({"student.verified_at": {"$exists": True}}, {"_id": 0, "user_id": 1, "name": 1, "email": 1, "student": 1}).sort("student.verified_at", -1).limit(200).to_list(200)
    return {"stats": stats, "students": students,
            "rows": [{**r, "referrer": label(r["referrer_id"]), "friend": label(r["friend_id"])} for r in rows]}


class GrantIn(BaseModel):
    email: str = Field(max_length=120)
    days: int = Field(365, ge=1, le=1095)


@router.post("/admin/students/grant", dependencies=ADMIN)
async def grant_student(body: GrantIn):
    """Manual verification, e.g. for a student whose college email bounces. Matches the customer's account email."""
    email = body.email.strip().lower()
    u = await db.users.find_one({"email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}}, {"_id": 0, "user_id": 1})
    if not u:
        raise HTTPException(404, "No customer with that account email. They need to sign up first.")
    student = {"email": email, "verified_at": now_iso(), "expires_at": (datetime.now(timezone.utc) + timedelta(days=body.days)).isoformat(), "manual": True}
    await db.users.update_one({"user_id": u["user_id"]}, {"$set": {"student": student}})
    return {"ok": True}


@router.delete("/admin/students/{user_id}", dependencies=ADMIN)
async def revoke_student(user_id: str):
    if not (await db.users.update_one({"user_id": user_id}, {"$unset": {"student": ""}})).matched_count:
        raise HTTPException(404, "Not found")
    return {"ok": True}
