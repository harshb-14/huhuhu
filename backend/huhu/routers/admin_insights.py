"""Admin: advanced sales insights, restock signals and plain-language nudges."""
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException

from ..auth import admin_only
from ..db import db, now_iso
from ..models import BatchIn
from ..services import payments
from ..services.campaigns import IST, upcoming_campaign
from .store import get_settings

router = APIRouter(prefix="/api/admin", dependencies=[Depends(admin_only)])
PLACED = {"status": {"$nin": ["pending", "cancelled"]}}
BATCH, WINDOW = 40, 14


def _pct(a, b) -> float:
    return round(a * 100 / b, 1) if b else 0.0


def _dt(v: str) -> datetime:
    d = datetime.fromisoformat(v)
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


ORDER_FIELDS = {"_id": 0, "total": 1, "user_id": 1, "email": 1, "created_at": 1, "coupon": 1, "discount": 1, "combo_discount": 1, "festival_discount": 1, "look_discount": 1, "gift_wrap": 1,
                "address.city": 1, "address.email": 1, "items.product_id": 1, "items.qty": 1, "items.price": 1, "items.size": 1}


async def _orders(start: datetime, end: datetime) -> list:
    return await db.orders.find({**PLACED, "created_at": {"$gte": start.isoformat(), "$lt": end.isoformat()}}, ORDER_FIELDS).to_list(10000)


async def _visitors(start: datetime, end: datetime) -> int:
    return len(await db.events.distinct("session", {"type": "page_view", "at": {"$gte": start, "$lt": end}}))


async def _kpis(orders: list, visitors: int, start: datetime) -> dict:
    rev, n = sum(o["total"] for o in orders), len(orders)
    buyers = {o["user_id"] for o in orders}
    before = set(await db.orders.distinct("user_id", {**PLACED, "user_id": {"$in": list(buyers)}, "created_at": {"$lt": start.isoformat()}}))
    per = Counter(o["user_id"] for o in orders)
    repeat = sum(1 for u in buyers if u in before or per[u] > 1)
    return {"revenue": rev, "orders": n, "aov": round(rev / n) if n else 0, "units": sum(i["qty"] for o in orders for i in o["items"]),
            "visitors": visitors, "conversion": _pct(n, visitors), "repeat_rate": _pct(repeat, len(buyers)),
            "discount_given": sum(o.get("discount", 0) + o.get("combo_discount", 0) + o.get("festival_discount", 0) + o.get("look_discount", 0) for o in orders)}


async def _breakdowns(orders: list, prods: dict, start: datetime, end: datetime) -> dict:
    cat, size, city, coupon, hours = Counter(), Counter(), Counter(), Counter(), Counter()
    daily = defaultdict(int)
    for o in orders:
        d = _dt(o["created_at"]).astimezone(IST)
        daily[d.strftime("%Y-%m-%d")] += o["total"]
        hours[d.hour] += 1
        city[(o.get("address") or {}).get("city", "").strip().title() or "Unknown"] += 1
        if o.get("coupon"):
            coupon[o["coupon"]] += 1
        for i in o["items"]:
            cat[(prods.get(i["product_id"]) or {}).get("category", "other")] += i["price"] * i["qty"]
            size[i["size"]] += i["qty"]
    m = {"type": "page_view", "at": {"$gte": start, "$lt": end}}
    visit_hours = {d["_id"]: d["n"] for d in await db.events.aggregate([{"$match": m}, {"$group": {"_id": {"$hour": {"date": "$at", "timezone": "Asia/Kolkata"}}, "n": {"$sum": 1}}}]).to_list(24)}
    src = await db.events.aggregate([{"$match": m}, {"$group": {"_id": {"$ifNull": ["$source", "direct"]}, "s": {"$addToSet": "$session"}}},
                                     {"$project": {"n": {"$size": "$s"}}}, {"$sort": {"n": -1}}, {"$limit": 8}]).to_list(8)
    dev = await db.events.aggregate([{"$match": m}, {"$group": {"_id": {"$ifNull": ["$device", "desktop"]}, "s": {"$addToSet": "$session"}}},
                                     {"$project": {"n": {"$size": "$s"}}}]).to_list(3)
    days = [(start.astimezone(IST) + timedelta(days=k)).strftime("%Y-%m-%d") for k in range((end - start).days)]
    return {"revenue_daily": [{"day": d, "revenue": daily.get(d, 0)} for d in days],
            "by_category": [{"name": k, "revenue": v} for k, v in cat.most_common()],
            "by_size": [{"name": k, "units": v} for k, v in size.most_common()],
            "by_city": [{"name": k, "orders": v} for k, v in city.most_common(8)],
            "coupons": [{"code": k, "orders": v} for k, v in coupon.most_common()],
            "hours": [{"hour": h, "visits": visit_hours.get(h, 0), "orders": hours.get(h, 0)} for h in range(24)],
            "sources": [{"name": s["_id"], "visitors": s["n"]} for s in src],
            "devices": [{"name": d["_id"], "visitors": d["n"]} for d in dev]}


