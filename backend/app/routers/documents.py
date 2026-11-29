"""CV documents and cover letters: CRUD, duplication, optimistic-locking sync, version history, photos, PDF.

Synchronisation model (website <-> Mini App <-> offline queue):
* every document has an integer `version`; each successful save increments it.
* a save must send `base_version` (the version the client edited). If the server has moved on, the API answers
  409 with the server copy and nothing is overwritten. The client then shows "keep mine / use the newer one"
  and only re-sends with the new base_version (or `force`) after the user chooses. Newer content is never
  silently replaced by older content.
* snapshots of earlier versions are kept in cv_versions so a bad save can be undone.
"""

from datetime import timedelta

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.cvschema import normalize_cv, normalize_letter
from app.database import get_db
from app.models import CoverLetter, CvDocument, CvTemplate, CvVersion, User
from app.security import get_current_user
from app.services import analytics, entitlements, pdf, render, settings_store, storage
from app.services.catalog import DEFAULT_TEMPLATE
from app.utils import as_aware, iso, norm_lang, utcnow

router = APIRouter(prefix="/api", tags=["documents"])
SNAPSHOT_EVERY = timedelta(minutes=10)
MAX_SNAPSHOTS = 30


class DocIn(BaseModel):
    title: str = Field("", max_length=120)
    template_id: str = Field(DEFAULT_TEMPLATE, max_length=40)
    language: str = Field("en", max_length=5)
    data: dict = Field(default_factory=dict)
    client_id: str | None = Field(None, max_length=64)
    cv_id: str | None = Field(None, max_length=36)   # letters only: the CV it was created from


class DocUpdate(BaseModel):
    base_version: int
    force: bool = False
    title: str | None = Field(None, max_length=120)
    template_id: str | None = Field(None, max_length=40)
    language: str | None = Field(None, max_length=5)
    data: dict | None = None


def _template(db: Session, template_id: str) -> CvTemplate:
    tpl = db.get(CvTemplate, template_id)
    if not tpl or not tpl.is_active:
        raise HTTPException(400, "unknown_template")
    return tpl


def _meta(doc, kind: str) -> dict:
    return {"id": doc.id, "kind": kind, "title": doc.title, "template_id": doc.template_id, "language": doc.language,
            "version": doc.version, "created_at": iso(doc.created_at), "updated_at": iso(doc.updated_at),
            "client_id": doc.client_id}


def _full(doc, kind: str) -> dict:
    out = _meta(doc, kind) | {"data": doc.data}
    if kind == "letter":
        out["cv_id"] = doc.cv_id
    return out


def _photo_key(data: dict | None) -> str:
    photo = ((data or {}).get("personal") or {}).get("photo") or ""
    return photo.removeprefix("upload:") if photo.startswith("upload:") else ""


def _owned(db: Session, model, doc_id: str, user: User):
    doc = db.get(model, doc_id)
    if not doc or doc.user_id != user.id:   # same answer for "not yours" and "missing"
        raise HTTPException(404, "not_found")
    return doc


def _snapshot(db: Session, doc: CvDocument) -> None:
    last = db.query(CvVersion).filter_by(cv_id=doc.id).order_by(CvVersion.created_at.desc()).first()
    if last and utcnow() - as_aware(last.created_at) < SNAPSHOT_EVERY:
        return
    db.add(CvVersion(cv_id=doc.id, version=doc.version, template_id=doc.template_id, title=doc.title, data=doc.data))
    ids = [v.id for v in db.query(CvVersion.id).filter_by(cv_id=doc.id).order_by(CvVersion.created_at.desc())
           .offset(MAX_SNAPSHOTS - 1)]
    if ids:
        db.query(CvVersion).filter(CvVersion.id.in_(ids)).delete(synchronize_session=False)


