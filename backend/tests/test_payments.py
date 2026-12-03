import pytest
from conftest import BOT_CALLS, TG_SENT, auth, register

from app.models import Payment, PaymentStatus, User, UserEntitlement
from app.services import payway, telegram as tg

TG_USER = {"id": 7770001, "first_name": "Vanna", "language_code": "en", "allows_write_to_pm": True}


class FakePayWay:
    """Stands in for PayWay's HTTP API. `status` is what check-transaction returns."""
    def __init__(self):
        self.status, self.amount, self.currency, self.calls = "PENDING", "1.99", "USD", []

    def __call__(self, path, body):
        self.calls.append((path, body))
        if path == payway.GENERATE:
            assert body["hash"] and body["merchant_id"] == "ec000000" and body["amount"] == "1.99"
            return {"status": {"code": "0"}, "qrString": "000201010212TESTQR", "qrImage": "", "abapay_deeplink": "abamobilebank://x"}
        code = {"APPROVED": 0, "PENDING": 2, "DECLINED": 3}[self.status]
        return {"status": {"code": "00"}, "data": {"payment_status_code": code, "payment_status": self.status,
                                                   "total_amount": self.amount, "payment_amount": self.amount,
                                                   "payment_currency": self.currency, "apv": "123456"}}


@pytest.fixture
def pw(monkeypatch):
    fake = FakePayWay()
    monkeypatch.setattr(payway, "_post", fake)
    return fake


