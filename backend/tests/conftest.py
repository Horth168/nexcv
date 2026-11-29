import os
import sys
import tempfile
from pathlib import Path

_tmp = tempfile.mkdtemp(prefix="nexcv-test-")
os.environ.update({
    "ENVIRONMENT": "test",
    "SECRET_KEY": "test-secret-key-that-is-long-enough-1234567890",
    "DATABASE_URL": f"sqlite:///{Path(_tmp, 'test.db').as_posix()}",
    "LOCAL_STORAGE_DIR": str(Path(_tmp, "storage")),
    "STORAGE_PROVIDER": "local",
    "TELEGRAM_BOT_TOKEN": "123456:TEST-TOKEN",
    "TELEGRAM_WEBHOOK_SECRET": "webhook-secret-test",
    "TELEGRAM_BOT_USERNAME": "NexCVTestBot",
    "PAYWAY_MERCHANT_ID": "ec000000",
    "PAYWAY_API_KEY": "test-api-key",
    "SITE_URL": "https://nexcv.test",
    "API_PUBLIC_URL": "https://api.nexcv.test",
    "RATE_LIMIT_ENABLED": "false",
    "BREVO_API_KEY": "", "SMTP_HOST": "", "GOOGLE_CLIENT_ID": "",
    "INITIAL_ADMIN_EMAIL": "", "INITIAL_ADMIN_PASSWORD": "",
})
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Role, User  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.services import email as mail, telegram as tg  # noqa: E402
from app.services.catalog import sync_templates  # noqa: E402

TG_SENT: list = []     # messages queued via the after-commit outbox
BOT_CALLS: list = []   # raw Bot API calls (sendMessage, sendInvoice, refundStarPayment ...)
MAILS: list = []


@pytest.fixture(autouse=True)
def fresh_db(monkeypatch):
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    s = SessionLocal()
    sync_templates(s)
    s.close()
    TG_SENT.clear()
    BOT_CALLS.clear()
    MAILS.clear()
    tg.SYNC_FOR_TESTS = TG_SENT
    mail.SENT_FOR_TESTS = MAILS

    def fake_call(method, **kw):
        BOT_CALLS.append((method, kw))
        if method == "createInvoiceLink":
            return {"ok": True, "result": "https://t.me/$invoice-test"}
        return {"ok": True, "result": {}}

    monkeypatch.setattr(tg, "call", fake_call)
    yield
    tg.SYNC_FOR_TESTS = None
    mail.SENT_FOR_TESTS = None


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def db():
    s = SessionLocal()
    yield s
    s.close()


def register(client, email="user@example.com", password="password123", lang="en") -> dict:
    r = client.post("/api/auth/register", json={"email": email, "password": password, "name": "Test", "language": lang})
    assert r.status_code == 200, r.text
    return r.json()


def auth(tokens: dict) -> dict:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


@pytest.fixture
def user_headers(client):
    return auth(register(client))


@pytest.fixture
def admin_headers(client, db):
    db.add(User(email="admin@example.com", password_hash=hash_password("adminpass123"), role=Role.admin,
                email_verified=True))
    db.commit()
    r = client.post("/api/auth/login", json={"email": "admin@example.com", "password": "adminpass123"})
    return auth(r.json())
