"""v5: sweatpants, refreshed categories, Full Fit outfits, 'Tension-free exchange' copy, look bundle setting.
Idempotent: only adds what's missing and only rewrites text that still matches the old default."""
from .db import db, now_iso
from .seed import SIZES, TEST_BATCH

SWEATS_COPY = "Heavy brushed fleece, relaxed baggy fit that stacks over sneakers. Deep pockets, drawcord waist, cuffs that stay put. Pre-washed, so no shrinking."
SWEATPANTS = [
    ("cloud-fleece-sweatpants", "Cloud Fleece Sweatpants", 1499, ["huhuhu-originals", "aesthetic"], "peeking-hoodie-guy-hoodie", {"name": "Jet Black", "hex": "#111111"},
     "The base layer of every fit. Plain, heavy, baggy, and it goes with literally every hoodie you own.", "ESSENTIAL"),
    ("mascot-peek-sweatpants", "Mascot Peek Sweatpants", 1599, ["mascot-series", "huhuhu-originals"], "horn-ok-please-hoodie", {"name": "Jet Black", "hex": "#111111"},
     "Tiny HuHuHu guy peeking from the thigh pocket. Pair it with the Peeking Hoodie for the full character arc.", "NEW"),
    ("acid-wash-baggy-sweatpants", "Acid Wash Baggy Sweatpants", 1699, ["aesthetic"], "new-delhi-2099-hoodie", {"name": "Washed Grey", "hex": "#5B5B5B"},
     "Vintage acid wash, wide leg, zero effort. Looks like you thrifted it in Tokyo. You didn't.", "LIMITED"),
    ("code-mode-joggers", "Code Mode Joggers", 1499, ["coding-capsule"], "github-graph-huhuhu-tee", {"name": "Jet Black", "hex": "#111111"},
     "Small `git push --force` print on the back pocket. Built for 14-hour coding sessions and 2am Maggi runs.", ""),
]
# slug: (new title, old default title)
RETITLE = {"hinglish-humour": ("Memes", "Hinglish & Internet Humour"), "coding-capsule": ("Developer & AI", "Coding Capsule"),
           "couples": ("Couple Fits", "Couple Sets"), "anime-originals": ("Anime Originals", "Anime-Inspired Originals")}
ORDER = ["hinglish-humour", "aesthetic", "couples", "coding-capsule", "anime-originals", "huhuhu-originals", "mascot-series", "desi-retro"]
OUTFITS = [  # (slug, title, tagline, piece slugs)
    ("peeking-full-fit", "The Peeking Full Fit", "Mascot hoodie + mascot sweats. Main character, head to toe.", ["peeking-hoodie-guy-hoodie", "mascot-peek-sweatpants"]),
    ("delhi-2099-fit", "Delhi 2099 Fit", "Neon city hoodie on acid-wash baggies. Night-out ready.", ["new-delhi-2099-hoodie", "acid-wash-baggy-sweatpants"]),
    ("horn-ok-fit", "Horn OK Please Fit", "Truck-art hoodie + cloud fleece. Desi, but make it streetwear.", ["horn-ok-please-hoodie", "cloud-fleece-sweatpants"]),
    ("dev-mode-fit", "Dev Mode Fit", "Contribution-graph tee + code joggers. Deploy on Friday energy.", ["github-graph-huhuhu-tee", "code-mode-joggers"]),
    ("aura-tee-fit", "Aura Farming Tee Fit", "Off-white aura tee on acid-wash baggies. Clean, loud, easy.", ["aura-farming-dept-tee", "acid-wash-baggy-sweatpants"]),
]
TEXT_FIXES = [("Wrong size? Can I exchange or return?", "Size not right? Can I exchange?"),
              ("Yes. Free size exchange within 7 days of delivery, or a return for store credit or refund.", "Yes. Tension-free exchange within 7 days of delivery, or a return for store credit or refund."),
              ("Free size exchange", "Tension-free exchange"), ("Request a free exchange within 7 days", "Request an exchange within 7 days"),
              ("Returns & exchange", "Tension-free exchange & returns")]
