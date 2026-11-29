"""NexCV database schema. See docs/DATABASE.md for the diagram and the reasoning behind each table.

* CV content (`cv_documents.data`) is stored separately from template design (`cv_templates.layout`).
* Money is stored as integers in minor units (USD cents, whole Stars). No floats anywhere near payments.
* Documents and share links use random identifiers, never sequential IDs, in URLs.
"""
from __future__ import annotations

import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import (JSON, BigInteger, Boolean, DateTime, Enum, ForeignKey, Index, Integer, String, Text,
                        UniqueConstraint)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

JSONType = JSON().with_variant(JSONB(), "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class Role(str, enum.Enum):
    user = "user"
    support = "support"
    admin = "admin"


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    failed = "failed"
    expired = "expired"
    refunded = "refunded"


TS = DateTime(timezone=True)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    public_id: Mapped[str] = mapped_column(String(36), unique=True, default=new_uuid)
    email: Mapped[str | None] = mapped_column(String(254), unique=True, index=True)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    password_hash: Mapped[str] = mapped_column(String(200), default="")
    display_name: Mapped[str] = mapped_column(String(120), default="")
    role: Mapped[Role] = mapped_column(Enum(Role, native_enum=False, length=16), default=Role.user)
    language: Mapped[str] = mapped_column(String(5), default="en")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    token_version: Mapped[int] = mapped_column(Integer, default=0)
    reminders_opt_in: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)
    last_login_at: Mapped[datetime | None] = mapped_column(TS)

    providers: Mapped[list[UserAuthProvider]] = relationship(back_populates="user", cascade="all, delete-orphan")
    telegram: Mapped[TelegramAccount | None] = relationship(back_populates="user", uselist=False)


class UserAuthProvider(Base):
    __tablename__ = "user_auth_providers"
    __table_args__ = (UniqueConstraint("provider", "provider_uid"), UniqueConstraint("user_id", "provider"))
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    provider: Mapped[str] = mapped_column(String(20))          # email | google | telegram
    provider_uid: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)
    user: Mapped[User] = relationship(back_populates="providers")


class TelegramAccount(Base):
    __tablename__ = "telegram_accounts"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    telegram_id: Mapped[int] = mapped_column(BigInteger, unique=True, index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), unique=True)
    username: Mapped[str] = mapped_column(String(64), default="")
    first_name: Mapped[str] = mapped_column(String(128), default="")
    language: Mapped[str] = mapped_column(String(5), default="")
    can_message: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)
    user: Mapped[User | None] = relationship(back_populates="telegram")


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    jti: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(TS)
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)


class EmailToken(Base):
    """One-time tokens for email verification and password reset. Only a SHA-256 of the token is stored."""
    __tablename__ = "email_tokens"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(16))   # verify | reset
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(TS)
    used_at: Mapped[datetime | None] = mapped_column(TS)


class CvTemplate(Base):
    __tablename__ = "cv_templates"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)     # slug, e.g. "aurora"
    kind: Mapped[str] = mapped_column(String(10), default="cv")       # cv | letter
    name: Mapped[str] = mapped_column(String(80))
    style: Mapped[str] = mapped_column(String(30))                     # minimal | modern | corporate ...
    categories: Mapped[list] = mapped_column(JSONType, default=list)  # job categories it suits
    is_premium: Mapped[bool] = mapped_column(Boolean, default=False)
    languages: Mapped[list] = mapped_column(JSONType, default=lambda: ["en", "km", "zh"])
    layout: Mapped[dict] = mapped_column(JSONType, default=dict)      # design only, never content
    version: Mapped[int] = mapped_column(Integer, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    preview_url: Mapped[str] = mapped_column(String(300), default="")


class CvDocument(Base):
    __tablename__ = "cv_documents"
    __table_args__ = (UniqueConstraint("user_id", "client_id"), Index("ix_cv_user_updated", "user_id", "updated_at"))
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    client_id: Mapped[str | None] = mapped_column(String(64))   # guest draft id -> prevents duplicate imports
    title: Mapped[str] = mapped_column(String(120), default="My CV")
    template_id: Mapped[str] = mapped_column(ForeignKey("cv_templates.id"))
    language: Mapped[str] = mapped_column(String(5), default="en")
    data: Mapped[dict] = mapped_column(JSONType, default=dict)
    version: Mapped[int] = mapped_column(Integer, default=1)   # optimistic locking
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(TS, default=utcnow)


class CvVersion(Base):
    __tablename__ = "cv_versions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    cv_id: Mapped[str] = mapped_column(ForeignKey("cv_documents.id", ondelete="CASCADE"), index=True)
    version: Mapped[int] = mapped_column(Integer)
    template_id: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(120))
    data: Mapped[dict] = mapped_column(JSONType)
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)


