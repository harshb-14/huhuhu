"""Server-side HTML email templates (inline CSS, table layout, white/black/red brand)."""
from urllib.parse import quote
import os
from html import escape

RED, INK, MUTED = "#DB1C22", "#111111", "#6b6b6b"
FONT = "font-family:Arial,Helvetica,sans-serif"
BTN = f"background:{RED};color:#ffffff;padding:14px 26px;text-decoration:none;font-weight:bold;display:inline-block;letter-spacing:.5px"
GHOST = f"border:2px solid {INK};color:{INK};padding:12px 22px;text-decoration:none;font-weight:bold;display:inline-block"


def inr(n) -> str:
    return "₹" + f"{int(n or 0):,}"


def brand() -> str:
    return os.environ["EMAIL_FROM_NAME"]


def url(site: str, path: str = "") -> str:
    site = (site or "").rstrip("/")
    return f"{site}{path}" if site.startswith("https://") else ""


def button(href: str, label: str, ghost: bool = False) -> str:
    if not href:
        return ""
    return f'<p style="margin:26px 0"><a href="{escape(href)}" style="{GHOST if ghost else BTN}">{escape(label)}</a></p>'


def layout(site: str, preheader: str, body: str, reason: str, unsub: str = "") -> str:
    b = escape(brand())
    logo = (f'<img src="{escape(url(site, "/logo-sm.png"))}" alt="{b}" width="120" style="display:block">' if url(site)
            else f'<p style="font-size:26px;font-weight:900;margin:0">{b}</p>')
    support = os.environ.get("EMAIL_REPLY_TO", "")
    help_line = (f'Questions? Just reply to this email or write to <a href="mailto:{escape(support)}" style="color:{INK}">{escape(support)}</a>.'
                 if support else "Questions? Just reply to this email.")
    links = " · ".join(f'<a href="{escape(url(site, p))}" style="color:{MUTED}">{escape(t)}</a>'
                       for p, t in (("/shop", "Shop"), ("/track", "Track order"), ("/policies/returns", "Returns"), ("/policies/contact", "Contact")) if url(site, p))
    unsub_html = f' <a href="{escape(unsub)}" style="color:{MUTED}">Unsubscribe</a>.' if unsub else ""
    return (
        f'<div style="display:none;max-height:0;overflow:hidden;opacity:0">{escape(preheader)}</div>'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:28px 0;{FONT}"><tr><td align="center">'
        f'<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;color:{INK}">'
        f'<tr><td style="padding:28px 32px 8px">{logo}'
        f'<p style="color:{RED};font-size:11px;letter-spacing:2px;margin:10px 0 0;font-weight:bold">BEYOND TRENDS. EVERY OUTFIT TELLS A STORY.</p></td></tr>'
        f'<tr><td style="padding:8px 32px 28px;font-size:15px;line-height:1.55">{body}</td></tr>'
        f'<tr><td style="padding:20px 32px;border-top:1px solid #eeeeee;font-size:13px;color:{MUTED}">{help_line}</td></tr>'
        f'<tr><td style="padding:0 32px 28px;font-size:11px;color:{MUTED};line-height:1.6">{links}<br>'
        f'Sent by {b}. {escape(reason)}{unsub_html} We never ask for your password, OTP or card details by email.</td></tr>'
        '</table></td></tr></table>')


def h1(t: str) -> str:
    return f'<p style="font-size:26px;font-weight:900;margin:18px 0 6px;line-height:1.15">{escape(t)}</p>'


