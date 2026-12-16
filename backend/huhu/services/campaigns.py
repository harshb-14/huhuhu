"""Festival campaigns: auto-scheduled theme + sale windows, ready-made templates and sell-out insights."""
from datetime import date, datetime, time, timedelta, timezone
from typing import Optional

from ..db import db

IST = timezone(timedelta(hours=5, minutes=30))
PUBLIC = {"_id": 0}
VALENTINE = [("rose-day", "Rose Day", 7), ("propose-day", "Propose Day", 8), ("chocolate-day", "Chocolate Day", 9), ("teddy-day", "Teddy Day", 10),
             ("promise-day", "Promise Day", 11), ("hug-day", "Hug Day", 12), ("kiss-day", "Kiss Day", 13), ("valentines-day", "Valentine's Day", 14)]
# Lunar festivals move every year: these are the next known dates, editable in admin before publishing.
MOVABLE = {"holi": date(2027, 3, 22), "eid": date(2027, 3, 10), "navratri": date(2027, 9, 30), "diwali": date(2027, 10, 29)}


def _iso(d: date, hh: int = 0, mm: int = 0) -> str:
    return datetime.combine(d, time(hh, mm), IST).isoformat()


def _next(month: int, day: int, today: date) -> date:
    d = date(today.year, month, day)
    return d if d >= today else date(today.year + 1, month, day)


def _black_friday(today: date) -> date:
    for y in (today.year, today.year + 1):
        nov1 = date(y, 11, 1)
        thanksgiving = nov1 + timedelta(days=(3 - nov1.weekday()) % 7 + 21)
        bf = thanksgiving + timedelta(days=1)
        if bf + timedelta(days=3) >= today:
            return bf
    return bf


def _tpl(key, name, theme, start: date, days: int, pct: int, headline: str, sub: str, cats=("tees", "hoodies"), check=False):
    return {"template": key, "name": name, "slug": f"{key}-{start.year}", "theme": theme, "starts_at": _iso(start), "ends_at": _iso(start + timedelta(days=days), 0, 0),
            "headline": headline, "subheadline": sub, "discount_percent": pct, "discount_categories": list(cats),
            "announcements": [f"{name.upper()}: EXTRA {pct}% OFF, AUTO-APPLIED", "FREE SHIPPING ABOVE ₹999"] if pct else [f"{name.upper()} DROP IS LIVE"],
            "early_access": True, "active": True, "date_needs_check": check}


def templates(now: Optional[datetime] = None) -> list:
    today = (now or datetime.now(IST)).astimezone(IST).date()
    bf = _black_friday(today)
    vy = _next(2, 7, today).year
    out = [
        _tpl("black-friday", "Black Friday", "black_friday", bf, 4, 30, "Black Friday. Loud prices.", "Biggest sale of the year, Friday to Cyber Monday."),
        _tpl("christmas", "Christmas Drop", "christmas", _next(12, 18, today), 9, 20, "Secret Santa, sorted.", "Gift-ready hoodies, tees & sweatpants. Delivered before the 25th."),
        _tpl("new-year", "New Year Drop", "new_year", _next(12, 28, today), 6, 15, "New year. Same chaos.", "Fresh drops to start the year as main character."),
        *[_tpl(f"valentine-{k}", f"{n}", "valentine", date(vy, 2, d), 1, 5 + i * 2, f"{n}.", "Couple fits & matching tees. New deal every day of Valentine's week.", ("tees",))
          for i, (k, n, d) in enumerate(VALENTINE)],
        _tpl("independence", "Azadi Drop", "independence", _next(8, 13, today), 4, 15, "Desi & proud.", "Independence Day drop. Made in India, worn loud."),
        *[_tpl(k, n, k, MOVABLE[k] - timedelta(days=b), b + 2, pct, h, sub, check=True)
          for k, n, b, pct, h, sub in [("holi", "Holi Drop", 3, 15, "Bura na mano, drop hai.", "Fits that look good with colour on them."),
                                       ("eid", "Eid Drop", 4, 10, "Eid fits, sorted.", "Clean, festive and comfy."),
                                       ("navratri", "Navratri Drop", 2, 10, "Nine nights. Nine fits.", "Garba-ready graphic tees."),
                                       ("diwali", "Diwali Drop", 10, 20, "Light up the feed.", "The festive drop of the year.")] if MOVABLE[k] >= today],
    ]
    return sorted(out, key=lambda t: t["starts_at"])


