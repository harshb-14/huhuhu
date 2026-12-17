import re
import uuid
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pymongo import ReturnDocument

from ..auth import IN_ENV, ROLES, TEAM, admin_only, effective_role, team_only
from ..db import db, now_iso
from ..models import InviteIn, QikinkCfg, StockIn, CollectionIn, ComboIn, CouponIn, ProductIn, RoleIn, SettingsIn, StatusIn
from ..seed import THEMES
from ..services import email as mail, media, notify, fulfilment, payments, qikink, referrals, shiprocket
from .orders import reserve, restock
from .store import get_settings

router = APIRouter(prefix="/api", dependencies=[Depends(team_only)])
ADMIN = [Depends(admin_only)]


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


@router.get("/admin/stats", dependencies=ADMIN)
async def stats():
    placed = {"status": {"$nin": ["pending", "cancelled"]}}
    agg = await db.orders.aggregate([{"$match": placed}, {"$group": {"_id": None, "rev": {"$sum": "$total"}, "n": {"$sum": 1}}}]).to_list(1)
    live = {"active": {"$ne": False}}
    prods = await db.products.find(live, {"_id": 0, "name": 1, "stock": 1, "slug": 1}).to_list(500)
    return {"revenue": agg[0]["rev"] if agg else 0, "orders": agg[0]["n"] if agg else 0,
            "products": len(prods), "customers": await db.users.count_documents(IN_ENV),
            "low_stock": [{"name": p["name"], "slug": p["slug"], "left": sum(p["stock"].values())} for p in prods if sum(p["stock"].values()) < 15],
            "top": await db.products.find(live, {"_id": 0, "name": 1, "sold": 1, "images": 1}).sort("sold", -1).limit(5).to_list(5),
            "recent": await db.orders.find(placed, {"_id": 0}).sort("created_at", -1).limit(6).to_list(6),
            "carts": await db.carts.count_documents({"items.0": {"$exists": True}}),
            "integrations": {"razorpay": payments.client() is not None, "shiprocket": shiprocket.enabled(), "qikink": qikink.enabled() and qikink.env_name(),
                             "email": mail.enabled(), "uploads": media.enabled()}}


# ---- products
def _product_doc(body: ProductIn) -> dict:
    d = body.model_dump()
    d["slug"] = slugify(body.slug or body.name)
    keys = {f"{c['name']}|{s}" for c in d["colors"] for s in d["sizes"]}
    d["stock"] = {k: max(0, int(d["stock"].get(k, 0))) for k in keys}
    return d


@router.get("/admin/products")
async def products():
    return await db.products.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@router.post("/admin/products", dependencies=ADMIN)
async def create_product(body: ProductIn):
    miss = [m for ok, m in ((len(body.boys) >= 2, "2 photos worn by boys"), (len(body.girls) >= 2, "2 photos worn by girls"), (bool(body.video), "1 video")) if not ok]
    if miss:
        raise HTTPException(422, "New products need " + ", ".join(miss))
    d = _product_doc(body)
    if await db.products.find_one({"slug": d["slug"]}):
        d["slug"] += "-" + uuid.uuid4().hex[:4]
    d.update(id=str(uuid.uuid4()), rating=0, reviews_count=0, sold=0, created_at=now_iso())
    await db.products.insert_one(dict(d))
    return d


