"""One-off: move every photo off the old Emergent CDN into Cloudinary and rewrite the URLs stored in MongoDB.

Run from backend/ with the production env loaded (MONGO_URL, DB_NAME, CLOUDINARY_*):
    python scripts/migrate_images.py --dry-run     # list what would move
    python scripts/migrate_images.py               # upload + rewrite

Starter photos go to huhuhu/seed/<hash>, anything an admin uploaded goes to huhuhu/uploads/<name>.
Safe to re-run: existing Cloudinary assets are reused, and rewritten docs no longer match.
"""
import asyncio
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

import cloudinary
import cloudinary.uploader
import httpx
from motor.motor_asyncio import AsyncIOMotorClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
except ImportError:
    pass

OLD = re.compile(r"https://(?:static\.prod-images\.emergentagent\.com|customer-assets-[a-z0-9]+\.emergentagent\.net)/[^\s\"'<>)]+")
DRY = "--dry-run" in sys.argv
JOB = "e33d10a7-b2b7-4ad4-a2ce-d90d39e6600d"  # the old CDN folder the starter photos were published under


def target(url: str, cloud: str) -> tuple[str, str]:
    """(cloudinary public_id, new delivery url) for an old URL."""
    name = os.path.splitext(os.path.basename(urlparse(url).path))[0]
    folder = "huhuhu/seed" if "/jobs/" in url else "huhuhu/uploads"
    pid = f"{folder}/{name}"
    ext = os.path.splitext(urlparse(url).path)[1] or ".jpeg"
    return pid, f"https://res.cloudinary.com/{cloud}/image/upload/{pid}{ext}"


def walk(v, fn):
    if isinstance(v, str):
        return fn(v)
    if isinstance(v, dict):
        return {k: walk(x, fn) for k, x in v.items()}
    if isinstance(v, list):
        return [walk(x, fn) for x in v]
    return v


async def main():
    cloud = os.environ["CLOUDINARY_CLOUD_NAME"]
    cloudinary.config(cloud_name=cloud, api_key=os.environ["CLOUDINARY_API_KEY"], api_secret=os.environ["CLOUDINARY_API_SECRET"], secure=True)
    db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    names = [n for n in await db.list_collection_names() if not n.startswith("system.")]
    found: set[str] = set()
    for n in names:
        async for d in db[n].find({}, {"_id": 0}):
            walk(d, lambda s: found.update(OLD.findall(s)) or s)
    # Every starter photo the seed code references (the code reads them from huhuhu/seed/ on Cloudinary),
    # so a brand-new database works too, not only one that already holds old URLs.
    seed_dir = Path(__file__).resolve().parents[1] / "huhu"
    for f in seed_dir.glob("*.py"):
        for h in set(re.findall(r"\b[0-9a-f]{64}\b", f.read_text())):
            found.add(f"https://static.prod-images.emergentagent.com/jobs/{JOB}/images/{h}.jpeg")
    print(f"{len(found)} distinct old image URLs (database + seed code)")
    mapping: dict[str, str] = {}
    async with httpx.AsyncClient(timeout=60, follow_redirects=True) as http:
        for url in sorted(found):
            pid, new = target(url, cloud)
            mapping[url] = new
            if DRY:
                print("would move", url[-60:], "->", pid)
                continue
            r = await http.get(url)
            if r.status_code != 200:
                print("SKIP (download failed", r.status_code, ")", url)
                mapping.pop(url)
                continue
            await asyncio.to_thread(cloudinary.uploader.upload, r.content, public_id=pid, overwrite=False, resource_type="image")
            print("moved", pid)
    if DRY:
        return
    rewrite = lambda s: OLD.sub(lambda m: mapping.get(m.group(0), m.group(0)), s)  # noqa: E731
    changed = 0
    for n in names:
        async for d in db[n].find({}):
            _id = d.pop("_id")
            new = walk(d, rewrite)
            if new != d:
                await db[n].replace_one({"_id": _id}, new)
                changed += 1
    print(f"rewrote {changed} documents")


asyncio.run(main())
