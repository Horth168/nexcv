"""Telegram bot webhook: commands, language selection, Stars payments (pre-checkout + successful payment +
refunds). The webhook is authenticated with Telegram's X-Telegram-Bot-Api-Secret-Token header."""

import hmac
import logging

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.i18n import t
from app.models import CvDocument, PaymentWebhookEvent, TelegramAccount, User
from app.services import accounts, analytics, entitlements, payments, settings_store, telegram as tg
from app.utils import norm_lang

router = APIRouter(prefix="/api/telegram", tags=["telegram"])
log = logging.getLogger("nexcv.bot")


@router.post("/webhook")
async def webhook(request: Request, db: Session = Depends(get_db),
                  x_telegram_bot_api_secret_token: str | None = Header(None)):
    expected = settings.TELEGRAM_WEBHOOK_SECRET
    if not expected or not hmac.compare_digest(x_telegram_bot_api_secret_token or "", expected):
        raise HTTPException(403, "forbidden")
    update = await request.json()
    uid = update.get("update_id")
    if uid is not None:   # Telegram retries deliveries: process each update once
        try:
            db.add(PaymentWebhookEvent(provider="tg", event_key=f"update:{uid}", verified=True, payload={}))
            db.commit()
        except IntegrityError:
            db.rollback()
            return {"ok": True}
    handle_update(db, update)
    return {"ok": True}


def handle_update(db: Session, update: dict) -> None:
    try:
        if "pre_checkout_query" in update:
            q = update["pre_checkout_query"]
            ok, err = payments.pre_checkout(db, q)
            tg.call("answerPreCheckoutQuery", pre_checkout_query_id=q["id"], ok=ok, **({} if ok else {"error_message": err}))
            return
        if "callback_query" in update:
            _callback(db, update["callback_query"])
            return
        msg = update.get("message")
        if not msg or (msg.get("chat") or {}).get("type") != "private":
            return
        if "successful_payment" in msg:
            payments.successful_stars(db, msg)
            return
        if "refunded_payment" in msg:
            payments.refunded_stars_update(db, msg)
            return
        text = (msg.get("text") or "").strip()
        if text.startswith("/"):
            _command(db, msg, text.split()[0][1:].split("@")[0].lower())
    except Exception:  # noqa: BLE001 - one bad update must never block the webhook (Telegram would retry forever)
        db.rollback()
        log.exception("Telegram update failed")


def _lang(db: Session, frm: dict) -> tuple[TelegramAccount, str]:
    acc = db.query(TelegramAccount).filter_by(telegram_id=int(frm["id"])).first()
    if acc is None:
        acc = TelegramAccount(telegram_id=int(frm["id"]), username=(frm.get("username") or "")[:64],
                              first_name=(frm.get("first_name") or "")[:128], can_message=True)
        db.add(acc)
        db.commit()
    elif not acc.can_message:
        acc.can_message = True
        db.commit()
    return acc, norm_lang(acc.language or frm.get("language_code"))


def app_button(lang: str) -> list[list[dict]]:
    return [[{"text": "🚀 " + t("bot.open_app", lang), "web_app": {"url": f"{settings.SITE_URL.rstrip('/')}/tg"}}]]


def lang_buttons() -> list[list[dict]]:
    return [[{"text": "ខ្មែរ", "callback_data": "lang:km"}, {"text": "English", "callback_data": "lang:en"},
             {"text": "中文", "callback_data": "lang:zh"}]]


def _support_contact(db: Session) -> str:
    s = settings_store.get_setting(db, "support")
    return f"@{s['telegram'].lstrip('@')}" if s.get("telegram") else s.get("email", settings.SUPPORT_EMAIL)


def _command(db: Session, msg: dict, cmd: str) -> None:
    frm, chat = msg["from"], msg["chat"]["id"]
    acc, lang = _lang(db, frm)
    user = db.get(User, acc.user_id) if acc.user_id else None
    site = settings.SITE_URL.rstrip("/")
    send = lambda text, buttons=None: tg.send_message(chat, text, buttons)  # noqa: E731

    if cmd == "start":
        analytics.record(db, "visit", platform="bot", language=lang)
        db.commit()
        send(t("bot.welcome", lang), app_button(lang))
        send(t("bot.choose_language", lang), lang_buttons())
    elif cmd == "app":
        send(t("bot.open_app_text", lang), app_button(lang))
    elif cmd == "language":
        send(t("bot.choose_language", lang), lang_buttons())
    elif cmd == "myaccount":
        if not user:
            send(t("bot.not_linked", lang), app_button(lang))
            return
        count = db.query(CvDocument).filter_by(user_id=user.id).count()
        plan = t("bot.plan_premium" if entitlements.is_premium(db, user) else "bot.plan_free", lang)
        send(t("bot.account", lang, name=tg.html_escape(user.display_name or "—"),
               email=tg.html_escape(user.email or t("bot.no_email", lang)), plan=plan, count=count), app_button(lang))
    elif cmd == "mycv":
        if not user:
            send(t("bot.not_linked", lang), app_button(lang))
            return
        docs = db.query(CvDocument).filter_by(user_id=user.id).order_by(CvDocument.updated_at.desc()).limit(20).all()
        if not docs:
            send(t("bot.cv_none", lang), app_button(lang))
            return
        items = "\n".join(f"• {tg.html_escape(d.title)}" for d in docs)
        send(t("bot.cv_list", lang, items=items), app_button(lang))
    elif cmd == "premium":
        stars = settings_store.price_stars(db)
        if user and entitlements.is_premium(db, user):
            send(t("bot.premium_already", lang))
            return
        send(t("bot.premium", lang, stars=stars))
        if not user:   # paying needs an account; the Mini App creates one automatically
            send(t("bot.not_linked", lang), app_button(lang))
            return
        p, params = payments.stars_invoice_params(db, user, lang)
        res = tg.call("sendInvoice", chat_id=chat, **params)
        if res and res.get("ok"):
            analytics.record(db, "upgrade_view", user_id=user.id, platform="bot")
            db.commit()
        else:
            db.rollback()
    elif cmd == "help":
        send(t("bot.help", lang), app_button(lang))
    elif cmd == "support":
        send(t("bot.support", lang, contact=_support_contact(db)))
    elif cmd == "paysupport":
        send(t("bot.paysupport", lang, contact=_support_contact(db), url=f"{site}/terms#refunds"))
    elif cmd == "terms":
        send(t("bot.terms", lang, url=f"{site}/terms"))
    elif cmd == "privacy":
        send(t("bot.privacy", lang, url=f"{site}/privacy"))
    else:
        send(t("bot.unknown", lang))


def _callback(db: Session, cq: dict) -> None:
    data = cq.get("data") or ""
    tg.call("answerCallbackQuery", callback_query_id=cq["id"])
    if data.startswith("lang:") and data[5:] in ("en", "km", "zh"):
        acc, _ = _lang(db, cq["from"])
        acc.language = data[5:]
        if acc.user_id:
            db.get(User, acc.user_id).language = acc.language
        analytics.record(db, "language_set", platform="bot", language=acc.language)
        db.commit()
        chat = (cq.get("message") or {}).get("chat", {}).get("id", cq["from"]["id"])
        tg.send_message(chat, t("bot.language_set", acc.language), app_button(acc.language))
