import asyncio
import os
import uuid
from contextlib import suppress
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.gzip import GZipMiddleware
from starlette.middleware.cors import CORSMiddleware

try:
    from backend.clerk_auth import clerk_router
except ModuleNotFoundError:
    from clerk_auth import clerk_router
from huhu.auth import RETIRED_ROLES
from huhu.db import client, db, ensure_indexes
from huhu.seed_v5 import migrate_v5
from huhu.seed_v6 import migrate_v6
from huhu.seed_v7 import migrate_v7
from huhu.seed_v8 import migrate_slugs, migrate_v8
from huhu.routers import instagram, outfits
from huhu.routers import admin, admin_emails, admin_growth, admin_insights, carts, cms, admin_manage, engage, growth, orders, store, tickets
from huhu.security import SecurityHeaders
from huhu.seed import (COLLECTIONS, COUPONS, DEFAULT_SETTINGS, EASY_COPY, ORIGINALS, ORIGINALS_SLUGS, PRICE_FIX, PRODUCTS,
                       RETIRED_COUPONS, SEED_VERSION, UGC_SAMPLES)
from huhu.media_seed import MEDIA, PEEKING_FLAT
from huhu.services.campaigns import templates

app = FastAPI(title="HuHuHu API", docs_url="/api/docs" if os.environ.get("ENABLE_DOCS") else None, openapi_url="/api/openapi.json" if os.environ.get("ENABLE_DOCS") else None, redoc_url=None)
for r in (store.router, orders.router, carts.router, engage.router, growth.router, admin_manage.router, admin.router, admin_growth.router, admin_insights.router, admin_emails.router, cms.router, outfits.router, tickets.router, instagram.router, clerk_router):
    app.include_router(r)

app.add_middleware(SecurityHeaders)
app.add_middleware(GZipMiddleware, minimum_size=800)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=[o.strip() for o in os.environ["CORS_ORIGINS"].split(",") if o.strip()],
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type"])


async def seed():
    s = await db.settings.find_one({"id": "store"}) or {}
    if s.get("seed_version", 0) < 3:
        await migrate_catalogue()
    if s.get("seed_version", 0) < SEED_VERSION:
        await migrate_v4()
    if s.get("seed_version", 0) < 5:
        await migrate_v5()
    if s.get("seed_version", 0) < 6:
        await migrate_v6()
    if s.get("seed_version", 0) < 7:
        await migrate_v7()
    if s.get("seed_version", 0) < 8:
        await migrate_v8()
    gone = {t["key"] async for t in db.tombstones.find({"kind": "coupon"}, {"key": 1})}  # coupons an admin deleted on purpose stay deleted
    for c in COUPONS:
        if c["code"] not in gone:
            await db.coupons.update_one({"code": c["code"]}, {"$setOnInsert": c}, upsert=True)
    await seed_growth()


async def migrate_v4():
    """On-model photos (2 boys + 2 girls), plain-language copy, margin-safe prices and the HuHuHu Originals shelf."""
    for slug, (boys, girls) in MEDIA.items():
        p = await db.products.find_one({"slug": slug}, {"category": 1, "collections": 1})
        if not p:
            continue
        upd = {"boys": boys, "girls": girls, "description": EASY_COPY[p["category"]]}
        if slug in PRICE_FIX:
            upd.update(price=PRICE_FIX[slug], mrp=PRICE_FIX[slug])
        if slug == "peeking-hoodie-guy-hoodie":
            upd["images"] = [PEEKING_FLAT]
        if slug in ORIGINALS_SLUGS:
            upd["collections"] = list(dict.fromkeys([ORIGINALS["slug"], *p.get("collections", [])]))
        await db.products.update_one({"slug": slug}, {"$set": upd})
    await db.collections.update_one({"slug": ORIGINALS["slug"]}, {"$setOnInsert": {**ORIGINALS, "image": PEEKING_FLAT}}, upsert=True)
    await db.coupons.update_many({"code": {"$in": RETIRED_COUPONS}}, {"$set": {"active": False}})
    await db.settings.update_one({"id": "store"}, {"$set": {"combos": DEFAULT_SETTINGS["combos"], "announcements": DEFAULT_SETTINGS["announcements"], "seed_version": SEED_VERSION}})


