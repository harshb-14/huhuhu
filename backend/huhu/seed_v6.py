"""v6: full-body look photos for the Full Fits and real sweatpants product shots (only where the reused placeholder is still in place)."""
from .db import db

from .seed_images import BASE as U
LOOKS = {
    "peeking-full-fit": U + "2a50defd7b835e4b38d5ab571075624e341dc0359ac83d6154ad66463d40d349.jpeg",
    "delhi-2099-fit": U + "5f6a87a4d661124a96b6c74d42eddfbb7a41252617ec2227df2ef6d7f43abc35.jpeg",
    "horn-ok-fit": U + "3a237e7382d2b9f4bd5b0455d07f51d5b8af259e13bcecaf91d780e19fb1b499.jpeg",
    "dev-mode-fit": U + "bef7f3f52d0cbdb6b6cc9626a4eb4820d908d476626ba1ea36630cdfaba7cbf9.jpeg",
    "aura-tee-fit": U + "dc0f0819b463f85211f1d6f458fbc7e7325261798b30fdc1ef16012a02a4efa1.jpeg",
}
# slug: (product shot, boys looks, girls looks, product the placeholder was copied from)
SWEATS = {
    "cloud-fleece-sweatpants": (U + "f57b273fab7a1be3ae77e316e3fba5d1409bb02c077639de2bc3161c3b4956ec.jpeg", [], [LOOKS["horn-ok-fit"]], "peeking-hoodie-guy-hoodie"),
    "mascot-peek-sweatpants": (U + "f17da8145b917e63f010b3564efbb1954e3e67fa978ee611a153d94e01418a75.jpeg", [LOOKS["peeking-full-fit"]], [], "horn-ok-please-hoodie"),
    "acid-wash-baggy-sweatpants": (U + "9e9540e7e348339ec9cb59f854826839d22b856c20bb2fbbc694fe5c44517862.jpeg", [LOOKS["delhi-2099-fit"]], [LOOKS["aura-tee-fit"]], "new-delhi-2099-hoodie"),
    "code-mode-joggers": (U + "1cd67820c6be1d5f19d7ed27108cb244352796a321517c632d7c028f0b02efae.jpeg", [LOOKS["dev-mode-fit"]], [], "github-graph-huhuhu-tee"),
}


async def migrate_v6():
    for slug, img in LOOKS.items():
        await db.outfits.update_one({"slug": slug, "image": {"$in": [None, ""]}}, {"$set": {"image": img}})
    for slug, (shot, boys, girls, src_slug) in SWEATS.items():
        src = await db.products.find_one({"slug": src_slug}, {"images": 1}) or {}
        await db.products.update_one({"slug": slug, "images": src.get("images", [])}, {"$set": {"images": [shot], "boys": boys, "girls": girls}})
    await db.settings.update_one({"id": "store"}, {"$set": {"seed_version": 6}})
