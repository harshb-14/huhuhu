"""Where the starter photos live: the Cloudinary folder `huhuhu/seed/` (filled once by scripts/migrate_images.py).
Override with SEED_IMAGE_BASE to host them anywhere else (must end with /)."""
import os

BASE = os.environ.get("SEED_IMAGE_BASE") or f"https://res.cloudinary.com/{os.environ.get('CLOUDINARY_CLOUD_NAME', 'demo')}/image/upload/huhuhu/seed/"
