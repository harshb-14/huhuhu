"""Referrals: every customer gets a code. A friend using it gets FRIEND100 on a first order; the referrer earns a single-use
REF coupon only once that friend's order is DELIVERED (so cancelled/returned orders never pay out). Abuse limits live here."""
import os
from datetime import datetime, timedelta, timezone

from ..db import db, log, now_iso
from . import notify, offers
from . import templates as t

REWARD_VALUE, REWARD_MIN, REWARD_DAYS = 100, 1299, 90


def max_rewards() -> int:
    return int(os.environ.get("REFERRAL_MAX_REWARDS", "10"))


async def ensure_code(member: dict) -> str:
    """Stable per-customer invite code (created on first use)."""
    if member.get("referral_code"):
        return member["referral_code"]
    for _ in range(8):
        code = offers.personal_code(member.get("name", ""))
        res = await db.users.update_one({"user_id": member["user_id"], "referral_code": {"$exists": False}}, {"$set": {"referral_code": code}})
        if res.modified_count:
            return code
        again = await db.users.find_one({"user_id": member["user_id"]}, {"referral_code": 1})
        if again and again.get("referral_code"):
            return again["referral_code"]
    raise RuntimeError("could not allocate a referral code")


async def referrer_for(code, member: dict | None):
    """The customer who owns `code`, or None if it's unknown or the shopper is trying to use their own."""
    code = offers.normalise_ref(code)
    if not code:
        return None
    ref = await db.users.find_one({"referral_code": code}, {"_id": 0, "user_id": 1, "name": 1, "email": 1, "referral_code": 1})
    if not ref or (member and ref["user_id"] == member["user_id"]):
        return None
    return ref


async def blocked_self_referral(ref: dict, member: dict, buyer_phone: str) -> bool:
    phones = {o["address"]["phone"] async for o in db.orders.find({"user_id": ref["user_id"], "payment_status": "paid"}, {"address.phone": 1})}
    return offers.same_person(ref, member, buyer_phone, phones)


async def record_paid(order: dict) -> None:
    """Called when a referred friend's order is paid: remembers the link (one referral per friend, ever)."""
    if not order.get("referred_by"):
        return
    doc = {"friend_id": order["user_id"], "referrer_id": order["referred_by"], "ref_code": order.get("ref_code"), "order_id": order["id"],
           "order_number": order["order_number"], "status": "pending", "created_at": now_iso()}
    await db.referrals.update_one({"friend_id": order["user_id"]}, {"$setOnInsert": doc}, upsert=True)


async def on_delivered(order: dict) -> None:
    """The friend's order arrived: pay the referrer (once, capped), then tell them."""
    claimed = await db.referrals.find_one_and_update({"order_id": order["id"], "status": "pending"}, {"$set": {"status": "rewarding"}}, projection={"_id": 0})
    if not claimed:
        return
    if await db.referrals.count_documents({"referrer_id": claimed["referrer_id"], "status": "rewarded"}) >= max_rewards():
        await db.referrals.update_one({"order_id": order["id"]}, {"$set": {"status": "capped"}})
        return
    code = offers.new_code("REF", 8)
    expires = (datetime.now(timezone.utc) + timedelta(days=REWARD_DAYS)).isoformat()
    await db.coupons.insert_one({"code": code, "type": "flat", "value": REWARD_VALUE, "min_subtotal": REWARD_MIN, "active": True, "public": False,
                                 "owner_user_id": claimed["referrer_id"], "max_uses": 1, "uses": 0, "expires_at": expires, "source": "referral",
                                 "description": "Thanks for bringing a friend to HuHuHu"})
    await db.referrals.update_one({"order_id": order["id"]}, {"$set": {"status": "rewarded", "reward_code": code, "rewarded_at": now_iso()}})
    ref = await db.users.find_one({"user_id": claimed["referrer_id"]}, {"_id": 0, "email": 1, "name": 1})
    if ref and ref.get("email"):
        subject, html = t.referral_reward((ref.get("name") or "there").split()[0], code, REWARD_VALUE, REWARD_MIN, REWARD_DAYS, notify.site())
        await notify._once(f"ref:{code}", "referral_reward", ref["email"], subject, html)
    log.info("referral reward %s for %s", code, claimed["referrer_id"])


async def summary(member: dict) -> dict:
    code = await ensure_code(member)
    rows = await db.referrals.find({"referrer_id": member["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    rewards = await db.coupons.find({"owner_user_id": member["user_id"], "source": "referral"}, {"_id": 0}).sort("expires_at", -1).to_list(50)
    now = now_iso()
    return {"code": code, "friend_perk": 100, "friend_min": 999, "reward": REWARD_VALUE, "reward_min": REWARD_MIN, "cap": max_rewards(),
            "friends": len(rows), "waiting": sum(r["status"] in ("pending", "rewarding") for r in rows), "earned": sum(r["status"] == "rewarded" for r in rows),
            "rewards": [{"code": c["code"], "used": c.get("uses", 0) >= c.get("max_uses", 1), "expired": c.get("expires_at", "9") < now, "expires_at": c.get("expires_at")} for c in rewards]}
