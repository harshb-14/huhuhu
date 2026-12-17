"""Single source of truth for bag pricing: combos -> look bundle / festival -> coupon -> shipping."""
from itertools import permutations
from typing import Optional


def coupon_discount(c: Optional[dict], base: int) -> int:
    if not c or not c.get("active") or base < c.get("min_subtotal", 0):
        return 0
    off = base * c["value"] // 100 if c["type"] == "percent" else c["value"]
    return min(off, c.get("max_discount") or off, base)  # max_discount keeps a percent code from eating the margin on big bags


def perk(c: dict) -> str:
    return f"{c['value']}% off" if c["type"] == "percent" else f"₹{c['value']} off"


def coupon_error(code: Optional[str], c: Optional[dict], base: int) -> str:
    if not code:
        return ""
    if not c or not c.get("active"):
        return "That code doesn't exist"
    if base < c.get("min_subtotal", 0):
        return f"Add ₹{c['min_subtotal'] - base} more to unlock your {perk(c)}"
    return ""


def combo_discount(lines: list, combos: list) -> tuple[int, list, list]:
    """Tries every order of the active combos and keeps the one that saves the shopper the most."""
    active = [c for c in combos if c.get("active")]
    best = (0, [], _units(lines))
    for order in permutations(active) if len(active) <= 5 else [active]:
        res = _apply(lines, order)
        if res[0] > best[0]:
            best = res
    return best


def _units(lines: list) -> list:
    return sorted(((l["category"], l["price"], tuple(l.get("collections", [])), l.get("product_id", "")) for l in lines for _ in range(l["qty"])), key=lambda u: -u[1])


def _apply(lines: list, combos) -> tuple[int, list, list]:
    """Groups the priciest units of a category into bundles; returns (saved, applied, leftover (category, price) units)."""
    total, applied = 0, []
    left = _units(lines)
    for cb in combos:
        units = [u for u in left if u[0] == cb["category"] and (not cb.get("collection") or cb["collection"] in u[2])]
        groups = len(units) // cb["qty"]
        used = units[: groups * cb["qty"]]
        saved = sum(u[1] for u in used) - groups * cb["price"] if groups else 0
        if saved > 0:
            total += saved
            for u in used:
                left.remove(u)
            applied.append({"id": cb["id"], "title": cb["title"], "times": groups, "discount": saved, "perk": cb.get("perk", "")})
    return total, applied, left


def combo_hint(left: list, combos: list) -> Optional[dict]:
    """Nudges toward the next combo using only units not already inside an applied combo."""
    for cb in (c for c in combos if c.get("active")):
        n = sum(1 for cat, _, cols, _pid in left if cat == cb["category"] and (not cb.get("collection") or cb["collection"] in cols))
        if 0 < n < cb["qty"]:
            return {"id": cb["id"], "title": cb["title"], "category": cb["category"], "collection": cb.get("collection", ""), "need": cb["qty"] - n}
    return None


def look_discount(left: list, looks: list, pct: int) -> tuple[dict, list]:
    """A look is complete when every one of its pieces is in the bag outside a combo.
    One unit of each piece in each complete look gets `pct`% off; a unit is never discounted twice."""
    if pct <= 0:
        return {}, []
    have = {}
    for i, u in enumerate(left):
        have.setdefault(u[3], []).append(i)
    used, done = {}, []
    for lk in looks:
        free = {pid: [i for i in have.get(pid, []) if i not in used] for pid in lk["products"]}
        if len(lk["products"]) < 2 or not all(free.values()):
            continue
        units = [free[pid][0] for pid in lk["products"]]
        for i in units:
            used[i] = left[i][1] * pct // 100
        done.append({"title": lk["title"], "units": units})
    return used, done


TOPS, BOTTOMS = ("tees", "hoodies"), ("sweatpants",)