def item_rows(items: list, show_price: bool = True) -> str:
    rows = ""
    for i in items:
        img = f'<img src="{escape(i["image"])}" alt="" width="64" height="80" style="display:block;object-fit:cover;background:#f4f4f4">' if str(i.get("image", "")).startswith("https://") else ""
        price = f'<td style="padding:12px 0;text-align:right;vertical-align:top;font-weight:bold">{inr(i["price"] * i["qty"])}</td>' if show_price else ""
        rows += (f'<tr><td width="76" style="padding:12px 12px 12px 0;vertical-align:top">{img}</td>'
                 f'<td style="padding:12px 0;vertical-align:top"><b>{escape(i["name"])}</b><br>'
                 f'<span style="color:{MUTED};font-size:13px">{" / ".join(x for x in (escape(i.get("color") or ""), "Size " + escape(i.get("size", ""))) if x)} · Qty {i["qty"]}</span></td>{price}</tr>')
    return f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eeeeee;border-bottom:1px solid #eeeeee">{rows}</table>'


def _line(label: str, value: str, bold: bool = False) -> str:
    st = "font-weight:bold;font-size:17px;padding-top:10px" if bold else "padding:3px 0"
    return f'<tr><td style="{st}">{label}</td><td style="{st};text-align:right">{value}</td></tr>'


def totals(o: dict) -> str:
    rows = _line("Subtotal", inr(o.get("subtotal", sum(i["price"] * i["qty"] for i in o.get("items", [])))))
    if o.get("combo_discount"):
        rows += _line("Combo offer", "−" + inr(o["combo_discount"]))
    if o.get("look_discount"):
        rows += _line("Complete-the-look", "−" + inr(o["look_discount"]))
    if o.get("festival_discount"):
        rows += _line(escape(o.get("festival") or "Festival price"), "−" + inr(o["festival_discount"]))
    coupon_off = o.get("discount") or 0
    if o.get("coupon") and coupon_off > 0:
        rows += _line(f'Coupon {escape(o["coupon"])}', "−" + inr(coupon_off))
    if o.get("gift_wrap"):
        rows += _line("Gift wrap", inr(o["gift_wrap_fee"]) if o.get("gift_wrap_fee") else "FREE")
    rows += _line("Shipping", inr(o["shipping"]) if o.get("shipping") else "FREE")
    rows += _line("Total paid" if o.get("payment_status") == "paid" else "Total", inr(o["total"]), True)
    return f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin-top:12px">{rows}</table>'


def address(o: dict) -> str:
    a = o["address"]
    parts = [a.get("name", ""), a.get("line1", ""), a.get("line2", ""), f'{a.get("city", "")}, {a.get("state", "")} {a.get("pincode", "")}', f'Phone {a.get("phone", "")}']
    return "<br>".join(escape(p) for p in parts if p.strip(", "))


def order_confirmed(o: dict, site: str) -> tuple:
    first = escape(o["address"]["name"].split()[0])
    gift = f'<p style="background:#fff4f4;padding:12px 14px;font-size:14px"><b>{escape(o["gift_wrap_festive"]) + " gift wrap" if o.get("gift_wrap_festive") else "Gift wrapped"}</b>{" · card: " + escape(o["gift_card"]) if o.get("gift_card") else ""}{": “" + escape(o["gift_note"]) + "”" if o.get("gift_note") else ""}</p>' if o.get("gift_wrap") else ""
    meta = (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;margin:22px 0;background:#fafafa"><tr>'
            f'<td style="padding:14px;vertical-align:top;width:50%"><b style="color:{MUTED};font-size:11px;letter-spacing:1px">SHIPPING TO</b><br>{address(o)}</td>'
            f'<td style="padding:14px;vertical-align:top"><b style="color:{MUTED};font-size:11px;letter-spacing:1px">ORDER</b><br>{escape(o["order_number"])}<br>'
            f'{escape(o["created_at"][:10])}<br>Paid online (Razorpay)<br><br><b style="color:{MUTED};font-size:11px;letter-spacing:1px">ARRIVES IN</b><br>3–7 working days</td></tr></table>')
    body = (f'{h1("Order confirmed. Your story ships soon.")}<p>Hey {first}, thanks for shopping with {escape(brand())}! '
            f'We’re making order <b>{escape(o["order_number"])}</b> now (each piece is printed fresh for you) and will email you the tracking link the moment it ships.</p>'
            f'{item_rows(o["items"])}{totals(o)}{gift}{meta}'
            f'{button(url(site, "/order/" + o["id"]), "View order & download GST invoice")}'
            f'<p style="font-size:13px;color:{MUTED}">Size not right? Exchanges are easy within 7 days of delivery. See our returns policy below.</p>')
    return (f'Order {o["order_number"]} confirmed | {brand()}', layout(site, f'We’re making order {o["order_number"]} for you. Total {inr(o["total"])}.', body,
                                                                       "You got this because you placed an order."))