OLD_NAV = ["Trending", "Meme Drops", "Hoodies", "T-Shirts", "New"]
NAV = [{"label": "Trending", "to": "/shop?tag=trending"}, {"label": "Build Your Fit", "to": "/fit-builder"}, {"label": "Hoodies", "to": "/shop?category=hoodies"},
       {"label": "T-Shirts", "to": "/shop?category=tees"}, {"label": "Sweatpants", "to": "/shop?category=sweatpants"}, {"label": "Memes", "to": "/collections/hinglish-humour"}]


def _fix(v):
    if isinstance(v, str):
        for a, b in TEXT_FIXES:
            v = v.replace(a, b)
        return v
    if isinstance(v, list):
        return [_fix(x) for x in v]
    if isinstance(v, dict):
        return {k: _fix(x) for k, x in v.items()}
    return v


async def migrate_v5():
    for slug, name, price, colls, img_from, color, story, badge in SWEATPANTS:
        src = await db.products.find_one({"slug": img_from}, {"_id": 0, "images": 1, "boys": 1, "girls": 1}) or {}
        doc = {"id": f"sweat-{slug}", "slug": slug, "name": name, "category": "sweatpants", "collections": colls, "price": price, "mrp": price,
               "images": src.get("images", []), "boys": src.get("boys", []), "girls": src.get("girls", []), "video": "",
               "colors": [{**color, "image": ""}], "sizes": SIZES, "stock": {f"{color['name']}|{s}": TEST_BATCH[i] for i, s in enumerate(SIZES)},
               "tags": ["new", "launch"], "badge": badge, "rating": 0, "reviews_count": 0, "sold": 0, "story": story, "description": SWEATS_COPY,
               "active": True, "featured": True, "created_at": now_iso(), "updated_at": now_iso()}
        await db.products.update_one({"slug": slug}, {"$setOnInsert": doc}, upsert=True)
    aes = await db.products.find_one({"slug": "kaleshi-tee"}, {"images": 1}) or {}
    await db.collections.update_one({"slug": "aesthetic"}, {"$setOnInsert": {
        "slug": "aesthetic", "title": "Aesthetic", "image": (aes.get("images") or [""])[0], "featured": True, "active": True, "created_at": now_iso(),
        "story": "Washed tones, clean prints, baggy fits. For the Pinterest board that became a personality."}}, upsert=True)
    await db.products.update_many({"slug": {"$in": ["kaleshi-tee", "aura-farming-dept-tee", "beige-flag-tee"]}}, {"$addToSet": {"collections": "aesthetic"}})
    for slug, (new, old) in RETITLE.items():
        await db.collections.update_one({"slug": slug, "title": old}, {"$set": {"title": new}})
    for i, slug in enumerate(ORDER):
        await db.collections.update_one({"slug": slug}, {"$set": {"sort": i + 1}})
    ids = {p["slug"]: p["id"] async for p in db.products.find({}, {"slug": 1, "id": 1})}
    for i, (slug, title, tagline, pieces) in enumerate(OUTFITS):
        if all(p in ids for p in pieces):
            await db.outfits.update_one({"slug": slug}, {"$setOnInsert": {"id": f"fit-{slug}", "slug": slug, "title": title, "tagline": tagline,
                                        "products": [ids[p] for p in pieces], "active": True, "sort": i, "created_at": now_iso()}}, upsert=True)
    async for c in db.content.find({"key": {"$in": ["faqs", "policies"]}}, {"_id": 0}):
        await db.content.update_one({"key": c["key"]}, {"$set": {"items": _fix(c.get("items", []))}})
    site = await db.content.find_one({"key": "site"}, {"_id": 0, "nav": 1}) or {}
    if [n.get("label") for n in site.get("nav", [])] == OLD_NAV:
        await db.content.update_one({"key": "site"}, {"$set": {"nav": NAV}})
    await db.settings.update_one({"id": "store", "announcements": "WRONG SIZE? FREE EXCHANGE"}, {"$set": {"announcements.$": "TENSION-FREE EXCHANGE"}})
    await db.settings.update_one({"id": "store", "look_discount_percent": {"$exists": False}}, {"$set": {"look_discount_percent": 10}})
    await db.settings.update_one({"id": "store"}, {"$set": {"seed_version": 5}})
