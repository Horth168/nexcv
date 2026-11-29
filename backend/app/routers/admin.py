"""Admin dashboard API. `support` staff can read; only `admin` can change things. Every change is audit-logged.
Admins never see CV contents through this API (only counts and metadata)."""

from datetime import timedelta

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import (AnalyticsEvent, AuditLog, CoverLetter, CvDocument, CvTemplate, Payment, PaymentStatus,
                        PaymentWebhookEvent, Role, TelegramAccount, User, UserEntitlement)
from app.routers.account import me_payload
from app.security import require_admin, require_staff
from app.services import audit, catalog, entitlements, payments, payway, settings_store, storage
from app.utils import client_ip, iso, utcnow

router = APIRouter(prefix="/api/admin", tags=["admin"])


class PremiumIn(BaseModel):
    action: str = Field(pattern="^(grant|revoke)$")
    reason: str = Field(min_length=3, max_length=300)


class ActiveIn(BaseModel):
    active: bool
    reason: str = Field(min_length=3, max_length=300)


class RoleIn(BaseModel):
    role: Role


class TemplatePatch(BaseModel):
    name: str | None = Field(None, max_length=80)
    is_premium: bool | None = None
    is_active: bool | None = None
    sort_order: int | None = None
    categories: list[str] | None = None


class RefundIn(BaseModel):
    reason: str = Field(min_length=3, max_length=300)


@router.get("/overview")
def overview(days: int = Query(30, ge=1, le=365), _: User = Depends(require_staff), db: Session = Depends(get_db)):
    since = utcnow() - timedelta(days=days)
    users = db.query(func.count(User.id)).filter(User.is_active.is_(True)).scalar()
    premium = db.query(func.count(UserEntitlement.id)).filter(UserEntitlement.revoked_at.is_(None)).scalar()
    paid = db.query(Payment.provider, Payment.currency, func.count(Payment.id), func.sum(Payment.amount_minor)) \
        .filter(Payment.status == PaymentStatus.paid).group_by(Payment.provider, Payment.currency).all()
    ev = dict(db.query(AnalyticsEvent.name, func.count(AnalyticsEvent.id)).filter(AnalyticsEvent.created_at >= since)
              .group_by(AnalyticsEvent.name).all())
    popular = db.query(CvDocument.template_id, func.count(CvDocument.id)).group_by(CvDocument.template_id) \
        .order_by(func.count(CvDocument.id).desc()).limit(10).all()
    langs = db.query(User.language, func.count(User.id)).group_by(User.language).all()
    editor_opens = ev.get("editor_open", 0)
    return {
        "days": days,
        "users": users, "new_users": db.query(func.count(User.id)).filter(User.created_at >= since).scalar(),
        "premium_users": premium, "free_users": users - premium,
        "cvs": db.query(func.count(CvDocument.id)).scalar(), "cover_letters": db.query(func.count(CoverLetter.id)).scalar(),
        "telegram_users": db.query(func.count(TelegramAccount.id)).scalar(),
        "revenue": [{"provider": p, "currency": c, "count": n, "amount_minor": int(s or 0)} for p, c, n, s in paid],
        "guest_conversions": ev.get("guest_converted", 0),
        "conversion_rate": round(100 * premium / users, 2) if users else 0,
        "editor_to_signup_rate": round(100 * ev.get("guest_converted", 0) / editor_opens, 2) if editor_opens else 0,
        "events": ev,
        "popular_templates": [{"template_id": t, "count": n} for t, n in popular],
        "languages": [{"language": l, "count": n} for l, n in langs],
    }


@router.get("/analytics/daily")
def daily(days: int = Query(30, ge=1, le=180), _: User = Depends(require_staff), db: Session = Depends(get_db)):
    since = utcnow() - timedelta(days=days)
    rows = db.query(AnalyticsEvent.name, AnalyticsEvent.created_at).filter(AnalyticsEvent.created_at >= since).all()
    out: dict[str, dict[str, int]] = {}
    for name, ts in rows:
        day = ts.date().isoformat()
        out.setdefault(day, {}).setdefault(name, 0)
        out[day][name] += 1
    return out


@router.get("/users")
def users(q: str = Query("", max_length=100), _: User = Depends(require_staff), db: Session = Depends(get_db)):
    query = db.query(User)
    if q:
        like = f"%{q.lower()}%"
        tg_ids = [a.user_id for a in db.query(TelegramAccount).filter(func.lower(TelegramAccount.username).like(like))]
        query = query.filter((func.lower(User.email).like(like)) | (func.lower(User.display_name).like(like))
                             | (User.public_id == q) | (User.id.in_(tg_ids or [-1])))
    rows = query.order_by(User.created_at.desc()).limit(100).all()
    prem = {e.user_id for e in db.query(UserEntitlement).filter(UserEntitlement.revoked_at.is_(None))}
    return [{"id": u.id, "public_id": u.public_id, "email": u.email, "name": u.display_name, "language": u.language,
             "role": u.role.value, "active": u.is_active, "premium": u.id in prem, "created_at": iso(u.created_at)}
            for u in rows]