UPDATES = {
    "shipped": ("Your order is on its way", "It’s printed, packed and with the courier. Track it any time below.", "Track my order"),
    "out_for_delivery": ("Out for delivery today", "Your order is with the delivery partner and should reach you today. Keep your phone close.", "Track my order"),
    "delivered": ("Delivered. Time to style it.", "Your order has been delivered. Wear it, post it, tag us. And tell us what you think: a quick review helps other shoppers pick their size.", "Write a review"),
    "cancelled": ("Your order is cancelled", "Your order has been cancelled.", "Shop again"),
}


def order_update(o: dict, kind: str, site: str) -> tuple:
    title, text, cta = UPDATES[kind]
    first = escape(o["address"]["name"].split()[0])
    extra = ""
    if kind == "shipped" and o.get("awb"):
        courier_link = (f'<br><a href="{escape(o["tracking_link"])}" style="color:{RED};font-weight:bold">Track on the courier’s site</a>'
                        if str(o.get("tracking_link") or "").startswith("https://") else "")
        extra = f'<p style="background:#fafafa;padding:12px 14px;font-size:14px">Courier: <b>{escape(o.get("courier") or "Our delivery partner")}</b><br>Tracking number: <b>{escape(o["awb"])}</b>{courier_link}</p>'
    if kind == "cancelled" and o.get("payment_status") == "paid":
        extra = f'<p>Your refund of <b>{inr(o["total"])}</b> goes back to the original payment method. Banks usually take 5–7 working days to show it.</p>'
    if kind == "delivered":
        link = url(site, "/product/" + o["items"][0]["slug"]) + "#reviews" if o["items"][0].get("slug") and url(site) else ""
    elif kind == "cancelled":
        link = url(site, "/shop")
    else:
        link = url(site, f'/track?order={o["order_number"]}')
    body = (f'{h1(title)}<p>Hey {first}, {text}</p>{extra}<p style="font-size:13px;color:{MUTED}">Order {escape(o["order_number"])}</p>'
            f'{item_rows(o["items"], show_price=False)}{button(link, cta)}')
    return (f'{title} | Order {o["order_number"]}', layout(site, f'{title}: order {o["order_number"]}', body, "You got this because you placed an order."))


def welcome(name: str, code: str, site: str) -> tuple:
    body = (f'{h1(f"Welcome to {brand()}, {name}.")}<p>Printed tees, heavyweight hoodies and relaxed sweatpants designed in India, for people who’d rather stand out than fit in. '
            'Small batches, original designs, and stories you won’t find anywhere else.</p>'
            f'<p style="border:2px dashed {INK};padding:16px;text-align:center;font-size:15px">Your first-order code<br>'
            f'<b style="font-size:24px;color:{RED};letter-spacing:2px">{escape(code)}</b><br><span style="font-size:12px;color:{MUTED}">₹100 off orders of ₹999+</span></p>'
            f'{button(bag_link(site, code), "Open my bag with the code")}'
            f'<p style="font-size:13px;color:{MUTED}">The button opens your bag with {escape(code)} already applied. Free shipping above ₹999 · Secure UPI & card payments · Tension-free exchange</p>')
    return (f"Welcome to {brand()}. Here’s ₹100 off your first order", layout(site, f"Your code {code} is inside.", body, "You got this because you created an account."))


