"""Privacy-conscious analytics. Only whitelisted event names and whitelisted, non-personal properties are stored.
CV text, names, emails or any document content are never recorded."""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import AnalyticsEvent

EVENTS = {
    "visit", "template_preview", "editor_open", "cv_created", "cv_completed", "letter_created", "guest_converted",
    "free_download", "premium_export", "watermarked_export", "upgrade_view", "aba_paid", "stars_paid",
    "quality_check", "letter_open", "share_created", "language_set",
}
PROP_KEYS = {"template", "kind", "imported", "lang", "source", "category", "score_band"}


def clean_props(props: dict | None) -> dict:
    out = {}
    for k, v in (props or {}).items():
        if k in PROP_KEYS and isinstance(v, (str, int, bool)):
            out[k] = v[:40] if isinstance(v, str) else v
    return out


def record(db: Session, name: str, *, user_id: int | None = None, anon_id: str = "", platform: str = "web",
           language: str = "", props: dict | None = None) -> None:
    if name not in EVENTS:
        return
    db.add(AnalyticsEvent(name=name, user_id=user_id, anon_id=anon_id[:40], platform=platform[:10],
                          language=language[:5], props=clean_props(props)))
