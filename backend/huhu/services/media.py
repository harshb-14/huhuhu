import os
import time

import cloudinary.utils


def enabled() -> bool:
    return all(os.environ.get(k) for k in ("CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"))


def upload_signature(folder: str) -> dict:
    ts = int(time.time())
    sig = cloudinary.utils.api_sign_request({"timestamp": ts, "folder": folder}, os.environ["CLOUDINARY_API_SECRET"])
    return {"signature": sig, "timestamp": ts, "folder": folder,
            "cloud_name": os.environ["CLOUDINARY_CLOUD_NAME"], "api_key": os.environ["CLOUDINARY_API_KEY"]}
