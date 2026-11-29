"""The signed-in user's profile, settings, payment history, data export and account deletion."""

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CoverLetter, CvDocument, Payment, TelegramAccount, User, UserAuthProvider
from app.security import get_current_user, hash_password, verify_password
from app.services import accounts, entitlements
from app.utils import client_ip, iso, norm_lang

router = APIRouter(prefix="/api/me", tags=["account"])


def me_payload(db: Session, user: User) -> dict:
    ent = entitlements.active(db, user)
    tg_acc = db.query(TelegramAccount).filter_by(user_id=user.id).first()
    return {
        "id": user.public_id, "email": user.email, "email_verified": user.email_verified, "name": user.display_name,
        "language": user.language, "role": user.role.value, "has_password": bool(user.password_hash),
        "reminders_opt_in": user.reminders_opt_in,
        "premium": bool(ent), "premium_since": iso(ent.granted_at) if ent else None,
        "premium_source": ent.source if ent else None,
        "providers": sorted(p.provider for p in db.query(UserAuthProvider).filter_by(user_id=user.id)),
        "telegram": {"username": tg_acc.username, "first_name": tg_acc.first_name} if tg_acc else None,
        "created_at": iso(user.created_at),
    }


class ProfileIn(BaseModel):
    name: str | None = Field(None, max_length=120)
    language: str | None = Field(None, max_length=5)
    reminders_opt_in: bool | None = None


class AddEmailIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class DeleteIn(BaseModel):
    password: str = Field("", max_length=128)
    confirm: str = Field(max_length=20)   # must be "DELETE"


@router.get("")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return me_payload(db, user)


@router.patch("")
def update_me(body: ProfileIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if body.name is not None:
        user.display_name = body.name.strip()
    if body.language is not None:
        user.language = norm_lang(body.language)
        acc = db.query(TelegramAccount).filter_by(user_id=user.id).first()
        if acc:
            acc.language = user.language
    if body.reminders_opt_in is not None:
        user.reminders_opt_in = body.reminders_opt_in
    db.commit()
    return me_payload(db, user)


@router.post("/email")
def add_email(body: AddEmailIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Telegram/Google-only users can add an email + password to sign in on the website."""
    if user.email:
        raise HTTPException(400, "email_already_set")
    email = accounts.normalize_email(body.email)
    if db.query(User.id).filter(User.email == email).first():
        raise HTTPException(409, "email_taken")
    user.email, user.password_hash = email, hash_password(body.password)
    db.add(UserAuthProvider(user_id=user.id, provider="email", provider_uid=email))
    from app.routers.auth import send_verification
    send_verification(db, user)
    db.commit()
    return me_payload(db, user)


@router.get("/payments")
def my_payments(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Payment).filter_by(user_id=user.id).order_by(Payment.created_at.desc()).limit(100).all()
    return [{"ref": p.order_ref, "provider": p.provider, "status": p.status.value, "amount_minor": p.amount_minor,
             "currency": p.currency, "created_at": iso(p.created_at), "paid_at": iso(p.paid_at)} for p in rows]


@router.get("/export")
def export_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Everything NexCV stores about the user, as JSON (data portability)."""
    return {
        "account": me_payload(db, user),
        "cvs": [{"id": c.id, "title": c.title, "template_id": c.template_id, "language": c.language, "data": c.data,
                 "updated_at": iso(c.updated_at)} for c in db.query(CvDocument).filter_by(user_id=user.id)],
        "cover_letters": [{"id": c.id, "title": c.title, "template_id": c.template_id, "data": c.data,
                           "updated_at": iso(c.updated_at)} for c in db.query(CoverLetter).filter_by(user_id=user.id)],
        "payments": my_payments(user, db),
    }


@router.post("/delete")
def delete_me(body: DeleteIn, request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if body.confirm != "DELETE":
        raise HTTPException(400, "confirm_required")
    if user.password_hash and not verify_password(body.password, user.password_hash):
        raise HTTPException(400, "wrong_password")
    accounts.delete_account(db, user)
    db.commit()
    return {"ok": True}