class CoverLetter(Base):
    __tablename__ = "cover_letters"
    __table_args__ = (UniqueConstraint("user_id", "client_id"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    client_id: Mapped[str | None] = mapped_column(String(64))
    cv_id: Mapped[str | None] = mapped_column(ForeignKey("cv_documents.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(120), default="Cover letter")
    template_id: Mapped[str] = mapped_column(ForeignKey("cv_templates.id"))
    language: Mapped[str] = mapped_column(String(5), default="en")
    data: Mapped[dict] = mapped_column(JSONType, default=dict)
    version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(TS, default=utcnow)


class CvShareLink(Base):
    __tablename__ = "cv_share_links"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    cv_id: Mapped[str] = mapped_column(ForeignKey("cv_documents.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)   # sha256 of the URL token
    token_hint: Mapped[str] = mapped_column(String(8))                 # first chars, for the owner's list
    password_hash: Mapped[str] = mapped_column(String(200), default="")
    expires_at: Mapped[datetime | None] = mapped_column(TS)
    revoked_at: Mapped[datetime | None] = mapped_column(TS)
    view_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)


class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    provider: Mapped[str] = mapped_column(String(10))                    # aba | stars
    product: Mapped[str] = mapped_column(String(30), default="premium_lifetime")
    status: Mapped[PaymentStatus] = mapped_column(Enum(PaymentStatus, native_enum=False, length=12),
                                                  default=PaymentStatus.pending, index=True)
    amount_minor: Mapped[int] = mapped_column(Integer)                  # USD cents or Stars
    currency: Mapped[str] = mapped_column(String(3))                    # USD | KHR | XTR
    order_ref: Mapped[str] = mapped_column(String(40), unique=True)     # our tran_id / invoice payload
    provider_txn_id: Mapped[str | None] = mapped_column(String(128), unique=True)  # ABA apv / Stars charge id
    provider_charge_id: Mapped[str | None] = mapped_column(String(128), unique=True)  # Stars provider_payment_charge_id
    qr_string: Mapped[str] = mapped_column(Text, default="")
    deeplink: Mapped[str] = mapped_column(Text, default="")
    failure_reason: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)
    expires_at: Mapped[datetime | None] = mapped_column(TS)
    paid_at: Mapped[datetime | None] = mapped_column(TS)
    refunded_at: Mapped[datetime | None] = mapped_column(TS)


class UserEntitlement(Base):
    __tablename__ = "user_entitlements"
    __table_args__ = (UniqueConstraint("user_id", "kind"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(30), default="premium_lifetime")
    source: Mapped[str] = mapped_column(String(10))                     # aba | stars | admin
    payment_id: Mapped[int | None] = mapped_column(ForeignKey("payments.id"))
    granted_at: Mapped[datetime] = mapped_column(TS, default=utcnow)
    revoked_at: Mapped[datetime | None] = mapped_column(TS)
    reason: Mapped[str] = mapped_column(String(300), default="")


class PaymentWebhookEvent(Base):
    __tablename__ = "payment_webhook_events"
    __table_args__ = (UniqueConstraint("provider", "event_key"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    provider: Mapped[str] = mapped_column(String(10))
    event_key: Mapped[str] = mapped_column(String(160))   # idempotency key (e.g. tran_id+status / update_id)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    outcome: Mapped[str] = mapped_column(String(40), default="")
    payload: Mapped[dict] = mapped_column(JSONType, default=dict)
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)


class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    channel: Mapped[str] = mapped_column(String(10))       # telegram | email
    kind: Mapped[str] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(12), default="queued")
    error: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    action: Mapped[str] = mapped_column(String(60), index=True)
    target_type: Mapped[str] = mapped_column(String(30), default="")
    target_id: Mapped[str] = mapped_column(String(60), default="")
    detail: Mapped[dict] = mapped_column(JSONType, default=dict)
    ip: Mapped[str] = mapped_column(String(64), default="")
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow, index=True)


class SystemSetting(Base):
    __tablename__ = "system_settings"
    key: Mapped[str] = mapped_column(String(60), primary_key=True)
    value: Mapped[dict] = mapped_column(JSONType, default=dict)
    updated_at: Mapped[datetime] = mapped_column(TS, default=utcnow)


class AnalyticsEvent(Base):
    """Privacy-conscious analytics: event names + whitelisted, non-personal properties only. Never CV text."""
    __tablename__ = "analytics_events"
    __table_args__ = (Index("ix_analytics_name_time", "name", "created_at"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(40))
    anon_id: Mapped[str] = mapped_column(String(40), default="")
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    platform: Mapped[str] = mapped_column(String(10), default="web")    # web | tg | bot
    language: Mapped[str] = mapped_column(String(5), default="")
    props: Mapped[dict] = mapped_column(JSONType, default=dict)
    created_at: Mapped[datetime] = mapped_column(TS, default=utcnow)
