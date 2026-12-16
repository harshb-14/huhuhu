"""Iteration 24: ticket photo upload (object storage), attach on create, authed file read, quick replies CRUD + roles."""
import io
import os
import struct
import uuid
import zlib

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
STATE = {"numbers": [], "files": [], "replies": []}
T = 60


def png_bytes(w=4, h=4):
    raw = b"".join(b"\x00" + b"\xff\x00\x00" * w for _ in range(h))
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


JPG = b"\xff\xd8\xff\xe0" + b"\x00" * 200 + b"\xff\xd9"
WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 40


@pytest.fixture(scope="module")
def db():
    return MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]


def clerk_token(email=OWNER):
    h = {**UA, "Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}"}
    u = requests.get(f"{CLERK}/users", params={"email_address": email}, headers=h).json()
    if not u:
        pytest.skip("clerk test user missing")
    s = requests.post(f"{CLERK}/sessions", json={"user_id": u[0]["id"]}, headers=h).json()
    return requests.post(f"{CLERK}/sessions/{s['id']}/tokens", json={}, headers=h).json()["jwt"]


def auth():
    return {**UA, "Authorization": f"Bearer {clerk_token()}"}


def up(name, data, ctype):
    return requests.post(f"{BASE_URL}/api/tickets/upload", files={"file": (name, io.BytesIO(data), ctype)}, headers=UA, timeout=T)


@pytest.fixture(scope="module", autouse=True)
def cleanup(db):
    yield
    nums = STATE["numbers"]
    if nums:
        db.tickets.delete_many({"number": {"$in": nums}})
        db.ticket_files.delete_many({"ticket": {"$in": nums}})
        db.notifications.delete_many({"order_id": {"$regex": "^ticket(-team)?:(" + "|".join(nums) + ")"}})
    if STATE["files"]:
        db.ticket_files.delete_many({"id": {"$in": STATE["files"]}})
    for rid in STATE["replies"]:
        db.ticket_replies.delete_one({"id": rid})
    if not db.tickets.count_documents({}):
        db.counters.delete_one({"id": "tickets"})


TICKET = {"name": "TEST_Ravi Kumar", "email": "test_ravi@example.com", "phone": "", "order_number": "HU000777", "category": "product",
          "subject": "TEST_Damaged print", "message": "The print on the back is cracked, photos attached."}


class TestUpload:
    def test_storage_key_set(self):
        assert os.environ.get("CLOUDINARY_API_SECRET")

    def test_upload_png(self, db):
        r = up("TEST_a.png", png_bytes(), "image/png")
        assert r.status_code == 200, r.text
        d = r.json()
        assert set(d) == {"id", "name"} and d["name"] == "TEST_a.png"
        STATE["files"].append(d["id"])
        STATE["png"] = d["id"]
        f = db.ticket_files.find_one({"id": d["id"]})
        assert f["path"].startswith("huhuhu-store/tickets/") and f["type"] == "image/png" and f["ticket"] is None and f["size"] > 0

    def test_upload_jpeg_and_webp(self):
        r = up("TEST_b.jpg", JPG, "image/jpeg")
        assert r.status_code == 200, r.text
        STATE["files"].append(r.json()["id"]); STATE["jpg"] = r.json()["id"]
        r = up("TEST_c.webp", WEBP, "image/webp")
        assert r.status_code == 200, r.text
        STATE["files"].append(r.json()["id"]); STATE["webp"] = r.json()["id"]

    def test_reject_pdf_415(self):
        r = up("TEST_x.pdf", b"%PDF-1.4 test", "application/pdf")
        assert r.status_code == 415

    def test_reject_spoofed_magic_415(self):
        r = up("TEST_x.png", b"GIF89a" + b"\x00" * 50, "image/png")
        assert r.status_code == 415

    def test_reject_over_5mb_413(self):
        r = up("TEST_big.jpg", JPG[:4] + b"\x00" * (5 * 1024 * 1024 + 10), "image/jpeg")
        assert r.status_code == 413, r.status_code