def bag_link(site: str, code: str) -> str:
    return url(site, f"/?code={quote(code)}&bag=open")


def welcome_sub(code: str, site: str, unsub: str) -> tuple:
    body = (f'{h1("You’re in. Here’s ₹100 off.")}<p>Thanks for joining the {brand()} list. You’ll be first to hear about new drops, festival sales and restocks, '
            'and we’ll only email when it’s worth it.</p>'
            f'<p style="border:2px dashed {INK};padding:16px;text-align:center;font-size:15px">Your first-order code<br>'
            f'<b style="font-size:24px;color:{RED};letter-spacing:2px">{escape(code)}</b><br><span style="font-size:12px;color:{MUTED}">₹100 off orders of ₹999+</span></p>'
            f'{button(bag_link(site, code), "Open my bag with the code")}'
            f'<p style="font-size:13px;color:{MUTED}">The button opens your bag with {escape(code)} already applied, so there’s nothing to copy or paste.</p>')
    return (f"Your ₹100 off is ready: {code}", layout(site, f"{code} is waiting in your bag.", body, "You got this because you signed up for drops and offers.", unsub))


def cart_reminder(cart: dict, name: str, code: str, site: str, unsub: str) -> tuple:
    body = (f'{h1("You left something good behind.")}<p>Hey {escape(name)}, your story was mid-chapter. These are still in your bag, '
            'but small batches don’t wait forever:</p>'
            f'{item_rows(cart["items"][:5])}'
            f'<p>Use <b style="color:{RED}">{escape(code)}</b> at checkout for an extra 10% off.</p>{button(url(site, "/checkout"), "Finish my order")}')
    return (f"{name}, your bag is still waiting (+10% off inside)", layout(site, "Your picks are still in your bag.", body,
                                                                         "You got this because you agreed to drops and offers and left items in your bag.", unsub))


def drop_live(c: dict, site: str) -> tuple:
    off = f'<p><b>{c["discount_percent"]}% festival price</b> is applied automatically in your bag.</p>' if c.get("discount_percent") else ""
    body = (f'{h1(c["name"] + " is live.")}<p>{escape(c.get("subheadline") or "You asked to be first. Sizes are limited, test batches sell out fast.")}</p>'
            f'{off}{button(url(site, "/drops/" + c["slug"]), "Shop the drop")}')
    return (f'{c["name"]} is LIVE. Your early access is open', layout(site, f'{c["name"]} just dropped.', body, "You got this because you signed up for early access."))


def restock(p: dict, variant: str, site: str) -> tuple:
    img = p.get("images", [""])[0]
    pic = f'<img src="{escape(img)}" alt="" width="240" style="display:block;margin:16px 0">' if str(img).startswith("https://") else ""
    body = (f'{h1(p["name"] + " is back.")}{pic}<p><b>{escape(variant)}</b> is restocked. You asked us to tell you first. '
            'Small batches go quickly, so grab it while your size is there.</p>'
            f'{button(url(site, "/product/" + p["slug"]), "Grab my size")}')
    return (f'{p["name"]} is back in your size', layout(site, f"{variant} is back in stock.", body, "You got this because you asked to be told when this size returns."))


