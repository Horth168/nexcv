from conftest import BOT_CALLS

from app.i18n import MESSAGES
from app.models import TelegramAccount

U = {"id": 8880001, "first_name": "Lina", "language_code": "zh"}


def hook(client, update, secret="webhook-secret-test"):
    return client.post("/api/telegram/webhook", json=update, headers={"X-Telegram-Bot-Api-Secret-Token": secret})


def msg(text, uid):
    return {"update_id": uid, "message": {"message_id": uid, "text": text, "from": U, "chat": {"id": U["id"], "type": "private"}}}


def test_webhook_rejects_bad_secret(client):
    assert hook(client, msg("/start", 1), secret="wrong").status_code == 403


def test_start_language_and_app_button(client, db):
    hook(client, msg("/start", 1))
    sent = [c[1] for c in BOT_CALLS if c[0] == "sendMessage"]
    assert "欢迎使用" in sent[0]["text"]                                   # Telegram language suggested Chinese
    assert sent[0]["reply_markup"]["inline_keyboard"][0][0]["web_app"]["url"] == "https://nexcv.test/tg"
    hook(client, {"update_id": 2, "callback_query": {"id": "c1", "data": "lang:km", "from": U,
                                                     "message": {"chat": {"id": U["id"]}}}})
    assert db.query(TelegramAccount).filter_by(telegram_id=U["id"]).one().language == "km"
    assert "ភាសាខ្មែរ" in [c[1] for c in BOT_CALLS if c[0] == "sendMessage"][-1]["text"]


def test_commands_respond(client):
    for i, cmd in enumerate(["/help", "/myaccount", "/mycv", "/premium", "/support", "/terms", "/privacy",
                             "/paysupport", "/app", "/language", "/whatever"]):
        hook(client, msg(cmd, 100 + i))
    texts = " ".join(c[1]["text"] for c in BOT_CALLS if c[0] == "sendMessage")
    assert "https://nexcv.test/terms" in texts and "https://nexcv.test/privacy" in texts


def test_duplicate_update_processed_once(client):
    hook(client, msg("/help", 500))
    n = len(BOT_CALLS)
    hook(client, msg("/help", 500))
    assert len(BOT_CALLS) == n


def test_premium_command_sends_stars_invoice_for_linked_user(client):
    from app.services import telegram as tg
    client.post("/api/auth/telegram/miniapp", json={"init_data": tg.sign_init_data(U)})
    hook(client, msg("/premium", 600))
    inv = [c[1] for c in BOT_CALLS if c[0] == "sendInvoice"]
    assert inv and inv[0]["currency"] == "XTR" and inv[0]["prices"][0]["amount"] == 250


def test_all_server_messages_have_three_languages():
    for key, entry in MESSAGES.items():
        assert set(entry) == {"en", "km", "zh"}, key
        assert all(v.strip() for v in entry.values()), key


def test_notifications_never_include_cv_content(client, db):
    from conftest import TG_SENT
    from app.services import telegram as tg
    tokens = client.post("/api/auth/telegram/miniapp", json={"init_data": tg.sign_init_data(U)}).json()
    h = {"Authorization": f"Bearer {tokens['access_token']}"}
    client.post("/api/cvs", headers=h, json={"title": "t", "template_id": "clarity",
                                             "data": {"personal": {"fullName": "SECRET-NAME-123"}}})
    assert all("SECRET-NAME-123" not in m["text"] for m in TG_SENT)