def fit_pairs(left: list, used: dict, pct: int) -> tuple[dict, list, Optional[str]]:
    """Fit Builder: any top + any sweatpants outside combos/looks make a fit and get `pct`% off both (priciest pairs first).
    Also says which half to add next ('bottom' / 'top') when a shopper has one without the other."""
    if pct <= 0:
        return {}, [], None
    tops = [i for i, u in enumerate(left) if u[0] in TOPS and i not in used]
    bottoms = [i for i, u in enumerate(left) if u[0] in BOTTOMS and i not in used]
    pairs = list(zip(tops, bottoms))
    off = {i: left[i][1] * pct // 100 for pair in pairs for i in pair}
    done = [{"title": "Your fit" if len(pairs) == 1 else f"Your fits ×{len(pairs)}", "units": [i for pair in pairs for i in pair]}] if pairs else []
    need = "bottom" if len(tops) > len(bottoms) else "top" if len(bottoms) > len(tops) else None
    return off, done, need


def look_hint(lines: list, looks: list, done: list, taken: set = frozenset()) -> Optional[dict]:
    """The closest unfinished look (at least one piece in the bag, at least one missing), ignoring looks whose
    in-bag pieces already earn a look/fit discount (`taken` product ids)."""
    inbag, finished = {l.get("product_id") for l in lines}, {d["title"] for d in done}
    best = None
    for lk in looks:
        if lk["title"] in finished or len(lk["products"]) < 2:
            continue
        if any(p in taken for p in lk["products"] if p in inbag):
            continue
        missing = [p for p in lk["products"] if p not in inbag]
        if 0 < len(missing) < len(lk["products"]) and (best is None or len(missing) < len(best["missing"])):
            best = {"title": lk["title"], "missing": missing, "link": lk.get("link", "")}
    return best


def _hint_keeping_looks(hint: Optional[dict], look_cats: set) -> Optional[dict]:
    """Don't nudge toward a combo that would pull pieces out of a look the shopper already completed."""
    return None if hint and hint["category"] in look_cats else hint


def quote(lines: list, coupon: Optional[dict], code: Optional[str], s: dict, campaign: Optional[dict] = None, gift_wrap: bool = False, looks: Optional[list] = None) -> dict:
    """Order: combos -> per unit the better of look bundle or festival sale (non-combo items) -> coupon on what's left -> shipping."""
    subtotal = sum(l["price"] * l["qty"] for l in lines)
    combo, applied, left = combo_discount(lines, s["combos"])
    looks, look_pct = looks or [], s.get("look_discount_percent", 0)
    look_off, looks_done = look_discount(left, looks, look_pct)
    fit_off, fits_done, fit_need = fit_pairs(left, look_off, look_pct)
    look_off, looks_done = {**look_off, **fit_off}, looks_done + fits_done
    pct, cats = (campaign or {}).get("discount_percent", 0), (campaign or {}).get("discount_categories", [])
    fest_off = {i: u[1] * pct // 100 for i, u in enumerate(left) if u[0] in cats}
    festival = sum(v for i, v in fest_off.items() if v >= look_off.get(i, 0))
    wins = {i: v for i, v in look_off.items() if v > fest_off.get(i, 0)}  # a bigger festival price on a piece wins instead
    look = sum(wins.values())
    look_cats = {left[i][0] for d in looks_done for i in d["units"] if i in wins}
    looks_done = [{"title": d["title"], "discount": sum(wins.get(i, 0) for i in d["units"])} for d in looks_done]
    base = subtotal - combo - festival - look
    rest = sum(u[1] for u in left) - festival - look  # coupons only apply to items outside a combo
    bundled = len(left) < sum(l["qty"] for l in lines)
    sale_on = bool(festival or look)
    blocked_by_sale = bool(coupon and coupon.get("not_with_sale") and sale_on)  # a sale is already the discount; don't stack a second one
    disc = 0 if blocked_by_sale else coupon_discount(coupon, rest)
    err = "This code can't be used together with a sale price. Your sale price is already the better deal." if blocked_by_sale else coupon_error(code, coupon, rest)
    need = coupon.get("min_subtotal", 0) if code and coupon and coupon.get("active") and not disc else 0
    if need and bundled and rest >= need:
        err = "Coupons don't stack on combo items. They apply to the rest of your bag."
    elif need and bundled and rest < need:
        err = f"Add ₹{need - rest} more outside your combo to unlock your {perk(coupon)}"
    unlock = {"gap": need - rest, "min": need, "perk": perk(coupon), "outside": bundled} if need > rest else None
    shipping = 0 if not lines or base - disc >= s["free_ship_at"] else s["shipping_fee"]
    wrap_free = any(c.get("perk") == "gift_wrap" for c in applied)
    wrap = 0 if not (gift_wrap and lines) or wrap_free else (s.get("festive_wrap_price", 79) if campaign else s.get("gift_wrap_price", 49))
    return {"subtotal": subtotal, "combo_discount": combo, "combos": applied, "festival_discount": festival,
            "festival": campaign["name"] if festival else None, "look_discount": look, "looks": [d for d in looks_done if d["discount"]],
            "look_percent": look_pct, "look_hint": look_hint(lines, looks, looks_done, {left[i][3] for i in wins}) if look_pct > 0 else None, "fit_need": fit_need, "discount": disc,
            "coupon": coupon["code"] if disc else None, "coupon_error": err, "coupon_unlock": unlock,
            "shipping": shipping, "gift_wrap": bool(gift_wrap and lines), "gift_wrap_fee": wrap, "gift_wrap_free": wrap_free, "gift_wrap_festive": campaign["name"] if campaign and gift_wrap and lines else None,
            "total": base - disc + shipping + wrap, "hint": _hint_keeping_looks(combo_hint(left, s["combos"]), look_cats)}
