"""Qikink print-on-demand: auth, order creation and status lookup.

Sandbox is the default. Set QIKINK_ENV=live (plus the live client secret) to go live.
Behaviour below was checked against the real sandbox, where it differs from Qikink's docs:
  * plain (design-less) orders are rejected, so every line carries a design or comes from "My Products";
  * GET /api/order?id=<order_id> is the status call that works (the batch `ids`/`params` options error out);
  * the token endpoint overwrites the previous token, so one shared, locked token is used.
"""
import asyncio
import difflib
import os
import re
import time
from typing import Optional

import httpx

HOSTS = {"sandbox": "https://sandbox.qikink.com", "live": "https://api.qikink.com"}
PLACEMENTS = ("fr", "bk", "lp", "rp", "rs", "ls")
PRINT_TYPES = (1, 2, 3, 5, 6, 7, 12, 13, 14, 15, 17, 23)


class QikinkError(Exception):
    """A failed Qikink call. `retryable` is True for outages, rate limits and the like (not for bad data)."""

    def __init__(self, message: str, retryable: bool = False):
        super().__init__(message)
        self.message = message
        self.retryable = retryable


# ---- config -----------------------------------------------------------------
def enabled() -> bool:
    return bool(os.environ.get("QIKINK_CLIENT_ID") and os.environ.get("QIKINK_CLIENT_SECRET"))


def env_name() -> str:
    return "live" if os.environ.get("QIKINK_ENV", "sandbox").strip().lower() == "live" else "sandbox"


def base_url() -> str:
    return HOSTS[env_name()]


def auto_send() -> bool:
    """Send paid orders to Qikink automatically (otherwise an admin presses "Send to Qikink")."""
    return os.environ.get("QIKINK_AUTO", "0").strip() == "1"


# ---- HTTP + token -------------------------------------------------------------
_token = {"value": "", "exp": 0.0}
_lock = asyncio.Lock()
_transport: Optional[httpx.AsyncBaseTransport] = None  # tests swap in a mock transport


def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=30, transport=_transport)


def _error_text(r: httpx.Response) -> str:
    try:
        j = r.json()
    except ValueError:
        return f"HTTP {r.status_code}"
    msg = j.get("error") if isinstance(j.get("error"), str) else j.get("message")
    return str(msg or f"HTTP {r.status_code}")[:300]


async def _get_token(c: httpx.AsyncClient, force: bool = False) -> str:
    async with _lock:
        if not force and _token["value"] and _token["exp"] - time.time() > 120:
            return _token["value"]
        try:
            r = await c.post(base_url() + "/api/token", data={"ClientId": os.environ["QIKINK_CLIENT_ID"], "client_secret": os.environ["QIKINK_CLIENT_SECRET"]})
        except httpx.HTTPError:
            raise QikinkError("Qikink is unreachable right now", retryable=True)
        data = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
        if r.status_code != 200 or not data.get("Accesstoken"):
            raise QikinkError(f"Qikink login failed: {_error_text(r)}. Check QIKINK_CLIENT_ID / QIKINK_CLIENT_SECRET and QIKINK_ENV.")
        _token.update(value=data["Accesstoken"], exp=time.time() + int(data.get("expires_in") or 3600))
        return _token["value"]


async def _request(method: str, path: str, *, json=None, params=None) -> httpx.Response:
    async with _client() as c:
        for attempt in (0, 1):
            token = await _get_token(c, force=attempt == 1)
            try:
                r = await c.request(method, base_url() + path, json=json, params=params,
                                    headers={"ClientId": os.environ["QIKINK_CLIENT_ID"], "Accesstoken": token})
            except httpx.HTTPError:
                raise QikinkError("Qikink is unreachable right now", retryable=True)
            if r.status_code == 401 and attempt == 0:
                continue  # token expired or was replaced: fetch a fresh one and retry once
            break
    if r.status_code == 429:
        raise QikinkError("Qikink rate limit reached, will retry shortly", retryable=True)
    if r.status_code >= 500:
        raise QikinkError(f"Qikink server error: {_error_text(r)}", retryable=True)
    if r.status_code >= 400:
        raise QikinkError(_error_text(r))
    return r


# ---- addresses ----------------------------------------------------------------
STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
          "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
          "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
          "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh",
          "Uttarakhand", "West Bengal"]
