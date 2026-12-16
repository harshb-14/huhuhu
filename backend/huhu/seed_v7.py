"""v7: a styled full-body Full Fit for every tee that had none (insert only if missing)."""
import uuid

from .db import db, now_iso

from .seed_images import BASE as U
FITS = [  # (slug, title, tagline, tee slug, sweatpants slug, photo)
    ("kal-se-pakka-fit", "Kal Se Pakka Fit", "The 'from tomorrow, for sure' tee on cloud fleece. Monday-motivation energy.", "kal-se-pakka-tee", "cloud-fleece-sweatpants", "3766b6a3f0cd2835c0a5004532d9d20530afa767d02abdce35ea4d60a0b7e72d.jpeg"),
    ("last-bench-fit", "Last Bench Gang Fit", "Back-row legends tee + code joggers. Attendance optional.", "last-bench-gang-tee", "code-mode-joggers", "dac40245a47aa0033f9587c1de79eb5c8fa28c28678966691760bb5e6144d673.jpeg"),
    ("kaleshi-fit", "Kaleshi Fit", "Loud tee, washed baggies. Starts the argument, wins it too.", "kaleshi-tee", "acid-wash-baggy-sweatpants", "0682d1afc064280aa0eba6246e414123ed6a2e2e88cb4bc953229ee9bfc45a14.jpeg"),
    ("chill-maar-fit", "Chill Maar Fit", "Cherry red tee on jet black fleece. Zero stress, full style.", "chill-maar-tee", "cloud-fleece-sweatpants", "060cd43814f2552e569f90d31e87bb59a7a63cc3fd9c0dba7d49ca8612c7e85a.jpeg"),
    ("red-flag-fit", "Red Flag Fit", "Certified red flag tee + mascot sweats. Warning: main character.", "red-flag-tee", "mascot-peek-sweatpants", "ba918ec3c8f12da00b8148f58de7357cf5049d814082e99692546d701b1b5751.jpeg"),
    ("beige-flag-fit", "Beige Flag Fit", "Off-white beige flag tee on acid-wash baggies. Quietly iconic.", "beige-flag-tee", "acid-wash-baggy-sweatpants", "14f6c300aa0afde68f98d07e3f4ccf21783eb76a038cb5d22680928e2cf78579.jpeg"),
    ("debugging-fit", "Debugging Fit", "Hoodie-guy debugging tee + code joggers. It works on my machine.", "hoodie-guy-debugging-tee", "code-mode-joggers", "c6300fc9112eebf717d000caee468ab09e46565c55279ffeae9ba6f351a18d21.jpeg"),
]


async def migrate_v7():
    for n, (slug, title, tagline, tee, sweats, photo) in enumerate(FITS):
        ids = {p["slug"]: p["id"] async for p in db.products.find({"slug": {"$in": [tee, sweats]}}, {"slug": 1, "id": 1})}
        if len(ids) < 2:
            continue
        await db.outfits.update_one({"slug": slug}, {"$setOnInsert": {
            "id": str(uuid.uuid4()), "slug": slug, "title": title, "tagline": tagline, "image": U + photo, "products": [ids[tee], ids[sweats]],
            "active": True, "sort": 20 + n, "created_at": now_iso(), "updated_at": now_iso()}}, upsert=True)
    await db.settings.update_one({"id": "store"}, {"$set": {"seed_version": 7}})
