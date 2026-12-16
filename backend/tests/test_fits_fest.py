# Full fits / sweatpants photos / config theme regression tests
import os
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    for line in open("/app/frontend/.env"):
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")


# Sweatpants have own photos, distinct from hoodies
def test_sweatpants_own_images():
    sw = requests.get(f"{BASE_URL}/api/products", params={"category": "sweatpants", "limit": 100}).json()
    hd = requests.get(f"{BASE_URL}/api/products", params={"category": "hoodies", "limit": 100}).json()
    assert len(sw) > 0 and len(hd) > 0
    hoodie_imgs = {img for p in hd for img in p["images"]}
    for p in sw:
        assert p["images"], p["slug"]
        assert p["images"][0] not in hoodie_imgs, f"{p['slug']} uses hoodie image"


# Outfits each have full-body image and 2 pieces
def test_outfits_have_image():
    r = requests.get(f"{BASE_URL}/api/outfits")
    assert r.status_code == 200
    fits = r.json()
    assert len(fits) > 0
    for f in fits:
        assert f.get("image"), f["slug"]
        assert len(f["pieces"]) >= 2
        assert f["set_price"] <= f["price"]
        assert f["pieces"][1]["category"] == "sweatpants"
        ir = requests.head(f["image"] if f["image"].startswith("http") else BASE_URL + f["image"], allow_redirects=True)
        assert ir.status_code == 200, f["image"]


# Config exposes theme key
def test_config_theme():
    r = requests.get(f"{BASE_URL}/api/config")
    assert r.status_code == 200
    d = r.json()
    assert "theme" in d and "key" in d["theme"]
