"""Accounts, auth providers, Telegram linking and safe account merging.

Duplicate-account prevention: one Telegram ID / Google ID / email can belong to exactly one user (unique
constraints). When a user links a Telegram account that already created its own *Telegram-only* NexCV account
(no email, no password), that account's documents, payments and premium are merged into the current account and
the empty account is deactivated — nothing is lost and nobody ends up with two accounts.
"""
from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app import i18n
from app.models import (CoverLetter, CvDocument, Payment, TelegramAccount, User, UserAuthProvider, UserEntitlement)
from app.security import hash_password
from app.services import audit, telegram as tg
from app.utils import norm_lang, utcnow


def normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def create_email_user(db: Session, email: str, password: str, name: str, lang: str) -> User:
    email = normalize_email(email)
    if db.query(User.id).filter(User.email == email).first():
        raise HTTPException(409, "email_taken")
    user = User(email=email, password_hash=hash_password(password), display_name=name.strip()[:120],
                language=norm_lang(lang))
    db.add(user)
    db.flush()
    db.add(UserAuthProvider(user_id=user.id, provider="email", provider_uid=email))
    audit.log(db, "user.register", actor_id=user.id, target_type="user", target_id=user.id, detail={"via": "email"})
    return user


def _tg_display(tg_user: dict) -> str:
    return " ".join(x for x in [tg_user.get("first_name", ""), tg_user.get("last_name", "")] if x).strip()[:120]


def _upsert_tg_account(db: Session, tg_user: dict, *, can_message: bool | None = None) -> TelegramAccount:
    acc = db.query(TelegramAccount).filter_by(telegram_id=int(tg_user["id"])).first()
    if acc is None:
        acc = TelegramAccount(telegram_id=int(tg_user["id"]))
        db.add(acc)
    acc.username = (tg_user.get("username") or "")[:64]
    acc.first_name = (tg_user.get("first_name") or "")[:128]
    if tg_user.get("language_code") and not acc.language:
        acc.language = norm_lang(tg_user["language_code"])
    if can_message is not None:
        acc.can_message = acc.can_message or can_message
    db.flush()
    return acc


def user_from_telegram(db: Session, tg_user: dict, *, can_message: bool = False) -> tuple[User, bool]:
    acc = _upsert_tg_account(db, tg_user, can_message=can_message)
    if acc.user_id:
        user = db.get(User, acc.user_id)
        if not user.is_active:
            raise HTTPException(403, "account_disabled")
        return user, False
    user = User(display_name=_tg_display(tg_user), language=norm_lang(acc.language or tg_user.get("language_code")))
    db.add(user)
    db.flush()
    acc.user_id = user.id
    db.add(UserAuthProvider(user_id=user.id, provider="telegram", provider_uid=str(acc.telegram_id)))
    audit.log(db, "user.register", actor_id=user.id, target_type="user", target_id=user.id, detail={"via": "telegram"})
    notify(db, user, "bot.account_created", kind="account_created")
    return user, True


def _is_empty_shell(user: User) -> bool:
    return not user.email and not user.password_hash


def merge_into(db: Session, src: User, dst: User) -> None:
    """Move everything from a Telegram/Google-only `src` account into `dst`, then disable `src`."""
    # client_id is unique per user: clear src's guest-draft ids first so moved documents can't collide
    for model in (CvDocument, CoverLetter):
        db.query(model).filter(model.user_id == src.id).update({"client_id": None, "user_id": dst.id},
                                                               synchronize_session=False)
    db.query(Payment).filter(Payment.user_id == src.id).update({"user_id": dst.id}, synchronize_session=False)
    src_ent = db.query(UserEntitlement).filter_by(user_id=src.id).first()
    dst_ent = db.query(UserEntitlement).filter_by(user_id=dst.id).first()
    if src_ent and src_ent.revoked_at is None and (dst_ent is None or dst_ent.revoked_at is not None):
        if dst_ent:
            db.delete(dst_ent)
            db.flush()
        src_ent.user_id = dst.id
    elif src_ent:
        db.delete(src_ent)
    db.query(UserAuthProvider).filter(UserAuthProvider.user_id == src.id).delete()
    src.is_active = False
    src.token_version += 1
    audit.log(db, "user.merge", actor_id=dst.id, target_type="user", target_id=dst.id, detail={"merged_from": src.id})


