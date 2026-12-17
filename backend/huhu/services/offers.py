"""Who may use which discount code. Pure functions (no database), so every rule is unit-tested.

Coupon flags (all optional): first_order_only, requires ("referral" | "student"), owner_user_id, max_uses + uses, expires_at.
"""
import hashlib
import hmac
import os
import re
import secrets
import unicodedata

REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I: codes get read out loud and typed on phones
FRIEND_CODE, STUDENT_CODE = "FRIEND100", "STUDENT10"
COLLEGE_SUFFIXES = (".ac.in", ".edu.in", ".edu", ".ac.uk", ".edu.au", ".ernet.in", ".res.in")  # plus STUDENT_EXTRA_DOMAINS


def new_code(prefix: str, n: int) -> str:
    return prefix + "".join(secrets.choice(REF_ALPHABET) for _ in range(n))


def normalise_ref(raw) -> str:
    return re.sub(r"[^A-Z0-9]", "", str(raw or "").upper())[:16]


def personal_code(name: str) -> str:
    """Invite code with the customer's own name plus 5 random characters, e.g. HARSH4K7QM (33M combinations per name, so it can't be guessed)."""
    stem = re.sub(r"[^A-Z]", "", unicodedata.normalize("NFKD", (name or "").split(" ")[0]).encode("ascii", "ignore").decode().upper())[:8]
    return (stem if len(stem) >= 2 else "HU") + "".join(secrets.choice(REF_ALPHABET) for _ in range(5))


def with_defaults(c: dict, welcome_code: str) -> dict:
    """The welcome code has always been advertised as 'first order': enforce that even though the stored coupon doesn't say so."""
    return {**c, "first_order_only": True} if c.get("code") == welcome_code else c


def coupon_block(c: dict, *, member, paid_orders: int = 0, ref_ok: bool = False, student_ok: bool = False, now: str = "") -> str:
    """'' when this shopper may use the coupon, else a short reason. `member=None` (signed out) only enforces what needs no identity."""
    if not c:
        return ""
    if c.get("expires_at") and now and c["expires_at"] < now:
        return "That code has expired"
    if c.get("owner_user_id") and (member is None or member.get("user_id") != c["owner_user_id"]):
        return "Sign in to use this code" if member is None else "That code belongs to someone else"
    if c.get("max_uses") is not None and c.get("uses", 0) >= c["max_uses"]:
        return "That code has already been used"
    if member is None:
        return ""  # first-order / referral / student checks happen once we know who is asking
    if c.get("first_order_only") and paid_orders > 0:
        return "This code is for first orders only"
    if c.get("requires") == "referral" and not ref_ok:
        return "Open a friend's invite link to use this code"
    if c.get("requires") == "student" and not student_ok:
        return "Verify your student email to use this code"
    return ""


def college_email_ok(email: str) -> bool:
    email = (email or "").strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email) or len(email) > 120:
        return False
    domain = email.rsplit("@", 1)[1]
    extra = tuple(d.strip().lower() for d in os.environ.get("STUDENT_EXTRA_DOMAINS", "").split(",") if d.strip())
    return domain.endswith(COLLEGE_SUFFIXES) or domain in extra


def hash_code(code: str, user_id: str) -> str:
    return hmac.new((os.environ.get("CLERK_SECRET_KEY", "") + user_id).encode(), code.encode(), hashlib.sha256).hexdigest()


def student_active(member: dict, now: str) -> bool:
    s = (member or {}).get("student") or {}
    return bool(s.get("verified_at") and s.get("expires_at", "") > now)


def same_person(referrer: dict, member: dict, buyer_phone: str, referrer_phones: set) -> bool:
    """Blocks inviting yourself with a second account: same email, or the same phone number as the referrer's own orders."""
    if referrer.get("user_id") == member.get("user_id"):
        return True
    a, b = (referrer.get("email") or "").lower(), (member.get("email") or "").lower()
    if a and b and a == b:
        return True
    return bool(buyer_phone and buyer_phone in referrer_phones)