_STATE_ALIASES = {"orissa": "Odisha", "pondicherry": "Puducherry", "uttaranchal": "Uttarakhand", "nct of delhi": "Delhi", "new delhi": "Delhi",
                  "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu", "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
                  "andaman nicobar": "Andaman and Nicobar Islands", "jammu kashmir": "Jammu and Kashmir"}


def _flat(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z ]", " ", s.lower().replace("&", " and "))).strip()


def normalize_state(raw: str) -> str:
    """Canonical state name (Qikink wants it spelled correctly); unknown input is passed through trimmed."""
    key = _flat(raw)
    by_key = {_flat(s): s for s in STATES}
    if key in by_key:
        return by_key[key]
    if key in _STATE_ALIASES:
        return _STATE_ALIASES[key]
    close = difflib.get_close_matches(key, list(by_key) + list(_STATE_ALIASES), n=1, cutoff=0.8)
    if close:
        return by_key.get(close[0]) or _STATE_ALIASES[close[0]]
    return raw.strip()


def split_address(line1: str, line2: str = "", limit: int = 90) -> tuple:
    """address1 may hold 90 characters; the overflow moves to address2 at a word boundary."""
    line1, line2 = line1.strip(), (line2 or "").strip()
    if len(line1) <= limit:
        return line1, line2
    cut = line1.rfind(" ", 0, limit + 1)
    cut = cut if cut > 20 else limit
    return line1[:cut].strip(), (line1[cut:].strip() + " " + line2).strip()


def split_name(name: str) -> tuple:
    parts = name.split()
    return (parts[0] if parts else name.strip()), " ".join(parts[1:])


# ---- order payload --------------------------------------------------------------
def sku_for(cfg: dict, color: str, size: str) -> str:
    """Explicit SKU for this colour/size, else PREFIX-COLORCODE-SIZE (e.g. MVnHs-Wh-S)."""
    explicit = (cfg.get("skus") or {}).get(f"{color}|{size}")
    if explicit:
        return explicit
    code = (cfg.get("color_codes") or {}).get(color)
    if not cfg.get("sku_prefix") or not code:
        raise QikinkError(f"No Qikink SKU for {color} / {size}: set the SKU prefix and a colour code for '{color}'")
    return f"{cfg['sku_prefix']}-{code}-{size}"[:50]


def _line(item: dict, cfg: Optional[dict]) -> dict:
    name = item.get("name", "item")
    if not cfg:
        raise QikinkError(f"'{name}' has no Qikink settings yet (Admin → Products → Fulfilment)")
    line = {"quantity": int(item["qty"]), "sku": sku_for(cfg, item["color"], item["size"]), "price": item["price"]}
    if cfg.get("my_products"):
        return {"search_from_my_products": 1, **line}
    designs = cfg.get("designs") or []
    if not designs:
        raise QikinkError(f"'{name}' has no print design set up (Admin → Products → Fulfilment)")
    line.update(search_from_my_products=0, print_type_id=int(cfg.get("print_type_id") or 1))
    line["designs"] = [{"design_code": d["code"], "width_inches": d.get("width_inches") or "", "height_inches": d.get("height_inches") or "",
                        "placement_sku": d.get("placement", "fr"), "design_link": d.get("design_link", ""), "mockup_link": d["mockup_link"]} for d in designs]
    return line


def build_payload(order: dict, configs: dict) -> dict:
    """Our order + {product_id: qikink config} -> the body for POST /api/order/create. Raises QikinkError on missing data."""
    number = order["order_number"]
    if len(number) > 15 or not re.fullmatch(r"[A-Za-z0-9_]+", number):
        raise QikinkError(f"Order number '{number}' isn't valid for Qikink (max 15 letters/digits/_)")
    a = order["address"]
    email = a.get("email") or order.get("email")
    if not email:
        raise QikinkError("Order has no customer email (Qikink requires one)")
    first, last = split_name(a["name"])
    addr1, addr2 = split_address(a["line1"], a.get("line2", ""))
    payload = {
        "order_number": number, "qikink_shipping": 1, "gateway": "Prepaid", "total_order_value": order["total"],
        "line_items": [_line(i, configs.get(i["product_id"])) for i in order["items"]],
        "shipping_address": {"first_name": first, "last_name": last, "address1": addr1, "address2": addr2, "phone": a["phone"], "email": email,
                             "city": a["city"].strip(), "zip": a["pincode"], "province": normalize_state(a["state"]), "country_code": "IN"},
    }
    box = os.environ.get("QIKINK_BOX_PACKING", "0").strip() == "1"
    if order.get("gift_wrap") or box:
        payload["add_ons"] = [{"box_packing": int(box), "gift_wrap": int(bool(order.get("gift_wrap"))), "rush_order": 0, "custom_letter": 0}]
    return payload


