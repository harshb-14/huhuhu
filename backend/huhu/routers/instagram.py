"""Live Instagram feed strip: the brand's latest posts via the Instagram API with Instagram Login."""
import asyncio
import hashlib
import logging
import os
import time
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import APIRouter

from ..db import db

router = APIRouter(prefix="/api")
log = logging.getLogger("huhu.instagram")
GRAPH = "https://graph.instagram.com"
VERSION = "v23.0"
FIELDS = "id,media_type,media_url,thumbnail_url,permalink,caption,timestamp"
CACHE_S = 600
REFRESH_EVERY = timedelta(days=7)
_cache = {"at": 0.0, "data": None}
_lock = asyncio.Lock()


async def refresh_token() -> None:
    """Daily cron: keeps the long-lived token renewed even when nobody opens the site."""
    await _token(force=True)


async def _token(force: bool = False) -> str | None:
    env = os.environ.get("INSTAGRAM_ACCESS_TOKEN", "").strip()
    if not env:
        return None
    fp = hashlib.sha256(env.encode()).hexdigest()
    doc = await db.integrations.find_one({"key": "instagram"}, {"_id": 0})
    now = datetime.now(timezone.utc)
    if not doc or doc.get("env_fp") != fp:
        doc = {"key": "instagram", "env_fp": fp, "token": env, "refreshed_at": now.isoformat()}
        await db.integrations.update_one({"key": "instagram"}, {"$set": doc}, upsert=True)
    age = now - datetime.fromisoformat(doc["refreshed_at"])
    if age < (timedelta(days=1) if force else REFRESH_EVERY):  # Meta refuses refreshes on tokens under 24h old
        return doc["token"]
    try:
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.get(f"{GRAPH}/refresh_access_token", params={"grant_type": "ig_refresh_token", "access_token": doc["token"]})
        r.raise_for_status()
        token = r.json()["access_token"]
        await db.integrations.update_one({"key": "instagram"}, {"$set": {"token": token, "refreshed_at": now.isoformat()}})
        return token
    except (httpx.HTTPError, KeyError, ValueError):
        log.warning("Instagram token refresh failed; using the current token")
        return doc["token"]


def _post(x: dict) -> dict | None:
    img = x.get("thumbnail_url") if x.get("media_type") == "VIDEO" else x.get("media_url")
    if not img or not x.get("permalink"):
        return None
    return {"id": x["id"], "image": img, "url": x["permalink"], "video": x.get("media_type") == "VIDEO",
            "caption": (x.get("caption") or "")[:140], "at": x.get("timestamp")}


async def _fetch(token: str) -> list:
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.get(f"{GRAPH}/{VERSION}/me/media", params={"fields": FIELDS, "limit": 12, "access_token": token})
    if r.status_code in (401, 403) or (r.status_code == 400 and "OAuth" in r.text):
        log.error("Instagram token rejected (%s); add a fresh INSTAGRAM_ACCESS_TOKEN", r.status_code)
    r.raise_for_status()
    return [p for p in map(_post, r.json().get("data", [])) if p]


@router.get("/instagram/feed")
async def instagram_feed():
    async with _lock:
        if _cache["data"] is not None and time.time() - _cache["at"] < CACHE_S:
            return _cache["data"]
        token = await _token()
        if not token:
            return {"connected": False, "posts": []}
        try:
            data = {"connected": True, "posts": await _fetch(token)}
        except (httpx.HTTPError, ValueError):
            log.warning("Instagram feed fetch failed")
            return _cache["data"] or {"connected": True, "posts": []}
        _cache.update(at=time.time(), data=data)
        return data
