import os
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import HTTPException

BASE = "https://apiv2.shiprocket.in/v1/external"
_token: dict = {}


def enabled() -> bool:
    return bool(os.environ.get("SHIPROCKET_EMAIL") and os.environ.get("SHIPROCKET_PASSWORD"))


async def _request(method: str, path: str, retry: bool = True, **kw):
    now = datetime.now(timezone.utc)
    async with httpx.AsyncClient(timeout=30) as c:
        if not _token or _token["exp"] <= now:
            r = await c.post(BASE + "/auth/login", json={"email": os.environ["SHIPROCKET_EMAIL"], "password": os.environ["SHIPROCKET_PASSWORD"]})
            if r.is_error:
                raise HTTPException(502, "Shiprocket login failed. Check the API user email/password.")
            _token.update(value=r.json()["token"], exp=now + timedelta(days=9))
        r = await c.request(method, BASE + path, headers={"Authorization": f"Bearer {_token['value']}"}, **kw)
    if r.status_code == 401 and retry:
        _token.clear()
        return await _request(method, path, retry=False, **kw)
    if r.is_error:
        msg = r.json().get("message", "") if "json" in r.headers.get("content-type", "") else ""
        raise HTTPException(502, f"Shiprocket error ({r.status_code}) {msg}"[:200])
    return r.json()


async def ship_order(o: dict) -> dict:
    a = o["address"]
    total_qty = sum(i["qty"] for i in o["items"])
    payload = {
        "order_id": o["order_number"], "order_date": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "pickup_location": os.environ.get("SHIPROCKET_PICKUP_LOCATION", "Primary"),
        "billing_customer_name": a["name"], "billing_last_name": "", "billing_address": a["line1"],
        "billing_address_2": a.get("line2", ""), "billing_city": a["city"], "billing_pincode": a["pincode"],
        "billing_state": a["state"], "billing_country": "India", "billing_email": a.get("email") or o.get("email") or "",
        "billing_phone": a["phone"], "shipping_is_billing": True,
        "order_items": [{"name": f'{i["name"]} ({i["color"]}/{i["size"]})', "sku": f'{i["slug"]}-{i["color"]}-{i["size"]}'[:50].replace(" ", ""),
                         "units": i["qty"], "selling_price": i["price"]} for i in o["items"]],
        "payment_method": "Prepaid",
        "comment": (("FESTIVE " if o.get("gift_wrap_festive") else "") + "GIFT WRAP." + (" Card: " + o["gift_card"] + "." if o.get("gift_card") else "") + " Note: " + o.get("gift_note", "")) if o.get("gift_wrap") else "",
        "shipping_charges": o["shipping"], "total_discount": o["discount"], "sub_total": o["subtotal"] - o["discount"],
        "length": 30, "breadth": 25, "height": max(3, 3 * total_qty), "weight": round(0.45 * total_qty, 2),
    }
    res = await _request("POST", "/orders/create/adhoc", json=payload)
    shipment_id = res.get("shipment_id")
    out = {"shiprocket_order_id": res.get("order_id"), "shipment_id": shipment_id, "awb": res.get("awb_code") or None, "courier": res.get("courier_name")}
    if shipment_id and not out["awb"]:
        awb = await _request("POST", "/courier/assign/awb", json={"shipment_id": shipment_id})
        data = (awb.get("response") or {}).get("data") or {}
        out.update(awb=data.get("awb_code"), courier=data.get("courier_name"))
        if out["awb"]:
            await _request("POST", "/courier/generate/pickup", json={"shipment_id": [shipment_id]})
    return out


async def track(awb: str) -> list:
    res = await _request("GET", f"/courier/track/awb/{awb}")
    td = res.get("tracking_data") or {}
    return [{"date": a.get("date"), "status": a.get("activity") or a.get("sr-status-label"), "location": a.get("location")}
            for a in td.get("shipment_track_activities") or []]