@router.put("/admin/products/{pid}", dependencies=ADMIN)
async def update_product(pid: str, body: ProductIn, bg: BackgroundTasks):
    d = _product_doc(body)
    if await db.products.find_one({"slug": d["slug"], "id": {"$ne": pid}}):
        raise HTTPException(409, "Another product already uses this name")
    old = await db.products.find_one({"id": pid}, {"_id": 0, "stock": 1})
    res = await db.products.find_one_and_update({"id": pid}, {"$set": d}, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not res:
        raise HTTPException(404, "Not found")
    back = [k for k, v in res["stock"].items() if v > 0 and (old or {}).get("stock", {}).get(k, 0) <= 0]
    if back and res.get("active", True):
        bg.add_task(notify.restock_alerts, res, back)
    return res


@router.delete("/admin/products/{pid}", dependencies=ADMIN)
async def archive_product(pid: str):
    if (await db.products.update_one({"id": pid}, {"$set": {"active": False}})).matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


# ---- collections
@router.get("/admin/collections", dependencies=ADMIN)
async def collections():
    return await db.collections.find({}, {"_id": 0}).sort("sort", 1).to_list(200)


@router.post("/admin/collections", dependencies=ADMIN)
async def upsert_collection(body: CollectionIn, slug: Optional[str] = None):
    d = body.model_dump()
    d["slug"] = slug or slugify(body.slug or body.title)
    d["updated_at"] = now_iso()
    if not slug and await db.collections.find_one({"slug": d["slug"]}):
        raise HTTPException(409, "A collection with this name exists")
    await db.collections.update_one({"slug": d["slug"]}, {"$set": d}, upsert=True)
    return d


# ---- orders
@router.get("/admin/orders")
async def orders(status: Optional[str] = None):
    f = {"status": status} if status else {"status": {"$ne": "pending"}}
    return await db.orders.find(f, {"_id": 0}).sort("created_at", -1).to_list(500)


@router.patch("/admin/orders/{oid}")
async def order_status(oid: str, body: StatusIn, bg: BackgroundTasks):
    o = await db.orders.find_one({"id": oid, "status": {"$ne": "pending"}}, {"_id": 0})
    if not o:
        raise HTTPException(404, "Not found")
    if body.status == "cancelled" and o["status"] != "cancelled":
        await restock(o["items"])
        p_ids = {i["product_id"] for i in o["items"]}
        async for p in db.products.find({"id": {"$in": list(p_ids)}, "active": {"$ne": False}}, {"_id": 0, "id": 1, "name": 1, "slug": 1, "images": 1}):
            bg.add_task(notify.restock_alerts, p, list({f'{i["color"]}|{i["size"]}' for i in o["items"] if i["product_id"] == p["id"]}))
    elif o["status"] == "cancelled" and body.status != "cancelled" and not await reserve(o["items"]):
        raise HTTPException(400, "Not enough stock to reopen this order")
    upd = {"status": body.status}
    if body.awb:
        upd.update(awb=body.awb.strip(), courier=(body.courier or "").strip())
    res = await db.orders.find_one_and_update({"id": oid}, {"$set": upd}, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if body.status != o["status"] and body.status in notify.ORDER_KINDS and body.status != "placed":
        bg.add_task(notify.order_email, res, body.status)
    if body.status == "delivered" and o["status"] != "delivered":
        bg.add_task(referrals.on_delivered, res)
    return res


@router.post("/admin/orders/{oid}/ship")
async def ship(oid: str, bg: BackgroundTasks):
    if not shiprocket.enabled():
        raise HTTPException(400, "Shiprocket isn't connected yet. Add your API user in settings or enter tracking manually.")
    o = await db.orders.find_one({"id": oid, "status": {"$in": ["placed", "processing"]}}, {"_id": 0})
    if not o:
        raise HTTPException(404, "Order not found or already shipped")
    info = await shiprocket.ship_order(o)
    upd = {**info, "status": "shipped" if info.get("awb") else "processing"}
    res = await db.orders.find_one_and_update({"id": oid}, {"$set": upd}, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if res["status"] == "shipped":
        bg.add_task(notify.order_email, res, "shipped")
    return res


# ---- qikink fulfilment
@router.get("/admin/qikink/status", dependencies=ADMIN)
async def qikink_status():
    return {"connected": qikink.enabled(), "env": qikink.env_name(), "auto_send": qikink.auto_send(), "states": qikink.STATES,
            "needs_attention": await db.orders.count_documents({"$or": [{"fulfilment.state": "failed"}, {"fulfilment.attention": {"$ne": None, "$exists": True}}], "status": {"$ne": "cancelled"}})}


@router.get("/admin/products/{pid}/qikink", dependencies=ADMIN)
async def get_qikink_cfg(pid: str):
    return await db.fulfilment_config.find_one({"product_id": pid}, {"_id": 0}) or {"product_id": pid, **QikinkCfg().model_dump()}


@router.put("/admin/products/{pid}/qikink", dependencies=ADMIN)
async def put_qikink_cfg(pid: str, body: QikinkCfg):
    if not await db.products.find_one({"id": pid}, {"_id": 1}):
        raise HTTPException(404, "Product not found")
    d = {**body.model_dump(), "product_id": pid, "updated_at": now_iso()}
    await db.fulfilment_config.update_one({"product_id": pid}, {"$set": d}, upsert=True)
    return d


@router.post("/admin/orders/{oid}/qikink")
async def send_to_qikink(oid: str):
    try:
        return await fulfilment.send(oid)
    except qikink.QikinkError as e:
        raise HTTPException(502 if e.retryable else 400, e.message)


@router.post("/admin/orders/{oid}/qikink/sync")
async def sync_from_qikink(oid: str):
    o = await db.orders.find_one({"id": oid, "fulfilment.state": "sent"}, {"_id": 0})
    if not o:
        raise HTTPException(404, "This order hasn't been sent to Qikink")
    try:
        return await fulfilment.sync(o)
    except qikink.QikinkError as e:
        raise HTTPException(502 if e.retryable else 400, e.message)


# ---- coupons
@router.get("/admin/coupons", dependencies=ADMIN)
async def coupons():
    return await db.coupons.find({}, {"_id": 0}).to_list(200)


@router.post("/admin/coupons", dependencies=ADMIN)
async def upsert_coupon(body: CouponIn):
    d = {**body.model_dump(), "code": body.code.strip().upper()}
    await db.coupons.update_one({"code": d["code"]}, {"$set": d}, upsert=True)
    return d


@router.get("/admin/combos", dependencies=ADMIN)
async def combos():
    return (await get_settings())["combos"]


@router.put("/admin/combos", dependencies=ADMIN)
async def save_combos(body: List[ComboIn]):
    if len({c.id for c in body}) != len(body):
        raise HTTPException(400, "Each combo needs a unique id")
    data = [c.model_dump() for c in body]
    await db.settings.update_one({"id": "store"}, {"$set": {"combos": data}}, upsert=True)
    return data


# ---- settings / theme / uploads
@router.get("/admin/settings", dependencies=ADMIN)
async def settings():
    return {"settings": await get_settings(), "themes": THEMES}


@router.put("/admin/settings", dependencies=ADMIN)
async def save_settings(body: SettingsIn):
    if body.theme not in THEMES:
        raise HTTPException(400, "Unknown theme")
    await db.settings.update_one({"id": "store"}, {"$set": body.model_dump(exclude_unset=True)}, upsert=True)
    return await get_settings()


@router.get("/admin/upload-signature", dependencies=ADMIN)
async def upload_signature():
    if not media.enabled():
        raise HTTPException(400, "Photo uploads need your Cloudinary keys. You can paste image links meanwhile.")
    return media.upload_signature("huhuhu/products")


# ---- stock (staff can do this)
@router.patch("/admin/products/{pid}/stock")
async def set_stock(pid: str, body: StockIn, bg: BackgroundTasks):
    p = await db.products.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Not found")
    bad = [k for k, v in body.stock.items() if k not in p["stock"] or not 0 <= v <= 100000]
    if bad:
        raise HTTPException(422, f"Unknown colour/size or bad number: {', '.join(bad)}")
    stock = {**p["stock"], **body.stock}
    await db.products.update_one({"id": pid}, {"$set": {"stock": stock, "updated_at": now_iso()}})
    back = [k for k, v in stock.items() if v > 0 and p["stock"].get(k, 0) <= 0]
    if back and p.get("active", True):
        bg.add_task(notify.restock_alerts, p, back)
    return {"ok": True, "stock": stock}


# ---- team: owner manages everyone; admins manage staff and customers only
def _can_manage(me: dict, role: str) -> bool:
    return me["role"] == "owner" or (me["role"] == "admin" and role in ("staff", "member"))


@router.get("/users", dependencies=ADMIN)
async def list_users(me: dict = Depends(admin_only), q: str = "", team: bool = False):
    query = dict(IN_ENV)
    if team:
        query["role"] = {"$in": list(TEAM)}
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"email": rx}, {"name": rx}]
    people = await db.users.find(query, {"_id": 0, "user_id": 1, "email": 1, "name": 1, "role": 1, "created_at": 1}).sort("created_at", -1).to_list(500)
    return {"roles": [r for r in ROLES if _can_manage(me, r)], "me": me["user_id"], "my_role": me["role"],
            "users": [{**p, "role": effective_role(p.get("role"))} for p in people],
            "invites": await db.invites.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)}