def wishlist_sale(c: dict, items: list, name: str, site: str, unsub: str) -> tuple:
    pct = c["discount_percent"]
    rows = ""
    for p in items:
        sale = p["price"] - p["price"] * pct // 100
        img = f'<img src="{escape(p["images"][0])}" alt="" width="64" height="80" style="display:block;object-fit:cover;background:#f4f4f4">' if p.get("images") and str(p["images"][0]).startswith("https://") else ""
        rows += (f'<tr><td width="76" style="padding:12px 12px 12px 0;vertical-align:top">{img}</td>'
                 f'<td style="padding:12px 0;vertical-align:top"><a href="{escape(url(site, "/product/" + p["slug"]))}" style="color:#111;font-weight:bold;text-decoration:none">{escape(p["name"])}</a></td>'
                 f'<td style="padding:12px 0;text-align:right;vertical-align:top"><span style="color:{MUTED};text-decoration:line-through;font-size:13px">{inr(max(p["price"], p.get("mrp") or 0))}</span><br>'
                 f'<b style="color:{RED}">{inr(sale)}</b></td></tr>')
    table = f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eeeeee;border-bottom:1px solid #eeeeee">{rows}</table>'
    body = (f'{h1("Your wishlist just went on sale.")}<p>Hey {escape(name)}, {escape(c["name"])} is live and {pct}% comes off these picks of yours, '
            'automatically in your bag. Small batches, so sizes go fast.</p>'
            f'{table}{button(url(site, "/wishlist"), "Shop my wishlist")}')
    return (f'{name}, your wishlist is {pct}% off for {c["name"]}', layout(site, f'{pct}% off designs you saved.', body,
                                                                         "You got this because you saved these designs and agreed to drops and offers.", unsub))


def wishlist_restock(p: dict, variant: str, name: str, site: str, unsub: str) -> tuple:
    img = p.get("images", [""])[0]
    pic = f'<img src="{escape(img)}" alt="" width="240" style="display:block;margin:16px 0">' if str(img).startswith("https://") else ""
    body = (f'{h1(p["name"] + " is back in your size.")}{pic}<p>Hey {escape(name)}, a design you saved was sold out in your usual size. '
            f'<b>{escape(variant)}</b> just came back. Small batches, so it may not stay long.</p>'
            f'{button(url(site, "/product/" + p["slug"]), "Grab my size")}')
    subject = f'{name}, {p["name"]} is back in your size' if name != "there" else f'Back in your size: {p["name"]}'
    return (subject, layout(site, f"{variant} is back in stock.", body,
                                                              "You got this because this design is on your wishlist, it is your usual size, and you agreed to drops and offers.", unsub))


def low_stock_wishlist(items: list, name: str, site: str, unsub: str) -> tuple:
    rows = ""
    for i in items:
        img = f'<img src="{escape(i["images"][0])}" alt="" width="64" height="80" style="display:block;object-fit:cover;background:#f4f4f4">' if i.get("images") and str(i["images"][0]).startswith("https://") else ""
        rows += (f'<tr><td width="76" style="padding:12px 12px 12px 0;vertical-align:top">{img}</td>'
                 f'<td style="padding:12px 0;vertical-align:top"><a href="{escape(url(site, "/product/" + i["slug"]))}" style="color:#111;font-weight:bold;text-decoration:none">{escape(i["name"])}</a><br>'
                 f'<span style="color:{MUTED};font-size:13px">{escape(i["color"])} / Size {escape(i["size"])}</span></td>'
                 f'<td style="padding:12px 0;text-align:right;vertical-align:top;color:{RED};font-weight:bold">Only {i["left"]} left</td></tr>')
    table = f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eeeeee;border-bottom:1px solid #eeeeee">{rows}</table>'
    first = items[0]
    body = (f'{h1("Almost gone in your size.")}<p>Hey {escape(name)}, {"a design" if len(items) == 1 else "designs"} on your wishlist '
            'are down to the last few pieces in your usual size. Small batches, and we may not restock this print.</p>'
            f'{table}{button(url(site, "/product/" + first["slug"]), "Grab mine" if len(items) == 1 else "Grab my size")}')
    lead = f"Only {first['left']} left in your size: {first['name']}"
    subject = f"{name}, {lead[0].lower() + lead[1:]}" if name != "there" else lead
    return (subject, layout(site, "Last few pieces in your usual size.", body,
                            "You got this because these designs are on your wishlist in your usual size and you agreed to drops and offers.", unsub))


TICKET_CATS = {"order": "Order", "delivery": "Delivery", "exchange": "Exchange / size", "refund": "Refund", "payment": "Payment", "product": "Product quality", "account": "Account", "other": "Other"}


