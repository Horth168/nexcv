"""Unified payments: ABA PayWay (website) and Telegram Stars (inside Telegram) both grant the same lifetime premium.

Safety rules enforced here:
* premium is granted only after provider-side confirmation (PayWay check-transaction / Telegram successful_payment)
* exact amount + currency + order ownership are checked
* one provider transaction can confirm at most one order (UNIQUE provider_txn_id) and settling is idempotent
* a user who is already premium cannot start a new payment; if a Stars payment still arrives (race), it is
  refunded automatically so nobody is charged twice
* money is integers only (cents / Stars)
"""
from __future__ import annotations

import logging
import secrets
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import i18n
from app.config import settings
from app.models import Payment, PaymentStatus, PaymentWebhookEvent, TelegramAccount, User
from app.services import accounts, analytics, audit, email as mail, entitlements, payway, settings_store
from app.services import telegram as tg
from app.utils import as_aware, utcnow

log = logging.getLogger("nexcv.payments")
PRODUCT = "premium_lifetime"


def new_ref(prefix: str) -> str:
    return f"{prefix}{secrets.token_hex(8).upper()}"   # 18 chars: fits PayWay's tran_id limit (20)


def _expire_if_needed(p: Payment) -> None:
    if p.status == PaymentStatus.pending and p.expires_at and as_aware(p.expires_at) < utcnow():
        p.status = PaymentStatus.expired


def mark_paid(db: Session, p: Payment, *, provider_txn_id: str, provider_charge_id: str | None = None,
              source: str) -> bool:
    """Settle a payment and grant premium in ONE transaction. Returns True if this call changed anything."""
    p = db.query(Payment).filter_by(id=p.id).with_for_update().one()
    if p.status == PaymentStatus.paid:
        return False
    if p.status not in (PaymentStatus.pending, PaymentStatus.expired):
        raise HTTPException(409, "payment_not_payable")
    if db.query(Payment.id).filter(Payment.provider_txn_id == provider_txn_id, Payment.id != p.id).first():
        raise HTTPException(409, "transaction_already_used")
    p.status, p.paid_at, p.provider_txn_id, p.provider_charge_id = PaymentStatus.paid, utcnow(), provider_txn_id, provider_charge_id
    user = db.get(User, p.user_id)
    _, newly = entitlements.grant(db, user, source=p.provider, payment=p)
    audit.log(db, "payment.paid", target_type="payment", target_id=p.order_ref,
              detail={"provider": p.provider, "amount_minor": p.amount_minor, "currency": p.currency, "via": source})
    analytics.record(db, "aba_paid" if p.provider == "aba" else "stars_paid", user_id=user.id)
    if newly:
        accounts.notify(db, user, "bot.payment_success" if p.provider == "stars" else "bot.premium_activated",
                        kind="premium_activated")
        mail.send(user.email, i18n.t("email.premium_subject", user.language), i18n.t("email.premium_body", user.language))
    try:
        db.flush()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(409, "transaction_already_used") from e
    return True


# ---------------------------------------------------------------- ABA PayWay
def create_aba_order(db: Session, user: User) -> Payment:
    if entitlements.is_premium(db, user):
        raise HTTPException(409, "already_premium")
    if not settings.payway_enabled:
        raise HTTPException(503, "aba_not_configured")
    price = settings_store.price_usd_cents(db)
    open_ = (db.query(Payment).filter_by(user_id=user.id, provider="aba", status=PaymentStatus.pending)
             .order_by(Payment.created_at.desc()).first())
    if open_:
        _expire_if_needed(open_)
        if open_.status == PaymentStatus.pending and open_.amount_minor == price and \
                as_aware(open_.expires_at) - utcnow() > timedelta(minutes=2):
            db.commit()
            return open_   # reuse the live QR instead of creating parallel orders
    p = Payment(user_id=user.id, provider="aba", product=PRODUCT, amount_minor=price, currency="USD",
                order_ref=new_ref("NX"), expires_at=utcnow() + timedelta(minutes=settings.PAYWAY_QR_LIFETIME_MINUTES))
    db.add(p)
    db.flush()
    try:
        qr = payway.generate_qr(tran_id=p.order_ref, amount_cents=price, currency="USD", email=user.email or "",
                                callback_url=f"{settings.API_PUBLIC_URL.rstrip('/')}/api/payments/aba/callback",
                                lifetime_minutes=settings.PAYWAY_QR_LIFETIME_MINUTES, title="NexCV Premium (lifetime)")
    except payway.PayWayError as e:
        p.status, p.failure_reason = PaymentStatus.failed, str(e)[:300]
        db.commit()
        raise HTTPException(502, "aba_unavailable") from e
    p.qr_string, p.deeplink = qr["qr_string"], qr["deeplink"]
    audit.log(db, "payment.create", actor_id=user.id, target_type="payment", target_id=p.order_ref,
              detail={"provider": "aba", "amount_minor": price})
    db.commit()
    return p


