"""The single premium entitlement shared by website (ABA) and Telegram (Stars) payments.

`is_premium` is the ONLY place premium is decided. Frontend flags are never trusted.
"""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import Payment, User, UserEntitlement
from app.services import audit
from app.utils import utcnow

KIND = "premium_lifetime"


def active(db: Session, user: User | None) -> UserEntitlement | None:
    if user is None:
        return None
    return (db.query(UserEntitlement)
            .filter(UserEntitlement.user_id == user.id, UserEntitlement.kind == KIND,
                    UserEntitlement.revoked_at.is_(None)).first())


def is_premium(db: Session, user: User | None) -> bool:
    return active(db, user) is not None


def grant(db: Session, user: User, *, source: str, payment: Payment | None = None, reason: str = "",
          actor_id: int | None = None) -> tuple[UserEntitlement, bool]:
    """Grant lifetime premium inside the caller's transaction. Returns (entitlement, newly_granted)."""
    row = db.query(UserEntitlement).filter_by(user_id=user.id, kind=KIND).with_for_update().first()
    if row and row.revoked_at is None:
        return row, False
    if row is None:
        row = UserEntitlement(user_id=user.id, kind=KIND, source=source)
        db.add(row)
    row.source, row.payment_id, row.granted_at, row.revoked_at = source, payment.id if payment else None, utcnow(), None
    row.reason = reason[:300]
    audit.log(db, "entitlement.grant", actor_id=actor_id, target_type="user", target_id=user.id,
              detail={"source": source, "payment_id": payment.id if payment else None, "reason": reason[:200]})
    db.flush()
    return row, True


def revoke(db: Session, user: User, *, reason: str, actor_id: int | None = None) -> bool:
    row = db.query(UserEntitlement).filter_by(user_id=user.id, kind=KIND).with_for_update().first()
    if not row or row.revoked_at is not None:
        return False
    row.revoked_at, row.reason = utcnow(), reason[:300]
    audit.log(db, "entitlement.revoke", actor_id=actor_id, target_type="user", target_id=user.id,
              detail={"reason": reason[:200]})
    return True
