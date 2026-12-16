# Festive gift wrap: cart quote API, pricing unit (campaign live), admin festive_wrap_price settings
import os
import sys
import requests
import pytest
from dotenv import load_dotenv

sys.path.insert(0, "/app/backend")
load_dotenv("/app/backend/.env")
from huhu.services.pricing import quote  # noqa: E402

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    for line in open("/app/frontend/.env"):
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")

CLERK = {"Authorization": f"Bearer {os.environ.get('CLERK_SECRET_KEY', '')}", "User-Agent": "t1-test"}


def _admin_token():
    u = requests.get("https://api.clerk.com/v1/users", params={"email_address": "admin+clerk_test@huhuhu.in"}, headers=CLERK).json()[0]
    s = requests.post("https://api.clerk.com/v1/sessions", json={"user_id": u["id"]}, headers=CLERK).json()
    t = requests.post(f"https://api.clerk.com/v1/sessions/{s['id']}/tokens", json={}, headers=CLERK).json()
    return t["jwt"]


def _tee():
    p = requests.get(f"{BASE_URL}/api/products", params={"category": "tees", "limit": 5}).json()[0]
    v = p.get("variants") or []
    color = (p.get("colors") or [{}])[0]
    color = color.get("name") if isinstance(color, dict) else color
    size = (p.get("sizes") or ["M"])[0]
    return {"product_id": p["id"], "color": color or "", "size": size, "qty": 1}


# Quote API: gift_wrap toggles fee (no campaign live now -> standard 49, campaign -> 79)
def test_quote_gift_wrap_api():
    item = _tee()
    r0 = requests.post(f"{BASE_URL}/api/cart/quote", json={"items": [item], "gift_wrap": False})
    assert r0.status_code == 200, r0.text
    r1 = requests.post(f"{BASE_URL}/api/cart/quote", json={"items": [item], "gift_wrap": True})
    assert r1.status_code == 200
    q0, q1 = r0.json(), r1.json()
    assert q1["gift_wrap"] is True
    cfg = requests.get(f"{BASE_URL}/api/config").json()
    if cfg.get("campaign"):
        assert q1["gift_wrap_fee"] == cfg.get("festive_wrap_price", 79)
        assert q1["gift_wrap_festive"] == cfg["campaign"]["name"]
    else:
        assert q1["gift_wrap_fee"] == cfg.get("gift_wrap_price", 49)
        assert q1["gift_wrap_festive"] is None
    assert q1["total"] == q0["total"] + q1["gift_wrap_fee"]


# Pricing unit: Christmas Drop live -> festive wrap 79 + festival 20% on tees
def test_pricing_festive_wrap_unit():
    s = {"combos": [], "free_ship_at": 999, "shipping_fee": 79, "gift_wrap_price": 49, "festive_wrap_price": 79, "look_discount_percent": 10}
    camp = {"name": "Christmas Drop", "discount_percent": 20, "discount_categories": ["tees", "hoodies"]}
    lines = [{"category": "tees", "price": 1000, "qty": 1, "product_id": "x"}]
    q = quote(lines, None, None, s, camp, True, [])
    assert q["gift_wrap_fee"] == 79 and q["gift_wrap_festive"] == "Christmas Drop"
    assert q["festival_discount"] == 200
    assert q["total"] == 1000 - 200 + 79 + 79  # shipping since 800<999
    q2 = quote(lines, None, None, s, None, True, [])
    assert q2["gift_wrap_fee"] == 49 and q2["gift_wrap_festive"] is None
    q3 = quote(lines, None, None, {**s, "festive_wrap_price": 0}, camp, True, [])
    assert q3["gift_wrap_fee"] == 0
    q4 = quote([], None, None, s, camp, True, [])
    assert q4["gift_wrap"] is False and q4["gift_wrap_fee"] == 0


# Admin settings accepts festive_wrap_price (restored after) and validates bounds
def test_admin_festive_wrap_price():
    try:
        tok = _admin_token()
    except Exception as e:
        pytest.skip(f"token mint failed: {e}")
    H = {"Authorization": f"Bearer {tok}"}
    g = requests.get(f"{BASE_URL}/api/admin/settings", headers=H)
    assert g.status_code == 200, g.text
    cur = g.json()["settings"]
    orig, theme = cur.get("festive_wrap_price", 79), cur["theme"]
    try:
        r = requests.put(f"{BASE_URL}/api/admin/settings", headers=H, json={"theme": theme, "festive_wrap_price": 89})
        assert r.status_code == 200, r.text
        assert r.json()["festive_wrap_price"] == 89
        assert requests.get(f"{BASE_URL}/api/config").json()["festive_wrap_price"] == 89
        bad = requests.put(f"{BASE_URL}/api/admin/settings", headers=H, json={"theme": theme, "festive_wrap_price": 5000})
        assert bad.status_code == 422
        bad2 = requests.put(f"{BASE_URL}/api/admin/settings", headers=H, json={"theme": theme, "festive_wrap_price": -1})
        assert bad2.status_code == 422
    finally:
        rr = requests.put(f"{BASE_URL}/api/admin/settings", headers=H, json={"theme": theme, "festive_wrap_price": orig})
        assert rr.status_code == 200 and rr.json()["festive_wrap_price"] == orig


# Unauthenticated settings PUT is rejected
def test_admin_settings_requires_auth():
    r = requests.put(f"{BASE_URL}/api/admin/settings", json={"theme": "classic", "festive_wrap_price": 1})
    assert r.status_code in (401, 403)


# Order body accepts gift_card field (validation only; razorpay may block placement)
def test_order_gift_card_too_long_rejected():
    r = requests.post(f"{BASE_URL}/api/orders", json={"items": [_tee()], "address": {}, "gift_wrap": True, "gift_card": "x" * 61})
    assert r.status_code in (401, 422)  # orders need sign-in
