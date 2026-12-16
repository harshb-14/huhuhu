# Sale Reminder (early access signup) API tests - iteration 21
# NOTE: endpoint is rate limited (6/hour/IP) so keep calls minimal.
import os
import pytest
import requests
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
SLUG = "christmas-2026"
EMAIL = "remind+test_api@huhuhu.in"


@pytest.fixture(scope="module")
def db():
    c = MongoClient(os.environ["MONGO_URL"])
    d = c[os.environ["DB_NAME"]]
    yield d
    d.early_access.delete_one({"campaign": SLUG, "email": EMAIL})  # only our own signup
    c.close()


class TestSaleReminder:
    def test_config_no_live_campaign(self):
        r = requests.get(f"{BASE_URL}/api/config")
        assert r.status_code == 200
        assert r.json().get("campaign") is None

    def test_signup_persists(self, db):
        r = requests.post(f"{BASE_URL}/api/campaigns/{SLUG}/early-access", json={"email": EMAIL.upper(), "phone": ""})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["ok"] is True and isinstance(d["signups"], int) and d["signups"] >= 1
        doc = db.early_access.find_one({"campaign": SLUG, "email": EMAIL})
        assert doc is not None and "alerted_at" not in doc

    def test_invalid_email_rejected(self):
        r = requests.post(f"{BASE_URL}/api/campaigns/{SLUG}/early-access", json={"email": "not-an-email", "phone": ""})
        assert r.status_code == 422

    def test_unknown_slug_404(self):
        r = requests.post(f"{BASE_URL}/api/campaigns/no-such-drop-xyz/early-access", json={"email": EMAIL, "phone": ""})
        assert r.status_code == 404
