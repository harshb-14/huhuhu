"""Admin-editable content (site text, socials, nav, FAQs, policies) and the blog."""
import re
import uuid
from datetime import datetime, timezone
from typing import Dict, List, Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, Field, ValidationError, field_validator

from ..auth import admin_only
from ..db import db, now_iso
from .. import content_seed as seed

router = APIRouter(prefix="/api")
SLUG = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
HTTPS = r"^(https://.+)?$"


class Link(BaseModel):
    label: str = Field(min_length=1, max_length=40)
    to: str = Field(pattern=r"^(/[^\s]*|https://[^\s]+)$", max_length=200)


class Socials(BaseModel):
    instagram: str = Field("", pattern=HTTPS, max_length=200)
    linkedin: str = Field("", pattern=HTTPS, max_length=200)


class Tile(BaseModel):
    title: str = Field(min_length=1, max_length=40)
    sub: str = Field("", max_length=80)
    to: str = Field(pattern=r"^/[^\s]*$", max_length=200)
    image: str = Field(pattern=r"^https://.+", max_length=500)


class SiteIn(BaseModel):
    tagline: str = Field(min_length=2, max_length=120)
    about: str = Field("", max_length=400)
    socials: Socials
    nav: List[Link] = Field(min_length=1, max_length=10)
    marquee: List[str] = Field([], max_length=20)
    support_hours: str = Field("", max_length=80)
    tiles: List[Tile] = Field([], max_length=6)


class QA(BaseModel):
    q: str = Field(min_length=3, max_length=200)
    a: str = Field(min_length=3, max_length=1500)


class FaqsIn(BaseModel):
    items: List[QA] = Field(max_length=40)


class Policy(BaseModel):
    slug: str = Field(pattern=SLUG, max_length=40)
    title: str = Field(min_length=2, max_length=80)
    items: List[QA] = Field(min_length=1, max_length=30)


class PoliciesIn(BaseModel):
    items: List[Policy] = Field(min_length=1, max_length=12)

    @field_validator("items")
    @classmethod
    def unique(cls, v):
        if len({p.slug for p in v}) != len(v):
            raise ValueError("Each policy needs its own link name")
        return v


class PostIn(BaseModel):
    title: str = Field(min_length=5, max_length=140)
    slug: str = Field(pattern=SLUG, max_length=90)
    excerpt: str = Field(min_length=10, max_length=300)
    cover: str = Field("", pattern=HTTPS, max_length=500)
    body: str = Field(min_length=50, max_length=40000)
    tags: List[str] = Field([], max_length=8)
    author: str = Field("HuHuHu Team", max_length=60)
    status: Literal["draft", "published"] = "draft"
    seo_title: str = Field("", max_length=70)
    seo_description: str = Field("", max_length=170)
    collection: str = Field("", pattern=r"^([a-z0-9]+(-[a-z0-9]+)*)?$", max_length=90)  # story (collection) slug this style guide belongs to
    products: List[str] = Field([], max_length=8)  # "Shop this outfit" product ids, in display order

    @field_validator("products", mode="before")
    @classmethod
    def _unique(cls, v):
        return list(dict.fromkeys(x.strip() for x in v if isinstance(x, str) and x.strip())) if isinstance(v, list) else v


# Starter-post picks, applied once to posts that have never had products set.
STARTER_LOOKS = {
    "oversized-tee-size-guide": {"category": "tees"},
    "why-thick-cotton-matters": {"category": "tees"},
    "style-graphic-hoodie-5-ways": {"category": "hoodies"},
    "couple-outfits-guide": {"collections": "couples"},
    "desi-meme-culture-tees": {"tags": "meme"},
    "gift-guide-under-1599": {"price": {"$lte": 1599}},
}
STARTER_STORY_GUIDES = {"couple-outfits-guide": "couples", "desi-meme-culture-tees": "memes"}
CARD_FIELDS = {"_id": 0}  # same shape as /api/products so the shared ProductCard works


async def shop_cards(ids: list) -> list:
    """Live products for a post, in the admin's order; hidden or deleted products drop out."""
    found = {p["id"]: p async for p in db.products.find({"id": {"$in": ids}, "active": {"$ne": False}}, CARD_FIELDS)}
    return [found[i] for i in ids if i in found]


SCHEMAS = {"site": SiteIn, "faqs": FaqsIn, "policies": PoliciesIn}
DEFAULTS = {"site": seed.SITE, "faqs": {"items": seed.FAQS}, "policies": {"items": seed.POLICIES}}


async def seed_content():
    """Inserts default content and starter posts once; never overwrites admin edits."""
    for key, val in DEFAULTS.items():
        await db.content.update_one({"key": key}, {"$setOnInsert": {"key": key, **val, "updated_at": now_iso()}}, upsert=True)
    await db.content.update_one({"key": "site", "tiles": {"$exists": False}}, {"$set": {"tiles": seed.SITE["tiles"]}})
    if not await db.posts.estimated_document_count():
        await _starter_posts()
    for slug, coll in STARTER_STORY_GUIDES.items():  # story <-> style guide pairing, only where the admin hasn't chosen one
        await db.posts.update_one({"slug": slug, "collection": {"$exists": False}}, {"$set": {"collection": coll}})
    for slug, q in STARTER_LOOKS.items():
        if await db.posts.find_one({"slug": slug, "products": {"$exists": False}}, {"_id": 1}):
            ids = [p["id"] async for p in db.products.find({**q, "active": {"$ne": False}}, {"id": 1}).sort("sold", -1).limit(4)]
            await db.posts.update_one({"slug": slug, "products": {"$exists": False}}, {"$set": {"products": ids}})


