"""v8: support tickets go live: cancellation + grievance policies, contact policy points to tickets, and the Travel story."""
import uuid

from .db import db, now_iso
from .seed_images import BASE as IMG

CANCEL = {"slug": "cancellation", "title": "Cancellation & refunds", "items": [
    {"q": "Can I cancel my order?", "a": "Yes, until it is dispatched. Raise a ticket (category: Order) with your order number and we cancel it. Once it has shipped it can't be cancelled, but our Tension-free exchange works after delivery."},
    {"q": "When do I get my money back?", "a": "Refunds for cancelled orders go back to the original payment method. Banks and UPI apps usually show it within 5 to 7 working days after we confirm the cancellation."},
    {"q": "What if my order arrives damaged or wrong?", "a": "Raise a ticket within 48 hours of delivery with photos of the piece and the packaging. We replace it or refund it, your choice, at no cost to you."},
    {"q": "Festival and combo offers", "a": "If you cancel part of a combo or a Full Fit, the remaining pieces are re-priced without that offer and the difference is adjusted in your refund."},
]}
GRIEVANCE = {"slug": "grievance", "title": "Grievance redressal", "items": [
    {"q": "How do I raise a concern?", "a": "Use Raise a ticket in the footer, or email our Grievance Officer (details below). You get a ticket number and email updates on every step."},
    {"q": "How fast do you resolve it?", "a": "We acknowledge every ticket instantly and resolve concerns within 48 hours. In line with the Consumer Protection (E-Commerce) Rules, 2020, every complaint is acknowledged within 48 hours and resolved within one month at the latest."},
    {"q": "Not happy with the resolution?", "a": "Reply on your ticket and it is escalated to our Grievance Officer. You can also reach the National Consumer Helpline on 1915 or at consumerhelpline.gov.in."},
]}
CONTACT_ITEMS = [
    {"q": "Fastest way to reach us", "a": "Raise a ticket from the footer (Help > Raise a ticket). Every concern is resolved within 48 hours and you can check its status anytime with your ticket number."},
    {"q": "Email", "a": "Write to our support email shown below. Replies come from our team, not a bot."},
    {"q": "Grievance Officer", "a": "Seller and Grievance Officer details are listed below, as required by the Consumer Protection (E-Commerce) Rules, 2020."},
]

TRAVEL = {"slug": "travel", "title": "Travel", "active": True, "featured": True, "sort": 8, "image": IMG + "9aef8e926e45995de126f1b3f8273f5c1e1d1f654da3b6c1c977daaeec53bcb9.jpeg",
          "story": "Hello in the language of the place you love. Tees and hoodies that carry a word from home or from the trip you can't stop talking about."}


SIZES = ["S", "M", "L", "XL", "XXL"]
TRAVEL_PRODUCTS = [
    ("vanakkam-chennai-tee", "Vanakkam Chennai Tee", "tees", "Off White", "#F2EFE6", 849, "9aef8e926e45995de126f1b3f8273f5c1e1d1f654da3b6c1c977daaeec53bcb9",
     "வணக்கம். Filter coffee mornings, auto rides to the beach and a city that says hello like it means it."),
    ("sat-sri-akal-punjab-hoodie", "Sat Sri Akal Punjab Hoodie", "hoodies", "Jet Black", "#111111", 1799, "890b7f213ffc4d9a9a858ac5b86cd293fd9216a54903f00e65108dafae61255d",
     "ਸਤ ਸ੍ਰੀ ਅਕਾਲ. For every Punjab da puttar, wherever the road takes them. Big heart, bigger greetings."),
    ("tokyo-calling-tee", "Tokyo Calling Tee", "tees", "Washed Black", "#1F1F1F", 849, "e7145bc96aadf894be2d8508089e010ad38e94d450c3d610ba7f8cadb6673666",
     "東京. The trip on every vision board: neon nights, ramen at 2am and that first look at Fuji."),
    ("kolkata-city-of-joy-hoodie", "Kolkata City of Joy Hoodie", "hoodies", "Cream", "#EFE8D8", 1799, "85c47272b83e33a88f32ba60a64f9bec154592afb9679b4df9f9cbbbb9881e9a",
     "কলকাতা. Yellow taxis, Howrah at sunset and adda that never ends. The City of Joy, worn loud."),
]


async def migrate_v8():
    doc = await db.content.find_one({"key": "policies"}, {"_id": 0})
    if doc:
        items = doc["items"]
        untouched = str(doc.get("updated_at", "")).startswith("2026-12-01")
        if untouched:
            items = [{**p, "items": CONTACT_ITEMS} if p["slug"] == "contact" else p for p in items]
        slugs = [p["slug"] for p in items]
        if "cancellation" not in slugs:
            at = slugs.index("returns") + 1 if "returns" in slugs else len(items)
            items.insert(at, CANCEL)
        if "grievance" not in [p["slug"] for p in items]:
            items.append(GRIEVANCE)
        await db.content.update_one({"key": "policies"}, {"$set": {"items": items}})
    await db.collections.update_one({"slug": "travel"}, {"$setOnInsert": TRAVEL}, upsert=True)
    for slug, name, cat, color, hexv, price, img, story in TRAVEL_PRODUCTS:
        if await db.products.find_one({"slug": slug}, {"_id": 1}):
            continue
        await db.products.insert_one({"id": str(uuid.uuid4()), "slug": slug, "name": name, "category": cat, "collections": ["travel"], "active": True,
                                      "colors": [{"name": color, "hex": hexv, "image": ""}], "images": [IMG + img + ".jpeg"], "boys": [], "girls": [],
                                      "price": price, "mrp": price, "sizes": SIZES, "stock": {f"{color}|{z}": 40 // len(SIZES) for z in SIZES},
                                      "story": story, "description": f"{story} Heavyweight cotton, oversized fit, screen-printed in India.",
                                      "tags": ["new", "travel"], "badge": "TRAVEL", "rating": 0, "reviews_count": 0, "sold": 0, "created_at": now_iso()})
    await db.settings.update_one({"id": "store"}, {"$set": {"seed_version": 8}})


SLUG_RENAMES = {"hinglish-humour": "memes", "coding-capsule": "developer-ai"}  # clean URLs that match the story names


async def migrate_slugs():
    """Idempotent: renames story slugs everywhere they're referenced and keeps the old slug for redirects."""
    import json
    for old, new in SLUG_RENAMES.items():
        if not await db.collections.find_one({"slug": old}):
            continue
        for coll in ("collections", "products", "content", "posts", "settings", "campaigns", "outfits"):
            async for d in db[coll].find({}):
                raw = json.dumps({k: v for k, v in d.items() if k != "_id"}, default=str)
                if f'"{old}"' not in raw and f"/collections/{old}" not in raw:
                    continue
                fixed = json.loads(raw.replace(f'"{old}"', f'"{new}"').replace(f"/collections/{old}", f"/collections/{new}"))
                await db[coll].replace_one({"_id": d["_id"]}, fixed)
        await db.collections.update_one({"slug": new}, {"$addToSet": {"old_slugs": old}})
