"""Iteration 24: quick replies role check with a temporary staff user (GET allowed, write 403)."""
import os
import uuid

import pytest
import requests
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
CLERK = "https://api.clerk.com/v1"
UA = {"User-Agent": "huhu-tests/1.0"}
H = {**UA, "Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}"}


@pytest.fixture(scope="module")
def staff():
    db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    email = f"test_staff{uuid.uuid4().hex[:6]}+clerk_test@example.com"
    u = requests.post(f"{CLERK}/users", json={"email_address": [email], "first_name": "TEST_Staff", "skip_password_requirement": True}, headers=H).json()
    if "id" not in u:
        pytest.skip(f"cannot create clerk user: {u}")
    uid = u["id"]
    db.users.insert_one({"user_id": uid, "email": email, "name": "TEST_Staff", "role": "staff", "welcomed_at": "x"})
    s = requests.post(f"{CLERK}/sessions", json={"user_id": uid}, headers=H).json()
    tok = requests.post(f"{CLERK}/sessions/{s['id']}/tokens", json={}, headers=H).json()["jwt"]
    yield {**UA, "Authorization": f"Bearer {tok}"}
    db.users.delete_one({"user_id": uid})
    requests.delete(f"{CLERK}/users/{uid}", headers=H)


def test_staff_can_read(staff):
    r = requests.get(f"{BASE_URL}/api/admin/ticket-replies", headers=staff, timeout=60)
    assert r.status_code == 200 and len(r.json()) >= 6


def test_staff_cannot_write(staff):
    rid = requests.get(f"{BASE_URL}/api/admin/ticket-replies", headers=staff, timeout=60).json()[0]["id"]
    assert requests.post(f"{BASE_URL}/api/admin/ticket-replies", json={"title": "TEST_s", "text": "xxxxxx"}, headers=staff, timeout=60).status_code == 403
    assert requests.put(f"{BASE_URL}/api/admin/ticket-replies/{rid}", json={"title": "TEST_s", "text": "xxxxxx"}, headers=staff, timeout=60).status_code == 403
    assert requests.delete(f"{BASE_URL}/api/admin/ticket-replies/{rid}", headers=staff, timeout=60).status_code == 403


def test_staff_can_view_ticket_list(staff):
    assert requests.get(f"{BASE_URL}/api/admin/tickets", headers=staff, timeout=60).status_code == 200