async def _units_by_product(since: datetime) -> Counter:
    c = Counter()
    for o in await db.orders.find({**PLACED, "created_at": {"$gte": since.isoformat()}}, {"_id": 0, "items": 1, "created_at": 1}).to_list(20000):
        for i in o["items"]:
            c[(i["product_id"], o["created_at"])] += i["qty"]
    return c


def _days(n) -> str:
    n = max(1, round(n))
    return f"{n} day" if n == 1 else f"{n} days"


def _signal(batch_sold: int, early: int, batch: int, age: float, cover) -> tuple:
    if early >= batch / 2:
        return "restock", f"Sold {early} of {batch} within {_days(min(age, WINDOW))} of the batch starting. Reorder now."
    if cover is not None and cover < 7:
        return "restock", f"About {_days(cover)} of stock left at this pace."
    if age > WINDOW and batch_sold < batch / 4:
        return "slow", f"Only {batch_sold} of {batch} sold in {_days(age)}."
    return "ok", ""


async def _products(start: datetime, end: datetime) -> list:
    now = datetime.now(timezone.utc)
    prods = await db.products.find({"active": {"$ne": False}}, {"_id": 0, "id": 1, "name": 1, "slug": 1, "category": 1, "images": 1, "stock": 1,
                                                                  "price": 1, "created_at": 1, "batch_size": 1, "batch_started_at": 1, "reviews_count": 1}).to_list(500)
    m = {"at": {"$gte": start, "$lt": end}}
    ev = defaultdict(Counter)
    for d in await db.events.aggregate([{"$match": {**m, "type": {"$in": ["view_item", "add_to_cart"]}}},
                                        {"$group": {"_id": {"p": "$product_id", "t": "$type"}, "n": {"$sum": 1}}}]).to_list(2000):
        ev[d["_id"].get("p")][d["_id"]["t"]] = d["n"]
    oldest = min([_dt(p.get("batch_started_at") or p["created_at"]) for p in prods] + [start, now - timedelta(days=WINDOW)])
    sales = await _units_by_product(oldest)
    wait_n = {d["_id"]: d["n"] for d in await db.stock_alerts.aggregate([{"$match": {"notified_at": None}}, {"$group": {"_id": "$product_id", "n": {"$sum": 1}}}]).to_list(500)}
    out = []
    for p in prods:
        pid = p["id"]
        b_start = _dt(p.get("batch_started_at") or p["created_at"])
        units = lambda since, until=now: sum(q for (i, at), q in sales.items() if i == pid and since.isoformat() <= at < until.isoformat())
        period, batch_sold, last14 = units(start, end), units(b_start), units(now - timedelta(days=WINDOW))
        left = sum(p.get("stock", {}).values())
        pace = last14 / WINDOW
        cover = round(left / pace, 1) if pace else None
        batch = p.get("batch_size") or BATCH
        age = (now - b_start).total_seconds() / 86400
        early = units(b_start, min(now, b_start + timedelta(days=WINDOW)))
        sig, why = _signal(batch_sold, early, batch, age, cover)
        views, adds = ev[pid]["view_item"], ev[pid]["add_to_cart"]
        out.append({"id": pid, "name": p["name"], "slug": p["slug"], "image": (p.get("images") or [""])[0], "category": p["category"], "price": p["price"],
                    "views": views, "adds": adds, "add_rate": _pct(adds, views), "units": period, "revenue": period * p["price"],
                    "buy_rate": _pct(period, views), "stock_left": left, "sold_out": sorted(k for k, v in p.get("stock", {}).items() if v <= 0),
                    "days_cover": cover, "batch_size": batch, "batch_sold": batch_sold, "batch_age_days": round(age, 1),
                    "batch_started_at": b_start.isoformat(), "waiting": wait_n.get(pid, 0), "reviews": p.get("reviews_count", 0),
                    "signal": sig, "signal_reason": why})
    return sorted(out, key=lambda r: ({"restock": 0, "slow": 2}.get(r["signal"], 1), -r["units"], -r["views"]))


