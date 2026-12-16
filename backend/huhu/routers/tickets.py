"""Customer support tickets: anyone can raise one; the team replies and resolves within the 48-hour promise."""
import hmac
import secrets
from datetime import datetime, timedelta, timezone
import uuid
from typing import Annotated, List, Literal, Optional

import requests
from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, Response, UploadFile
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, EmailStr, Field
from pymongo import ReturnDocument

from ..auth import admin_only, team_only
from ..db import db, now_iso
from ..security import hit, rate_limit
from ..services import notify
from ..services import templates as tpl
from ..services.storage import APP_NAME, get_object, put_object

router = APIRouter(prefix="/api")
SLA = timedelta(hours=48)
CATEGORIES = ("order", "delivery", "exchange", "refund", "payment", "product", "account", "other")
PUBLIC = {"_id": 0, "number": 1, "status": 1, "attachments": 1, "category": 1, "subject": 1, "created_at": 1, "due_at": 1, "resolved_at": 1, "order_number": 1,
          "messages": 1, "name": 1}


class TicketIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    phone: str = Field("", pattern=r"^([6-9]\d{9})?$")
    order_number: str = Field("", max_length=20, pattern=r"^[A-Za-z0-9-]*$")
    category: Literal[CATEGORIES]
    subject: str = Field(min_length=4, max_length=120)
    message: str = Field(min_length=10, max_length=2000)
    attachments: List[Annotated[str, Field(max_length=40)]] = Field([], max_length=3)


class TicketUpdate(BaseModel):
    reply: str = Field("", max_length=2000)
    status: Optional[Literal["open", "in_progress", "resolved"]] = None


async def _number() -> str:
    """Random (not sequential) ticket numbers so they can't be walked one by one."""
    while True:
        no = f"TKT{secrets.randbelow(9 * 10**7) + 10**7}"
        if not await db.tickets.find_one({"number": no}, {"_id": 1}):
            return no


async def _mail(t: dict, kind: str, ref: str):
    subject, html = tpl.ticket_email(t, kind, notify.site())
    await notify._once(ref, kind, t["email"], subject, html)


@router.post("/tickets", dependencies=[Depends(rate_limit("tickets", 5, 3600))])
async def raise_ticket(body: TicketIn, bg: BackgroundTasks):
    now = datetime.now(timezone.utc)
    t = {**body.model_dump(), "email": body.email.lower(), "number": await _number(), "key": secrets.token_urlsafe(16), "status": "open", "created_at": now.isoformat(),
         "due_at": (now + SLA).isoformat(), "messages": [{"by": "customer", "text": body.message, "at": now.isoformat()}]}
    since = (now - timedelta(hours=2)).isoformat()
    files = await db.ticket_files.find({"id": {"$in": t["attachments"]}, "ticket": None, "created_at": {"$gte": since}}, {"_id": 0, "id": 1, "name": 1}).to_list(3)
    t["attachments"] = files
    await db.ticket_files.update_many({"id": {"$in": [f["id"] for f in files]}}, {"$set": {"ticket": t["number"]}, "$unset": {"uploaded": ""}})
    await db.tickets.insert_one(dict(t))
    bg.add_task(_mail, t, "ticket_opened", f"ticket:{t['number']}")
    s = await db.settings.find_one({"id": "store"}, {"_id": 0, "support_email": 1})
    if (s or {}).get("support_email"):
        subject, html = tpl.ticket_email(t, "ticket_new_team", notify.site())
        bg.add_task(notify._once, f"ticket-team:{t['number']}", "ticket_new_team", s["support_email"], subject, html)
    return {"number": t["number"], "key": t["key"], "due_at": t["due_at"]}


IMAGE_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
MAGIC = {"image/jpeg": b"\xff\xd8\xff", "image/png": b"\x89PNG", "image/webp": b"RIFF"}
MAX_PHOTO = 5 * 1024 * 1024


