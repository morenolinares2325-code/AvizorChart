from __future__ import annotations

import json
import os
import re
import smtplib
import ssl
import urllib.error
import urllib.parse
import urllib.request
from email.message import EmailMessage
from pathlib import Path
from typing import Literal, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from security import check_rate, rate_limit

# ─── Config Telegram del servidor ─────────────────────────────────────────────
_TG_CFG_PATH = Path(__file__).resolve().parent.parent / "data" / "telegram_config.json"

def _load_tg_config() -> dict:
    try:
        return json.loads(_TG_CFG_PATH.read_text())
    except Exception:
        return {}

router = APIRouter(prefix="/api/alerts", tags=["Alertas"])  # notify telegram / email

_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


def _limpio(texto: str, max_len: int) -> str:
    """Una sola línea y longitud acotada (evita inyección de cabeceras y mensajes gigantes)."""
    return re.sub(r"[\r\n]+", " ", texto or "").strip()[:max_len]


def _max_por_hora() -> int:
    try:
        return int(os.getenv("ALERT_MAX_POR_HORA", "30"))
    except ValueError:
        return 30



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


@router.post("/notify", dependencies=[Depends(rate_limit("alerts_notify", 30, 60))])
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
    manual_token = (payload.telegram_token or "").strip()
    manual_chat = (payload.telegram_chat or "").strip()

    if manual_token and manual_chat:
        # Credenciales manuales por alerta (compatibilidad hacia atrás)
        token = manual_token
        chat = manual_chat
    else:
        # Usar bot del servidor → chat personal del usuario (no el canal de grupo)
        cfg = _load_tg_config()
        token = (cfg.get("token") or os.getenv("TELEGRAM_BOT_TOKEN") or "").strip()
        # Preferir chat_id_personal; caer en TELEGRAM_CHAT_ID si no hay personal configurado
        chat = (
            cfg.get("chat_id_personal") or
            os.getenv("TELEGRAM_CHAT_ID_PERSONAL") or
            ""
        ).strip()
        if not chat:
            # Fallback al canal si no hay personal configurado
            chat = (cfg.get("chat_id") or os.getenv("TELEGRAM_CHAT_ID") or "").strip()

    if not token or not chat:
        return "Telegram: falta token o chat id (configura el bot en /ajustes/telegram)"

    # Tope de envíos por hora cuando se usa el bot del servidor
    if not manual_token and not check_rate(f"tg|{chat}", _max_por_hora(), 3600):
        return "Telegram: límite de avisos por hora alcanzado para este chat"

    text = f"{_limpio(payload.title, 200)}\n{(payload.message or '')[:3000]}"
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
    if not _EMAIL_RE.match(dest):
        return "Email: dirección de destino no válida"
    permitidos = {d.strip().lower() for d in (os.getenv("ALERT_EMAIL_ALLOWLIST") or "").split(",") if d.strip()}
    if permitidos and dest.lower() not in permitidos:
        return "Email: destino no autorizado en este servidor"
    if not check_rate(f"mail|{dest.lower()}", _max_por_hora(), 3600):
        return "Email: límite de avisos por hora alcanzado para este destino"
    if not host or not mail_from:
        return "Email: configura SMTP_HOST / SMTP_FROM en backend/.env"
    message = EmailMessage()
    message["Subject"] = f"AvizorChart {_limpio(payload.title, 150)}"
    message["From"] = mail_from
    message["To"] = dest
    message.set_content(f"{(payload.message or '')[:3000]}\n\nActivo: {_limpio(payload.ticker, 32)}\nCanal: AvizorChart")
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
