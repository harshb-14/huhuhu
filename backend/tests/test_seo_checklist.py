# SEO checklist regression: robots, sitemap, slug redirects, OG image, HTTPS enforcement
import os
import re
import struct
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
LOCAL = "http://localhost:8001"
DENY = ["/admin", "/checkout", "/account", "/order/", "/wishlist", "/unsubscribe", "/sign-in", "/sign-up"]
S = requests.Session()
S.headers["User-Agent"] = "Mozilla/5.0 seo-test"


def locs(xml):
    return [re.sub(r"^https?://[^/]+", "", u) for u in re.findall(r"<loc>([^<]+)</loc>", xml)]


# robots.txt (frontend static + backend)
@pytest.mark.parametrize("path", ["/robots.txt", "/api/robots.txt"])
def test_robots(path):
    r = S.get(BASE_URL + path, timeout=30)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/plain")
    for d in DENY:
        assert f"Disallow: {d}\n" in r.text
    assert re.search(r"^Sitemap: https://\S+/sitemap.xml$", r.text, re.M)


# sitemap (frontend snapshot + backend live)
@pytest.mark.parametrize("path", ["/sitemap.xml", "/api/sitemap.xml"])
def test_sitemap(path):
    r = S.get(BASE_URL + path, timeout=30)
    assert r.status_code == 200 and "xml" in r.headers["content-type"]
    assert "<urlset" in r.text
    u = locs(r.text)
    for p in ["/", "/shop", "/collections", "/fit-builder", "/about", "/support", "/blog", "/collections/memes",
              "/collections/developer-ai", "/product/kaleshi-tee", "/policies/returns"]:
        assert p in u, p
    assert any(x.startswith("/blog/") for x in u)
    for bad in ["last-bench-gang-tee", "chill-maar-tee", "hinglish-humour", "coding-capsule", "deleted", "test-story-col"]:
        assert not any(bad in x for x in u), bad
    assert len(u) == len(set(u)), "duplicate urls"


def test_api_sitemap_fields_and_live_slugs():
    xml = S.get(BASE_URL + "/api/sitemap.xml", timeout=30).text
    assert xml.count("<changefreq>") == xml.count("<url>") == xml.count("<priority>")
    assert "<lastmod>" in xml
    u = locs(xml)
    cols = {c["slug"] for c in S.get(BASE_URL + "/api/collections", timeout=30).json()}
    assert cols == {x.split("/")[-1] for x in u if x.startswith("/collections/")}
    for x in [x for x in u if x.startswith("/product/")][:5]:
        assert S.get(BASE_URL + "/api/products/" + x.split("/")[-1], timeout=30).status_code == 200


# old slugs resolve to new collection
@pytest.mark.parametrize("old,new", [("hinglish-humour", "memes"), ("coding-capsule", "developer-ai")])
def test_old_slug(old, new):
    r = S.get(f"{BASE_URL}/api/collections/{old}", timeout=30)
    assert r.status_code == 200 and r.json()["slug"] == new
    assert S.get(f"{BASE_URL}/api/collections/does-not-exist", timeout=30).status_code == 404


# OG image
def test_og_image():
    r = S.get(BASE_URL + "/og-image.jpg", timeout=30)
    assert r.status_code == 200 and r.headers["content-type"].startswith("image/jpeg")
    b = r.content
    assert len(b) < 100 * 1024
    i = 2
    while i < len(b):
        marker, ln = b[i + 1], struct.unpack(">H", b[i + 2:i + 4])[0]
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack(">HH", b[i + 5:i + 9])
            assert (w, h) == (1200, 630)
            return
        i += 2 + ln
    pytest.fail("no SOF marker")


# HTTPS enforcement (internal)
def test_https_redirect():
    r = requests.get(LOCAL + "/api/config", headers={"X-Forwarded-Proto": "http"}, allow_redirects=False, timeout=30)
    assert r.status_code == 308 and r.headers["location"].startswith("https://")
    assert requests.get(LOCAL + "/api/config", timeout=30).status_code == 200
    assert requests.get(LOCAL + "/api/config", headers={"X-Forwarded-Proto": "https"}, timeout=30).status_code == 200
    assert S.get(BASE_URL + "/api/config", timeout=30).status_code == 200
