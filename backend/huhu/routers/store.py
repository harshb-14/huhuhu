from datetime import datetime, timedelta, timezone
import os
import re
import uuid
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from fastapi.responses import Response

from ..auth import current_member
from ..db import db, now_iso
from ..models import CouponCheck, ReviewIn, SubscribeIn, UnsubscribeIn
from ..seed import THEMES, DEFAULT_SETTINGS
from ..services import notify, payments, shiprocket
from .cms import public_content
from ..services import campaigns as cmp
from ..services.pricing import coupon_discount
from ..security import rate_limit

router = APIRouter(prefix="/api")
LIVE = {"active": {"$ne": False}}
SORTS = {"featured": [("sold", -1)], "new": [("created_at", -1)], "price_asc": [("price", 1)],
         "price_desc": [("price", -1)], "rating": [("rating", -1)]}


async def get_settings() -> dict:
    s = await db.settings.find_one({"id": "store"}, {"_id": 0}) or {}
    return {**DEFAULT_SETTINGS, **s}




@router.get("/")
async def root():
    return {"message": "HuHuHu API. Beyond trends."}


@router.get("/me")
async def me(member: dict = Depends(current_member)):
    return {"user_id": member["user_id"], "email": member.get("email"), "name": member.get("name"), "role": member["role"]}


@router.get("/config")
async def config():
    s = await get_settings()
    live, soon = await cmp.live_campaign(), await cmp.upcoming_campaign()
    if live:  # a live campaign takes over theme, banner copy and announcements automatically
        s = {**s, "theme": live["theme"], "hero_title": live["headline"] or s["hero_title"], "hero_subtitle": live["subheadline"] or s["hero_subtitle"],
             "hero_image": live["hero_image"] or s["hero_image"], "announcements": live["announcements"] or s["announcements"]}
    pick = lambda c: c and {k: c.get(k) for k in ("slug", "name", "headline", "starts_at", "ends_at", "discount_percent", "discount_categories", "theme")}
    return {"razorpay_enabled": payments.client() is not None, "razorpay_key_id": os.environ.get("RAZORPAY_KEY_ID", ""),
            "free_ship_at": s["free_ship_at"], "shipping_fee": s["shipping_fee"], "gift_wrap_price": s.get("gift_wrap_price", 49), "festive_wrap_price": s.get("festive_wrap_price", 79), "look_discount_percent": s.get("look_discount_percent", 0), "gtm_id": s.get("gtm_id", ""), "theme": {"key": s["theme"], **THEMES.get(s["theme"], THEMES["classic"])},
            "announcements": s["announcements"], "hero_title": s["hero_title"], "hero_subtitle": s["hero_subtitle"],
            "hero_image": s["hero_image"], "whatsapp_number": s["whatsapp_number"], "support_email": s["support_email"], "business": {k: s.get(k, "") for k in ("legal_name", "business_address", "gstin", "grievance_name", "grievance_email", "grievance_phone")},
            "combos": [c for c in s["combos"] if c.get("active")], "campaign": pick(live), "upcoming": pick(soon),
            "content": await public_content()}


@router.get("/collections")
async def list_collections():
    return await db.collections.find(LIVE, {"_id": 0}).sort("sort", 1).to_list(100)