def _start(client, h):
    r = client.post("/api/payments/aba", headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def test_hash_matches_documented_recipe():
    import base64, hashlib, hmac
    expected = base64.b64encode(hmac.new(b"test-api-key", b"20250101000000ec000000NX1", hashlib.sha512).digest()).decode()
    assert payway.sign("20250101000000", "ec000000", "NX1") == expected
    assert payway.money(300) == "3.00" and payway.to_cents("3.00") == 300 and payway.to_cents(2.999) == 300


def test_aba_pending_then_success_via_callback(client, user_headers, pw, db):
    p = _start(client, user_headers)
    assert p["status"] == "pending" and p["qr_string"] == "000201010212TESTQR" and p["amount_minor"] == 199
    assert client.get(f"/api/payments/{p['ref']}", headers=user_headers).json()["status"] == "pending"
    # second click reuses the same live order (no parallel orders)
    assert _start(client, user_headers)["ref"] == p["ref"]
    pw.status = "APPROVED"
    r = client.post("/api/payments/aba/callback", json={"tran_id": p["ref"], "status": "0", "apv": "123456"})
    assert r.json()["outcome"] == "paid"
    assert client.get("/api/me", headers=user_headers).json()["premium"] is True
    # duplicate callback -> ignored, still exactly one entitlement
    assert client.post("/api/payments/aba/callback", json={"tran_id": p["ref"], "status": "0", "apv": "123456"}).json()["outcome"] == "duplicate"
    assert db.query(UserEntitlement).count() == 1
    # already premium -> cannot pay again
    assert client.post("/api/payments/aba", headers=user_headers).status_code == 409


def test_callback_alone_is_not_trusted(client, user_headers, pw):
    p = _start(client, user_headers)
    pw.status = "PENDING"   # provider says not paid, whatever the callback claims
    r = client.post("/api/payments/aba/callback", json={"tran_id": p["ref"], "status": "0", "apv": "999"})
    assert r.json()["outcome"] == "pending"
    assert client.get("/api/me", headers=user_headers).json()["premium"] is False


def test_invalid_callback_unknown_order(client, pw):
    assert client.post("/api/payments/aba/callback", json={"tran_id": "NXFAKE", "status": "0"}).json()["outcome"] == "unknown_order"


def test_aba_failure(client, user_headers, pw):
    p = _start(client, user_headers)
    pw.status = "DECLINED"
    assert client.get(f"/api/payments/{p['ref']}", headers=user_headers).json()["status"] == "failed"
    assert client.get("/api/me", headers=user_headers).json()["premium"] is False


def test_aba_wrong_amount_never_activates(client, user_headers, pw):
    p = _start(client, user_headers)
    pw.status, pw.amount = "APPROVED", "0.01"
    assert client.get(f"/api/payments/{p['ref']}", headers=user_headers).json()["status"] == "failed"
    pw.amount, pw.currency = "1.99", "KHR"
    assert client.get("/api/me", headers=user_headers).json()["premium"] is False


def test_payment_status_is_private(client, user_headers, pw):
    p = _start(client, user_headers)
    other = auth(register(client, "o@example.com"))
    assert client.get(f"/api/payments/{p['ref']}", headers=other).status_code == 404


# ---------------------------------------------------------------- Telegram Stars
def _tg_login(client):
    return auth(client.post("/api/auth/telegram/miniapp", json={"init_data": tg.sign_init_data(TG_USER)}).json())


def _webhook(client, update):
    return client.post("/api/telegram/webhook", json=update, headers={"X-Telegram-Bot-Api-Secret-Token": "webhook-secret-test"})


def _success(ref, amount=250, charge="chg-1", currency="XTR", uid=1):
    return {"update_id": uid, "message": {"message_id": 1, "chat": {"id": TG_USER["id"], "type": "private"},
            "from": TG_USER, "successful_payment": {"currency": currency, "total_amount": amount, "invoice_payload": ref,
                                                   "telegram_payment_charge_id": charge, "provider_payment_charge_id": ""}}}


def test_stars_invoice_precheckout_success_and_duplicate(client, db):
    h = _tg_login(client)
    link = client.post("/api/payments/stars/link", headers=h).json()
    assert link["invoice_link"].startswith("https://t.me/") and link["stars"] == 250
    method, params = [c for c in BOT_CALLS if c[0] == "createInvoiceLink"][-1]
    assert params["currency"] == "XTR" and params["prices"][0]["amount"] == 250
    # pre-checkout: right payer + amount -> ok; wrong amount -> rejected
    _webhook(client, {"update_id": 10, "pre_checkout_query": {"id": "q1", "from": TG_USER, "currency": "XTR",
                                                             "total_amount": 1, "invoice_payload": link["ref"]}})
    _webhook(client, {"update_id": 11, "pre_checkout_query": {"id": "q2", "from": TG_USER, "currency": "XTR",
                                                             "total_amount": 250, "invoice_payload": link["ref"]}})
    answers = [c[1] for c in BOT_CALLS if c[0] == "answerPreCheckoutQuery"]
    assert answers[0]["ok"] is False and answers[1]["ok"] is True
    _webhook(client, _success(link["ref"], uid=12))
    assert client.get("/api/me", headers=h).json()["premium"] is True
    assert any("Premium is now active" in m["text"] for m in TG_SENT)
    # same charge delivered again (different update id): no double processing
    _webhook(client, _success(link["ref"], uid=13))
    assert db.query(Payment).filter_by(status=PaymentStatus.paid).count() == 1
    # premium users cannot create a new invoice
    assert client.post("/api/payments/stars/link", headers=h).status_code == 409


def test_stars_wrong_amount_is_refunded(client, db):
    h = _tg_login(client)
    link = client.post("/api/payments/stars/link", headers=h).json()
    _webhook(client, _success(link["ref"], amount=1, uid=20))
    assert ("refundStarPayment" in [c[0] for c in BOT_CALLS])
    assert client.get("/api/me", headers=h).json()["premium"] is False


def test_stars_after_website_premium_is_auto_refunded(client, db, pw):
    h = _tg_login(client)
    link = client.post("/api/payments/stars/link", headers=h).json()
    # meanwhile the same account paid on the website
    from app.services import entitlements
    u = db.query(User).one()
    entitlements.grant(db, u, source="aba")
    db.commit()
    _webhook(client, _success(link["ref"], uid=30))
    assert db.query(Payment).filter_by(order_ref=link["ref"]).one().status == PaymentStatus.refunded
    assert [c for c in BOT_CALLS if c[0] == "refundStarPayment"]


def test_admin_refund_revokes_premium(client, db, admin_headers):
    h = _tg_login(client)
    link = client.post("/api/payments/stars/link", headers=h).json()
    _webhook(client, _success(link["ref"], uid=40))
    r = client.post(f"/api/admin/payments/{link['ref']}/refund", headers=admin_headers, json={"reason": "customer request"})
    assert r.status_code == 200 and r.json()["status"] == "refunded"
    assert client.get("/api/me", headers=h).json()["premium"] is False


def test_unified_entitlement_web_and_telegram(client, pw):
    """Paid on the website -> premium inside Telegram (same account after linking)."""
    web = auth(register(client))
    client.post("/api/auth/link/telegram", headers=web, json={"init_data": tg.sign_init_data(TG_USER)})
    p = _start(client, web)
    pw.status = "APPROVED"
    client.get(f"/api/payments/{p['ref']}", headers=web)
    in_tg = _tg_login(client)
    assert client.get("/api/me", headers=in_tg).json()["premium"] is True
    assert any("Premium was activated" in m["text"] for m in TG_SENT)   # linked Telegram is notified


def test_admin_grant_revoke_requires_reason_and_is_audited(client, user_headers, admin_headers, db):
    uid = db.query(User).filter_by(email="user@example.com").one().id
    assert client.post(f"/api/admin/users/{uid}/premium", headers=admin_headers, json={"action": "grant", "reason": ""}).status_code == 422
    r = client.post(f"/api/admin/users/{uid}/premium", headers=admin_headers, json={"action": "grant", "reason": "support case 12"})
    assert r.json()["premium"] is True
    logs = client.get("/api/admin/audit-logs?action=entitlement", headers=admin_headers).json()
    assert logs and logs[0]["detail"]["reason"] == "support case 12"
    assert client.get("/api/admin/overview", headers=user_headers).status_code == 403