def _n(level, title, detail, label="", to=""):
    return {"level": level, "title": title, "detail": detail, "action": {"label": label, "to": to} if label else None}


async def _nudges(k: dict, prev: dict, prods: list, br: dict, funnel: dict, carts: dict, settings: dict) -> list:
    out = []
    if payments.client() is None:
        out.append(_n("urgent", "Payments are not switched on", "Shoppers can browse but can't pay. Add your Razorpay keys to start taking orders.", "Open setup guide", "/admin"))
    for p in prods:
        if p["signal"] == "restock":
            out.append(_n("urgent", f"Restock {p['name']}", p["signal_reason"], "See restock list", "#restock"))
        if p["waiting"]:
            out.append(_n("urgent", f"{p['waiting']} {'shopper is' if p['waiting'] == 1 else 'shoppers are'} waiting for {p['name']}", "They asked for an email when sold-out sizes return. Restock and they get notified automatically.", "Edit stock", "/admin/products"))
        elif p["sold_out"] and p["units"]:
            out.append(_n("opportunity", f"{p['name']} is selling but some sizes are gone", f"Sold out: {', '.join(s.replace('|', ' / ') for s in p['sold_out'][:4])}.", "Edit stock", "/admin/products"))
        if p["views"] >= 30 and p["add_rate"] < 4:
            out.append(_n("opportunity", f"{p['name']}: lots of looks, few adds", f"{p['views']} views but only {p['add_rate']}% added it. Try a stronger first photo, a combo tag or a sharper price.", "Edit product", "/admin/products"))
        if p["adds"] >= 10 and _pct(p["units"], p["adds"]) < 20:
            out.append(_n("opportunity", f"{p['name']} gets added, not bought", f"{p['adds']} adds, {p['units']} sold. Shoppers may be unsure of size or delivery; check the size chart and photos.", "Edit product", "/admin/products"))
        if p["signal"] == "slow":
            out.append(_n("tip", f"{p['name']} is moving slowly", p["signal_reason"] + " Put it in a combo, a reel or the next festival drop.", "Combo offers", "/admin/combos"))
        if p["units"] >= 3 and not p["reviews"]:
            out.append(_n("tip", f"Get reviews for {p['name']}", f"{p['units']} sold, 0 reviews. A WhatsApp nudge after delivery asking for a photo review builds trust.", "Orders", "/admin/orders"))
    if prev["revenue"] and k["revenue"] >= prev["revenue"] * 1.2:
        out.append(_n("win", "Sales are up", f"Revenue is {_pct(k['revenue'] - prev['revenue'], prev['revenue'])}% higher than the previous period. Keep posting what worked."))
    elif prev["revenue"] and k["revenue"] <= prev["revenue"] * 0.8:
        out.append(_n("urgent", "Sales dropped", f"Revenue is {_pct(prev['revenue'] - k['revenue'], prev['revenue'])}% lower than the previous period. Launch a combo or a small drop to restart momentum.", "Campaigns", "/admin/campaigns"))
    if carts["count"]:
        msg = "Shoppers who agreed to offers get an automatic reminder email with 10% off an hour after leaving."
        out.append(_n("opportunity", f"₹{carts['value']:,} waiting in {carts['count']} unfinished bags", msg, "Orders", "/admin/orders"))
    f = funnel
    if f.get("view_item", 0) >= 50 and _pct(f.get("add_to_cart", 0), f["view_item"]) < 5:
        out.append(_n("tip", "Product pages aren't converting", f"Only {_pct(f.get('add_to_cart', 0), f['view_item'])}% of product viewers add to bag. Show the 2-for offer and size help higher on the page."))
    if f.get("begin_checkout", 0) >= 5 and _pct(f.get("purchase", 0), f["begin_checkout"]) < 40:
        out.append(_n("urgent", "Shoppers leave at checkout", f"{f['begin_checkout']} reached checkout, {f.get('purchase', 0)} paid. Check payments work and shipping cost isn't a surprise."))
    ship = settings.get("free_ship_at", 999)
    if k["orders"] >= 3 and k["aov"] < ship * 1.15:
        out.append(_n("opportunity", "Orders sit right around free shipping", f"Average order is ₹{k['aov']:,}. Push 'any 2 tees' in the bag to lift it.", "Combo offers", "/admin/combos"))
    if k["orders"] >= 10 and k["repeat_rate"] < 10:
        out.append(_n("tip", "Few customers come back", f"Only {k['repeat_rate']}% bought again. Send a thank-you coupon with every delivery.", "Coupons", "/admin/coupons"))
    busy = max(br["hours"], key=lambda h: h["visits"])
    if busy["visits"] >= 10:
        out.append(_n("tip", f"Your crowd shows up around {busy['hour'] % 12 or 12} {'PM' if busy['hour'] >= 12 else 'AM'}", "Post reels and open drops about 30 minutes before this time."))
    if br["sources"] and br["sources"][0]["visitors"] >= 10:
        out.append(_n("tip", f"Most visitors come from {br['sources'][0]['name']}", "Double down there: post more often and add the store link in every caption."))
    mob = sum(d["visitors"] for d in br["devices"] if d["name"] != "desktop")
    if k["visitors"] >= 20 and _pct(mob, k["visitors"]) >= 70:
        out.append(_n("tip", f"{_pct(mob, k['visitors'])}% shop on phones", "Check every new product on a phone first: first photo, size picker and Buy button."))
    if not await upcoming_campaign(45):
        out.append(_n("tip", "No festival drop planned", "Nothing is scheduled in the next 45 days. Plan one early so early-access signups can build.", "Plan a campaign", "/admin/campaigns"))
    if not await db.coupons.count_documents({"active": True}):
        out.append(_n("tip", "No coupon is live", "A first-order coupon helps new visitors take the first step.", "Coupons", "/admin/coupons"))
    if not out:
        out.append(_n("win", "All looks healthy", "No problems spotted. Keep sharing your store link to grow traffic."))
    rank = {"urgent": 0, "opportunity": 1, "win": 2, "tip": 3}
    return sorted(out, key=lambda x: rank[x["level"]])[:20]