def verify_aba(db: Session, p: Payment, *, source: str) -> str:
    """Ask PayWay for the authoritative status and settle. Returns the resulting status name."""
    if p.status == PaymentStatus.paid:
        return "paid"
    info = payway.check_transaction(p.order_ref)
    status = info["status"]
    if status == "APPROVED":
        if info["currency"] != p.currency or info["amount_cents"] != p.amount_minor:
            p.status, p.failure_reason = PaymentStatus.failed, f"amount_mismatch {info['amount_cents']} {info['currency']}"
            audit.log(db, "payment.amount_mismatch", target_type="payment", target_id=p.order_ref, detail=info)
            db.commit()
            return "failed"
        mark_paid(db, p, provider_txn_id=f"aba:{p.order_ref}:{info.get('apv') or 'ok'}", source=source)
        db.commit()
        return "paid"
    if status in ("DECLINED", "CANCELLED"):
        p.status, p.failure_reason = PaymentStatus.failed, status.lower()
        db.commit()
        return "failed"
    _expire_if_needed(p)
    db.commit()
    return p.status.value


def handle_aba_callback(db: Session, payload: dict) -> str:
    """The callback is only a hint: we look up OUR order and verify with PayWay before doing anything."""
    tran_id = str(payload.get("tran_id") or "")[:40]
    key = f"{tran_id}:{payload.get('status')}:{payload.get('apv', '')}"[:160]
    try:
        db.add(PaymentWebhookEvent(provider="aba", event_key=key, payload={k: str(v)[:200] for k, v in payload.items()}))
        db.flush()
    except IntegrityError:
        db.rollback()
        return "duplicate"
    p = db.query(Payment).filter_by(order_ref=tran_id, provider="aba").first()
    ev = db.query(PaymentWebhookEvent).filter_by(provider="aba", event_key=key).first()
    if not p:
        ev.outcome = "unknown_order"
        db.commit()
        return "unknown_order"
    db.commit()
    try:
        outcome = verify_aba(db, p, source="callback")
    except payway.PayWayError:
        outcome = "verify_unavailable"
    ev = db.query(PaymentWebhookEvent).filter_by(provider="aba", event_key=key).first()
    ev.verified, ev.outcome = outcome == "paid", outcome
    db.commit()
    return outcome


# ---------------------------------------------------------------- Telegram Stars
def stars_invoice_params(db: Session, user: User, lang: str) -> tuple[Payment, dict]:
    if entitlements.is_premium(db, user):
        raise HTTPException(409, "already_premium")
    stars = settings_store.price_stars(db)
    p = Payment(user_id=user.id, provider="stars", product=PRODUCT, amount_minor=stars, currency="XTR",
                order_ref=new_ref("ST"), expires_at=utcnow() + timedelta(hours=24))
    db.add(p)
    db.flush()
    params = {"title": i18n.t("bot.invoice_title", lang), "description": i18n.t("bot.invoice_desc", lang),
              "payload": p.order_ref, "currency": "XTR", "prices": [{"label": "Premium", "amount": stars}]}
    return p, params


def create_stars_link(db: Session, user: User, lang: str) -> dict:
    p, params = stars_invoice_params(db, user, lang)
    res = tg.call("createInvoiceLink", **params)
    if not res or not res.get("ok"):
        db.rollback()
        raise HTTPException(502, "stars_unavailable")
    db.commit()
    return {"ref": p.order_ref, "invoice_link": res["result"], "stars": p.amount_minor}


def pre_checkout(db: Session, q: dict) -> tuple[bool, str]:
    """Answer within 10 seconds. Only approve a pending invoice of the payer, for the exact price."""
    p = db.query(Payment).filter_by(order_ref=str(q.get("invoice_payload", ""))[:40], provider="stars").first()
    acc = db.query(TelegramAccount).filter_by(telegram_id=int((q.get("from") or {}).get("id", 0))).first()
    lang = (acc.language if acc else "") or "en"
    ok = bool(p and acc and acc.user_id == p.user_id and p.status == PaymentStatus.pending
              and q.get("currency") == "XTR" and int(q.get("total_amount", -1)) == p.amount_minor
              and not entitlements.is_premium(db, db.get(User, p.user_id)))
    if p and p.expires_at and as_aware(p.expires_at) < utcnow():
        ok = False
    return ok, "" if ok else i18n.t("bot.precheckout_fail", lang)


