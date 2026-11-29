from sqlalchemy.orm import Session

from app.models import AuditLog


def log(db: Session, action: str, *, actor_id: int | None = None, target_type: str = "", target_id="",
        detail: dict | None = None, ip: str = "") -> None:
    """Add an audit row to the current transaction (committed together with the change it describes)."""
    db.add(AuditLog(actor_user_id=actor_id, action=action, target_type=target_type, target_id=str(target_id)[:60],
                    detail=detail or {}, ip=ip[:64]))
