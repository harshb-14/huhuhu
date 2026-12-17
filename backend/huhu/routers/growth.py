"""Customer-facing growth: referral codes, the student discount and pincode lookup."""
import re
import secrets
import time
from collections import Counter
from datetime import datetime, timedelta, timezone

import requests
from fastapi import APIRouter, Depends, HTTPException, Query
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from pymongo.errors import DuplicateKeyError

from ..auth import current_member
from ..db import db, now_iso
from ..security import rate_limit
from ..services import notify, offers, referrals
from ..services import templates as t
from ..services.email import send_email

router = APIRouter(prefix="/api")
CODE_MINUTES, MAX_ATTEMPTS, STARTS_PER_HOUR, STUDENT_DAYS = 15, 5, 5, 365


# ---- referrals
@router.get("/referral/check", dependencies=[Depends(rate_limit("refcheck", 60, 600))])
async def referral_check(code: str = Query(max_length=20)):
    """Is this invite code real? Returns only the first name, so the friend sees who invited them."""
    ref = await referrals.referrer_for(code, None)
    if not ref:
        return {"valid": False}
    return {"valid": True, "code": ref["referral_code"], "from": (ref.get("name") or "A friend").split()[0].title(), "perk": 100, "min": 999}


@router.get("/referral/me")
async def referral_me(member: dict = Depends(current_member)):
    return await referrals.summary(member)


# ---- student discount
class StartIn(BaseModel):
    email: str = Field(max_length=120)


class VerifyIn(BaseModel):
    code: str = Field(pattern=r"^\d{6}$")


@router.get("/student/me")
async def student_me(member: dict = Depends(current_member)):
    s = member.get("student") or {}
    return {"verified": offers.student_active(member, now_iso()), "email": s.get("email"), "expires_at": s.get("expires_at"), "code": offers.STUDENT_CODE}


@router.post("/student/start", dependencies=[Depends(rate_limit("studentstart", 12, 3600))])
async def student_start(body: StartIn, member: dict = Depends(current_member)):
    email = body.email.strip().lower()
    if not offers.college_email_ok(email):
        raise HTTPException(400, "Use your college email (ends in .ac.in, .edu.in or .edu). Personal emails can't be verified.")
    if await db.users.find_one({"student.email": email, "user_id": {"$ne": member["user_id"]}}, {"_id": 1}):
        raise HTTPException(409, "That college email is already linked to another account.")
    since = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    if await db.student_verifications.count_documents({"user_id": member["user_id"], "created_at": {"$gt": since}}) >= STARTS_PER_HOUR:
        raise HTTPException(429, "Too many codes requested. Try again in an hour.")
    code = f"{secrets.randbelow(1_000_000):06d}"
    await db.student_verifications.insert_one({"user_id": member["user_id"], "email": email, "code_hash": offers.hash_code(code, member["user_id"]), "attempts": 0,
                                               "created_at": now_iso(), "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=CODE_MINUTES)).isoformat(),
                                               "ttl": datetime.now(timezone.utc) + timedelta(days=2)})
    subject, html = t.student_code(code, CODE_MINUTES, notify.site())
    if not await send_email(to=email, subject=subject, html=html):
        raise HTTPException(503, "Couldn't send the email right now. Please try again in a minute.")
    return {"ok": True, "minutes": CODE_MINUTES}


@router.post("/student/verify", dependencies=[Depends(rate_limit("studentverify", 30, 3600))])
async def student_verify(body: VerifyIn, member: dict = Depends(current_member)):
    pend = await db.student_verifications.find_one({"user_id": member["user_id"]}, sort=[("created_at", -1)])
    if not pend or pend["expires_at"] < now_iso():
        raise HTTPException(400, "That code expired. Request a new one.")
    if pend["attempts"] >= MAX_ATTEMPTS:
        raise HTTPException(429, "Too many wrong tries. Request a new code.")
    await db.student_verifications.update_one({"_id": pend["_id"]}, {"$inc": {"attempts": 1}})
    if offers.hash_code(body.code, member["user_id"]) != pend["code_hash"]:
        raise HTTPException(400, "That code isn't right.")
    student = {"email": pend["email"], "verified_at": now_iso(), "expires_at": (datetime.now(timezone.utc) + timedelta(days=STUDENT_DAYS)).isoformat()}
    try:
        await db.users.update_one({"user_id": member["user_id"]}, {"$set": {"student": student}})
    except DuplicateKeyError:
        raise HTTPException(409, "That college email is already linked to another account.")
    await db.student_verifications.delete_many({"user_id": member["user_id"]})
    return {"verified": True, "code": offers.STUDENT_CODE, "expires_at": student["expires_at"]}


# ---- pincode -> city and state (free India Post data via api.postalpincode.in), cached so one pincode is fetched once
_PIN: dict = {}
PIN_TTL, PIN_MISS_TTL, PIN_MAX = 30 * 86400, 600, 5000


def _fetch_pin(pin: str):
    r = requests.get(f"https://api.postalpincode.in/pincode/{pin}", timeout=6, headers={"User-Agent": "huhuhu-store"})
    r.raise_for_status()
    data = (r.json() or [{}])[0]
    offices = data.get("PostOffice") or []
    if data.get("Status") != "Success" or not offices:
        return {"found": False}
    rank = {"Head": 0, "Sub": 1, "Bran": 2}  # the main post office of a pincode names its city most reliably
    top = min(offices, key=lambda o: (rank.get((o.get("BranchType") or "")[:4], 3), o.get("DeliveryStatus") != "Delivery"))
    return {"found": True, "city": _city(top), "state": top.get("State", ""), "areas": [o["Name"].strip() for o in offices if o.get("DeliveryStatus") == "Delivery"][:6]}


def _city(o: dict) -> str:
    """District is usually the city, but India Post puts e.g. Bengaluru's south side in 'Bangalore Rural': prefer the postal division's name when it is the district's first word."""
    district = re.sub(r"\(.*?\)", "", o.get("District") or "").strip()
    division = re.sub(r"\b(North|South|East|West|Central|City|GPO|G\.P\.O\.|HQ|Rural|Urban|Town)\b", "", o.get("Division") or "", flags=re.I)
    division = re.sub(r"\s+", " ", division).strip()
    if division and district.lower().startswith(division.lower()):
        return division.title()
    return district.title()


@router.get("/pincode/{pin}", dependencies=[Depends(rate_limit("pincode", 60, 600))])
async def pincode_lookup(pin: str):
    if not re.fullmatch(r"[1-9]\d{5}", pin):
        raise HTTPException(400, "Pincode must be 6 digits")
    hit = _PIN.get(pin)
    if hit and hit[0] > time.time():
        return hit[1]
    try:
        res = await run_in_threadpool(_fetch_pin, pin)
    except Exception:  # the free service is occasionally down: the customer just types city and state
        return {"found": False, "unavailable": True}
    if len(_PIN) >= PIN_MAX:
        _PIN.clear()
    _PIN[pin] = (time.time() + (PIN_TTL if res["found"] else PIN_MISS_TTL), res)
    return res
