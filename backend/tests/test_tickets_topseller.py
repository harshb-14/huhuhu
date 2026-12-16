"""Iteration 23: support tickets (public raise/status, admin list/reply/resolve/reopen), email top-seller badge, travel story, policies, previews."""
import os
import time
from datetime import datetime, timezone

import pytest
import requests
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
CLERK = "https://api.clerk.com/v1"
UA = {"User-Agent": "huhu-tests/1.0"}
OWNER = "admin+clerk_test@huhuhu.in"
STATE = {}


@pytest.fixture(scope="module")
def db():
    return MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]


def clerk_token(email=OWNER):
    h = {**UA, "Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}"}
    u = requests.get(f"{CLERK}/users", params={"email_address": email}, headers=h).json()
    if not u:
        pytest.skip("clerk test user missing")
    s = requests.post(f"{CLERK}/sessions", json={"user_id": u[0]["id"]}, headers=h).json()
    t = requests.post(f"{CLERK}/sessions/{s['id']}/tokens", json={}, headers=h).json()
    return t["jwt"]


def auth():
    return {**UA, "Authorization": f"Bearer {clerk_token()}"}


@pytest.fixture(scope="module", autouse=True)
def cleanup(db):
    yield
    nums = STATE.get("numbers", [])
    if nums:
        db.tickets.delete_many({"number": {"$in": nums}})
        db.notifications.delete_many({"order_id": {"$regex": "^ticket(-team)?:(" + "|".join(nums) + ")"}})
    if not db.tickets.count_documents({}):
        db.counters.delete_one({"id": "tickets"})
    db.notifications.delete_many({"order_id": "tstx", "tid": "tidTEST123"})
    db.orders.delete_many({"id": "tst-o"})


GOOD = {"name": "TEST_Asha", "email": "test_asha@example.com", "phone": "", "order_number": "HU000123", "category": "exchange",
        "subject": "TEST_Need a size up", "message": "The L fits snug, can I swap to XL please?"}


class TestTicketsPublic:
    def test_validation_422(self):
        r = requests.post(f"{BASE_URL}/api/tickets", json={**GOOD, "phone": "12345", "message": "short"}, headers=UA)
        assert r.status_code == 422

    def test_raise_ticket(self, db):
        r = requests.post(f"{BASE_URL}/api/tickets", json=GOOD, headers=UA)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["number"].startswith("TKT") and len(d["number"]) == 11 and d.get("key")
        STATE.setdefault("numbers", []).append(d["number"])
        STATE["n"] = d["number"]
        t = db.tickets.find_one({"number": d["number"]})
        assert t["status"] == "open" and t["email"] == GOOD["email"]
        due = datetime.fromisoformat(t["due_at"]) - datetime.fromisoformat(t["created_at"])
        assert due.total_seconds() == 48 * 3600

    def test_status_lookup(self):
        r = requests.get(f"{BASE_URL}/api/tickets/{STATE['n'].lower()}", params={"email": " TEST_ASHA@example.com "}, headers=UA)
        assert r.status_code == 200
        d = r.json()
        assert d["status"] == "open" and d["messages"][0]["by"] == "customer"
        assert "email" not in d and "phone" not in d and "_id" not in d

    def test_status_wrong_email_404(self):
        r = requests.get(f"{BASE_URL}/api/tickets/{STATE['n']}", params={"email": "nobody@example.com"}, headers=UA)
        assert r.status_code == 404

    def test_opened_notification(self, db):
        time.sleep(3)
        n = db.notifications.find_one({"order_id": f"ticket:{STATE['n']}", "kind": "ticket_opened"})
        assert n is not None and n["to"] == GOOD["email"]