async def live_campaign() -> Optional[dict]:
    now = datetime.now(timezone.utc).astimezone(IST).isoformat()
    return await db.campaigns.find_one({"active": True, "starts_at": {"$lte": now}, "ends_at": {"$gt": now}}, PUBLIC, sort=[("starts_at", -1)])


async def upcoming_campaign(days: int = 45) -> Optional[dict]:
    now = datetime.now(timezone.utc).astimezone(IST)
    return await db.campaigns.find_one({"active": True, "starts_at": {"$gt": now.isoformat(), "$lte": (now + timedelta(days=days)).isoformat()}}, PUBLIC, sort=[("starts_at", 1)])


def status(c: dict) -> str:
    now = datetime.now(timezone.utc).astimezone(IST).isoformat()
    return "upcoming" if now < c["starts_at"] else "live" if now < c["ends_at"] else "ended"


def _utc(iso: str) -> str:
    return datetime.fromisoformat(iso).astimezone(timezone.utc).isoformat()


async def _sales(start: str, end: str) -> list:
    m = {"payment_status": "paid", "status": {"$ne": "cancelled"}, "created_at": {"$gte": _utc(start), "$lt": _utc(end)}}
    return await db.orders.aggregate([{"$match": m}, {"$unwind": "$items"},
                                      {"$group": {"_id": {"slug": "$items.slug", "category": "$items.category"}, "units": {"$sum": "$items.qty"},
                                                  "revenue": {"$sum": {"$multiply": ["$items.price", "$items.qty"]}}}}]).to_list(500)


async def meter(c: dict) -> dict:
    """Limited-stock meter for the drop: share of featured stock already claimed during the campaign."""
    slugs = c.get("featured_slugs") or []
    prods = await db.products.find({"slug": {"$in": slugs}, "active": {"$ne": False}}, {"_id": 0, "slug": 1, "stock": 1}).to_list(50) if slugs else []
    left = sum(sum(p["stock"].values()) for p in prods)
    sold = sum(r["units"] for r in await _sales(c["starts_at"], c["ends_at"]) if r["_id"]["slug"] in slugs) if status(c) != "upcoming" else 0
    total = left + sold
    return {"left": left, "claimed": sold, "pct": round(sold * 100 / total) if total else 0}


async def insights(c: dict) -> dict:
    """What sells in this campaign, and what will sell out first at the current pace."""
    rows = await _sales(c["starts_at"], c["ends_at"])
    by_cat: dict = {}
    for r in rows:
        k = r["_id"]["category"] or "other"
        by_cat.setdefault(k, {"category": k, "units": 0, "revenue": 0})
        by_cat[k]["units"] += r["units"]
        by_cat[k]["revenue"] += r["revenue"]
    start = datetime.fromisoformat(c["starts_at"])
    hours = max(1.0, (min(datetime.now(timezone.utc), datetime.fromisoformat(c["ends_at"])) - start).total_seconds() / 3600)
    stock = {p["slug"]: (p["name"], sum(p["stock"].values())) async for p in db.products.find({"active": {"$ne": False}}, {"_id": 0, "slug": 1, "name": 1, "stock": 1})}
    fast = []
    for r in rows:
        slug = r["_id"]["slug"]
        if slug in stock and r["units"]:
            rate = r["units"] / hours
            fast.append({"slug": slug, "name": stock[slug][0], "units": r["units"], "left": stock[slug][1], "per_hour": round(rate, 2),
                         "hours_to_sellout": round(stock[slug][1] / rate, 1)})
    return {"categories": sorted(by_cat.values(), key=lambda x: -x["units"]), "selling_fast": sorted(fast, key=lambda x: x["hours_to_sellout"])[:8],
            "signups": await db.early_access.count_documents({"campaign": c["slug"]}), "status": status(c)}


async def forecast(template_prefix: str) -> list:
    """Category demand from past campaigns of the same kind, else the last 30 days, to plan stock before the next one."""
    past = await db.campaigns.find({"template": {"$regex": f"^{template_prefix}"}}, PUBLIC).to_list(20)
    windows = [(p["starts_at"], p["ends_at"]) for p in past if status(p) == "ended"]
    if not windows:
        now = datetime.now(IST)
        windows = [((now - timedelta(days=30)).isoformat(), now.isoformat())]
    agg: dict = {}
    for s, e in windows:
        for r in await _sales(s, e):
            k = r["_id"]["category"] or "other"
            agg[k] = agg.get(k, 0) + r["units"]
    total = sum(agg.values()) or 1
    return [{"category": k, "units": v, "share": round(v * 100 / total)} for k, v in sorted(agg.items(), key=lambda x: -x[1])]
