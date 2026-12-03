import time

from conftest import MAILS, auth, register

from app.models import CvDocument, User
from app.services import telegram as tg


def _token_from_mail(kind: str) -> str:
    body = [m for m in MAILS if kind in m["body"]][-1]["body"]
    return body.split("token=")[1].split()[0]


def test_register_login_me(client):
    tokens = register(client)
    r = client.get("/api/me", headers=auth(tokens))
    assert r.status_code == 200 and r.json()["email"] == "user@example.com" and r.json()["premium"] is False
    assert client.post("/api/auth/login", json={"email": "USER@example.com", "password": "password123"}).status_code == 200
    assert client.post("/api/auth/login", json={"email": "user@example.com", "password": "wrong-pass"}).status_code == 401
    assert client.post("/api/auth/register", json={"email": "user@example.com", "password": "password123"}).status_code == 409


def test_short_password_rejected(client):
    r = client.post("/api/auth/register", json={"email": "a@example.com", "password": "short"})
    assert r.status_code == 422


def test_email_verification(client):
    tokens = register(client)
    token = _token_from_mail("verify-email")
    assert client.post("/api/auth/verify-email", json={"token": token}).status_code == 200
    assert client.get("/api/me", headers=auth(tokens)).json()["email_verified"] is True
    assert client.post("/api/auth/verify-email", json={"token": token}).status_code == 400   # single use


def test_password_reset_flow(client):
    register(client)
    assert client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"}).status_code == 200
    client.post("/api/auth/forgot-password", json={"email": "user@example.com"})
    token = _token_from_mail("reset-password")
    assert client.post("/api/auth/reset-password", json={"token": token, "password": "brandnew123"}).status_code == 200
    assert client.post("/api/auth/login", json={"email": "user@example.com", "password": "brandnew123"}).status_code == 200
    assert client.post("/api/auth/reset-password", json={"token": token, "password": "another123"}).status_code == 400


