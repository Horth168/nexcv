r"""LOCAL DEVELOPMENT ONLY: run the Telegram bot with long polling instead of a webhook.
Production uses the webhook (/api/telegram/webhook) with a secret token. Usage (from backend/):
    .venv\Scripts\python scripts\bot_polling.py
It removes any webhook first, so don't run it against your production bot."""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import httpx  # noqa: E402

from app.config import settings  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.routers.telegram import handle_update  # noqa: E402

if settings.is_production:
    sys.exit("Refusing to poll in production: use the webhook.")
API = f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}"
httpx.post(f"{API}/deleteWebhook")
print("Polling Telegram… (Ctrl+C to stop)")
offset = 0
while True:
    try:
        res = httpx.get(f"{API}/getUpdates", params={"timeout": 30, "offset": offset,
                        "allowed_updates": '["message","callback_query","pre_checkout_query"]'}, timeout=40).json()
        for upd in res.get("result", []):
            offset = upd["update_id"] + 1
            db = SessionLocal()
            try:
                handle_update(db, upd)
            finally:
                db.close()
    except KeyboardInterrupt:
        break
    except Exception as e:  # noqa: BLE001
        print("poll error:", e.__class__.__name__)
        time.sleep(3)
