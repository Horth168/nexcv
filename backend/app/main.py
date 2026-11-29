"""NexCV API — one backend for the website, the Telegram Mini App and the Telegram bot."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from slowapi.errors import RateLimitExceeded

from app.config import settings
from app.database import SessionLocal
from app.limiter import limiter
from app.routers import account, admin, auth, documents, payments, public, share, telegram

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("nexcv")


def bootstrap() -> None:
    """Idempotent startup tasks: template catalog + first admin (for hosts without a shell)."""
    from app.models import Role, User
    from app.security import hash_password
    from app.services.catalog import sync_templates
    db = SessionLocal()
    try:
        sync_templates(db)
        if settings.INITIAL_ADMIN_EMAIL and settings.INITIAL_ADMIN_PASSWORD:
            email = settings.INITIAL_ADMIN_EMAIL.strip().lower()
            u = db.query(User).filter(User.email == email).first()
            if u is None:
                db.add(User(email=email, email_verified=True, password_hash=hash_password(settings.INITIAL_ADMIN_PASSWORD),
                            display_name="Admin", role=Role.admin))
                db.commit()
                log.info("Initial admin created")
            elif u.role != Role.admin:
                u.role = Role.admin
                db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.ENVIRONMENT != "test":
        bootstrap()
        from app.services import telegram as tg
        tg.register_webhook_async()
    yield
    from app.services import pdf
    await pdf.shutdown()


app = FastAPI(title=f"{settings.BRAND_NAME} API", lifespan=lifespan,
              docs_url=None if settings.is_production else "/api/docs", redoc_url=None,
              openapi_url=None if settings.is_production else "/api/openapi.json")
app.state.limiter = limiter

app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=False,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
                   allow_headers=["Authorization", "Content-Type"], expose_headers=["X-Watermarked", "Content-Disposition"],
                   max_age=600)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > settings.MAX_REQUEST_MB * 1024 * 1024:
        return JSONResponse({"detail": "request_too_large"}, status_code=413)
    resp: Response = await call_next(request)
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    resp.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if settings.is_production:
        resp.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    if request.url.path.startswith("/static/fonts/"):
        resp.headers["Access-Control-Allow-Origin"] = "*"   # fonts are public; the preview iframe has origin "null"
        resp.headers["Cache-Control"] = "public, max-age=604800"
    if request.url.path.startswith("/api/render/preview"):
        del resp.headers["X-Frame-Options"]   # shown in the website's sandboxed iframe (srcdoc)
    return resp


@app.exception_handler(RateLimitExceeded)
async def _rate_limited(request: Request, exc: RateLimitExceeded):
    return JSONResponse({"detail": "too_many_requests"}, status_code=429)


@app.exception_handler(RequestValidationError)
async def _invalid(request: Request, exc: RequestValidationError):
    errors = [{"loc": [str(x) for x in e.get("loc", [])][-3:], "type": e.get("type")} for e in exc.errors()[:10]]
    return JSONResponse({"detail": "invalid_input", "errors": errors}, status_code=422)


@app.exception_handler(Exception)
async def _unhandled(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        raise exc
    log.exception("Unhandled error on %s", request.url.path)
    return JSONResponse({"detail": "server_error"}, status_code=500)   # never leak internals


for r in (auth.router, account.router, public.router, documents.router, share.router, payments.router,
          telegram.router, admin.router):
    app.include_router(r)

from app.services.render import FONT_DIR  # noqa: E402

app.mount("/static/fonts", StaticFiles(directory=FONT_DIR), name="fonts")


@app.get("/api/public-files/previews/{name}")
def public_preview(name: str):
    from app.services import storage
    data = storage.load(f"previews/{name}") if "/" not in name and ".." not in name else None
    if not data:
        raise HTTPException(404, "not_found")
    return Response(data, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=86400"})
