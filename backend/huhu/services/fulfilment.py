"""Sends paid orders to Qikink and keeps their status in step.

Order field `fulfilment` = {state: sending|sent|failed, qikink_order_id, qikink_status, error, attention, sent_at, synced_at}.
Per-product Qikink settings live in the `fulfilment_config` collection (kept out of the public product documents).
"""
from ..db import db, log, now_iso
from . import notify, qikink, referrals
from .qikink import QikinkError

MAIL = ("shipped", "out_for_delivery", "delivered")


async def configs_for(order: dict) -> dict:
    ids = list({i["product_id"] for i in order["items"]})
    return {c["product_id"]: c async for c in db.fulfilment_config.find({"product_id": {"$in": ids}}, {"_id": 0})}


async def send(order_id: str) -> dict:
    """Create the order at Qikink once. Raises QikinkError (also recorded on the order) if it can't."""
    if not qikink.enabled():
        raise QikinkError("Qikink isn't connected: set QIKINK_CLIENT_ID and QIKINK_CLIENT_SECRET")
    # Claim the order so two clicks / a cron retry can't send it twice.
    claimed = await db.orders.find_one_and_update(
        {"id": order_id, "payment_status": "paid", "status": {"$nin": ["cancelled", "delivered"]}, "fulfilment.state": {"$nin": ["sending", "sent"]}},
        {"$set": {"fulfilment.state": "sending", "fulfilment.error": None}}, projection={"_id": 0})
    if not claimed:
        raise QikinkError("Order is unpaid, closed, or already sent to Qikink")
    try:
        payload = qikink.build_payload(claimed, await configs_for(claimed))
        qid = await qikink.create_order(payload)
    except QikinkError as e:
        await db.orders.update_one({"id": order_id}, {"$set": {"fulfilment.state": "failed", "fulfilment.error": e.message, "fulfilment.retryable": e.retryable, "fulfilment.failed_at": now_iso()}})
        log.warning("qikink send failed for %s: %s", claimed["order_number"], e.message)
        raise
    upd = {"fulfilment.state": "sent", "fulfilment.qikink_order_id": qid, "fulfilment.sent_at": now_iso(), "fulfilment.error": None, "fulfilment.retryable": False}
    if claimed["status"] == "placed":
        upd["status"] = "processing"
    return await db.orders.find_one_and_update({"id": order_id}, {"$set": upd}, projection={"_id": 0}, return_document=True)


async def sync(order: dict) -> dict:
    """Pull one order's status from Qikink and apply it (forward moves only; customer emailed on shipped/delivered)."""
    f = order.get("fulfilment") or {}
    info = await qikink.fetch_order(f["qikink_order_id"], order["order_number"])
    if info is None:
        return order
    stage, note = qikink.map_status(info["qikink_status"])
    upd = {"fulfilment.qikink_status": info["qikink_status"], "fulfilment.attention": note, "fulfilment.synced_at": now_iso()}
    if info["awb"]:
        upd.update(awb=info["awb"], courier=info["courier"], tracking_link=info["tracking_link"])
    moved = bool(stage) and qikink.RANK[stage] > qikink.RANK.get(order["status"], -1) and order["status"] != "cancelled"
    if moved:
        upd["status"] = stage
    res = await db.orders.find_one_and_update({"id": order["id"]}, {"$set": upd}, projection={"_id": 0}, return_document=True)
    if moved and stage in MAIL:
        await notify.order_email(res, stage)
    if moved and stage == "delivered":
        await referrals.on_delivered(res)
    return res


async def sync_open(limit: int = 100) -> dict:
    """Cron job: refresh every order that is out at Qikink and not finished. Stays under Qikink's 60 calls/min."""
    q = {"fulfilment.state": "sent", "status": {"$nin": ["delivered", "cancelled"]}}
    done = failed = 0
    async for o in db.orders.find(q, {"_id": 0}).sort("fulfilment.synced_at", 1).limit(limit):
        try:
            await sync(o)
            done += 1
        except QikinkError as e:
            failed += 1
            log.warning("qikink sync %s: %s", o["order_number"], e.message)
            if e.retryable:
                break
    return {"synced": done, "failed": failed}


async def retry_failed(limit: int = 20) -> int:
    """Cron job: re-send orders that failed for a temporary reason (outage, rate limit). Data errors wait for an admin."""
    n = 0
    async for o in db.orders.find({"fulfilment.state": "failed", "fulfilment.retryable": True}, {"_id": 0, "id": 1}).limit(limit):
        try:
            await send(o["id"])
            n += 1
        except QikinkError:
            pass
    return n


async def auto_send(order: dict) -> None:
    """After payment: send straight away when QIKINK_AUTO=1. Failures are recorded on the order, never raised."""
    if qikink.enabled() and qikink.auto_send():
        try:
            await send(order["id"])
        except QikinkError:
            pass