@router.get("/collections/{slug}")
async def get_collection(slug: str):
    c = await db.collections.find_one({"slug": slug, **LIVE}, {"_id": 0}) or await db.collections.find_one({"old_slugs": slug, **LIVE}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Collection not found")
    guide = await db.posts.find_one({"collection": c["slug"], "status": "published"}, {"_id": 0, "slug": 1, "title": 1, "excerpt": 1}, sort=[("published_at", -1)])
    return {**c, "guide": guide}


@router.get("/products")
async def list_products(category: Optional[str] = None, collection: Optional[str] = None, tag: Optional[str] = None,
                        color: Optional[str] = None, size: Optional[str] = None, max_price: Optional[int] = None,
                        q: Optional[str] = Query(None, max_length=60), sort: str = "featured", limit: int = Query(60, le=200)):
    f = dict(LIVE)
    if category: f["category"] = category
    if collection: f["collections"] = collection
    if tag: f["tags"] = tag
    if color: f["colors.name"] = color
    if size: f["sizes"] = size
    if max_price: f["price"] = {"$lte": max_price}
    if q:
        term = q.strip().lower()
        term = term[:-1] if len(term) > 3 and term.endswith("s") else term  # "hoodies" finds "hoodie"
        rx = {"$regex": re.escape(term), "$options": "i"}
        f["$or"] = [{"name": rx}, {"category": rx}, {"tags": rx}, {"story": rx}]
    items = await db.products.find(f, {"_id": 0}).sort(SORTS.get(sort, SORTS["featured"])).limit(200 if q else limit).to_list(200 if q else limit)
    if q:  # best match first (name/category, then tags, then story); the chosen sort order breaks ties
        def score(p):
            return 3 if term in p.get("name", "").lower() or term in p.get("category", "").lower() else 2 if any(term in t.lower() for t in p.get("tags", [])) else 1
        items = sorted(items, key=lambda p: -score(p))[:limit]
    return items


@router.get("/products/{slug}")
async def get_product(slug: str):
    p = await db.products.find_one({"slug": slug, **LIVE}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    related = await db.products.find({"id": {"$ne": p["id"]}, **LIVE, "$or": [{"collections": {"$in": p.get("collections", [])}}, {"category": p["category"]}]},
                                     {"_id": 0}).sort("sold", -1).limit(8).to_list(8)
    # real shopper reviews only (never samples), for the review rich result in Google
    reviews = await db.reviews.find({"product_id": p["id"], "user_id": {"$ne": "seed"}}, {"_id": 0, "name": 1, "rating": 1, "text": 1, "created_at": 1}).sort("created_at", -1).limit(5).to_list(5)
    return {"product": p, "related": related, "reviews_ld": reviews}


async def refresh_rating(product_id: str):
    """Ratings come only from real shopper reviews (sample reviews never count)."""
    r = await db.reviews.aggregate([{"$match": {"product_id": product_id, "user_id": {"$ne": "seed"}}},
                                    {"$group": {"_id": None, "avg": {"$avg": "$rating"}, "n": {"$sum": 1}}}]).to_list(1)
    await db.products.update_one({"id": product_id}, {"$set": {"rating": round(r[0]["avg"], 1) if r else 0, "reviews_count": r[0]["n"] if r else 0}})


@router.get("/products/{product_id}/reviews")
async def list_reviews(product_id: str):
    return await db.reviews.find({"product_id": product_id, "user_id": {"$ne": "seed"}}, {"_id": 0, "user_id": 0}).sort("created_at", -1).limit(50).to_list(50)


@router.post("/products/{product_id}/reviews", dependencies=[Depends(rate_limit("review", 5, 3600))])
async def add_review(product_id: str, body: ReviewIn, member: dict = Depends(current_member)):
    p = await db.products.find_one({"id": product_id, **LIVE}, {"_id": 0, "rating": 1, "reviews_count": 1})
    if not p:
        raise HTTPException(404, "Product not found")
    if await db.reviews.find_one({"product_id": product_id, "user_id": member["user_id"]}):
        raise HTTPException(409, "You already reviewed this one")
    bought = await db.orders.find_one({"user_id": member["user_id"], "items.product_id": product_id, "status": {"$nin": ["pending", "cancelled"]}})
    doc = {"id": str(uuid.uuid4()), "product_id": product_id, "user_id": member["user_id"], "name": member.get("name") or "HuHu fam",
           "rating": body.rating, "text": body.text, "verified": bool(bought), "created_at": now_iso()}
    await db.reviews.insert_one(dict(doc))
    await refresh_rating(product_id)
    doc.pop("user_id")
    return doc


@router.post("/coupons/validate")
async def validate_coupon(body: CouponCheck):
    c = await db.coupons.find_one({"code": body.code.strip().upper()}, {"_id": 0})
    if not c or not c.get("active"):
        raise HTTPException(404, "That code doesn't exist")
    if body.subtotal < c.get("min_subtotal", 0):
        raise HTTPException(400, f"Add ₹{c['min_subtotal'] - body.subtotal} more to unlock {c['code']}")
    return {"code": c["code"], "discount": coupon_discount(c, body.subtotal), "description": c.get("description", "")}


@router.get("/coupons/public")
async def public_coupons():
    return await db.coupons.find({"active": True, "public": {"$ne": False}}, {"_id": 0}).to_list(20)


@router.get("/track", dependencies=[Depends(rate_limit("track", 20, 600))])
async def track_order(order_number: str = Query(max_length=20), phone: str = Query(pattern=r"^\d{10}$")):
    o = await db.orders.find_one({"order_number": order_number.strip().upper(), "address.phone": phone, "status": {"$ne": "pending"}}, {"_id": 0})
    if not o:
        raise HTTPException(404, "No order found with that number and phone")
    events = []
    if o.get("awb") and shiprocket.enabled():
        try:
            events = await shiprocket.track(o["awb"])
        except HTTPException:
            events = []
    return {"order_number": o["order_number"], "status": o["status"], "created_at": o["created_at"], "awb": o.get("awb"),
            "courier": o.get("courier"), "tracking_link": o.get("tracking_link"), "items": [{"name": i["name"], "image": i["image"], "qty": i["qty"]} for i in o["items"]], "events": events}


@router.get("/sitemap.xml")
async def sitemap(request: Request):
    site = os.environ.get("SITE_URL", "").rstrip("/")
    day = lambda v: str(v or "")[:10]  # noqa: E731
    urls = [(u, "", "daily" if u == "/" else "weekly", "1.0" if u == "/" else "0.8") for u in ("/", "/shop", "/collections", "/fit-builder")]
    urls += [(u, "", "monthly", "0.5") for u in ("/about", "/support", "/track", "/blog")]
    urls += [(f"/collections/{c['slug']}", day(c.get("updated_at")), "weekly", "0.8") async for c in db.collections.find(LIVE, {"slug": 1, "updated_at": 1})]
    urls += [(f"/product/{p['slug']}", day(p.get("updated_at") or p.get("created_at")), "weekly", "0.9") async for p in db.products.find(LIVE, {"slug": 1, "updated_at": 1, "created_at": 1}).limit(5000)]
    urls += [(f"/blog/{p['slug']}", day(p.get("updated_at") or p.get("published_at")), "monthly", "0.6") async for p in db.posts.find({"status": "published"}, {"slug": 1, "updated_at": 1, "published_at": 1}).limit(5000)]
    urls += [(f"/policies/{p['slug']}", "", "yearly", "0.3") for p in (await public_content())["policies"]]
    urls += [(f"/drops/{c['slug']}", "", "daily", "0.7") async for c in db.campaigns.find({"active": {"$ne": False}, "ends_at": {"$gt": now_iso()},
                                                                                       "starts_at": {"$lt": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()}}, {"slug": 1})]
    body = "".join(f"<url><loc>{site}{u}</loc>{f'<lastmod>{m}</lastmod>' if m else ''}<changefreq>{f}</changefreq><priority>{pr}</priority></url>" for u, m, f, pr in urls)
    return Response(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{body}</urlset>', media_type="application/xml")


@router.get("/robots.txt")
async def robots():
    site = os.environ.get("SITE_URL", "").rstrip("/")
    body = ("User-agent: *\nAllow: /\n" + "".join(f"Disallow: {p}\n" for p in ("/admin", "/checkout", "/account", "/order/", "/wishlist", "/unsubscribe", "/sign-in", "/sign-up")))
    return Response(body + (f"Sitemap: {site}/sitemap.xml\n" if site else ""), media_type="text/plain")


@router.get("/llms.txt")
async def llms():
    """Plain-text brief for AI answer engines, built from live content."""
    site = os.environ.get("SITE_URL", "").rstrip("/")
    c = await public_content()
    s = await get_settings()
    cols = [f"- [{x['title']}]({site}/collections/{x['slug']}): {x.get('story', '')[:140]}" async for x in db.collections.find(LIVE, {"title": 1, "slug": 1, "story": 1})]
    posts = [f"- [{p['title']}]({site}/blog/{p['slug']}): {p['excerpt']}" async for p in db.posts.find({"status": "published"}, {"title": 1, "slug": 1, "excerpt": 1}).sort("published_at", -1).limit(20)]
    faqs = [f"- Q: {f['q']}\n  A: {f['a']}" for f in c["faqs"]]
    lines = ["# HuHuHu", f"> {c['site']['tagline']} {c['site']['about']}", "",
             f"Indian streetwear store shipping across India. Prices in INR incl. GST. Free shipping above Rs.{s['free_ship_at']}. Prepaid only (UPI, cards, netbanking via Razorpay).", "",
             "## Shop", f"- [All products]({site}/shop)", *cols, "", "## Guides", *posts, "", "## FAQ", *faqs, "",
             "## Policies", *[f"- [{p['title']}]({site}/policies/{p['slug']})" for p in c["policies"]]]
    return Response("\n".join(lines) + "\n", media_type="text/plain")


@router.post("/subscribe", dependencies=[Depends(rate_limit("subscribe", 5, 3600))])
async def subscribe(body: SubscribeIn, tasks: BackgroundTasks):
    sub = await notify.subscribe(body.email, body.source)
    if sub.get("_new"):
        tasks.add_task(notify.welcome_sub_email, sub)
    return {"code": notify.WELCOME_CODE}


@router.post("/unsubscribe", dependencies=[Depends(rate_limit("unsubscribe", 20, 3600))])
async def unsubscribe(body: UnsubscribeIn):
    res = await db.subscribers.update_one({"token": body.token}, {"$set": {"consent": False, "unsubscribed_at": now_iso()}})
    if res.matched_count == 0:
        raise HTTPException(404, "This unsubscribe link isn't valid any more")
    return {"ok": True}