async def _starter_posts():
    covers = [p["images"][0] async for p in db.products.find({"active": {"$ne": False}, "images.0": {"$regex": "^https://"}}, {"images": 1}).limit(6)]
    for i, p in enumerate(seed.POSTS):
        at = now_iso()
        await db.posts.insert_one({"id": str(uuid.uuid4()), **p, "cover": covers[i % len(covers)] if covers else "", "author": "HuHuHu Team",
                                   "status": "published", "seo_title": "", "seo_description": "", "created_at": at, "updated_at": at, "published_at": at})


async def public_content() -> dict:
    docs = {d["key"]: d async for d in db.content.find({"key": {"$in": list(DEFAULTS)}}, {"_id": 0, "updated_at": 0})}
    out = {k: {kk: vv for kk, vv in docs.get(k, DEFAULTS[k]).items() if kk != "key"} for k in DEFAULTS}
    return {"site": out["site"], "faqs": out["faqs"]["items"], "policies": out["policies"]["items"]}


@router.get("/content")
async def get_content():
    return await public_content()


@router.put("/admin/content/{key}", dependencies=[Depends(admin_only)])
async def put_content(key: str, body: Dict):
    if key not in SCHEMAS:
        raise HTTPException(404, "Unknown content")
    try:
        val = SCHEMAS[key].model_validate(body).model_dump()
    except ValidationError as e:
        raise RequestValidationError(e.errors())
    await db.content.update_one({"key": key}, {"$set": {**val, "updated_at": now_iso()}}, upsert=True)
    return await public_content()


# ---- blog
PUBLIC = {"_id": 0}
CARD = {"_id": 0, "body": 0}


@router.get("/blog")
async def list_posts(tag: str = "", page: int = 1, limit: int = 12):
    q = {"status": "published"}
    if tag:
        q["tags"] = tag
    limit, page = max(1, min(limit, 30)), max(1, page)
    items = await db.posts.find(q, CARD).sort("published_at", -1).skip((page - 1) * limit).limit(limit).to_list(limit)
    return {"items": items, "total": await db.posts.count_documents(q), "tags": await db.posts.distinct("tags", {"status": "published"})}


@router.get("/blog/{slug}")
async def get_post(slug: str):
    p = await db.posts.find_one({"slug": slug, "status": "published"}, PUBLIC)
    if not p:
        raise HTTPException(404, "Post not found")
    related = await db.posts.find({"status": "published", "slug": {"$ne": slug}, "tags": {"$in": p.get("tags", [])}}, CARD).sort("published_at", -1).limit(3).to_list(3)
    story = await db.collections.find_one({"slug": p["collection"], "active": {"$ne": False}}, {"_id": 0, "slug": 1, "title": 1}) if p.get("collection") else None
    return {**p, "related": related, "shop": await shop_cards(p.get("products", [])), "story": story}


@router.get("/admin/posts", dependencies=[Depends(admin_only)])
async def admin_posts():
    return await db.posts.find({"status": {"$ne": "deleted"}}, CARD).sort("updated_at", -1).to_list(500)


@router.get("/admin/posts/{pid}", dependencies=[Depends(admin_only)])
async def admin_post(pid: str):
    p = await db.posts.find_one({"id": pid, "status": {"$ne": "deleted"}}, PUBLIC)
    if not p:
        raise HTTPException(404, "Not found")
    return p


async def _save(pid: str, body: PostIn) -> dict:
    clash = await db.posts.find_one({"slug": body.slug, "id": {"$ne": pid}, "status": {"$ne": "deleted"}}, {"_id": 1})
    if clash:
        raise HTTPException(409, "Another post already uses this link name")
    old = await db.posts.find_one({"id": pid}, {"_id": 0, "published_at": 1}) or {}
    d = {**body.model_dump(), "tags": [re.sub(r"\s+", " ", t.strip().lower()) for t in body.tags if t.strip()], "updated_at": now_iso()}
    if body.status == "published" and not old.get("published_at"):
        d["published_at"] = datetime.now(timezone.utc).isoformat()
    await db.posts.update_one({"id": pid}, {"$set": d, "$setOnInsert": {"id": pid, "created_at": now_iso()}}, upsert=True)
    return await db.posts.find_one({"id": pid}, PUBLIC)


@router.post("/admin/posts", dependencies=[Depends(admin_only)])
async def create_post(body: PostIn):
    return await _save(str(uuid.uuid4()), body)


@router.put("/admin/posts/{pid}", dependencies=[Depends(admin_only)])
async def update_post(pid: str, body: PostIn):
    if not await db.posts.find_one({"id": pid, "status": {"$ne": "deleted"}}, {"_id": 1}):
        raise HTTPException(404, "Not found")
    return await _save(pid, body)


@router.delete("/admin/posts/{pid}", dependencies=[Depends(admin_only)])
async def delete_post(pid: str):
    res = await db.posts.update_one({"id": pid, "status": {"$ne": "deleted"}}, [{"$set": {"status": "deleted", "deleted_at": now_iso(), "slug": {"$concat": ["$slug", "-deleted-", {"$substr": ["$id", 0, 8]}]}}}])
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}