async def migrate_catalogue():
    """Swap in the current launch catalogue: older products/collections/coupons are archived, never deleted."""
    slugs = [p["slug"] for p in PRODUCTS]
    await db.products.update_many({"slug": {"$nin": slugs}}, {"$set": {"active": False}})
    for i, p in enumerate(PRODUCTS):
        doc = {**p, "id": str(uuid.uuid4()), "active": True, "created_at": datetime.fromtimestamp(1796000000 + i * 3600, timezone.utc).isoformat()}
        await db.products.update_one({"slug": p["slug"]}, {"$setOnInsert": doc}, upsert=True)
    await db.collections.update_many({"slug": {"$nin": [c["slug"] for c in COLLECTIONS]}}, {"$set": {"active": False}})
    for c in COLLECTIONS:
        await db.collections.update_one({"slug": c["slug"]}, {"$setOnInsert": {**c, "active": True}}, upsert=True)
    await db.coupons.update_many({"code": {"$in": RETIRED_COUPONS}}, {"$set": {"active": False}})
    await db.ugc.update_many({"handle": "@huhuhu.official"}, {"$set": {"active": False}})
    tees = [p["slug"] for p in PRODUCTS if p["category"] == "tees" and "couple" not in p["tags"]][:4]
    hoodies = [p["slug"] for p in PRODUCTS if p["category"] == "hoodies"]
    couples = [p["slug"] for p in PRODUCTS if "couple" in p["tags"]]
    async for c in db.campaigns.find({}, {"slug": 1, "template": 1, "discount_categories": 1}):
        feat = couples + tees[:2] if c.get("template") == "valentine-week" else (tees if "tees" in c.get("discount_categories", []) else []) + (hoodies if "hoodies" in c.get("discount_categories", []) else [])
        await db.campaigns.update_one({"slug": c["slug"]}, {"$set": {"featured_slugs": feat}})
    keep = {k: DEFAULT_SETTINGS[k] for k in ("combos", "announcements", "hero_image", "gift_wrap_price")}
    await db.settings.update_one({"id": "store"}, {"$setOnInsert": {k: v for k, v in DEFAULT_SETTINGS.items() if k not in keep},
                                                   "$set": {**keep, "seed_version": 3}}, upsert=True)


async def seed_growth():
    """Starter festival calendar and sample Instagram posts; admins edit or archive them."""
    flag = (await db.settings.find_one({"id": "store"}, {"growth_seeded": 1})) or {}
    if flag.get("growth_seeded"):
        return  # an admin may delete the starter campaigns and sample posts for good
    await db.settings.update_one({"id": "store"}, {"$set": {"growth_seeded": True}}, upsert=True)
    if not await db.campaigns.count_documents({}):
        best = {}
        for cat in ("tees", "hoodies"):
            best[cat] = [p["slug"] async for p in db.products.find({"category": cat, "active": {"$ne": False}}, {"slug": 1}).sort("sold", -1).limit(4)]
        for t in templates():
            if t.pop("date_needs_check"):
                continue
            await db.campaigns.insert_one({**t, "featured_slugs": [x for c in t["discount_categories"] for x in best[c]], "hero_image": "",
                                           "id": str(uuid.uuid4()), "created_at": datetime.now(timezone.utc).isoformat()})
    if not await db.ugc.count_documents({"active": True}):
        for i, (pic, slug) in enumerate(UGC_SAMPLES):
            await db.ugc.insert_one({"id": str(uuid.uuid4()), "image": pic, "post_url": "", "handle": "@huhuhu.official", "caption": "Sample post: replace with real customer posts in Admin → Instagram feed",
                                     "product_slugs": [slug], "sort": i, "active": True, "created_at": datetime.now(timezone.utc).isoformat()})


@app.on_event("startup")
async def startup():
    for old, new in RETIRED_ROLES.items():
        await db.users.update_many({"role": old}, {"$set": {"role": new}})
    owners = [e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()]
    if owners:  # the store owner(s) from ADMIN_EMAIL always hold the owner role
        await db.users.update_many({"email": {"$in": owners}, "role": "admin"}, {"$set": {"role": "owner"}})
    await seed()
    await cms.seed_content()
    await migrate_slugs()
    app.state.index_task = asyncio.create_task(ensure_indexes())


@app.on_event("shutdown")
async def shutdown():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