def _user(db: Session, user_id: int) -> User:
    u = db.get(User, user_id)
    if not u:
        raise HTTPException(404, "not_found")
    return u


@router.get("/users/{user_id}")
def user_detail(user_id: int, _: User = Depends(require_staff), db: Session = Depends(get_db)):
    u = _user(db, user_id)
    pays = db.query(Payment).filter_by(user_id=u.id).order_by(Payment.created_at.desc()).all()
    ent = db.query(UserEntitlement).filter_by(user_id=u.id).first()
    return {**me_payload(db, u), "internal_id": u.id, "active": u.is_active,
            "cv_count": db.query(func.count(CvDocument.id)).filter_by(user_id=u.id).scalar(),
            "letter_count": db.query(func.count(CoverLetter.id)).filter_by(user_id=u.id).scalar(),
            "entitlement": {"source": ent.source, "granted_at": iso(ent.granted_at), "revoked_at": iso(ent.revoked_at),
                            "reason": ent.reason} if ent else None,
            "payments": [_pay(p) for p in pays]}


@router.post("/users/{user_id}/premium")
def set_premium(user_id: int, body: PremiumIn, request: Request, admin: User = Depends(require_admin),
                db: Session = Depends(get_db)):
    u = _user(db, user_id)
    if body.action == "grant":
        entitlements.grant(db, u, source="admin", reason=body.reason, actor_id=admin.id)
    else:
        entitlements.revoke(db, u, reason=body.reason, actor_id=admin.id)
    db.commit()
    return user_detail(user_id, admin, db)