def test_refresh_rotation_and_reuse_detection(client):
    tokens = register(client)
    r1 = client.post("/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert r1.status_code == 200
    # re-using the old (already rotated) refresh token signs out every session
    assert client.post("/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]}).status_code == 401
    assert client.post("/api/auth/refresh", json={"refresh_token": r1.json()["refresh_token"]}).status_code == 401


def test_logout_all_invalidates_access_tokens(client):
    tokens = register(client)
    h = auth(tokens)
    assert client.post("/api/auth/logout-all", headers=h).status_code == 200
    assert client.get("/api/me", headers=h).status_code == 401


def test_change_password(client):
    h = auth(register(client))
    assert client.post("/api/auth/change-password", headers=h,
                       json={"current_password": "nope", "new_password": "newpass123"}).status_code == 400
    r = client.post("/api/auth/change-password", headers=h, json={"current_password": "password123", "new_password": "newpass123"})
    assert r.status_code == 200
    assert client.get("/api/me", headers=h).status_code == 401          # old session ended
    assert client.get("/api/me", headers=auth(r.json())).status_code == 200


# ---------------------------------------------------------------- Telegram
TG_USER = {"id": 5550001, "first_name": "Dara", "username": "dara", "language_code": "km", "allows_write_to_pm": True}


def test_telegram_miniapp_login_creates_one_account(client, db):
    init = tg.sign_init_data(TG_USER)
    r1 = client.post("/api/auth/telegram/miniapp", json={"init_data": init})
    assert r1.status_code == 200 and r1.json()["created"] is True
    r2 = client.post("/api/auth/telegram/miniapp", json={"init_data": init})
    assert r2.json()["created"] is False
    me = client.get("/api/me", headers=auth(r2.json())).json()
    assert me["telegram"]["username"] == "dara" and me["language"] == "km"
    assert db.query(User).count() == 1


def test_telegram_invalid_init_data_rejected(client):
    good = tg.sign_init_data(TG_USER)
    tampered = good.replace("Dara", "Evil")
    assert client.post("/api/auth/telegram/miniapp", json={"init_data": tampered}).status_code == 401
    wrong_bot = tg.sign_init_data(TG_USER, token="999:OTHER-BOT")
    assert client.post("/api/auth/telegram/miniapp", json={"init_data": wrong_bot}).status_code == 401
    old = tg.sign_init_data(TG_USER, auth_date=int(time.time()) - 3 * 86400)
    assert client.post("/api/auth/telegram/miniapp", json={"init_data": old}).status_code == 401
    assert client.post("/api/auth/telegram/miniapp", json={"init_data": "user=%7B%22id%22%3A1%7D"}).status_code == 401


def test_link_telegram_merges_telegram_only_account(client, db):
    # 1) user starts in Telegram, creates a CV
    tg_tokens = client.post("/api/auth/telegram/miniapp", json={"init_data": tg.sign_init_data(TG_USER)}).json()
    cv = client.post("/api/cvs", headers=auth(tg_tokens), json={"title": "From Telegram", "template_id": "clarity"}).json()
    # 2) later registers on the website and links the same Telegram account
    web = auth(register(client))
    r = client.post("/api/auth/link/telegram", headers=web, json={"init_data": tg.sign_init_data(TG_USER)})
    assert r.status_code == 200
    titles = [d["title"] for d in client.get("/api/cvs", headers=web).json()]
    assert titles == ["From Telegram"]                               # nothing lost
    assert db.get(CvDocument, cv["id"]).user_id == db.query(User).filter_by(email="user@example.com").one().id
    # the empty Telegram-only account is disabled -> next Mini App login lands in the merged account
    again = client.post("/api/auth/telegram/miniapp", json={"init_data": tg.sign_init_data(TG_USER)}).json()
    assert client.get("/api/me", headers=auth(again)).json()["email"] == "user@example.com"


def test_cannot_link_telegram_owned_by_full_account(client):
    a = auth(register(client, "a@example.com"))
    client.post("/api/auth/link/telegram", headers=a, json={"init_data": tg.sign_init_data(TG_USER)})
    b = auth(register(client, "b@example.com"))
    r = client.post("/api/auth/link/telegram", headers=b, json={"init_data": tg.sign_init_data(TG_USER)})
    assert r.status_code == 409


def test_google_not_configured(client):
    assert client.post("/api/auth/google", json={"credential": "x"}).status_code == 503


def test_account_delete_and_export(client):
    h = auth(register(client))
    client.post("/api/cvs", headers=h, json={"title": "Mine", "template_id": "clarity"})
    exp = client.get("/api/me/export", headers=h).json()
    assert exp["cvs"][0]["title"] == "Mine"
    assert client.post("/api/me/delete", headers=h, json={"password": "password123", "confirm": "nope"}).status_code == 400
    assert client.post("/api/me/delete", headers=h, json={"password": "password123", "confirm": "DELETE"}).status_code == 200
    assert client.post("/api/auth/login", json={"email": "user@example.com", "password": "password123"}).status_code == 401


def test_google_access_token_must_belong_to_our_client(client, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "our-client.apps.googleusercontent.com")

    class R:
        def __init__(self, d): self.d = d
        def json(self): return self.d
    calls = {}

    def fake_get(url, params=None, headers=None, timeout=None):
        if "tokeninfo" in url:
            return R({"aud": calls.get("aud"), "sub": "g-1", "expires_in": "3000"})
        return R({"sub": "g-1", "email": "g@example.com", "email_verified": True, "name": "G User"})
    import httpx
    monkeypatch.setattr(httpx, "get", fake_get)
    calls["aud"] = "someone-elses-client"
    assert client.post("/api/auth/google", json={"access_token": "x"}).status_code == 401
    calls["aud"] = "our-client.apps.googleusercontent.com"
    r = client.post("/api/auth/google", json={"access_token": "x"})
    assert r.status_code == 200 and r.json()["created"] is True


def test_config_exposes_only_public_bot_id(client):
    cfg = client.get("/api/config").json()
    assert cfg["telegram_bot_id"] == "123456" and "TEST-TOKEN" not in str(cfg)
