"""Business settings editable from the admin dashboard (stored in system_settings as JSON)."""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.config import settings
from app.models import SystemSetting
from app.utils import utcnow

DEFAULTS: dict[str, dict] = {
    "pricing": {"usd_cents": settings.PREMIUM_PRICE_USD_CENTS, "stars": settings.PREMIUM_PRICE_STARS},
    "limits": {"max_cvs_per_user": 100, "max_letters_per_user": 100, "max_share_links_per_cv": 10},
    "support": {"email": settings.SUPPORT_EMAIL, "telegram": settings.TELEGRAM_SUPPORT_USERNAME},
    "faq": {"items": []},              # [{q:{en,km,zh}, a:{en,km,zh}}]; empty -> website uses built-in FAQ
    "i18n_overrides": {"en": {}, "km": {}, "zh": {}},
    "examples": {},                    # overrides for the job library: {category: {lang: {...}}}
}
PUBLIC_KEYS = {"pricing", "support", "faq", "i18n_overrides"}


def get_setting(db: Session, key: str) -> dict:
    row = db.get(SystemSetting, key)
    base = dict(DEFAULTS.get(key, {}))
    if row and isinstance(row.value, dict):
        base.update(row.value)
    return base


def set_setting(db: Session, key: str, value: dict) -> dict:
    if key not in DEFAULTS:
        raise KeyError(key)
    row = db.get(SystemSetting, key)
    if row is None:
        row = SystemSetting(key=key, value=value)
        db.add(row)
    else:
        row.value = value
    row.updated_at = utcnow()
    return get_setting(db, key) | value


def price_usd_cents(db: Session) -> int:
    return int(get_setting(db, "pricing")["usd_cents"])


def price_stars(db: Session) -> int:
    return int(get_setting(db, "pricing")["stars"])
