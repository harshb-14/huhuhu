"""Private file storage on Cloudinary (free tier). Ticket photos are uploaded as `authenticated`
assets, so they are never reachable by URL; only the backend can fetch them (admin-gated route)."""
import os

import cloudinary
import cloudinary.uploader
import cloudinary.utils
import requests

APP_NAME = "huhuhu-store"


def _configure() -> None:
    name, key, secret = (os.environ.get(k) for k in ("CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"))
    if not (name and key and secret):
        raise RuntimeError("Cloudinary is not configured")
    cloudinary.config(cloud_name=name, api_key=key, api_secret=secret, secure=True)


def put_object(path: str, data: bytes, content_type: str) -> dict:
    """`path` is e.g. huhuhu-store/tickets/<id>.jpg; stored under that id without the extension."""
    _configure()
    public_id = path.rsplit(".", 1)[0]
    res = cloudinary.uploader.upload(data, public_id=public_id, type="authenticated", resource_type="image", overwrite=False)
    return {"path": f"{res['public_id']}.{res.get('format', path.rsplit('.', 1)[-1])}", "size": res.get("bytes", len(data))}


def get_object(path: str) -> tuple:
    _configure()
    public_id, fmt = path.rsplit(".", 1)
    url = cloudinary.utils.private_download_url(public_id, fmt, resource_type="image", type="authenticated")
    resp = requests.get(url, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")
