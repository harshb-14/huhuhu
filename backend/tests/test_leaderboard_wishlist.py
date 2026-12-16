"""Iteration 22: Fit leaderboard (/api/fits/share, /api/fits/top), wishlist cart sync, wishlist sale email (direct call), admin preview."""
import asyncio
import os
import sys
from datetime import datetime, timezone

import pytest
import requests
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")
sys.path.insert(0, "/app/backend")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
CLERK = "https://api.clerk.com/v1"
UA = {"User-Agent": "huhu-tests/1.0"}

TEE = "d21b2207-c185-4613-95db-8c058a0ff6c9"          # kaleshi tee
HOODIE = "450a9c38-46aa-4595-a06f-a6ffa6853734"       # peeking hoodie
SWEAT = "sweat-acid-wash-baggy-sweatpants"
TOPS = [HOODIE, "8091e0f4-1569-4079-98ff-0f17398abe5a", "ab7dc45b-6895-4851-96a9-69bf2986be87", TEE, "4d2ee73f-c3a5-43a9-bf53-142df1e2cbfa", "174e7c0a-1717-425f-b0bd-e273daf307d0"]
BOTTOMS = ["sweat-mascot-peek-sweatpants", "sweat-cloud-fleece-sweatpants", SWEAT, "sweat-code-mode-joggers", "sweat-cloud-fleece-sweatpants", "sweat-mascot-peek-sweatpants"]
COUNTS = [3, 7, 1, 5, 9, 2]  # extra counts set directly in fit_shares_month


@pytest.fixture(scope="module")
def db():
    return MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]


def clerk_token(email):
    h = {**UA, "Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}"}
    u = requests.get(f"{CLERK}/users", params={"email_address": email}, headers=h).json()
    if not u:
        pytest.skip("clerk test user missing")
    s = requests.post(f"{CLERK}/sessions", json={"user_id": u[0]["id"]}, headers=h).json()
    t = requests.post(f"{CLERK}/sessions/{s['id']}/tokens", json={}, headers=h).json()
    return u[0]["id"], t["jwt"]


@pytest.fixture(scope="class")
def cleanup_shares(db):
    """Removes only the share docs these tests created (their pairs, hits since the class started)."""
    start = datetime.now(timezone.utc)
    yield
    pairs = {"$or": [{"top": t, "bottom": b} for t, b in zip(TOPS, BOTTOMS)]}
    db.fit_shares.delete_many(pairs)
    db.fit_shares_month.delete_many(pairs)
    db.fit_share_hits.delete_many({"at": {"$gte": start}})


# --- Fit leaderboard ---
@pytest.mark.usefixtures("cleanup_shares")
class TestLeaderboard:
    def test_empty_month(self, db):
        month = datetime.now(timezone.utc).strftime("%Y-%m")
        if db.fit_shares_month.count_documents({"month": month}):
            pytest.skip("existing shares this month")
        r = requests.get(f"{BASE_URL}/api/fits/top")
        assert r.status_code == 200 and r.json() == []

    def test_share_validation(self):
        r = requests.post(f"{BASE_URL}/api/fits/share", json={"top": SWEAT, "bottom": TEE})
        assert r.status_code == 422
        r = requests.post(f"{BASE_URL}/api/fits/share", json={"top": "nope", "bottom": SWEAT})
        assert r.status_code == 422

    def test_share_and_dedupe(self):
        for t, b in zip(TOPS, BOTTOMS):
            r = requests.post(f"{BASE_URL}/api/fits/share", json={"top": t, "bottom": b})
            assert r.status_code == 200, r.text
            assert r.json()["counted"] is True
        r = requests.post(f"{BASE_URL}/api/fits/share", json={"top": TOPS[0], "bottom": BOTTOMS[0]})
        assert r.json() == {"ok": True, "counted": False}

    def test_top_sorted_max5(self, db):
        month = datetime.now(timezone.utc).strftime("%Y-%m")
        for t, b, c in zip(TOPS, BOTTOMS, COUNTS):
            db.fit_shares_month.update_one({"month": month, "top": t, "bottom": b}, {"$set": {"count": c}})
        rows = requests.get(f"{BASE_URL}/api/fits/top").json()
        assert len(rows) == 5
        assert [r["shares"] for r in rows] == sorted(COUNTS, reverse=True)[:5]
        assert rows[0]["top"]["id"] == TOPS[4] and rows[0]["bottom"]["id"] == BOTTOMS[4]
        for r in rows:
            assert {"top", "bottom", "shares", "photo", "top_look", "bottom_look"} <= set(r)
            assert "percent" not in r and "_id" not in r
        # chill-maar + cloud-fleece is a styled full fit -> exact photo
        assert rows[0]["photo"] and rows[0]["photo"].startswith("https://")


