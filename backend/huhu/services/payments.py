import hashlib
import hmac
import os
import razorpay


def client():
    kid, sec = os.environ.get("RAZORPAY_KEY_ID"), os.environ.get("RAZORPAY_KEY_SECRET")
    return razorpay.Client(auth=(kid, sec)) if kid and sec else None


def create_order(amount_inr: int, receipt: str) -> dict:
    return client().order.create({"amount": amount_inr * 100, "currency": "INR", "receipt": receipt, "payment_capture": 1})


def _hmac(secret: str, msg: bytes) -> str:
    return hmac.new(secret.encode(), msg, hashlib.sha256).hexdigest()


def verify_payment(order_id: str, payment_id: str, signature: str) -> bool:
    expected = _hmac(os.environ["RAZORPAY_KEY_SECRET"], f"{order_id}|{payment_id}".encode())
    return hmac.compare_digest(expected, signature)


def verify_webhook(body: bytes, signature: str) -> bool:
    secret = os.environ.get("RAZORPAY_WEBHOOK_SECRET")
    return bool(secret and signature) and hmac.compare_digest(_hmac(secret, body), signature)