def successful_stars(db: Session, msg: dict) -> str:
    sp = msg.get("successful_payment") or {}
    charge = str(sp.get("telegram_payment_charge_id", ""))
    try:
        db.add(PaymentWebhookEvent(provider="stars", event_key=f"charge:{charge}"[:160], verified=True,
                                   payload={"payload": sp.get("invoice_payload"), "amount": sp.get("total_amount"),
                                            "currency": sp.get("currency")}))
        db.flush()
    except IntegrityError:
        db.rollback()
        return "duplicate"
    p = db.query(Payment).filter_by(order_ref=str(sp.get("invoice_payload", ""))[:40], provider="stars").first()
    payer = int((msg.get("from") or {}).get("id", 0))
    acc = db.query(TelegramAccount).filter_by(telegram_id=payer).first()
    ev = db.query(PaymentWebhookEvent).filter_by(provider="stars", event_key=f"charge:{charge}"[:160]).first()
    if not p or not acc or acc.user_id != p.user_id or sp.get("currency") != "XTR" or \
            int(sp.get("total_amount", -1)) != p.amount_minor:
        ev.outcome = "mismatch_refunded"
        db.commit()
        tg.call("refundStarPayment", user_id=payer, telegram_payment_charge_id=charge)
        audit.log(db, "payment.stars_mismatch", target_type="payment", target_id=str(sp.get("invoice_payload")),
                  detail={"charge": charge})
        db.commit()
        return "mismatch_refunded"
    user = db.get(User, p.user_id)
    if entitlements.is_premium(db, user) and p.status != PaymentStatus.paid:
        # already premium (e.g. paid on the website meanwhile): never keep a second payment
        p.status, p.provider_txn_id, p.failure_reason = PaymentStatus.refunded, f"stars:{charge}", "already_premium"
        p.refunded_at = utcnow()
        ev.outcome = "already_premium_refunded"
        db.commit()
        tg.call("refundStarPayment", user_id=payer, telegram_payment_charge_id=charge)
        return "already_premium_refunded"
    mark_paid(db, p, provider_txn_id=f"stars:{charge}", provider_charge_id=sp.get("provider_payment_charge_id") or None,
              source="telegram")
    ev.outcome = "paid"
    db.commit()
    return "paid"


def refund_stars(db: Session, p: Payment, *, actor_id: int | None, reason: str) -> bool:
    if p.provider != "stars" or p.status != PaymentStatus.paid:
        raise HTTPException(400, "not_refundable")
    acc = db.query(TelegramAccount).filter_by(user_id=p.user_id).first()
    charge = (p.provider_txn_id or "").removeprefix("stars:")
    res = tg.call("refundStarPayment", user_id=acc.telegram_id if acc else 0, telegram_payment_charge_id=charge)
    if not res or not res.get("ok"):
        raise HTTPException(502, "refund_failed")
    return apply_refund(db, p, actor_id=actor_id, reason=reason)


def apply_refund(db: Session, p: Payment, *, actor_id: int | None, reason: str) -> bool:
    if p.status == PaymentStatus.refunded:
        return False
    p.status, p.refunded_at = PaymentStatus.refunded, utcnow()
    user = db.get(User, p.user_id)
    ent = entitlements.active(db, user)
    if ent and ent.payment_id == p.id:
        entitlements.revoke(db, user, reason=f"refund: {reason}", actor_id=actor_id)
        accounts.notify(db, user, "bot.refunded", kind="refund")
    audit.log(db, "payment.refund", actor_id=actor_id, target_type="payment", target_id=p.order_ref,
              detail={"reason": reason[:200]})
    db.commit()
    return True


def refunded_stars_update(db: Session, msg: dict) -> str:
    """Telegram 'refunded_payment' service message (refund made outside our admin, e.g. by Telegram)."""
    rp = msg.get("refunded_payment") or {}
    p = db.query(Payment).filter_by(provider_txn_id=f"stars:{rp.get('telegram_payment_charge_id', '')}").first()
    if not p:
        return "unknown"
    return "refunded" if apply_refund(db, p, actor_id=None, reason="telegram refunded_payment") else "duplicate"
