import asyncio
import os
import requests
from fastapi import Depends, HTTPException, Request
from pymongo import ReturnDocument

try:
    from backend.clerk_auth import require_user
except ModuleNotFoundError:
    from clerk_auth import require_user
from .db import db, now_iso
from .services.notify import welcome_email

ROLES = ["owner", "admin", "staff", "member"]  # highest first
TEAM = ("owner", "admin", "staff")
DEFAULT_ROLE = "member"
RETIRED_ROLES = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _admin_emails() -> set:
    return {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}


def _clerk_profile(user_id: str) -> dict:
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10,
                     headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "huhuhu-store"})
    r.raise_for_status()
    cu = r.json()
    admins = _admin_emails()
    emails = cu.get("email_addresses") or []
    verified = {e["email_address"].lower() for e in emails if (e.get("verification") or {}).get("status") == "verified"}
    is_admin = bool(verified & admins)
    primary = next((e["email_address"] for e in emails if e["id"] == cu.get("primary_email_address_id")), emails[0]["email_address"] if emails else "")
    name = " ".join(x for x in [cu.get("first_name"), cu.get("last_name")] if x) or primary.split("@")[0]
    return {"is_admin": is_admin, "email": primary, "name": name, "verified": verified}


async def _first_role(prof: dict) -> str:
    """Owner from ADMIN_EMAIL, else a pending team invite for a verified email, else member."""
    if prof["is_admin"]:
        return "owner"
    inv = await db.invites.find_one_and_delete({"email": {"$in": list(prof["verified"])}})
    return inv["role"] if inv and inv.get("role") in ROLES else DEFAULT_ROLE


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    # An owner email added to ADMIN_EMAIL later still promotes an existing account: re-check with Clerk (verified emails only) until it sticks.
    owner_pending = bool(member and member.get("role") != "owner" and (member.get("email") or "").lower() in _admin_emails())
    if member is None or not member.get("role") or "email" not in member or owner_pending:  # phone-only accounts store "" once, so Clerk is asked once, not on every request
        prof = _clerk_profile(uid)
        role = "owner" if prof["is_admin"] else (member or {}).get("role") or await _first_role(prof)
        member = await db.users.find_one_and_update(
            {"user_id": uid},
            {"$set": {"email": prof["email"], "name": prof["name"], "role": role},
             "$setOnInsert": {"user_id": uid, "created_at": now_iso()}},
            upsert=True, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
        if not (member or {}).get("welcomed_at") and member.get("role") not in TEAM:
            await db.users.update_one({"user_id": uid}, {"$set": {"welcomed_at": now_iso()}})
            asyncio.create_task(welcome_email(member))
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    return {**member, "env": ENV, "role": effective_role(member["role"])}


async def optional_member(request: Request):
    """The signed-in member if a valid session came with the request, else None (for public endpoints that personalise)."""
    if not request.headers.get("authorization"):
        return None
    try:
        return await current_member(require_user(request))
    except HTTPException:
        return None


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check


owner_only = require_role("owner")
admin_only = require_role("owner", "admin")
team_only = require_role(*TEAM)