class TestAttach:
    def test_file_unreadable_before_link(self):
        r = requests.get(f"{BASE_URL}/api/admin/tickets/files/{STATE['png']}", headers=auth(), timeout=T)
        assert r.status_code == 404

    def test_create_with_photos(self, db):
        body = {**TICKET, "attachments": [STATE["png"], STATE["jpg"], str(uuid.uuid4())]}
        r = requests.post(f"{BASE_URL}/api/tickets", json=body, headers=UA, timeout=T)
        assert r.status_code == 200, r.text
        n = r.json()["number"]
        STATE["numbers"].append(n); STATE["n"] = n
        pub = requests.get(f"{BASE_URL}/api/tickets/{n}", params={"email": TICKET["email"]}, headers=UA, timeout=T).json()
        assert {a["id"] for a in pub["attachments"]} == {STATE["png"], STATE["jpg"]}
        assert all(set(a) == {"id", "name"} for a in pub["attachments"])
        assert "path" not in str(pub)
        assert db.ticket_files.find_one({"id": STATE["png"]})["ticket"] == n

    def test_reuse_linked_file_ignored(self):
        body = {**TICKET, "attachments": [STATE["png"]]}
        r = requests.post(f"{BASE_URL}/api/tickets", json=body, headers=UA, timeout=T)
        assert r.status_code == 200
        n = r.json()["number"]; STATE["numbers"].append(n)
        pub = requests.get(f"{BASE_URL}/api/tickets/{n}", params={"email": TICKET["email"]}, headers=UA, timeout=T).json()
        assert pub["attachments"] == []

    def test_stale_file_ignored(self, db):
        db.ticket_files.update_one({"id": STATE["webp"]}, {"$set": {"created_at": "2020-01-01T00:00:00+00:00"}})
        body = {**TICKET, "attachments": [STATE["webp"]]}
        r = requests.post(f"{BASE_URL}/api/tickets", json=body, headers=UA, timeout=T)
        n = r.json()["number"]; STATE["numbers"].append(n)
        assert db.tickets.find_one({"number": n})["attachments"] == []

    def test_too_many_attachments_422(self):
        r = requests.post(f"{BASE_URL}/api/tickets", json={**TICKET, "attachments": ["a", "b", "c", "d"]}, headers=UA, timeout=T)
        assert r.status_code == 422

    def test_file_requires_auth(self):
        r = requests.get(f"{BASE_URL}/api/admin/tickets/files/{STATE['png']}", headers=UA, timeout=T)
        assert r.status_code in (401, 403)

    def test_file_bytes_roundtrip(self):
        r = requests.get(f"{BASE_URL}/api/admin/tickets/files/{STATE['png']}", headers=auth(), timeout=T)
        assert r.status_code == 200
        assert r.headers["content-type"].startswith("image/png") and r.content == png_bytes()

    def test_admin_list_attachments(self):
        d = requests.get(f"{BASE_URL}/api/admin/tickets", headers=auth(), timeout=T).json()
        t = next(x for x in d["tickets"] if x["number"] == STATE["n"])
        assert len(t["attachments"]) == 2 and "path" not in str(t)


class TestQuickReplies:
    def test_requires_auth(self):
        assert requests.get(f"{BASE_URL}/api/admin/ticket-replies", headers=UA, timeout=T).status_code in (401, 403)
        assert requests.post(f"{BASE_URL}/api/admin/ticket-replies", json={"title": "xx", "text": "xxxxxx"}, headers=UA, timeout=T).status_code in (401, 403)

    def test_defaults(self):
        d = requests.get(f"{BASE_URL}/api/admin/ticket-replies", headers=auth(), timeout=T).json()
        titles = [q["title"] for q in d]
        assert titles[:6] == ["Size exchange", "Delivery delay", "Refund status", "Damaged or wrong piece", "Cancel before dispatch", "Address change"]
        assert all("_id" not in q and q["id"] for q in d)

    def test_crud(self):
        h = auth()
        r = requests.post(f"{BASE_URL}/api/admin/ticket-replies", json={"title": "TEST_Hello", "text": "Hi {name}, about {order}."}, headers=h, timeout=T)
        assert r.status_code == 200, r.text
        rid = r.json()["id"]; STATE["replies"].append(rid)
        assert "_id" not in r.json()
        r = requests.put(f"{BASE_URL}/api/admin/ticket-replies/{rid}", json={"title": "TEST_Hello2", "text": "Edited {name} text"}, headers=h, timeout=T)
        assert r.status_code == 200 and r.json()["title"] == "TEST_Hello2"
        lst = requests.get(f"{BASE_URL}/api/admin/ticket-replies", headers=h, timeout=T).json()
        assert lst[-1]["id"] == rid and lst[-1]["text"] == "Edited {name} text"
        assert requests.post(f"{BASE_URL}/api/admin/ticket-replies", json={"title": "x", "text": "y"}, headers=h, timeout=T).status_code == 422
        assert requests.put(f"{BASE_URL}/api/admin/ticket-replies/nope", json={"title": "TEST_x", "text": "yyyyyy"}, headers=h, timeout=T).status_code == 404
        assert requests.delete(f"{BASE_URL}/api/admin/ticket-replies/{rid}", headers=h, timeout=T).status_code == 200
        lst = requests.get(f"{BASE_URL}/api/admin/ticket-replies", headers=h, timeout=T).json()
        assert all(q["id"] != rid for q in lst) and len(lst) == 6
