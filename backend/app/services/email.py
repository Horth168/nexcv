"""Transactional email: Brevo HTTPS API first, SMTP fallback, console log in development.

Emails never contain CV content. Sending happens in a background thread so a slow mail server never blocks a
request. Tests set SENT_FOR_TESTS to a list to capture messages synchronously.
"""
from __future__ import annotations

import logging
import smtplib
import threading
from email.message import EmailMessage

import httpx

from app.config import settings

log = logging.getLogger("nexcv.email")
SENT_FOR_TESTS: list | None = None


def _send(to: str, subject: str, body: str) -> None:
    sender = settings.EMAIL_FROM or settings.SUPPORT_EMAIL
    try:
        if settings.BREVO_API_KEY:
            r = httpx.post("https://api.brevo.com/v3/smtp/email", timeout=15,
                           headers={"api-key": settings.BREVO_API_KEY, "accept": "application/json"},
                           json={"sender": {"email": sender, "name": settings.BRAND_NAME}, "to": [{"email": to}],
                                 "subject": subject, "textContent": body})
            if r.status_code >= 300:
                log.warning("Brevo send failed: HTTP %s", r.status_code)
            return
        if settings.SMTP_HOST:
            msg = EmailMessage()
            msg["From"], msg["To"], msg["Subject"] = f"{settings.BRAND_NAME} <{sender}>", to, subject
            msg.set_content(body)
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as s:
                s.starttls()
                if settings.SMTP_USER:
                    s.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                s.send_message(msg)
            return
        log.info("[email not configured] to=%s subject=%s\n%s", to, subject, body)
    except Exception as e:  # noqa: BLE001
        log.warning("Email error: %s", e.__class__.__name__)


def send(to: str | None, subject: str, body: str) -> None:
    if not to:
        return
    full = f"{body}\n\n— {settings.BRAND_NAME} · Your Career. Your Next Move.\n{settings.SITE_URL}"
    if SENT_FOR_TESTS is not None:
        SENT_FOR_TESTS.append({"to": to, "subject": subject, "body": full})
        return
    threading.Thread(target=_send, args=(to, subject, full), daemon=True).start()
