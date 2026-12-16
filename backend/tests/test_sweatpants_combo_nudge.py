# Iteration 25: hidden stories/designs, sweatpants combo, WELCOME100 unlock nudge, config
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def s():
    x = requests.Session()
    x.headers.update({"Content-Type": "application/json"})
    return x


@pytest.fixture(scope="module")
def products(s):
    r = s.get(f"{API}/products", params={"limit": 200}, timeout=60)
    assert r.status_code == 200
    return {p["slug"]: p for p in r.json()}


def line(p, qty=1):
    return {"product_id": p["id"], "color": p["colors"][0]["name"], "size": "M", "qty": qty}


def quote(s, items, coupon=None):
    r = s.post(f"{API}/cart/quote", json={"items": items, "coupon": coupon}, timeout=60)
    assert r.status_code == 200, r.text
    return r.json()


# Hidden stories / designs
class TestHidden:
    def test_collections_exclude_deleted(self, s):
        slugs = [c["slug"] for c in s.get(f"{API}/collections", timeout=60).json()]
        assert "desi-retro" not in slugs and "mascot-series" not in slugs
        assert len(slugs) == 7

    def test_products_exclude_hidden(self, products):
        assert "last-bench-gang-tee" not in products
        assert "chill-maar-tee" not in products

    @pytest.mark.parametrize("slug", ["last-bench-gang-tee", "chill-maar-tee"])
    def test_hidden_product_404(self, s, slug):
        assert s.get(f"{API}/products/{slug}", timeout=60).status_code == 404

    @pytest.mark.parametrize("q", ["last bench", "chill maar"])
    def test_search_excludes_hidden(self, s, q):
        slugs = [p["slug"] for p in s.get(f"{API}/products", params={"q": q}, timeout=60).json()]
        assert "last-bench-gang-tee" not in slugs and "chill-maar-tee" not in slugs

    def test_signature_product_live(self, s):
        r = s.get(f"{API}/products/peeking-hoodie-guy-hoodie", timeout=60)
        assert r.status_code == 200
        assert r.json()["product"]["slug"] == "peeking-hoodie-guy-hoodie"

    @pytest.mark.parametrize("slug", ["desi-retro", "mascot-series"])
    def test_deleted_collection_404(self, s, slug):
        assert s.get(f"{API}/collections/{slug}", timeout=60).status_code == 404


# Config
class TestConfig:
    def test_combo_and_announcement(self, s):
        c = s.get(f"{API}/config", timeout=60).json()
        sp = [x for x in c["combos"] if x["id"] == "sweatpants-2"]
        assert sp and sp[0]["price"] == 2699 and sp[0]["qty"] == 2 and sp[0]["category"] == "sweatpants" and sp[0]["active"]
        assert "ANY 2 SWEATPANTS FOR ₹2,699" in c["announcements"]


# Sweatpants combo pricing
class TestSweatpantsCombo:
    def test_two_sweatpants(self, s, products):
        a, b = products["cloud-fleece-sweatpants"], products["acid-wash-baggy-sweatpants"]
        q = quote(s, [line(a), line(b)])
        assert q["subtotal"] == a["price"] + b["price"]
        assert q["combo_discount"] == a["price"] + b["price"] - 2699
        assert any(c["id"] == "sweatpants-2" for c in q["combos"])
        assert q["total"] - q["shipping"] - q.get("gift_wrap_fee", 0) == 2699

    def test_same_sweatpant_qty2(self, s, products):
        a = products["code-mode-joggers"]
        q = quote(s, [line(a, 2)])
        assert q["total"] - q["shipping"] == 2699

    def test_three_sweatpants_one_bundle(self, s, products):
        a, b, c = products["cloud-fleece-sweatpants"], products["mascot-peek-sweatpants"], products["acid-wash-baggy-sweatpants"]
        q = quote(s, [line(a), line(b), line(c)])
        # priciest two bundled (1699+1599), cheapest stays outside
        assert q["combo_discount"] == 1699 + 1599 - 2699
        assert q["combos"][0]["times"] == 1

    def test_one_sweatpant_hint(self, s, products):
        q = quote(s, [line(products["cloud-fleece-sweatpants"])])
        assert q["combo_discount"] == 0
        assert q["hint"] and q["hint"]["id"] == "sweatpants-2" and q["hint"]["need"] == 1


# WELCOME100 unlock nudge
class TestCouponUnlock:
    @pytest.mark.parametrize("slug,price", [("kal-se-pakka-tee", 799), ("kaleshi-tee", 849)])
    def test_single_tee_unlock(self, s, products, slug, price):
        q = quote(s, [line(products[slug])], "WELCOME100")
        assert q["discount"] == 0
        assert q["coupon_unlock"] == {"gap": 999 - price, "min": 999, "perk": "₹100 off", "outside": False}
        assert q["coupon_error"] == f"Add ₹{999 - price} more to unlock your ₹100 off"

    def test_over_min_non_combo(self, s, products):
        q = quote(s, [line(products["peeking-hoodie-guy-hoodie"])], "WELCOME100")
        assert q["discount"] == 100 and q["coupon_unlock"] is None and q["coupon"] == "WELCOME100"
        assert q["coupon_error"] == ""

    def test_combo_only_unlock_outside_combo(self, s, products):
        q = quote(s, [line(products["kal-se-pakka-tee"]), line(products["kaleshi-tee"])], "WELCOME100")
        assert q["discount"] == 0 and q["coupon_unlock"]["outside"] is True and "outside your combo" in q["coupon_error"]
        assert "outside your combo" in q["coupon_error"]

    def test_tee_plus_sweatpant_unlocks(self, s, products):
        # simulates tapping a nudge pick (non-tee) — fit discount 10% then coupon on the rest
        q = quote(s, [line(products["kal-se-pakka-tee"]), line(products["cloud-fleece-sweatpants"])], "WELCOME100")
        assert q["discount"] == 100 and q["coupon_unlock"] is None

    def test_invalid_code(self, s, products):
        q = quote(s, [line(products["kal-se-pakka-tee"])], "NOPE123")
        assert q["coupon_unlock"] is None and q["coupon_error"] == "That code doesn't exist"
