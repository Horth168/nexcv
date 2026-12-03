"""Authentication: email/password, email verification, password reset, Google, Telegram (Mini App + Login
Widget), account linking, logout / logout everywhere."""

import hashlib
import hmac
import secrets
import time
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app import i18n
from app.config import settings
from app.database import get_db
from app.limiter import limiter
from app.models import EmailToken, User
from app.security import (get_current_user, hash_password, issue_tokens, revoke_all_sessions, revoke_refresh_token,
                          rotate_refresh_token, sha256, verify_password)
from app.services import accounts, audit, email as mail, telegram as tg
from app.utils import as_aware, client_ip, utcnow

router = APIRouter(prefix="/api/auth", tags=["auth"])


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field("", max_length=120)
    language: str = "en"


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class TokenIn(BaseModel):
    refresh_token: str = Field(max_length=2000)


class EmailIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: str = Field(max_length=200)
    password: str = Field(min_length=8, max_length=128)


class VerifyIn(BaseModel):
    token: str = Field(max_length=200)


class ChangePasswordIn(BaseModel):
    current_password: str = Field("", max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class InitDataIn(BaseModel):
    init_data: str = Field(max_length=8192)


class WidgetIn(BaseModel):
    id: int
    first_name: str = ""
    last_name: str = ""
    username: str = ""
    photo_url: str = ""
    auth_date: int
    hash: str


class GoogleIn(BaseModel):
    credential: str = Field("", max_length=4096)      # ID token (Google Identity button / One Tap)
    access_token: str = Field("", max_length=4096)    # OAuth token (NexCV's own styled Google button)
    language: str = "en"


def verify_google_access_token(token: str) -> dict:
    """Ask Google who the token belongs to and check it was issued to OUR client ID."""
    import httpx
    try:
        info = httpx.get("https://oauth2.googleapis.com/tokeninfo", params={"access_token": token}, timeout=10).json()
        if info.get("aud") != settings.GOOGLE_CLIENT_ID and info.get("azp") != settings.GOOGLE_CLIENT_ID:
            raise ValueError("wrong audience")
        if int(info.get("expires_in", 0)) <= 0:
            raise ValueError("expired")
        prof = httpx.get("https://openidconnect.googleapis.com/v1/userinfo", headers={"Authorization": f"Bearer {token}"},
                         timeout=10).json()
        if prof.get("sub") != info.get("sub"):
            raise ValueError("subject mismatch")
    except Exception as e:  # noqa: BLE001
        raise HTTPException(401, "google_auth_failed") from e
    return {"iss": "accounts.google.com", "sub": prof["sub"], "email": prof.get("email", ""),
            "email_verified": bool(prof.get("email_verified")), "name": prof.get("name", "")}


def _email_token(db: Session, user: User, purpose: str, minutes: int) -> str:
    raw = secrets.token_urlsafe(32)
    db.query(EmailToken).filter_by(user_id=user.id, purpose=purpose, used_at=None).update({"used_at": utcnow()})
    db.add(EmailToken(user_id=user.id, purpose=purpose, token_hash=sha256(raw),
                      expires_at=utcnow() + timedelta(minutes=minutes)))
    return raw


def _use_token(db: Session, raw: str, purpose: str) -> User:
    row = db.query(EmailToken).filter_by(token_hash=sha256(raw), purpose=purpose).first()
    if not row or row.used_at or as_aware(row.expires_at) < utcnow():
        raise HTTPException(400, "token_invalid_or_expired")
    row.used_at = utcnow()
    user = db.get(User, row.user_id)
    if not user or not user.is_active:
        raise HTTPException(400, "token_invalid_or_expired")
    return user


def send_verification(db: Session, user: User) -> None:
    raw = _email_token(db, user, "verify", settings.EMAIL_VERIFY_EXPIRE_HOURS * 60)
    url = f"{settings.SITE_URL.rstrip('/')}/verify-email?token={raw}"
    mail.send(user.email, i18n.t("email.verify_subject", user.language), i18n.t("email.verify_body", user.language, url=url))


@router.post("/register")
@limiter.limit("10/hour")
def register(request: Request, body: RegisterIn, db: Session = Depends(get_db)):
    user = accounts.create_email_user(db, body.email, body.password, body.name, body.language)
    send_verification(db, user)
    db.commit()
    return issue_tokens(db, user)


@router.post("/login")
@limiter.limit("20/15minute")
def login(request: Request, body: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == accounts.normalize_email(body.email)).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "invalid_credentials")
    if not user.is_active:
        raise HTTPException(403, "account_disabled")
    return issue_tokens(db, user)


@router.post("/refresh")
@limiter.limit("60/minute")
def refresh(request: Request, body: TokenIn, db: Session = Depends(get_db)):
    return rotate_refresh_token(db, body.refresh_token)


@router.post("/logout")
def logout(body: TokenIn, db: Session = Depends(get_db)):
    revoke_refresh_token(db, body.refresh_token)
    return {"ok": True}


