"""Private CV share links: random unguessable tokens (only their SHA-256 is stored), optional expiry and password,
revocable, read-only, never indexed."""

import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.limiter import limiter
from app.models import CvDocument, CvShareLink, User
from app.routers.documents import _owned
from app.security import get_current_user, hash_password, sha256, verify_password
from app.services import analytics, render, settings_store
from app.utils import as_aware, iso, utcnow

router = APIRouter(prefix="/api", tags=["share"])
NOINDEX = {"X-Robots-Tag": "noindex, nofollow, noarchive", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer"}


class ShareIn(BaseModel):
    expires_in_days: int | None = Field(None, ge=1, le=365)
    password: str = Field("", max_length=128)


class ViewIn(BaseModel):
    password: str = Field("", max_length=128)


def _status(link: CvShareLink) -> str:
    if link.revoked_at:
        return "revoked"
    if link.expires_at and as_aware(link.expires_at) <= utcnow():
        return "expired"
    return "active"


def _out(link: CvShareLink) -> dict:
    return {"id": link.id, "hint": link.token_hint, "status": _status(link), "has_password": bool(link.password_hash),
            "expires_at": iso(link.expires_at), "created_at": iso(link.created_at), "views": link.view_count}


@router.post("/cvs/{doc_id}/shares")
def create_share(doc_id: str, body: ShareIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    doc = _owned(db, CvDocument, doc_id, user)
    limit = int(settings_store.get_setting(db, "limits")["max_share_links_per_cv"])
    active = db.query(func.count(CvShareLink.id)).filter(CvShareLink.cv_id == doc.id, CvShareLink.revoked_at.is_(None)).scalar()
    if active >= limit:
        raise HTTPException(400, "share_limit_reached")
    token = secrets.token_urlsafe(24)   # 192 bits of randomness
    link = CvShareLink(cv_id=doc.id, token_hash=sha256(token), token_hint=token[:6],
                       password_hash=hash_password(body.password) if body.password else "",
                       expires_at=utcnow() + timedelta(days=body.expires_in_days) if body.expires_in_days else None)
    db.add(link)
    analytics.record(db, "share_created", user_id=user.id)
    db.commit()
    # the full token is shown exactly once; only its hash is stored
    return _out(link) | {"url": f"{settings.SITE_URL.rstrip('/')}/s/{token}", "token": token}


@router.get("/cvs/{doc_id}/shares")
def list_shares(doc_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    doc = _owned(db, CvDocument, doc_id, user)
    return [_out(l) for l in db.query(CvShareLink).filter_by(cv_id=doc.id).order_by(CvShareLink.created_at.desc())]


@router.delete("/cvs/{doc_id}/shares/{share_id}")
def revoke_share(doc_id: str, share_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    doc = _owned(db, CvDocument, doc_id, user)
    link = db.get(CvShareLink, share_id)
    if not link or link.cv_id != doc.id:
        raise HTTPException(404, "not_found")
    link.revoked_at = link.revoked_at or utcnow()
    db.commit()
    return _out(link)


@router.post("/share/{token}")
@limiter.limit("30/minute")
def view_share(token: str, body: ViewIn, request: Request, db: Session = Depends(get_db)):
    from fastapi.responses import JSONResponse
    link = db.query(CvShareLink).filter_by(token_hash=sha256(token[:100])).first()
    if not link or _status(link) != "active":
        raise HTTPException(404, "share_unavailable", headers=NOINDEX)   # revoked/expired look the same as missing
    if link.password_hash and not verify_password(body.password, link.password_hash):
        raise HTTPException(401, "share_password_required" if not body.password else "share_wrong_password",
                            headers=NOINDEX)
    doc = db.get(CvDocument, link.cv_id)
    owner = db.get(User, doc.user_id)
    link.view_count += 1
    db.commit()
    from app.routers.documents import export_watermark
    html = render.render_cv(doc.data, doc.template_id, doc.language, watermark=export_watermark(db, owner, doc.template_id),
                            photo_owner=owner.public_id if owner else None)
    return JSONResponse({"title": doc.title, "html": html}, headers=NOINDEX)