@router.patch("/users/{user_id}/role", dependencies=ADMIN)
async def set_role(user_id: str, body: RoleIn, me: dict = Depends(admin_only)):
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    current = effective_role(target.get("role"))
    if body.role not in ROLES or not _can_manage(me, body.role) or not _can_manage(me, current):
        raise HTTPException(status_code=403, detail="Only the owner can change admins and owners")
    if current == "owner" and body.role != "owner" and await db.users.count_documents({"role": "owner", **IN_ENV}) <= 1:
        raise HTTPException(status_code=409, detail="Keep at least one owner")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    return {"user_id": user_id, "role": body.role}


@router.post("/invites", dependencies=ADMIN)
async def invite(body: InviteIn, me: dict = Depends(admin_only)):
    """Team invite by email: applied on that person's first verified sign-in, or now if they already have an account."""
    if not _can_manage(me, body.role):
        raise HTTPException(403, "Only the owner can add admins and owners")
    email = body.email.lower()
    user = await db.users.find_one({"email": email, **IN_ENV}, {"_id": 0})
    if user:
        current = effective_role(user.get("role"))
        if not _can_manage(me, current):
            raise HTTPException(403, "Only the owner can change admins and owners")
        if current == "owner" and body.role != "owner" and await db.users.count_documents({"role": "owner", **IN_ENV}) <= 1:
            raise HTTPException(409, "Keep at least one owner")
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"role": body.role}})
        return {"ok": True, "applied": True}
    await db.invites.update_one({"email": email}, {"$set": {"email": email, "role": body.role, "invited_by": me["email"], "created_at": now_iso()}}, upsert=True)
    return {"ok": True, "applied": False}


@router.delete("/invites/{email}", dependencies=ADMIN)
async def cancel_invite(email: str, me: dict = Depends(admin_only)):
    inv = await db.invites.find_one({"email": email.lower()}, {"_id": 0})
    if not inv:
        raise HTTPException(404, "Not found")
    if not _can_manage(me, inv["role"]):
        raise HTTPException(403, "Only the owner can remove admin invites")
    await db.invites.delete_one({"email": email.lower()})
    return {"ok": True}