def _make_routes(kind: str, model, normalize, prefix: str):
    limit_key = "max_cvs_per_user" if kind == "cv" else "max_letters_per_user"

    @router.get(f"/{prefix}", name=f"list_{kind}")
    def list_docs(q: str = Query("", max_length=100), sort: str = Query("updated", pattern="^(updated|created|title)$"),
                  user: User = Depends(get_current_user), db: Session = Depends(get_db)):
        query = db.query(model).filter(model.user_id == user.id)
        if q:
            query = query.filter(func.lower(model.title).contains(q.lower()))
        order = {"updated": model.updated_at.desc(), "created": model.created_at.desc(), "title": model.title.asc()}[sort]
        return [_meta(d, kind) for d in query.order_by(order).limit(500)]

    @router.post(f"/{prefix}", name=f"create_{kind}")
    def create_doc(body: DocIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
        if body.client_id:   # idempotent import of a guest draft: never creates a duplicate
            existing = db.query(model).filter_by(user_id=user.id, client_id=body.client_id).first()
            if existing:
                return _full(existing, kind)
        limit = int(settings_store.get_setting(db, "limits")[limit_key])
        if db.query(func.count(model.id)).filter(model.user_id == user.id).scalar() >= limit:
            raise HTTPException(400, "document_limit_reached")
        _template(db, body.template_id)
        extra = {}
        if kind == "letter" and body.cv_id:
            extra["cv_id"] = _owned(db, CvDocument, body.cv_id, user).id
        doc = model(user_id=user.id, client_id=body.client_id, title=(body.title or ("My CV" if kind == "cv" else "Cover letter")),
                    template_id=body.template_id, language=norm_lang(body.language), data=normalize(body.data), **extra)
        db.add(doc)
        analytics.record(db, f"{kind}_created", user_id=user.id, props={"template": body.template_id,
                                                                        "imported": bool(body.client_id)})
        db.commit()
        return _full(doc, kind)

    @router.get(f"/{prefix}/{{doc_id}}", name=f"get_{kind}")
    def get_doc(doc_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
        return _full(_owned(db, model, doc_id, user), kind)

    @router.put(f"/{prefix}/{{doc_id}}", name=f"update_{kind}")
    def update_doc(doc_id: str, body: DocUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
        doc = db.query(model).filter_by(id=doc_id, user_id=user.id).with_for_update().first()
        if not doc:
            raise HTTPException(404, "not_found")
        if body.base_version != doc.version and not body.force:
            raise HTTPException(409, {"code": "version_conflict", "server": _full(doc, kind)})
        if kind == "cv":
            _snapshot(db, doc)
        old_photo = _photo_key(doc.data)
        if body.template_id is not None:
            _template(db, body.template_id)
            doc.template_id = body.template_id   # design only: content is untouched
        if body.title is not None:
            doc.title = body.title.strip() or doc.title
        if body.language is not None:
            doc.language = norm_lang(body.language)
        if body.data is not None:
            doc.data = normalize(body.data)
        doc.version += 1
        doc.updated_at = utcnow()
        db.commit()
        if old_photo and old_photo != _photo_key(doc.data):
            still_used = db.query(CvDocument.id).filter(CvDocument.user_id == user.id).all()
            if not any(_photo_key(db.get(CvDocument, cid).data) == old_photo for (cid,) in still_used):
                storage.delete(old_photo)   # orphan cleanup
        return _full(doc, kind)

    @router.post(f"/{prefix}/{{doc_id}}/duplicate", name=f"duplicate_{kind}")
    def duplicate_doc(doc_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
        src = _owned(db, model, doc_id, user)
        limit = int(settings_store.get_setting(db, "limits")[limit_key])
        if db.query(func.count(model.id)).filter(model.user_id == user.id).scalar() >= limit:
            raise HTTPException(400, "document_limit_reached")
        import copy
        copy_doc = model(user_id=user.id, title=f"{src.title} (copy)"[:120], template_id=src.template_id,
                         language=src.language, data=copy.deepcopy(src.data))
        db.add(copy_doc)
        db.commit()
        return _full(copy_doc, kind)

    @router.delete(f"/{prefix}/{{doc_id}}", name=f"delete_{kind}")
    def delete_doc(doc_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
        doc = _owned(db, model, doc_id, user)
        photo = _photo_key(doc.data) if kind == "cv" else ""
        db.delete(doc)
        db.commit()
        if photo and not any(_photo_key(d.data) == photo for d in db.query(CvDocument).filter_by(user_id=user.id)):
            storage.delete(photo)
        return {"ok": True}

    @router.get(f"/{prefix}/{{doc_id}}/pdf", name=f"pdf_{kind}")
    async def pdf_doc(doc_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
        doc = _owned(db, model, doc_id, user)
        return await export_pdf(db, user, kind, doc.data, doc.template_id, doc.language, doc.title)


def export_watermark(db: Session, user: User | None, template_id: str) -> bool:
    tpl = db.get(CvTemplate, template_id)
    return bool(tpl and tpl.is_premium) and not entitlements.is_premium(db, user)


async def export_pdf(db: Session, user: User | None, kind: str, data: dict, template_id: str, lang: str,
                     title: str) -> Response:
    _template(db, template_id)
    wm = export_watermark(db, user, template_id)
    renderer = render.render_cv if kind == "cv" else render.render_letter
    html = renderer(data, template_id, norm_lang(lang), watermark=wm, for_pdf=True,
                    photo_owner=user.public_id if user else None)
    body = await pdf.html_to_pdf(html)
    tpl = db.get(CvTemplate, template_id)
    event = "premium_export" if tpl.is_premium and not wm else ("watermarked_export" if wm else "free_download")
    analytics.record(db, event, user_id=user.id if user else None, props={"template": template_id, "kind": kind})
    db.commit()
    from urllib.parse import quote
    name = "".join(c for c in (title or "NexCV") if c.isalnum() or c in " -_").strip()[:60] or "NexCV"
    ascii_name = "".join(c for c in name if c.isascii()).strip() or "NexCV"
    return Response(body, media_type="application/pdf", headers={   # RFC 5987: Khmer / Chinese file names
        "Content-Disposition": f"attachment; filename=\"{ascii_name}.pdf\"; filename*=UTF-8''{quote(name + '.pdf')}",
        "X-Watermarked": "1" if wm else "0", "Cache-Control": "no-store"})


_make_routes("cv", CvDocument, normalize_cv, "cvs")
_make_routes("letter", CoverLetter, normalize_letter, "letters")


# ---------------------------------------------------------------- versions (CV only)
@router.get("/cvs/{doc_id}/versions")
def list_versions(doc_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _owned(db, CvDocument, doc_id, user)
    rows = db.query(CvVersion).filter_by(cv_id=doc_id).order_by(CvVersion.created_at.desc()).all()
    return [{"id": v.id, "version": v.version, "title": v.title, "template_id": v.template_id,
             "created_at": iso(v.created_at)} for v in rows]


@router.post("/cvs/{doc_id}/versions/{version_id}/restore")
def restore_version(doc_id: str, version_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    doc = _owned(db, CvDocument, doc_id, user)
    v = db.get(CvVersion, version_id)
    if not v or v.cv_id != doc.id:
        raise HTTPException(404, "not_found")
    db.add(CvVersion(cv_id=doc.id, version=doc.version, template_id=doc.template_id, title=doc.title, data=doc.data))
    doc.data, doc.template_id, doc.version, doc.updated_at = v.data, v.template_id, doc.version + 1, utcnow()
    db.commit()
    return _full(doc, "cv")


# ---------------------------------------------------------------- photo upload
@router.post("/uploads/photo")
async def upload_photo(file: UploadFile = File(...), user: User = Depends(get_current_user)):
    data = await storage.read_image(file)
    if settings.STORAGE_PROVIDER == "inline":   # free hosting without a disk/bucket: keep the photo in the CV data
        import base64
        return {"photo": "data:image/jpeg;base64," + base64.b64encode(data).decode()}
    key = storage.save(data, prefix=f"photos/{user.public_id}")
    return {"photo": f"upload:{key}"}
