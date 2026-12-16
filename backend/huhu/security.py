import os
import time
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, Request
from pymongo import ReturnDocument
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import RedirectResponse

from .db import db

# Entries our own infrastructure appends after the real client's IP in X-Forwarded-For.
# Measured chain here: "<client>, <CDN edge>, <load balancer>" -> 2 trusted entries after the client.
PROXY_HOPS = int(os.environ.get("TRUSTED_PROXY_HOPS") or 2)


def client_ip(request: Request) -> str:
    """Real client IP, counted from the right so a spoofed X-Forwarded-For prefix can't change it."""
    parts = [p.strip() for p in (request.headers.get("x-forwarded-for") or "").split(",") if p.strip()]
    if len(parts) > PROXY_HOPS:
        return parts[-(PROXY_HOPS + 1)]
    return parts[0] if parts else (request.client.host if request.client else "")


async def hit(key: str, limit: int, window: int):
    """Fixed-window counter in MongoDB: shared by every worker/instance and survives restarts; TTL index cleans up."""
    start = int(time.time()) // window * window
    doc = await db.rate_hits.find_one_and_update(
        {"_id": f"{key}|{start}"},
        {"$inc": {"n": 1}, "$setOnInsert": {"exp": datetime.fromtimestamp(start + window, timezone.utc) + timedelta(minutes=5)}},
        upsert=True, return_document=ReturnDocument.AFTER)
    if doc["n"] > limit:
        raise HTTPException(429, "Too many requests. Take a breather and try again.")


def rate_limit(bucket: str, limit: int, window: int):
    async def dep(request: Request):
        await hit(f"{bucket}|{client_ip(request)}", limit, window)
    return dep


# Public catalogue reads: browsers/CDNs may reuse them briefly and refresh in the background (admin edits show within ~30s).
PUBLIC_GET = ("/api/config", "/api/products", "/api/collections", "/api/outfits", "/api/fits/", "/api/blog", "/api/campaigns")


class SecurityHeaders(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        if request.headers.get("x-forwarded-proto") == "http" and request.method in ("GET", "HEAD"):  # enforce HTTPS behind proxies
            return RedirectResponse(str(request.url.replace(scheme="https")), status_code=308)
        resp = await call_next(request)
        if (request.method == "GET" and resp.status_code == 200 and "authorization" not in request.headers
                and request.url.path.startswith(PUBLIC_GET) and "cache-control" not in resp.headers):
            resp.headers["Cache-Control"] = "public, max-age=30, stale-while-revalidate=300"
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        resp.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        resp.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        # API responses are JSON, images, invoices or email previews: nothing here may run scripts or be framed elsewhere.
        resp.headers.setdefault("Content-Security-Policy", "default-src 'none'; img-src 'self' https: data:; style-src 'unsafe-inline' https:; font-src https: data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        return resp