# --- Wishlist cart sync (owner test account) ---
class TestWishlistSync:
    def test_sync_stores_wishlist(self, db):
        uid, jwt = clerk_token("admin+clerk_test@huhuhu.in")
        before = db.carts.find_one({"user_id": uid}, {"_id": 0})
        try:
            r = requests.post(f"{BASE_URL}/api/cart/sync", headers={"Authorization": f"Bearer {jwt}"},
                              json={"items": [], "wishlist": [TEE, SWEAT, TEE]})
            assert r.status_code == 200, r.text
            doc = db.carts.find_one({"user_id": uid})
            assert doc["wishlist"] == [TEE, SWEAT]  # deduped, order kept
        finally:
            if before is None:
                db.carts.delete_one({"user_id": uid})
            else:
                db.carts.replace_one({"user_id": uid}, before)


# --- Wishlist sale email (direct call, send_email faked) ---
LIVE = {"slug": "test-sale", "name": "Test Sale", "discount_percent": 20, "discount_categories": ["tees", "hoodies"]}


class TestWishlistSale:
    def test_alert(self, db):
        from huhu.routers import carts
        from huhu.services import notify
        sent = []

        async def fake(to, subject, html):
            sent.append((to, subject, html))
            return True
        notify.send_email = fake
        notify.PACE = 0
        db.carts.insert_many([{"user_id": "test-wish", "wishlist": [TEE, SWEAT], "email": "wish-test@example.com", "name": "TEST_Wish Person"},
                              {"user_id": "test-wish-nocons", "wishlist": [TEE], "email": "wish-nocons@example.com"}])
        db.subscribers.insert_many([{"email": "wish-test@example.com", "consent": True, "token": "x"},
                                    {"email": "wish-nocons@example.com", "consent": False, "token": "y"}])
        try:
            others = [c["user_id"] for c in db.carts.find({"wishlist.0": {"$exists": True}, "user_id": {"$nin": ["test-wish", "test-wish-nocons"]}})]
            async def twice():  # one loop: motor client binds to the first event loop
                await carts.alert_wishlist_sale(LIVE)
                await carts.alert_wishlist_sale(LIVE)
            asyncio.run(twice())
            n = list(db.notifications.find({"kind": "wishlist_sale", "order_id": "wish:test-sale:test-wish"}))
            assert len(n) == 1 and n[0]["status"] == "sent" and n[0]["to"] == "wish-test@example.com"
            assert db.notifications.count_documents({"order_id": "wish:test-sale:test-wish-nocons"}) == 0
            mine = [s for s in sent if s[0] == "wish-test@example.com"]
            assert len(mine) == 1
            subj, html = mine[0][1], mine[0][2]
            assert subj == "TEST_Wish, your wishlist is 20% off for Test Sale"
            assert "Kaleshi" in html and "Acid Wash" not in html
            assert "unsubscribe?token=x" in html
            print("other carts with wishlist at run time:", others)
        finally:
            db.carts.delete_many({"user_id": {"$in": ["test-wish", "test-wish-nocons"]}})
            db.subscribers.delete_many({"email": {"$in": ["wish-test@example.com", "wish-nocons@example.com"]}, "token": {"$in": ["x", "y"]}})
            db.notifications.delete_many({"order_id": {"$in": ["wish:test-sale:test-wish", "wish:test-sale:test-wish-nocons"]}})

    def test_no_discount_noop(self, db):
        from huhu.routers import carts
        asyncio.run(carts.alert_wishlist_sale({"slug": "test-sale-0", "name": "X", "discount_percent": 0, "discount_categories": ["tees"]}))
        assert db.notifications.count_documents({"order_id": {"$regex": "^wish:test-sale-0:"}}) == 0


# --- Admin preview ---
class TestPreview:
    def test_preview_wishlist_sale(self):
        _, jwt = clerk_token("admin+clerk_test@huhuhu.in")
        r = requests.get(f"{BASE_URL}/api/admin/emails/preview/wishlist_sale", headers={"Authorization": f"Bearer {jwt}"})
        assert r.status_code == 200, r.text
        assert "Your wishlist just went on sale." in r.text and "Shop my wishlist" in r.text

    def test_preview_requires_admin(self):
        r = requests.get(f"{BASE_URL}/api/admin/emails/preview/wishlist_sale")
        assert r.status_code in (401, 403)

    def test_overview_lists_kind(self):
        _, jwt = clerk_token("admin+clerk_test@huhuhu.in")
        r = requests.get(f"{BASE_URL}/api/admin/emails", headers={"Authorization": f"Bearer {jwt}"})
        assert r.status_code == 200
        assert any(k["kind"] == "wishlist_sale" for k in r.json()["kinds"])
