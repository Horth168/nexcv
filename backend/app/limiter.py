"""Rate limiting (slowapi), keyed by client IP (honours X-Forwarded-For behind Render's proxy)."""
from slowapi import Limiter

from app.config import settings
from app.utils import client_ip

limiter = Limiter(key_func=client_ip, default_limits=["300/minute"],
                  enabled=settings.RATE_LIMIT_ENABLED and settings.ENVIRONMENT != "test")