# ---- calls ----------------------------------------------------------------------
async def create_order(payload: dict) -> int:
    r = await _request("POST", "/api/order/create", json=payload)
    data = r.json()
    if not data.get("order_id"):
        raise QikinkError(f"Qikink did not return an order id: {str(data)[:200]}")
    return int(data["order_id"])


def _summary(row: dict) -> dict:
    ship = row.get("shipping") or {}
    awb = ship.get("awb") or None
    return {"qikink_status": row.get("status") or "", "awb": awb, "courier": ship.get("courier_provider_name"),
            "tracking_link": ship.get("tracking_link") if awb else None, "delivered_on": row.get("delivered_on")}


async def fetch_order(order_id: int, number: str = "") -> Optional[dict]:
    """Current status/tracking of one order, or None if Qikink doesn't know it.
    Looks it up by our order number (live: GET /api/order/list); the sandbox has no list endpoint, so it falls back to the legacy by-id call."""
    if number:
        try:
            r = await _request("GET", "/api/order/list", params={"order_reference_no": number})
            rows = r.json().get("data") or []
            mine = [x for x in rows if str(x.get("number", "")).split("_")[-1] == number or x.get("number") == number]
            return _summary(mine[0]) if mine else None
        except QikinkError as e:
            if e.retryable:
                raise
    r = await _request("GET", "/api/order", params={"id": order_id})
    data = r.json()
    rows = data.get("data") if isinstance(data, dict) and "data" in data else data
    row = (rows[0] if rows else None) if isinstance(rows, list) else (rows or None)
    return _summary(row) if row else None


# ---- status mapping ---------------------------------------------------------------
RANK = {"placed": 0, "processing": 1, "shipped": 2, "out_for_delivery": 3, "delivered": 4}
_STAGE = {
    "processing": ["live", "to be printed", "printed", "s-printed", "stitched/qc", "dispatch ready", "manifested", "partially printed", "partitally picklisted", "on hold"],
    "shipped": ["picked up", "in-transit", "self collect"],
    "out_for_delivery": ["out for delivery"],
    "delivered": ["delivered"],
}
# Things a human should look at (never auto-applied to the customer's order).
_ATTENTION = {
    "on hold": "On hold at Qikink: check the order and your Qikink wallet balance",
    "live-oos": "Qikink is out of stock on this item", "out of stock": "Qikink is out of stock on this item",
    "exception": "Courier exception", "incorrect/incomplete address": "Courier says the address is incorrect or incomplete: contact the customer",
    "consignee unavailable": "Customer was unavailable at delivery", "delivery rescheduled": "Delivery was rescheduled",
    "maximum attempts reached": "Courier reached the maximum delivery attempts", "not attempted": "Delivery not attempted",
    "oda": "Out-of-delivery-area pincode", "open delivery refused": "Customer refused open delivery", "otp not shared": "Delivery OTP not shared",
    "otp verification cancelled": "Delivery OTP cancelled", "refused to accept": "Customer refused the parcel", "residence / office closed": "Delivery address was closed",
    "misrouted": "Parcel misrouted", "lost": "Parcel lost: raise it with Qikink", "returned": "Parcel returned to Qikink", "rto initiated": "Return to origin started",
    "reverse pickup initiated": "Reverse pickup started", "partially returned": "Parcel partly returned", "cancelled": "Cancelled at Qikink: decide on refund or reorder",
    "archived": "Archived at Qikink", "no-data": "Qikink has no data for this order",
}
TERMINAL = {"delivered", "cancelled", "archived", "returned", "lost"}


def map_status(qikink_status: str) -> tuple:
    """Qikink status -> (our order status or None, attention note or None)."""
    s = (qikink_status or "").strip().lower()
    stage = next((k for k, names in _STAGE.items() if s in names), None)
    return stage, _ATTENTION.get(s)
