"""ABA PayWay QR API client (website payments: ABA KHQR).

Docs: https://developer.payway.com.kh/qr-api-14530840e0 and .../check-transaction-14530826e0
* generate-qr: POST {base}/api/payment-gateway/v1/payments/generate-qr
* check-transaction-2: POST {base}/api/payment-gateway/v1/payments/check-transaction-2
* hash = base64(HMAC-SHA512(api_key, concatenated fields in the documented order))

PayWay's own guide says the callback alone is not proof of payment: NexCV treats the callback only as a hint and
always confirms with check-transaction (status APPROVED + exact amount + currency) before granting premium.
The merchant API key never leaves the server.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

import httpx

from app.config import settings

log = logging.getLogger("nexcv.payway")
GENERATE = "/api/payment-gateway/v1/payments/generate-qr"
CHECK = "/api/payment-gateway/v1/payments/check-transaction-2"


class PayWayError(Exception):
    pass


def req_time() -> str:
    return datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")


def sign(*parts: str) -> str:
    raw = "".join(parts).encode()
    return base64.b64encode(hmac.new(settings.PAYWAY_API_KEY.encode(), raw, hashlib.sha512).digest()).decode()


def b64(s: str) -> str:
    return base64.b64encode(s.encode()).decode() if s else ""


def money(cents: int) -> str:
    """Integer cents -> '3.00' without floats."""
    return f"{cents // 100}.{cents % 100:02d}"


def to_cents(value) -> int | None:
    try:
        return int((Decimal(str(value)) * 100).quantize(Decimal("1")))
    except (InvalidOperation, TypeError, ValueError):
        return None


def _post(path: str, body: dict) -> dict:
    try:
        r = httpx.post(settings.PAYWAY_BASE_URL.rstrip("/") + path, json=body, timeout=20,
                       headers={"Content-Type": "application/json"})
        return r.json()
    except (httpx.HTTPError, ValueError) as e:
        log.warning("PayWay %s failed: %s", path, e.__class__.__name__)
        raise PayWayError("payway_unavailable") from e


def generate_qr(*, tran_id: str, amount_cents: int, currency: str, email: str, callback_url: str,
                lifetime_minutes: int, title: str) -> dict:
    fields = {
        "req_time": req_time(), "merchant_id": settings.PAYWAY_MERCHANT_ID, "tran_id": tran_id,
        "first_name": "", "last_name": "", "email": email or "", "phone": "",
        "amount": money(amount_cents) if currency == "USD" else str(amount_cents),
        "purchase_type": "purchase", "payment_option": "abapay_khqr",
        "items": b64(json.dumps([{"name": title, "quantity": 1, "price": money(amount_cents)}], separators=(",", ":"))),
        "currency": currency, "callback_url": b64(callback_url), "return_deeplink": "", "custom_fields": "",
        "return_params": "", "payout": "", "lifetime": lifetime_minutes, "qr_image_template": "template3_color",
    }
    f = fields
    fields["hash"] = sign(f["req_time"], f["merchant_id"], f["tran_id"], f["amount"], f["items"], f["first_name"],
                          f["last_name"], f["email"], f["phone"], f["purchase_type"], f["payment_option"],
                          f["callback_url"], f["return_deeplink"], f["currency"], f["custom_fields"],
                          f["return_params"], f["payout"], str(f["lifetime"]), f["qr_image_template"])
    data = _post(GENERATE, fields)
    status = data.get("status") or {}
    if str(status.get("code")) not in ("0", "00") or not data.get("qrString"):
        log.warning("PayWay generate-qr rejected: code=%s", status.get("code"))
        raise PayWayError(f"payway_error_{status.get('code')}")
    return {"qr_string": data["qrString"], "qr_image": data.get("qrImage", ""), "deeplink": data.get("abapay_deeplink", "")}


def check_transaction(tran_id: str) -> dict:
    """Authoritative status from PayWay. Returns {status, amount_cents, currency, apv}."""
    t = req_time()
    data = _post(CHECK, {"req_time": t, "merchant_id": settings.PAYWAY_MERCHANT_ID, "tran_id": tran_id,
                         "hash": sign(t, settings.PAYWAY_MERCHANT_ID, tran_id)})
    status = data.get("status") or {}
    if str(status.get("code")) not in ("0", "00"):
        return {"status": "NOT_FOUND" if str(status.get("code")) == "6" else "ERROR", "amount_cents": None,
                "currency": None, "apv": ""}
    d = data.get("data") or {}
    code = d.get("payment_status_code")
    name = {0: "APPROVED", 2: "PENDING", 3: "DECLINED", 4: "REFUNDED", 7: "CANCELLED"}.get(code, str(d.get("payment_status", "")).upper())
    return {"status": name, "amount_cents": to_cents(d.get("total_amount", d.get("payment_amount"))),
            "paid_cents": to_cents(d.get("payment_amount")), "currency": str(d.get("payment_currency", "")).upper(),
            "apv": str(d.get("apv", ""))}