async def _abandoned() -> dict:
    cut = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    rows = await db.carts.find({"items.0": {"$exists": True}, "updated_at": {"$lt": cut}}, {"_id": 0, "items": 1}).to_list(5000)
    return {"count": len(rows), "value": sum(i.get("price", 0) * i.get("qty", 1) for r in rows for i in r["items"])}


async def _funnel(start: datetime, end: datetime) -> dict:
    out = {}
    for t in ("view_item", "add_to_cart", "begin_checkout", "purchase"):
        out[t] = len(await db.events.distinct("session", {"type": t, "at": {"$gte": start, "$lt": end}}))
    return out


@router.get("/insights")
async def insights(days: int = 30):
    days = max(1, min(days, 90))
    end = datetime.now(timezone.utc)
    start, pstart = end - timedelta(days=days), end - timedelta(days=2 * days)
    cur, prv = await _orders(start, end), await _orders(pstart, start)
    k = await _kpis(cur, await _visitors(start, end), start)
    prev = await _kpis(prv, await _visitors(pstart, start), pstart)
    pmap = {p["id"]: p async for p in db.products.find({}, {"_id": 0, "id": 1, "category": 1})}
    br = await _breakdowns(cur, pmap, start, end)
    prods = await _products(start, end)
    carts = await _abandoned()
    nudges = await _nudges(k, prev, prods, br, await _funnel(start, end), carts, await get_settings())
    return {"days": days, "kpis": k, "previous": prev, **br, "products": prods, "abandoned": carts,
            "restock": [p for p in prods if p["signal"] == "restock"], "nudges": nudges}


@router.post("/products/{pid}/batch")
async def new_batch(pid: str, body: BatchIn):
    res = await db.products.update_one({"id": pid}, {"$set": {"batch_size": body.size, "batch_started_at": now_iso()}})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True, "batch_size": body.size}
