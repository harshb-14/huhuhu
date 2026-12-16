# Admin outfits: image field persisted (Clerk token minted per /app/memory/test_credentials.md)
import os
import pytest
import requests
from dotenv import dotenv_values

ENV = dotenv_values("/app/backend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL") or dotenv_values("/app/frontend/.env")["REACT_APP_BACKEND_URL"]
BASE_URL = BASE_URL.rstrip("/")
CLERK = "https://api.clerk.com/v1"
UA = {"User-Agent": "huhu-tests/1.0"}
EMAIL = "admin+clerk_test@huhuhu.in"


@pytest.fixture(scope="module")
def admin():
    key = ENV.get("CLERK_SECRET_KEY")
    if not key:
        pytest.skip("no CLERK_SECRET_KEY")
    h = {**UA, "Authorization": f"Bearer {key}"}
    users = requests.get(f"{CLERK}/users", params={"email_address": EMAIL}, headers=h).json()
    if not users:
        pytest.skip("owner test user missing")
    sess = requests.post(f"{CLERK}/sessions", json={"user_id": users[0]["id"]}, headers=h).json()
    tok = requests.post(f"{CLERK}/sessions/{sess['id']}/tokens", json={}, headers=h).json().get("jwt")
    if not tok:
        pytest.skip("token mint failed")
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {tok}"})
    return s


def test_admin_outfit_image_roundtrip(admin):
    fits = requests.get(f"{BASE_URL}/api/outfits").json()
    prods = [p["id"] for p in fits[0]["pieces"][:2]]
    img = fits[0]["image"]
    r = admin.post(f"{BASE_URL}/api/admin/outfits", json={"title": "TEST_ image fit", "slug": "test-image-fit-qa", "tagline": "", "image": img, "products": prods, "active": False, "sort": 99})
    assert r.status_code == 200, r.text
    d = r.json()
    oid = d["id"]
    try:
        assert d["image"] == img
        lst = admin.get(f"{BASE_URL}/api/admin/outfits").json()
        got = next(x for x in lst if x["id"] == oid)
        assert got["image"] == img
        # update keeps image when changed
        r2 = admin.post(f"{BASE_URL}/api/admin/outfits", params={"oid": oid}, json={"title": "TEST_ image fit", "slug": "test-image-fit-qa", "image": "", "products": prods, "active": False})
        assert r2.status_code == 200 and r2.json()["image"] == ""
        # not on storefront (inactive)
        assert all(x["id"] != oid for x in requests.get(f"{BASE_URL}/api/outfits").json())
    finally:
        assert admin.delete(f"{BASE_URL}/api/admin/outfits/{oid}").status_code == 200
        print("CREATED_OUTFIT_ID", oid)


def test_admin_outfits_requires_auth():
    assert requests.get(f"{BASE_URL}/api/admin/outfits").status_code in (401, 403)