@router.post("/tickets/upload", dependencies=[Depends(rate_limit("ticket-upload", 12, 3600))])
async def upload_ticket_photo(file: UploadFile = File(...)):
    """Photo for a ticket (damaged piece, wrong size, parcel). Linked to the ticket when it is raised."""
    data = await file.read(MAX_PHOTO + 1)
    ext = IMAGE_TYPES.get(file.content_type or "")
    if not ext or not data.startswith(MAGIC[file.content_type]) or (ext == "webp" and data[8:12] != b"WEBP"):
        raise HTTPException(415, "Upload a JPG, PNG or WebP photo")
    if len(data) > MAX_PHOTO:
        raise HTTPException(413, "Photo is over 5 MB")
    fid = str(uuid.uuid4())
    try:
        res = await run_in_threadpool(put_object, f"{APP_NAME}/tickets/{fid}.{ext}", data, file.content_type)
    except (requests.RequestException, RuntimeError):
        raise HTTPException(503, "Photo upload is unavailable right now. Raise the ticket and we'll ask for photos by email.")
    await db.ticket_files.insert_one({"id": fid, "path": res["path"], "type": file.content_type, "size": res.get("size", len(data)),
                                      "name": (file.filename or "photo")[:80], "ticket": None, "created_at": now_iso(), "uploaded": datetime.now(timezone.utc)})
    return {"id": fid, "name": (file.filename or "photo")[:80]}


@router.get("/admin/tickets/files/{fid}", dependencies=[Depends(team_only)])
async def ticket_photo(fid: str):
    f = await db.ticket_files.find_one({"id": fid, "ticket": {"$ne": None}}, {"_id": 0})
    if not f:
        raise HTTPException(404, "Photo not found")
    try:
        data, _ = await run_in_threadpool(get_object, f["path"])
    except (requests.RequestException, RuntimeError):
        raise HTTPException(503, "Couldn't load the photo, try again")
    return Response(data, media_type=f["type"], headers={"Cache-Control": "private, max-age=86400"})


QUICK_DEFAULTS = [
    {"title": "Size exchange", "text": "Hi {name}, no stress at all! Your size exchange for {order} is approved. Our courier partner will pick up the piece in 2-3 days; keep it unworn with the tags on. Your new size ships as soon as the pickup is scanned."},
    {"title": "Delivery delay", "text": "Hi {name}, sorry for the wait on {order}. We checked with our courier partner: it's moving and should reach you within 2-3 days. We'll keep an eye on it and update you here if anything changes."},
    {"title": "Refund status", "text": "Hi {name}, your refund for {order} has been processed to your original payment method. Banks and UPI apps usually show it within 5-7 working days."},
    {"title": "Damaged or wrong piece", "text": "Hi {name}, really sorry about this. Thanks for the photos. We're sending a fresh piece for {order} right away at no cost, and our courier will collect the old one."},
    {"title": "Cancel before dispatch", "text": "Hi {name}, done! {order} is cancelled before dispatch. The full amount goes back to your original payment method within 5-7 working days."},
    {"title": "Address change", "text": "Hi {name}, we've updated the delivery address for {order}. If it has already shipped, our courier will call you to confirm."},
]


class QuickReplyIn(BaseModel):
    title: str = Field(min_length=2, max_length=40)
    text: str = Field(min_length=5, max_length=1000)


@router.get("/admin/ticket-replies", dependencies=[Depends(team_only)])
async def quick_replies():
    if not await db.ticket_replies.count_documents({}):
        await db.ticket_replies.insert_many([{**q, "id": str(uuid.uuid4()), "sort": i, "created_at": now_iso()} for i, q in enumerate(QUICK_DEFAULTS)])
    return await db.ticket_replies.find({}, {"_id": 0}).sort("sort", 1).to_list(50)


@router.post("/admin/ticket-replies", dependencies=[Depends(admin_only)])
async def add_quick_reply(body: QuickReplyIn):
    doc = {**body.model_dump(), "id": str(uuid.uuid4()), "sort": ((await db.ticket_replies.find_one({}, {"sort": 1}, sort=[("sort", -1)])) or {"sort": -1})["sort"] + 1, "created_at": now_iso()}
    await db.ticket_replies.insert_one(dict(doc))
    return doc