class TestTicketsAdmin:
    def test_admin_requires_auth(self):
        assert requests.get(f"{BASE_URL}/api/admin/tickets", headers=UA).status_code in (401, 403)
        r = requests.patch(f"{BASE_URL}/api/admin/tickets/{STATE['n']}", json={"reply": "x"}, headers=UA)
        assert r.status_code in (401, 403)

    def test_list_counts(self):
        r = requests.get(f"{BASE_URL}/api/admin/tickets", headers=auth())
        assert r.status_code == 200
        d = r.json()
        assert any(t["number"] == STATE["n"] for t in d["tickets"])
        assert d["counts"]["open"] >= 1 and set(d["counts"]) == {"open", "in_progress", "resolved", "overdue"}

    def test_reply_sets_in_progress(self, db):
        r = requests.patch(f"{BASE_URL}/api/admin/tickets/{STATE['n']}", json={"reply": "TEST_ Pickup booked for tomorrow."}, headers=auth())
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "in_progress" and r.json()["messages"][-1]["by"] == "team"
        pub = requests.get(f"{BASE_URL}/api/tickets/{STATE['n']}", params={"email": GOOD["email"]}, headers=UA).json()
        assert pub["messages"][-1]["text"] == "TEST_ Pickup booked for tomorrow."
        time.sleep(3)
        assert db.notifications.find_one({"order_id": {"$regex": f"^ticket:{STATE['n']}:reply"}, "kind": "ticket_reply"})

    def test_resolve_and_reopen(self, db):
        r = requests.patch(f"{BASE_URL}/api/admin/tickets/{STATE['n']}", json={"reply": "", "status": "resolved"}, headers=auth())
        assert r.status_code == 200 and r.json()["status"] == "resolved" and r.json()["resolved_at"]
        time.sleep(3)
        assert db.notifications.find_one({"order_id": {"$regex": f"^ticket:{STATE['n']}:resolved"}, "kind": "ticket_resolved"})
        res = requests.get(f"{BASE_URL}/api/admin/tickets?status=resolved", headers=auth()).json()
        assert any(t["number"] == STATE["n"] for t in res["tickets"])
        r = requests.patch(f"{BASE_URL}/api/admin/tickets/{STATE['n']}", json={"reply": "", "status": "open"}, headers=auth())
        assert r.json()["status"] == "open" and r.json()["resolved_at"] is None

    def test_patch_unknown_404(self):
        assert requests.patch(f"{BASE_URL}/api/admin/tickets/TKT999999", json={"reply": "x"}, headers=auth()).status_code == 404

    def test_previews(self):
        h = auth()
        for k in ("ticket_opened", "ticket_reply", "ticket_resolved"):
            r = requests.get(f"{BASE_URL}/api/admin/emails/preview/{k}", headers=h)
            assert r.status_code == 200 and "TKT000123" in r.text, k


class TestTopSeller:
    def test_no_badge_without_revenue(self, db):
        month = datetime.now(timezone.utc).isoformat()[:7]
        existing = list(db.orders.aggregate([{"$match": {"email_ref": {"$nin": ["", None]}, "payment_status": "paid", "created_at": {"$gte": month}}}]))
        d = requests.get(f"{BASE_URL}/api/admin/emails", headers=auth()).json()
        if not existing:
            assert not any(k["top_seller"] for k in d["kinds"])

    def test_badge_with_attributed_order(self, db):
        db.notifications.insert_one({"order_id": "tstx", "kind": "wishlist_sale", "channel": "email", "status": "sent", "tid": "tidTEST123",
                                     "to": "x@example.com", "created_at": datetime.now(timezone.utc).isoformat()})
        db.orders.insert_one({"id": "tst-o", "order_number": "TSTO1", "email_ref": "tidTEST123", "payment_status": "paid", "status": "placed",
                              "total": 999, "items": [], "created_at": datetime.now(timezone.utc).isoformat()})
        d = requests.get(f"{BASE_URL}/api/admin/emails", headers=auth()).json()
        tops = [k for k in d["kinds"] if k["top_seller"]]
        assert [k["kind"] for k in tops] == ["wishlist_sale"]
        assert tops[0]["month_revenue"] >= 999
        db.orders.update_one({"id": "tst-o"}, {"$set": {"status": "cancelled"}})
        d = requests.get(f"{BASE_URL}/api/admin/emails", headers=auth()).json()
        assert not any(k["top_seller"] and k["kind"] == "wishlist_sale" for k in d["kinds"])


class TestContent:
    def test_travel_products(self):
        r = requests.get(f"{BASE_URL}/api/products", params={"collection": "travel"}, headers=UA)
        assert r.status_code == 200
        names = {p["name"] for p in (r.json() if isinstance(r.json(), list) else r.json().get("items", r.json().get("products", [])))}
        assert {"Vanakkam Chennai Tee", "Sat Sri Akal Punjab Hoodie", "Tokyo Calling Tee", "Kolkata City of Joy Hoodie"} <= names, names

    def test_policies(self):
        c = requests.get(f"{BASE_URL}/api/config", headers=UA).json()
        pol = {p["slug"]: p for p in c["content"]["policies"]}
        assert "cancellation" in pol and "grievance" in pol
        g = str(pol["grievance"]["items"])
        assert "48 hours" in g and "1915" in g and "one month" in g
        assert "ticket" in str(pol["contact"]["items"]).lower()
        assert "business" in c
