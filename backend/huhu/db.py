import os
import logging
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
log = logging.getLogger("huhu")

EVENTS_RETENTION = 400 * 86400  # ~13 months of analytics, then auto-deleted

INDEXES = {
    "products": [IndexModel([("id", ASCENDING)], unique=True, name="id"), IndexModel([("slug", ASCENDING)], unique=True, name="slug"),
                 IndexModel([("category", ASCENDING)], name="category"), IndexModel([("collections", ASCENDING)]),
                 IndexModel([("tags", ASCENDING)], name="tags"), IndexModel([("created_at", DESCENDING)], name="created_desc")],
    "collections": [IndexModel([("slug", ASCENDING)], unique=True)],
    "orders": [IndexModel([("id", ASCENDING)], unique=True, name="id"), IndexModel([("order_number", ASCENDING)], unique=True, name="order_number"),
               IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"), IndexModel([("razorpay_order_id", ASCENDING)], name="rzp_order")],
    "reviews": [IndexModel([("product_id", ASCENDING), ("created_at", DESCENDING)], name="product_created")],
    "coupons": [IndexModel([("code", ASCENDING)], unique=True, name="code")],
    "users": [IndexModel([("user_id", ASCENDING)], unique=True, name="user_id"),
              IndexModel([("referral_code", ASCENDING)], unique=True, sparse=True, name="referral_code"),
              IndexModel([("student.email", ASCENDING)], unique=True, sparse=True, name="student_email")],
    "referrals": [IndexModel([("friend_id", ASCENDING)], unique=True, name="friend"), IndexModel([("referrer_id", ASCENDING), ("status", ASCENDING)], name="referrer"),
                  IndexModel([("order_id", ASCENDING)], name="order")],
    "student_verifications": [IndexModel([("user_id", ASCENDING), ("created_at", ASCENDING)], name="user_created"), IndexModel([("ttl", ASCENDING)], expireAfterSeconds=0, name="ttl_expiry")],
    "carts": [IndexModel([("user_id", ASCENDING)], unique=True, name="user_id"), IndexModel([("updated_at", ASCENDING)], name="updated")],
    "presence": [IndexModel([("session", ASCENDING), ("scope", ASCENDING)], unique=True, name="session_scope"),
                 IndexModel([("at", ASCENDING)], expireAfterSeconds=180, name="ttl")],
    "events": [IndexModel([("at", ASCENDING)], name="at", expireAfterSeconds=EVENTS_RETENTION), IndexModel([("type", ASCENDING), ("at", ASCENDING)], name="type_at")],
    "ugc": [IndexModel([("id", ASCENDING)], unique=True, name="id")],
    "campaigns": [IndexModel([("slug", ASCENDING)], unique=True, name="slug"), IndexModel([("starts_at", ASCENDING)], name="starts")],
    "early_access": [IndexModel([("campaign", ASCENDING), ("email", ASCENDING)], unique=True, name="campaign_email")],
    "subscribers": [IndexModel([("email", ASCENDING)], unique=True, name="email"), IndexModel([("token", ASCENDING)], name="token", sparse=True)],
    "invites": [IndexModel([("email", ASCENDING)], unique=True, name="email")],
    "posts": [IndexModel([("slug", ASCENDING)], unique=True, name="slug"), IndexModel([("status", ASCENDING), ("published_at", DESCENDING)], name="feed")],
    "stock_alerts": [IndexModel([("product_id", ASCENDING), ("notified_at", ASCENDING)], name="product_open")],
    "fulfilment_config": [IndexModel([("product_id", ASCENDING)], unique=True, name="product_id")],
    "cron_runs": [IndexModel([("run_id", ASCENDING)], unique=True, name="run_id")],
    "fit_shares": [IndexModel([("week", ASCENDING), ("top", ASCENDING), ("bottom", ASCENDING)], unique=True, name="week_pair"), IndexModel([("week", ASCENDING), ("count", DESCENDING)], name="week_count")],
    "fit_shares_month": [IndexModel([("month", ASCENDING), ("top", ASCENDING), ("bottom", ASCENDING)], unique=True, name="month_pair"), IndexModel([("month", ASCENDING), ("count", DESCENDING)], name="month_count")],
    "tickets": [IndexModel([("number", ASCENDING)], unique=True, name="number"), IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created"), IndexModel([("email", ASCENDING)], name="email")],
    "ticket_files": [IndexModel([("id", ASCENDING)], unique=True, name="id"),
                     IndexModel([("uploaded", ASCENDING)], expireAfterSeconds=86400, name="unattached_ttl")],
    "ticket_replies": [IndexModel([("id", ASCENDING)], unique=True, name="id")],
    "counters": [IndexModel([("id", ASCENDING)], unique=True, name="id")],
    "low_stock_nudges": [IndexModel([("user_id", ASCENDING), ("product_id", ASCENDING), ("size", ASCENDING), ("week", ASCENDING)], unique=True, name="nudge")],
    "rate_hits": [IndexModel([("exp", ASCENDING)], expireAfterSeconds=0, name="exp_ttl")],
    "fit_share_hits": [IndexModel([("key", ASCENDING)], unique=True, name="key"), IndexModel([("at", ASCENDING)], expireAfterSeconds=172800, name="ttl")],
    "notifications": [IndexModel([("order_id", ASCENDING), ("kind", ASCENDING), ("channel", ASCENDING)], unique=True), IndexModel([("tid", ASCENDING)], name="tid", sparse=True)],
}


async def ensure_indexes():
    if "ttl" in await db.events.index_information():  # old short auto-expiry replaced by 13-month retention below
        await db.events.drop_index("ttl")
    if "at" in await db.events.index_information() and "expireAfterSeconds" not in (await db.events.index_information())["at"]:
        await db.command({"collMod": "events", "index": {"name": "at", "expireAfterSeconds": EVENTS_RETENTION}})
    for coll, models in INDEXES.items():
        for m in models:
            try:
                await db[coll].create_indexes([m])
            except Exception as exc:
                log.error("index %s: %s", coll, exc)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
