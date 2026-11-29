"""Telegram Bot API client + Mini App initData verification.

* Outgoing messages are queued on the DB session and sent only AFTER the transaction commits (pattern from
  TicketNest), so a rolled-back payment never produces a "Premium activated" message.
* initData verification follows https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app :
  HMAC-SHA256 with key HMAC_SHA256("WebAppData", bot_token) over the sorted data-check-string, plus an auth_date
  age check. initDataUnsafe / client-supplied user IDs are never trusted.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import threading
import time
from urllib.parse import parse_qsl

import httpx
from fastapi import HTTPException
from sqlalchemy import event
from sqlalchemy.orm import Session

from app.config import settings

log = logging.getLogger("nexcv.telegram")
API = "https://api.telegram.org/bot{token}/{method}"
OUTBOX = "tg_outbox"
SYNC_FOR_TESTS: list | None = None


def html_escape(value) -> str:
    import html
    return html.escape(str(value if value is not None else ""))


def enabled() -> bool:
    return settings.telegram_enabled


def call(method: str, **payload) -> dict | None:
    if not enabled():
        return None
    try:
        r = httpx.post(API.format(token=settings.TELEGRAM_BOT_TOKEN, method=method), json=payload, timeout=20)
        data = r.json()
        if not data.get("ok"):
            log.warning("Telegram %s failed: %s", method, data.get("description"))
        return data
    except Exception as e:  # noqa: BLE001 - notifications must never break the product
        log.warning("Telegram %s error: %s", method, e.__class__.__name__)
        return None


def send_message(chat_id, text: str, buttons: list[list[dict]] | None = None) -> dict | None:
    extra = {"reply_markup": {"inline_keyboard": buttons}} if buttons else {}
    return call("sendMessage", chat_id=chat_id, text=text[:4096], parse_mode="HTML", disable_web_page_preview=True,
                **extra)


def queue(db: Session, chat_id, text: str, *, kind: str, user_id: int | None = None,
          buttons: list[list[dict]] | None = None) -> None:
    if not chat_id:
        return
    db.info.setdefault(OUTBOX, []).append({"chat": chat_id, "text": text, "kind": kind, "user_id": user_id,
                                          "buttons": buttons})


def _deliver(items: list[dict]) -> None:
    from app.database import SessionLocal
    from app.models import Notification
    db = SessionLocal()
    try:
        for it in items:
            res = send_message(it["chat"], it["text"], it["buttons"])
            ok = bool(res and res.get("ok"))
            db.add(Notification(user_id=it["user_id"], channel="telegram", kind=it["kind"],
                                status="sent" if ok else ("skipped" if res is None else "failed"),
                                error="" if ok else str((res or {}).get("description", "bot not configured"))[:300]))
        db.commit()
    finally:
        db.close()


@event.listens_for(Session, "after_commit")
def _after_commit(session: Session) -> None:
    items = session.info.pop(OUTBOX, None)
    if not items:
        return
    if SYNC_FOR_TESTS is not None:
        SYNC_FOR_TESTS.extend(items)
        return
    threading.Thread(target=_deliver, args=(items,), daemon=True).start()


@event.listens_for(Session, "after_rollback")
def _after_rollback(session: Session) -> None:
    session.info.pop(OUTBOX, None)


# ---------------------------------------------------------------- Mini App initData
def verify_init_data(init_data: str, *, max_age: int | None = None) -> dict:
    """Return the verified Telegram user dict or raise 401. Never trust anything not covered by the hash."""
    if not enabled():
        raise HTTPException(503, "telegram_not_configured")
    if not init_data or len(init_data) > 8192:
        raise HTTPException(401, "telegram_auth_failed")
    fields = dict(parse_qsl(init_data, keep_blank_values=True))
    received = fields.pop("hash", "")   # every other field (including 'signature') is part of the check string
    check = "\n".join(f"{k}={fields[k]}" for k in sorted(fields))
    secret = hmac.new(b"WebAppData", settings.TELEGRAM_BOT_TOKEN.encode(), hashlib.sha256).digest()
    expected = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if not received or not hmac.compare_digest(expected, received):
        raise HTTPException(401, "telegram_auth_failed")
    try:
        age = time.time() - int(fields.get("auth_date", "0"))
    except ValueError as e:
        raise HTTPException(401, "telegram_auth_failed") from e
    if age > (max_age or settings.TELEGRAM_INITDATA_MAX_AGE) or age < -300:
        raise HTTPException(401, "telegram_auth_expired")
    try:
        user = json.loads(fields.get("user", ""))
        user["id"] = int(user["id"])
    except (ValueError, KeyError, TypeError) as e:
        raise HTTPException(401, "telegram_auth_failed") from e
    return user


def sign_init_data(user: dict, *, auth_date: int | None = None, token: str | None = None) -> str:
    """Build a correctly signed initData string (used by tests and the local dev login helper only)."""
    from urllib.parse import urlencode
    fields = {"auth_date": str(auth_date or int(time.time())), "query_id": "AAEtest",
              "user": json.dumps(user, separators=(",", ":"))}
    check = "\n".join(f"{k}={fields[k]}" for k in sorted(fields))
    secret = hmac.new(b"WebAppData", (token or settings.TELEGRAM_BOT_TOKEN).encode(), hashlib.sha256).digest()
    fields["hash"] = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    return urlencode(fields)


# ---------------------------------------------------------------- webhook
COMMANDS = ["start", "app", "myaccount", "mycv", "premium", "language", "help", "support", "terms", "privacy",
            "paysupport"]
COMMAND_DESCRIPTIONS = {
    "en": ["Welcome & language", "Open the NexCV app", "Account and premium status", "List saved CVs",
           "Premium & Stars payment", "Change language", "How to use NexCV", "Customer support", "Terms of Service",
           "Privacy Policy", "Telegram payment support"],
    "km": ["ស្វាគមន៍ និងភាសា", "បើកកម្មវិធី NexCV", "គណនី និងស្ថានភាព Premium", "បញ្ជី CV", "Premium និងការបង់ Stars",
           "ប្តូរភាសា", "របៀបប្រើ NexCV", "ជំនួយអតិថិជន", "លក្ខខណ្ឌប្រើប្រាស់", "គោលការណ៍ឯកជនភាព", "ជំនួយការបង់ប្រាក់"],
    "zh": ["欢迎与语言", "打开 NexCV 应用", "账户与高级版状态", "已保存的简历", "高级版与 Stars 付款", "切换语言",
           "使用说明", "客户支持", "服务条款", "隐私政策", "Telegram 付款支持"],
}


def register_webhook() -> None:
    if not enabled() or not settings.API_PUBLIC_URL.startswith("https://") or not settings.TELEGRAM_WEBHOOK_SECRET:
        return
    res = call("setWebhook", url=f"{settings.API_PUBLIC_URL.rstrip('/')}/api/telegram/webhook",
               secret_token=settings.TELEGRAM_WEBHOOK_SECRET,
               allowed_updates=["message", "callback_query", "pre_checkout_query"])
    if res and res.get("ok"):
        for lang, descs in COMMAND_DESCRIPTIONS.items():
            cmds = [{"command": c, "description": d} for c, d in zip(COMMANDS, descs)]
            call("setMyCommands", commands=cmds, **({} if lang == "en" else {"language_code": lang}))
        if settings.TELEGRAM_MINI_APP_URL:
            call("setChatMenuButton", menu_button={"type": "web_app", "text": settings.BRAND_NAME,
                                                   "web_app": {"url": f"{settings.SITE_URL.rstrip('/')}/tg"}})


def register_webhook_async() -> None:
    threading.Thread(target=register_webhook, daemon=True).start()