@router.post("/logout-all")
def logout_all(request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    audit.log(db, "user.logout_all", actor_id=user.id, target_type="user", target_id=user.id, ip=client_ip(request))
    revoke_all_sessions(db, user)
    return {"ok": True}


@router.post("/forgot-password")
@limiter.limit("5/hour")
def forgot_password(request: Request, body: EmailIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == accounts.normalize_email(body.email), User.is_active.is_(True)).first()
    if user:
        raw = _email_token(db, user, "reset", settings.PASSWORD_RESET_EXPIRE_MINUTES)
        url = f"{settings.SITE_URL.rstrip('/')}/reset-password?token={raw}"
        mail.send(user.email, i18n.t("email.reset_subject", user.language), i18n.t("email.reset_body", user.language, url=url))
        db.commit()
    return {"ok": True}   # same answer whether or not the email exists (no account enumeration)


@router.post("/reset-password")
@limiter.limit("10/hour")
def reset_password(request: Request, body: ResetIn, db: Session = Depends(get_db)):
    user = _use_token(db, body.token, "reset")
    user.password_hash = hash_password(body.password)
    user.email_verified = True   # they proved control of the inbox
    audit.log(db, "user.password_reset", actor_id=user.id, target_type="user", target_id=user.id, ip=client_ip(request))
    accounts.notify(db, user, "bot.security_event", kind="security", event="password reset")
    revoke_all_sessions(db, user)   # commits
    return {"ok": True}


@router.post("/verify-email")
def verify_email(body: VerifyIn, db: Session = Depends(get_db)):
    user = _use_token(db, body.token, "verify")
    user.email_verified = True
    db.commit()
    return {"ok": True}


@router.post("/resend-verification")
@limiter.limit("5/hour")
def resend_verification(request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.email and not user.email_verified:
        send_verification(db, user)
        db.commit()
    return {"ok": True}


@router.post("/change-password")
@limiter.limit("10/hour")
def change_password(request: Request, body: ChangePasswordIn, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    if user.password_hash and not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "wrong_password")
    if not user.email:
        raise HTTPException(400, "add_email_first")
    user.password_hash = hash_password(body.new_password)
    audit.log(db, "user.password_change", actor_id=user.id, target_type="user", target_id=user.id, ip=client_ip(request))
    accounts.notify(db, user, "bot.security_event", kind="security", event="password changed")
    revoke_all_sessions(db, user)
    return issue_tokens(db, user)


# ---------------------------------------------------------------- Telegram
@router.post("/telegram/miniapp")
@limiter.limit("30/minute")
def telegram_miniapp(request: Request, body: InitDataIn, db: Session = Depends(get_db)):
    """Mini App sign-in. The signed initData is the only identity proof accepted."""
    tg_user = tg.verify_init_data(body.init_data)
    user, created = accounts.user_from_telegram(db, tg_user, can_message=bool(tg_user.get("allows_write_to_pm")))
    db.commit()
    return {**issue_tokens(db, user), "created": created}


def verify_login_widget(data: dict) -> dict:
    if not tg.enabled():
        raise HTTPException(503, "telegram_not_configured")
    fields = {k: str(v) for k, v in data.items() if k != "hash" and v not in (None, "")}
    check = "\n".join(f"{k}={fields[k]}" for k in sorted(fields))
    secret = hashlib.sha256(settings.TELEGRAM_BOT_TOKEN.encode()).digest()
    expected = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, str(data.get("hash", ""))):
        raise HTTPException(401, "telegram_auth_failed")
    if time.time() - int(data["auth_date"]) > settings.TELEGRAM_INITDATA_MAX_AGE:
        raise HTTPException(401, "telegram_auth_expired")
    return {"id": int(data["id"]), "first_name": data.get("first_name", ""), "last_name": data.get("last_name", ""),
            "username": data.get("username", "")}


@router.post("/telegram/widget")
@limiter.limit("30/minute")
def telegram_widget(request: Request, body: WidgetIn, db: Session = Depends(get_db)):
    tg_user = verify_login_widget(body.model_dump())
    user, created = accounts.user_from_telegram(db, tg_user)
    db.commit()
    return {**issue_tokens(db, user), "created": created}


@router.post("/link/telegram")
def link_telegram_miniapp(body: InitDataIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tg_user = tg.verify_init_data(body.init_data)
    accounts.link_telegram(db, user, tg_user)
    db.commit()
    return {"ok": True}


@router.post("/link/telegram-widget")
def link_telegram_widget(body: WidgetIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tg_user = verify_login_widget(body.model_dump())
    accounts.link_telegram(db, user, tg_user)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------- Google
@router.post("/google")
@limiter.limit("30/minute")
def google_login(request: Request, body: GoogleIn, db: Session = Depends(get_db)):
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(503, "google_not_configured")
    if body.access_token:
        info = verify_google_access_token(body.access_token)
    else:
        try:
            from google.auth.transport import requests as google_requests
            from google.oauth2 import id_token
            info = id_token.verify_oauth2_token(body.credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID,
                                                clock_skew_in_seconds=10)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(401, "google_auth_failed") from e
    if info.get("iss") not in ("accounts.google.com", "https://accounts.google.com") or not info.get("sub"):
        raise HTTPException(401, "google_auth_failed")
    user, created = accounts.user_from_google(db, info, body.language)
    if not user.is_active:
        raise HTTPException(403, "account_disabled")
    db.commit()
    return {**issue_tokens(db, user), "created": created}
