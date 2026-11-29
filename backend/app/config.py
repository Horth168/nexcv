"""NexCV settings, loaded from environment variables / backend/.env.

Secrets only ever come from the environment and are never sent to a browser. Business values that the owner
changes from the admin dashboard (prices, FAQ, translations overrides ...) live in the database
(services/settings_store.py).
"""
from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent  # backend/


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    # --- Core ---
    BRAND_NAME: str = "NexCV"
    ENVIRONMENT: str = "development"  # development | production | test
    SECRET_KEY: str = Field(..., min_length=32)
    DATABASE_URL: str = ""

    # --- Auth ---
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_DAYS: int = 30
    PASSWORD_RESET_EXPIRE_MINUTES: int = 60
    EMAIL_VERIFY_EXPIRE_HOURS: int = 48
    GOOGLE_CLIENT_ID: str = ""

    # --- Web ---
    SITE_URL: str = "http://localhost:5173"
    API_PUBLIC_URL: str = "http://localhost:8000"
    CORS_ORIGINS: str = "http://localhost:5173"
    RATE_LIMIT_ENABLED: bool = True
    MAX_REQUEST_MB: int = 8

    # --- Storage ---
    STORAGE_PROVIDER: str = "local"  # local | r2 | inline (photos stored inside the CV data: free hosting)
    LOCAL_STORAGE_DIR: str = str(BASE_DIR / "storage")
    MAX_UPLOAD_MB: int = 5
    R2_ACCOUNT_ID: str = ""
    R2_ACCESS_KEY_ID: str = ""
    R2_SECRET_ACCESS_KEY: str = ""
    R2_BUCKET: str = ""

    # --- Telegram ---
    TELEGRAM_BOT_TOKEN: str = ""
    TELEGRAM_BOT_USERNAME: str = ""          # without @, e.g. NexCVBot
    TELEGRAM_MINI_APP_URL: str = ""          # e.g. https://t.me/NexCVBot/app
    TELEGRAM_WEBHOOK_SECRET: str = ""        # random string; also sent by Telegram as a header
    TELEGRAM_ADMIN_IDS: str = ""             # comma separated Telegram user IDs that receive admin alerts
    TELEGRAM_INITDATA_MAX_AGE: int = 86400   # seconds

    # --- Payments ---
    PREMIUM_PRICE_USD_CENTS: int = 300       # USD $3.00 default (admin can change in settings)
    PREMIUM_PRICE_STARS: int = 250           # Telegram Stars default (admin can change in settings)
    PAYWAY_MERCHANT_ID: str = ""
    PAYWAY_API_KEY: str = ""
    PAYWAY_BASE_URL: str = "https://checkout-sandbox.payway.com.kh"  # production: https://checkout.payway.com.kh
    PAYWAY_QR_LIFETIME_MINUTES: int = 15

    # --- Email ---
    BREVO_API_KEY: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    EMAIL_FROM: str = ""
    SUPPORT_EMAIL: str = "support@nexcv.app"
    TELEGRAM_SUPPORT_USERNAME: str = ""

    # --- First admin (hosts without a shell) ---
    INITIAL_ADMIN_EMAIL: str = ""
    INITIAL_ADMIN_PASSWORD: str = ""

    # --- PDF ---
    PDF_ENGINE: str = "chromium"   # chromium (Playwright)
    PDF_MAX_CONCURRENT: int = 3    # 1 on a 512 MB free instance

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _db(cls, v):
        return v or f"sqlite:///{(BASE_DIR / 'data' / 'nexcv_dev.db').as_posix()}"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    @property
    def admin_telegram_ids(self) -> set[int]:
        return {int(p) for p in self.TELEGRAM_ADMIN_IDS.replace(";", ",").split(",") if p.strip().isdigit()}

    @property
    def payway_enabled(self) -> bool:
        return bool(self.PAYWAY_MERCHANT_ID and self.PAYWAY_API_KEY)

    @property
    def telegram_enabled(self) -> bool:
        return bool(self.TELEGRAM_BOT_TOKEN)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