def link_telegram(db: Session, user: User, tg_user: dict) -> TelegramAccount:
    acc = _upsert_tg_account(db, tg_user)
    if acc.user_id == user.id:
        return acc
    if db.query(TelegramAccount).filter(TelegramAccount.user_id == user.id, TelegramAccount.id != acc.id).first():
        raise HTTPException(409, "another_telegram_linked")
    if acc.user_id:
        other = db.get(User, acc.user_id)
        if other and other.is_active and not _is_empty_shell(other):
            raise HTTPException(409, "telegram_linked_elsewhere")
        if other:
            merge_into(db, other, user)
        acc.user_id = None
        db.flush()
    acc.user_id = user.id
    db.query(UserAuthProvider).filter_by(provider="telegram", provider_uid=str(acc.telegram_id)).delete()
    db.add(UserAuthProvider(user_id=user.id, provider="telegram", provider_uid=str(acc.telegram_id)))
    audit.log(db, "user.link_telegram", actor_id=user.id, target_type="user", target_id=user.id)
    return acc


def user_from_google(db: Session, info: dict, lang: str) -> tuple[User, bool]:
    sub = str(info["sub"])
    prov = db.query(UserAuthProvider).filter_by(provider="google", provider_uid=sub).first()
    if prov:
        return db.get(User, prov.user_id), False
    email = normalize_email(info.get("email", ""))
    user = db.query(User).filter(User.email == email).first() if email and info.get("email_verified") else None
    created = user is None
    if user is None:
        user = User(email=email or None, email_verified=bool(info.get("email_verified")),
                    display_name=(info.get("name") or "")[:120], language=norm_lang(lang))
        db.add(user)
        db.flush()
    db.add(UserAuthProvider(user_id=user.id, provider="google", provider_uid=sub))
    audit.log(db, "user.register" if created else "user.link_google", actor_id=user.id, target_type="user",
              target_id=user.id, detail={"via": "google"})
    return user, created


def notify(db: Session, user: User, key: str, *, kind: str, **fmt) -> None:
    """Queue a Telegram notification in the user's language. Never include CV content."""
    acc = db.query(TelegramAccount).filter_by(user_id=user.id).first()
    if not acc:
        return
    tg.queue(db, acc.telegram_id, i18n.t(key, acc.language or user.language, **fmt), kind=kind, user_id=user.id)


def delete_account(db: Session, user: User) -> None:
    """Hard-delete personal data. Payments are kept (legal/accounting) but detached from personal fields."""
    from app.models import CvShareLink, RefreshToken
    from app.services import storage
    for cv in db.query(CvDocument).filter_by(user_id=user.id).all():
        photo = ((cv.data or {}).get("personal") or {}).get("photo", "")
        if photo.startswith("upload:"):
            storage.delete(photo.removeprefix("upload:"))
        db.query(CvShareLink).filter_by(cv_id=cv.id).delete()
        db.delete(cv)
    db.query(CoverLetter).filter_by(user_id=user.id).delete()
    db.query(RefreshToken).filter_by(user_id=user.id).delete()
    db.query(UserAuthProvider).filter_by(user_id=user.id).delete()
    db.query(TelegramAccount).filter_by(user_id=user.id).update({"user_id": None})
    audit.log(db, "user.delete", actor_id=user.id, target_type="user", target_id=user.id)
    user.email = None
    user.password_hash = ""
    user.display_name = "Deleted user"
    user.is_active = False
    user.token_version += 1
    user.last_login_at = utcnow()
