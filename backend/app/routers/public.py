"""Public endpoints that work for guests: templates, job examples, live preview, guest PDF export, quality check,
public settings and analytics events."""

from fastapi import APIRouter, Depends, Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.limiter import limiter
from app.models import CvTemplate, User
from app.routers.documents import export_pdf, export_watermark
from app.security import get_optional_user
from app.services import analytics, catalog, entitlements, examples, quality, render, settings_store
from app.utils import norm_lang

router = APIRouter(prefix="/api", tags=["public"])


class RenderIn(BaseModel):
    kind: str = Field("cv", pattern="^(cv|letter)$")
    template_id: str = Field(catalog.DEFAULT_TEMPLATE, max_length=40)
    language: str = "en"
    data: dict = Field(default_factory=dict)
    title: str = Field("NexCV", max_length=120)


class QualityIn(BaseModel):
    data: dict = Field(default_factory=dict)
    language: str = "en"


class EventIn(BaseModel):
    name: str = Field(max_length=40)
    anon_id: str = Field("", max_length=40)
    platform: str = Field("web", max_length=10)
    language: str = Field("", max_length=5)
    props: dict = Field(default_factory=dict)


@router.get("/health")
def health():
    return {"ok": True, "brand": settings.BRAND_NAME}


@router.get("/config")
def public_config(db: Session = Depends(get_db)):
    """Non-secret values the website and Mini App need."""
    return {
        "brand": settings.BRAND_NAME,
        "pricing": settings_store.get_setting(db, "pricing"),
        "support": settings_store.get_setting(db, "support"),
        "faq": settings_store.get_setting(db, "faq"),
        "i18n_overrides": settings_store.get_setting(db, "i18n_overrides"),
        "google_client_id": settings.GOOGLE_CLIENT_ID,
        "telegram_bot_username": settings.TELEGRAM_BOT_USERNAME,
        # the bot's numeric ID is public (it is the part of the token BEFORE the colon; the secret part is never sent)
        "telegram_bot_id": settings.TELEGRAM_BOT_TOKEN.split(":", 1)[0] if settings.telegram_enabled else "",
        "telegram_mini_app_url": settings.TELEGRAM_MINI_APP_URL,
        "aba_enabled": settings.payway_enabled,
        "stars_enabled": settings.telegram_enabled,
    }


@router.get("/templates")
def list_templates(db: Session = Depends(get_db)):
    rows = db.query(CvTemplate).filter(CvTemplate.is_active.is_(True)).order_by(CvTemplate.sort_order).all()
    return [catalog.serialize(t) for t in rows]


@router.get("/examples")
def list_examples(lang: str = "en", db: Session = Depends(get_db)):
    return examples.library(norm_lang(lang), settings_store.get_setting(db, "examples"))


@router.post("/render/preview", response_class=HTMLResponse)
@limiter.limit("120/minute")
def preview(request: Request, body: RenderIn, user: User | None = Depends(get_optional_user),
            db: Session = Depends(get_db)):
    """Live preview HTML shown in a sandboxed iframe. Premium templates are previewed freely (no watermark)."""
    lang = norm_lang(body.language)
    owner = user.public_id if user else None
    if body.kind == "cv":
        html = render.render_cv(body.data, body.template_id, lang, watermark=False, photo_owner=owner)
    else:
        html = render.render_letter(body.data, body.template_id, lang, watermark=False, photo_owner=owner)
    return HTMLResponse(html, headers={"Cache-Control": "no-store", "X-Robots-Tag": "noindex",
                                       "Content-Security-Policy": "default-src 'none'; img-src data:; "
                                       f"style-src 'unsafe-inline' {settings.API_PUBLIC_URL}; "
                                       f"font-src {settings.API_PUBLIC_URL}"})


@router.post("/render/pdf")
@limiter.limit("20/minute")
async def export(request: Request, body: RenderIn, user: User | None = Depends(get_optional_user),
                 db: Session = Depends(get_db)):
    """PDF export of unsaved content (guests, or the current editor state). Watermark rules decided here."""
    return await export_pdf(db, user, body.kind, body.data, body.template_id, body.language, body.title)


@router.post("/render/watermark-check")
def watermark_check(body: RenderIn, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    return {"watermark": export_watermark(db, user, body.template_id), "premium": entitlements.is_premium(db, user)}


@router.post("/quality/check")
@limiter.limit("120/minute")
def quality_check(request: Request, body: QualityIn):
    return quality.check(body.data, norm_lang(body.language))


@router.post("/analytics/event")
@limiter.limit("120/minute")
def analytics_event(request: Request, body: EventIn, user: User | None = Depends(get_optional_user),
                    db: Session = Depends(get_db)):
    analytics.record(db, body.name, user_id=user.id if user else None, anon_id=body.anon_id, platform=body.platform,
                     language=body.language, props=body.props)
    db.commit()
    return {"ok": True}
