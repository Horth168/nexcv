"""Private file storage (profile photos). Providers: `local` (dev) or `r2` (Cloudflare R2, S3 compatible).

Pattern reused from TicketNest: files are checked by their real bytes (magic numbers), re-encoded with Pillow
(drops EXIF/GPS and anything hidden after the image data) and stored under random keys. Photos are never public:
they are inlined into the user's own preview/PDF by the backend.
"""
from __future__ import annotations

import base64
import io
import secrets
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.config import settings

IMAGE_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}


def sniff(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def clean_image(data: bytes, max_side: int = 800) -> bytes:
    from PIL import Image, UnidentifiedImageError
    try:
        img = Image.open(io.BytesIO(data))
        img.verify()
        img = Image.open(io.BytesIO(data))
        if img.width * img.height > 40_000_000:
            raise HTTPException(400, "image_too_large")
        img = img.convert("RGB")
        img.thumbnail((max_side, max_side))
        out = io.BytesIO()
        img.save(out, "JPEG", quality=86, optimize=True)
        return out.getvalue()
    except (UnidentifiedImageError, OSError, ValueError) as e:
        raise HTTPException(415, "invalid_image") from e


async def read_image(file: UploadFile) -> bytes:
    limit = settings.MAX_UPLOAD_MB * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, "file_too_large")
    if not data or sniff(data) not in IMAGE_TYPES:
        raise HTTPException(415, "invalid_image")
    return clean_image(data)


def _r2():
    import boto3
    return boto3.client("s3", endpoint_url=f"https://{settings.R2_ACCOUNT_ID}.r2.cloudflarestorage.com",
                        aws_access_key_id=settings.R2_ACCESS_KEY_ID, aws_secret_access_key=settings.R2_SECRET_ACCESS_KEY,
                        region_name="auto")


def _local_path(key: str) -> Path:
    base = Path(settings.LOCAL_STORAGE_DIR).resolve()
    path = (base / key).resolve()
    if base not in path.parents:
        raise HTTPException(400, "bad_key")
    return path


def save(data: bytes, *, prefix: str, ext: str = ".jpg") -> str:
    if settings.STORAGE_PROVIDER == "inline":
        raise HTTPException(400, "storage_not_configured")
    key = f"{prefix}/{secrets.token_urlsafe(18)}{ext}"
    if settings.STORAGE_PROVIDER == "r2":
        _r2().put_object(Bucket=settings.R2_BUCKET, Key=key, Body=data, ContentType="image/jpeg")
    else:
        path = _local_path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return key


def load(key: str) -> bytes | None:
    if settings.STORAGE_PROVIDER == "inline":
        return None
    try:
        if settings.STORAGE_PROVIDER == "r2":
            return _r2().get_object(Bucket=settings.R2_BUCKET, Key=key)["Body"].read()
        path = _local_path(key)
        return path.read_bytes() if path.is_file() else None
    except Exception:  # noqa: BLE001 - a missing photo must never break a CV render
        return None


def delete(key: str) -> None:
    try:
        if settings.STORAGE_PROVIDER == "r2":
            _r2().delete_object(Bucket=settings.R2_BUCKET, Key=key)
        else:
            path = _local_path(key)
            if path.is_file():
                path.unlink()
    except Exception:  # noqa: BLE001
        pass


def data_url(key: str) -> str | None:
    data = load(key)
    if not data:
        return None
    return "data:image/jpeg;base64," + base64.b64encode(data).decode()