def ticket_email(tk: dict, kind: str, site: str) -> tuple:
    no, name = tk["number"], escape((tk.get("name") or "there").split()[0])
    track = button(url(site, f"/support?ticket={no}" + (f"&key={quote(tk['key'])}" if tk.get("key") else "")), "View my ticket")
    last = escape(tk["messages"][-1]["text"]).replace("\n", "<br>") if tk.get("messages") else ""
    if kind == "ticket_opened":
        body = (f'{h1("We’ve got your ticket.")}<p>Hey {name}, thanks for reaching out. Your ticket <b>{no}</b> ({TICKET_CATS.get(tk["category"], "Other")}) is with our team. '
                f'We resolve every concern within <b>48 hours</b>, usually much sooner.</p><p style="color:{MUTED}">“{last}”</p>{track}')
        return (f"Ticket {no} received. We’ll resolve it within 48 hours", layout(site, f"Ticket {no} is with our team.", body, "You got this because you raised a support ticket."))
    if kind == "ticket_new_team":
        body = (f'{h1("New ticket " + no)}<p><b>{escape(tk["name"])}</b> · {escape(tk["email"])} · {escape(tk.get("phone") or "no phone")}'
                f'{" · order " + escape(tk["order_number"]) if tk.get("order_number") else ""}</p><p><b>{escape(tk["subject"])}</b></p><p>{last}</p>'
                f'{button(url(site, "/admin/tickets"), "Open in admin")}')
        return (f"[{no}] {TICKET_CATS.get(tk['category'], 'Other')}: {tk['subject']}", layout(site, "Resolve within 48 hours.", body, "Support ticket alert for the HuHuHu team."))
    if kind == "ticket_reply":
        body = f'{h1("Update on " + no)}<p>Hey {name}, our team replied:</p><p style="border-left:3px solid {RED};padding-left:12px">{last}</p>{track}'
        return (f"Update on your ticket {no}", layout(site, "Our team replied to your ticket.", body, "You got this because you raised a support ticket."))
    body = (f'{h1(no + " is resolved.")}<p>Hey {name}, we’ve marked your ticket as resolved. If anything still isn’t right, raise a new ticket '
            f'and mention {no}. We’re on it.</p>{button(url(site, "/support"), "Raise another ticket", ghost=True)}')
    return (f"Ticket {no} resolved", layout(site, "Your concern has been resolved.", body, "You got this because you raised a support ticket."))


def referral_reward(name: str, code: str, value: int, minimum: int, days: int, site: str) -> tuple:
    body = (f'{h1("Your friend’s order arrived. You earned " + inr(value) + ".")}<p>Hey {escape(name)}, thanks for bringing someone to {escape(brand())}. '
            f'Here’s your reward, one use, valid for {days} days on orders of {inr(minimum)}+.</p>'
            f'<p style="border:2px dashed {INK};padding:16px;text-align:center"><b style="font-size:24px;color:{RED};letter-spacing:2px">{escape(code)}</b></p>'
            f'{button(url(site, "/shop"), "Spend it")}{button(url(site, "/refer"), "Invite another friend", ghost=True)}')
    return (f"You earned {inr(value)} off", layout(site, f"{code}: {inr(value)} off your next order.", body, "You got this because a friend you invited received their order."))


def student_code(code: str, minutes: int, site: str) -> tuple:
    body = (f'{h1("Your student verification code")}<p>Use this code to confirm your college email. It expires in {minutes} minutes.</p>'
            f'<p style="border:2px dashed {INK};padding:16px;text-align:center"><b style="font-size:30px;letter-spacing:6px">{escape(code)}</b></p>'
            f'<p style="font-size:13px;color:{MUTED}">Didn’t ask for this? Ignore this email. Nothing changes on your account.</p>')
    return (f"{code} is your {brand()} student code", layout(site, f"Your code is {code}.", body, "You got this because someone entered this college email for the HuHuHu student discount."))