@router.put("/admin/ticket-replies/{rid}", dependencies=[Depends(admin_only)])
async def edit_quick_reply(rid: str, body: QuickReplyIn):
    res = await db.ticket_replies.find_one_and_update({"id": rid}, {"$set": body.model_dump()}, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not res:
        raise HTTPException(404, "Not found")
    return res


@router.delete("/admin/ticket-replies/{rid}", dependencies=[Depends(admin_only)])
async def delete_quick_reply(rid: str):
    await db.ticket_replies.delete_one({"id": rid})
    return {"ok": True}


@router.get("/tickets/{number}", dependencies=[Depends(rate_limit("ticket-view", 30, 600))])
async def ticket_status(number: str, email: str = Query("", max_length=120), key: str = Query("", max_length=64)):
    """Private link (number + secret key from the email) or number + email, throttled per email."""
    number, email = number.strip().upper()[:20], email.strip().lower()
    if key:
        t = await db.tickets.find_one({"number": number, "key": {"$exists": True}}, {**PUBLIC, "key": 1})
        if not t or not hmac.compare_digest(t.pop("key"), key):
            raise HTTPException(404, "This ticket link isn't valid. Check it with your ticket number and email.")
        return t
    if not email:
        raise HTTPException(422, "Enter the email you used for the ticket")
    await hit(f"ticket-email|{email}", 10, 3600)
    t = await db.tickets.find_one({"number": number, "email": email}, PUBLIC)
    if not t:
        raise HTTPException(404, "No ticket with that number and email")
    return t


@router.get("/admin/tickets", dependencies=[Depends(team_only)])
async def list_tickets(status: str = Query("active", pattern=r"^(active|open|in_progress|resolved|all)$")):
    q = {} if status == "all" else {"status": {"$in": ["open", "in_progress"]}} if status == "active" else {"status": status}
    rows = await db.tickets.find(q, {"_id": 0}).sort("created_at", -1).limit(300).to_list(300)
    now = now_iso()
    counts = {s: await db.tickets.count_documents({"status": s}) for s in ("open", "in_progress", "resolved")}
    overdue = await db.tickets.count_documents({"status": {"$in": ["open", "in_progress"]}, "due_at": {"$lt": now}})
    return {"tickets": rows, "counts": {**counts, "overdue": overdue}}


@router.patch("/admin/tickets/{number}")
async def update_ticket(number: str, body: TicketUpdate, bg: BackgroundTasks, member: dict = Depends(team_only)):
    number = number.upper()
    t = await db.tickets.find_one({"number": number}, {"_id": 0})
    if not t:
        raise HTTPException(404, "Not found")
    upd, push = {"updated_at": now_iso()}, None
    if body.reply.strip():
        push = {"by": "team", "text": body.reply.strip(), "at": now_iso(), "agent": member.get("name") or member.get("email", "")}
        upd["status"] = body.status or ("in_progress" if t["status"] == "open" else t["status"])
    if body.status:
        upd["status"] = body.status
    if upd.get("status") == "resolved" and t["status"] != "resolved":
        upd["resolved_at"] = now_iso()
    elif upd.get("status") in ("open", "in_progress") and t["status"] == "resolved":
        upd.update(resolved_at=None, due_at=(datetime.now(timezone.utc) + SLA).isoformat())  # a reopened ticket gets a fresh 48 hours
    res = await db.tickets.find_one_and_update({"number": number}, {"$set": upd, **({"$push": {"messages": push}} if push else {})},
                                               projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if push:
        bg.add_task(_mail, res, "ticket_reply", f"ticket:{number}:reply:{len(res['messages'])}")
    if upd.get("status") == "resolved" and t["status"] != "resolved":
        bg.add_task(_mail, res, "ticket_resolved", f"ticket:{number}:resolved:{upd['resolved_at']}")
    return res
