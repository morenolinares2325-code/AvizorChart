from __future__ import annotations

import json
import os
import smtplib
import ssl
import urllib.error
import urllib.parse
import urllib.request
from email.message import EmailMessage
from typing import Literal, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/alerts", tags=["Alertas"])  # notify telegram / email



class NotifyIn(BaseModel):
    title: str
    message: str
    ticker: str
    side: Literal["buy", "sell"] = "buy"
    telegram: bool = False
    email: bool = False
    telegram_token: Optional[str] = Field(default=None, max_length=200)
    telegram_chat: Optional[str] = Field(default=None, max_length=64)
    email_to: Optional[str] = Field(default=None, max_length=200)


@router.post("/notify")
def notify(payload: NotifyIn):
    errors: list[str] = []
    sent: list[str] = []
    if payload.telegram:
        error = _send_telegram(payload)
        if error:
            errors.append(error)
        else:
            sent.append("telegram")
    if payload.email:
        error = _send_email(payload)
        if error:
            errors.append(error)
        else:
            sent.append("email")
    if not payload.telegram and not payload.email:
        return {"ok": True, "sent": sent, "note": "sin canal remoto"}
    if errors and not sent:
        return {"ok": False, "error": "; ".join(errors), "sent": sent}
    return {"ok": True, "sent": sent, "error": "; ".join(errors) if errors else None}


def _send_telegram(payload: NotifyIn) -> Optional[str]:
    token = (payload.telegram_token or os.getenv("TELEGRAM_BOT_TOKEN") or "").strip()
    chat = (payload.telegram_chat or os.getenv("TELEGRAM_CHAT_ID") or "").strip()
    if not token or not chat:
        return "Telegram: falta token o chat id"
    text = f"{payload.title}\n{payload.message}"
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    body = urllib.parse.urlencode({"chat_id": chat, "text": text}).encode("utf-8")
    request = urllib.request.Request(url, data=body, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            data = json.loads(response.read().decode("utf-8"))
        if not data.get("ok"):
            return f"Telegram: {data.get('description') or 'error'}"
        return None
    except urllib.error.HTTPError as err:
        return f"Telegram HTTP {err.code}"
    except Exception as err:  # noqa: BLE001
        return f"Telegram: {err}"


def _send_email(payload: NotifyIn) -> Optional[str]:
    dest = (payload.email_to or os.getenv("ALERT_EMAIL_TO") or "").strip()
    host = os.getenv("SMTP_HOST", "").strip()
    user = os.getenv("SMTP_USER", "").strip()
    password = os.getenv("SMTP_PASS", "").strip()
    mail_from = os.getenv("SMTP_FROM", user).strip()
    port = int(os.getenv("SMTP_PORT", "587") or "587")
    if not dest:
        return "Email: falta destino"
    if not host or not mail_from:
        return "Email: configura SMTP_HOST / SMTP_FROM en backend/.env"
    message = EmailMessage()
    message["Subject"] = f"AvizorChart {payload.title}"
    message["From"] = mail_from
    message["To"] = dest
    message.set_content(f"{payload.message}\n\nActivo: {payload.ticker}\nCanal: AvizorChart")
    try:
        if port == 465:
            with smtplib.SMTP_SSL(host, port, context=ssl.create_default_context(), timeout=8) as smtp:
                if user:
                    smtp.login(user, password)
                smtp.send_message(message)
        else:
            with smtplib.SMTP(host, port, timeout=8) as smtp:
                smtp.ehlo()
                smtp.starttls(context=ssl.create_default_context())
                if user:
                    smtp.login(user, password)
                smtp.send_message(message)
        return None
    except Exception as err:  # noqa: BLE001
        return f"Email: {err}"
