from datetime import datetime, timezone

from fastapi import Request

LANGS = ("en", "km", "zh")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_aware(dt: datetime | None) -> datetime | None:
    """SQLite returns naive datetimes; everything NexCV stores is UTC."""
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def norm_lang(value: str | None) -> str:
    v = (value or "").lower()
    if v.startswith("km"):
        return "km"
    if v.startswith("zh"):
        return "zh"
    return "en"


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def iso(dt: datetime | None) -> str | None:
    dt = as_aware(dt)
    return dt.isoformat() if dt else None
