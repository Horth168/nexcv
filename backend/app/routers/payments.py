"""Payment endpoints: ABA PayWay KHQR (website) and Telegram Stars invoice links (Mini App)."""

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.limiter import limiter
from app.models import Payment, PaymentStatus, User
from app.security import get_current_user
from app.services import entitlements, payments as svc, payway
from app.utils import iso

router = APIRouter(prefix="/api/payments", tags=["payments"])


def _out(db: Session, p: Payment) -> dict:
    return {"ref": p.order_ref, "provider": p.provider, "status": p.status.value, "amount_minor": p.amount_minor,
            "currency": p.currency, "qr_string": p.qr_string if p.status == PaymentStatus.pending else "",
            "deeplink": p.deeplink if p.status == PaymentStatus.pending else "", "expires_at": iso(p.expires_at),
            "premium": entitlements.is_premium(db, db.get(User, p.user_id))}


@router.post("/aba")
@limiter.limit("10/minute")
def start_aba(request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _out(db, svc.create_aba_order(db, user))


@router.get("/{ref}")
@limiter.limit("40/minute")
def payment_status(request: Request, ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = db.query(Payment).filter_by(order_ref=ref[:40]).first()
    if not p or p.user_id != user.id:
        raise HTTPException(404, "not_found")
    if p.provider == "aba" and p.status in (PaymentStatus.pending, PaymentStatus.expired) and settings.payway_enabled:
        try:
            svc.verify_aba(db, p, source="poll")   # works even when the callback can't reach us (e.g. localhost)
        except payway.PayWayError:
            pass
    return _out(db, p)


@router.post("/aba/callback")
@limiter.limit("120/minute")
async def aba_callback(request: Request, db: Session = Depends(get_db)):
    try:
        payload = await request.json()
    except Exception:  # noqa: BLE001 - PayWay may post form data
        payload = dict(await request.form())
    if not isinstance(payload, dict):
        raise HTTPException(400, "bad_payload")
    return {"outcome": svc.handle_aba_callback(db, payload)}


@router.post("/stars/link")
@limiter.limit("10/minute")
def stars_link(request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from app.models import TelegramAccount
    if not db.query(TelegramAccount).filter_by(user_id=user.id).first():
        raise HTTPException(400, "telegram_not_linked")
    return svc.create_stars_link(db, user, user.language)


@router.post("/{ref}/dev-simulate-paid")
def dev_simulate(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """LOCAL DEVELOPMENT ONLY (ENVIRONMENT=development and PayWay not configured): lets you test the premium
    flow without a bank. Disabled everywhere else."""
    if settings.ENVIRONMENT != "development" or settings.payway_enabled:
        raise HTTPException(404, "not_found")
    p = db.query(Payment).filter_by(order_ref=ref[:40], user_id=user.id).first()
    if not p:
        raise HTTPException(404, "not_found")
    svc.mark_paid(db, p, provider_txn_id=f"dev:{p.order_ref}", source="dev")
    db.commit()
    return _out(db, p)


@router.post("/dev-order")
def dev_order(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """LOCAL DEVELOPMENT ONLY: creates a pending ABA-style order without contacting PayWay."""
    if settings.ENVIRONMENT != "development" or settings.payway_enabled:
        raise HTTPException(404, "not_found")
    if entitlements.is_premium(db, user):
        raise HTTPException(409, "already_premium")
    from datetime import timedelta
    from app.services.settings_store import price_usd_cents
    from app.utils import utcnow
    p = Payment(user_id=user.id, provider="aba", amount_minor=price_usd_cents(db), currency="USD",
                order_ref=svc.new_ref("NX"), qr_string="DEV-MODE-NOT-A-REAL-QR", expires_at=utcnow() + timedelta(minutes=15))
    db.add(p)
    db.commit()
    return _out(db, p)