@router.post("/users/{user_id}/active")
def set_active(user_id: int, body: ActiveIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    u = _user(db, user_id)
    if u.id == admin.id:
        raise HTTPException(400, "cannot_disable_self")
    u.is_active = body.active
    if not body.active:
        u.token_version += 1
    audit.log(db, "user.set_active", actor_id=admin.id, target_type="user", target_id=u.id,
              detail={"active": body.active, "reason": body.reason})
    db.commit()
    return {"ok": True}


@router.post("/users/{user_id}/role")
def set_role(user_id: int, body: RoleIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    u = _user(db, user_id)
    if u.id == admin.id:
        raise HTTPException(400, "cannot_change_own_role")
    u.role = body.role
    u.token_version += 1
    audit.log(db, "user.set_role", actor_id=admin.id, target_type="user", target_id=u.id, detail={"role": body.role.value})
    db.commit()
    return {"ok": True}


def _pay(p: Payment) -> dict:
    return {"ref": p.order_ref, "user_id": p.user_id, "provider": p.provider, "status": p.status.value,
            "amount_minor": p.amount_minor, "currency": p.currency, "provider_txn_id": p.provider_txn_id,
            "failure_reason": p.failure_reason, "created_at": iso(p.created_at), "paid_at": iso(p.paid_at),
            "refunded_at": iso(p.refunded_at)}


@router.get("/payments")
def list_payments(status: str = "", provider: str = "", _: User = Depends(require_staff), db: Session = Depends(get_db)):
    q = db.query(Payment)
    if status:
        q = q.filter(Payment.status == PaymentStatus(status))
    if provider:
        q = q.filter(Payment.provider == provider)
    return [_pay(p) for p in q.order_by(Payment.created_at.desc()).limit(300)]


@router.post("/payments/{ref}/verify")
def verify_payment(ref: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    p = db.query(Payment).filter_by(order_ref=ref).first()
    if not p or p.provider != "aba":
        raise HTTPException(404, "not_found")
    try:
        outcome = payments.verify_aba(db, p, source=f"admin:{admin.id}")
    except payway.PayWayError:
        raise HTTPException(502, "aba_unavailable")
    return {"outcome": outcome, "payment": _pay(p)}


@router.post("/payments/{ref}/refund")
def refund_payment(ref: str, body: RefundIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    p = db.query(Payment).filter_by(order_ref=ref).first()
    if not p:
        raise HTTPException(404, "not_found")
    if p.provider == "stars":
        payments.refund_stars(db, p, actor_id=admin.id, reason=body.reason)
    else:   # ABA refunds are made in the PayWay merchant portal; this records it and removes premium
        payments.apply_refund(db, p, actor_id=admin.id, reason=body.reason + " (refunded in PayWay portal)")
    return _pay(p)


@router.get("/templates")
def templates(_: User = Depends(require_staff), db: Session = Depends(get_db)):
    return [catalog.serialize(t) for t in db.query(CvTemplate).order_by(CvTemplate.sort_order)]


@router.patch("/templates/{template_id}")
def patch_template(template_id: str, body: TemplatePatch, admin: User = Depends(require_admin),
                   db: Session = Depends(get_db)):
    tpl = db.get(CvTemplate, template_id)
    if not tpl:
        raise HTTPException(404, "not_found")
    changes = body.model_dump(exclude_none=True)
    if body.categories is not None:
        changes["categories"] = [c for c in body.categories if c in catalog.JOB_CATEGORIES + ["general", "creative"]]
    for k, v in changes.items():
        setattr(tpl, k, v)
    audit.log(db, "template.update", actor_id=admin.id, target_type="template", target_id=template_id, detail=changes)
    db.commit()
    return catalog.serialize(tpl)


@router.post("/templates/{template_id}/preview")
async def upload_preview(template_id: str, file: UploadFile = File(...), admin: User = Depends(require_admin),
                         db: Session = Depends(get_db)):
    tpl = db.get(CvTemplate, template_id)
    if not tpl:
        raise HTTPException(404, "not_found")
    data = await storage.read_image(file)
    key = storage.save(data, prefix="previews")
    tpl.preview_url = f"{settings.API_PUBLIC_URL.rstrip('/')}/api/public-files/{key}"
    audit.log(db, "template.preview", actor_id=admin.id, target_type="template", target_id=template_id)
    db.commit()
    return catalog.serialize(tpl)


@router.get("/settings/{key}")
def get_settings_key(key: str, _: User = Depends(require_staff), db: Session = Depends(get_db)):
    if key not in settings_store.DEFAULTS:
        raise HTTPException(404, "not_found")
    return settings_store.get_setting(db, key)


@router.put("/settings/{key}")
def put_settings_key(key: str, value: dict, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if key not in settings_store.DEFAULTS:
        raise HTTPException(404, "not_found")
    if key == "pricing":
        usd, stars = int(value.get("usd_cents", 0)), int(value.get("stars", 0))
        if not (50 <= usd <= 100_000 and 1 <= stars <= 100_000):
            raise HTTPException(400, "invalid_price")
        value = {"usd_cents": usd, "stars": stars}
    if len(str(value)) > 200_000:
        raise HTTPException(413, "too_large")
    out = settings_store.set_setting(db, key, value)
    audit.log(db, "settings.update", actor_id=admin.id, target_type="setting", target_id=key,
              detail=value if key in ("pricing", "limits", "support") else {"size": len(str(value))})
    db.commit()
    return out


@router.get("/webhook-events")
def webhook_events(_: User = Depends(require_staff), db: Session = Depends(get_db)):
    rows = db.query(PaymentWebhookEvent).filter(PaymentWebhookEvent.provider != "tg") \
        .order_by(PaymentWebhookEvent.created_at.desc()).limit(200)
    return [{"id": e.id, "provider": e.provider, "key": e.event_key, "verified": e.verified, "outcome": e.outcome,
             "payload": e.payload, "created_at": iso(e.created_at)} for e in rows]


@router.get("/audit-logs")
def audit_logs(action: str = "", _: User = Depends(require_staff), db: Session = Depends(get_db)):
    q = db.query(AuditLog)
    if action:
        q = q.filter(AuditLog.action.like(f"{action}%"))
    return [{"id": a.id, "actor": a.actor_user_id, "action": a.action, "target": f"{a.target_type}:{a.target_id}",
             "detail": a.detail, "ip": a.ip, "created_at": iso(a.created_at)}
            for a in q.order_by(AuditLog.created_at.desc()).limit(300)]


@router.get("/health")
def health(_: User = Depends(require_staff), db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:  # noqa: BLE001
        db_ok = False
    from app.services.render import FONT_DIR
    return {"database": db_ok, "environment": settings.ENVIRONMENT, "telegram": settings.telegram_enabled,
            "telegram_webhook_secret": bool(settings.TELEGRAM_WEBHOOK_SECRET), "aba_payway": settings.payway_enabled,
            "payway_base": settings.PAYWAY_BASE_URL, "storage": settings.STORAGE_PROVIDER,
            "fonts": len(list(FONT_DIR.glob("*.woff2"))),
            "email": "brevo" if settings.BREVO_API_KEY else ("smtp" if settings.SMTP_HOST else "console")}
