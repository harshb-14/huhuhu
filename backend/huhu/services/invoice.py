"""GST tax invoice PDF (apparel: 5% up to ₹2,500 per piece, 18% above). Prices are GST-inclusive."""
import io
from pathlib import Path
import os
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

RED = colors.HexColor("#DB1C22")
LOGO = str(Path(__file__).resolve().parent.parent / "assets" / "logo.png")


def _rs(v: float) -> str:
    return f"Rs. {v:,.2f}"


def build_invoice(o: dict, settings: dict) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    c.drawImage(LOGO, 20 * mm, h - 29 * mm, width=30 * mm, height=17.5 * mm, mask="auto")
    c.setFillColor(RED); c.setFont("Helvetica-Bold", 8); c.drawString(20 * mm, h - 33 * mm, "BEYOND TRENDS. EVERY OUTFIT TELLS A STORY.")
    c.setFillColor(colors.black); c.setFont("Helvetica-Bold", 14); c.drawRightString(w - 20 * mm, h - 25 * mm, "TAX INVOICE")
    c.setFont("Helvetica", 9)
    meta = [f"Invoice: INV-{o['order_number']}", f"Order: {o['order_number']}",
            f"Date: {datetime.fromisoformat(o['created_at']).strftime('%d %b %Y')}",
            "Payment: Prepaid (Razorpay)"]
    for i, line in enumerate(meta):
        c.drawRightString(w - 20 * mm, h - (32 + i * 5) * mm, line)
    y = h - 58 * mm
    seller = [settings.get("business_address") or "HuHuHu Apparel, India", f"GSTIN: {settings.get('gstin') or 'Applied for'}",
              settings.get("support_email") or os.environ.get("EMAIL_REPLY_TO", "")]
    a = o["address"]
    buyer = [a["name"], a["line1"], a.get("line2", ""), f"{a['city']}, {a['state']} {a['pincode']}", f"Phone: {a['phone']}"]
    c.setFont("Helvetica-Bold", 9); c.drawString(20 * mm, y, "SOLD BY"); c.drawString(110 * mm, y, "SHIP / BILL TO")
    c.setFont("Helvetica", 9)
    for i, line in enumerate(seller):
        c.drawString(20 * mm, y - (5 + i * 4.5) * mm, line[:60])
    for i, line in enumerate([b for b in buyer if b]):
        c.drawString(110 * mm, y - (5 + i * 4.5) * mm, line[:55])
    y -= 36 * mm
    c.setFillColor(colors.black); c.rect(20 * mm, y - 2 * mm, w - 40 * mm, 8 * mm, fill=1, stroke=0)
    c.setFillColor(colors.white); c.setFont("Helvetica-Bold", 8)
    cols = [22, 100, 115, 130, 152, 172]
    for x, t in zip(cols, ["ITEM", "QTY", "RATE", "GST %", "TAX", "AMOUNT"]):
        c.drawString(x * mm, y + 0.5 * mm, t)
    c.setFillColor(colors.black); c.setFont("Helvetica", 8)
    total_tax = 0.0
    for it in o["items"]:
        y -= 8 * mm
        rate = 5 if it["price"] <= 2500 else 18
        amt = it["price"] * it["qty"]
        tax = amt - amt / (1 + rate / 100)
        total_tax += tax
        c.drawString(22 * mm, y, f"{it['name']} ({it['color']}/{it['size']})"[:52])
        c.drawString(100 * mm, y, str(it["qty"])); c.drawString(115 * mm, y, f"{it['price']:,}")
        c.drawString(130 * mm, y, f"{rate}%"); c.drawString(152 * mm, y, f"{tax:,.2f}"); c.drawString(172 * mm, y, f"{amt:,}")
    y -= 6 * mm
    c.line(20 * mm, y, w - 20 * mm, y)
    lines = [("Subtotal (incl. GST)", o["subtotal"]), ("Discounts", -(o["discount"] + o.get("combo_discount", 0) + o.get("festival_discount", 0) + o.get("look_discount", 0))), ("Shipping", o["shipping"]),
             ("GST included (CGST+SGST/IGST)", total_tax)]
    if o.get("gift_wrap"):
        lines.insert(3, ("Gift wrap" + ("" if o.get("gift_wrap_fee") else " (free)"), o.get("gift_wrap_fee", 0)))
    c.setFont("Helvetica", 9)
    for i, (k, v) in enumerate(lines):
        c.drawString(120 * mm, y - (6 + i * 5) * mm, k); c.drawRightString(w - 20 * mm, y - (6 + i * 5) * mm, _rs(v))
    y -= (8 + len(lines) * 5) * mm
    c.setFont("Helvetica-Bold", 12); c.drawString(120 * mm, y, "TOTAL"); c.drawRightString(w - 20 * mm, y, _rs(o["total"]))
    c.setFont("Helvetica", 7); c.setFillColor(colors.grey)
    c.drawString(20 * mm, 20 * mm, "This is a computer-generated invoice. Tension-free exchange. Thank you for telling your story with HuHuHu.")
    c.showPage(); c.save()
    return buf.getvalue()
