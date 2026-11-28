"""
Router Telegram — Avizor Chart
Endpoints para configurar el bot, enviar señales y probar la conexión.
Instalar: pip install python-telegram-bot httpx
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import httpx
import json
import os

router = APIRouter(prefix="/api/telegram", tags=["telegram"])

# ─── Almacenamiento de configuración ─────────────────────────────────────────
# En producción usa una base de datos o variables de entorno
CONFIG_FILE = os.path.join(os.path.dirname(__file__), "..", "data", "telegram_config.json")

def _load_config() -> dict:
    try:
        with open(CONFIG_FILE, "r") as f:
            return json.load(f)
    except Exception:
        return {"token": "", "chat_id": ""}

def _save_config(data: dict):
    os.makedirs(os.path.dirname(CONFIG_FILE), exist_ok=True)
    with open(CONFIG_FILE, "w") as f:
        json.dump(data, f)

# ─── Modelos ──────────────────────────────────────────────────────────────────
class TelegramConfig(BaseModel):
    token: str
    chat_id: str

class SignalPayload(BaseModel):
    action: str            # BUY | SELL | CLOSE
    symbol: str            # AAPL, EURUSD, BTC...
    price: float
    tp: Optional[float] = None
    sl: Optional[float] = None
    note: Optional[str] = None

class MessagePayload(BaseModel):
    text: str

# ─── Helper para enviar mensaje ───────────────────────────────────────────────
async def _send_message(token: str, chat_id: str, text: str) -> dict:
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.post(url, json=payload)
        data = resp.json()
        if not data.get("ok"):
            raise HTTPException(status_code=400, detail=data.get("description", "Error Telegram"))
        return data

# ─── Endpoints ────────────────────────────────────────────────────────────────
@router.get("/config")
async def get_config():
    """Devuelve la configuración actual (token ofuscado)."""
    cfg = _load_config()
    token = cfg.get("token", "")
    return {
        "token": token[:8] + "..." + token[-4:] if len(token) > 12 else ("" if not token else token),
        "chat_id": cfg.get("chat_id", ""),
        "configured": bool(token and cfg.get("chat_id")),
    }

@router.post("/config")
async def save_config(body: TelegramConfig):
    """Guarda token y chat_id del bot."""
    _save_config({"token": body.token, "chat_id": body.chat_id})
    return {"ok": True, "message": "Configuración guardada"}

@router.post("/test")
async def test_connection():
    """Envía un mensaje de prueba para verificar la conexión."""
    cfg = _load_config()
    if not cfg.get("token") or not cfg.get("chat_id"):
        raise HTTPException(status_code=400, detail="Bot no configurado. Guarda token y chat_id primero.")

    text = (
        "✅ <b>Avizor Chart — Bot conectado</b>\n\n"
        "El bot está configurado correctamente y listo para enviar señales."
    )
    result = await _send_message(cfg["token"], cfg["chat_id"], text)
    return {"ok": True, "message_id": result["result"]["message_id"]}

@router.post("/signal")
async def send_signal(body: SignalPayload):
    """Envía una señal de trading formateada al canal de Telegram."""
    cfg = _load_config()
    if not cfg.get("token") or not cfg.get("chat_id"):
        raise HTTPException(status_code=400, detail="Bot no configurado.")

    emoji = "🟢" if body.action.upper() == "BUY" else ("🔴" if body.action.upper() == "SELL" else "⚪")
    lines = [
        f"{emoji} <b>{body.action.upper()} {body.symbol}</b>",
        f"💰 Precio: <b>${body.price:,.4f}</b>",
    ]
    if body.tp:
        lines.append(f"🎯 TP: <b>${body.tp:,.4f}</b>")
    if body.sl:
        lines.append(f"🛡️ SL: <b>${body.sl:,.4f}</b>")
    if body.note:
        lines.append(f"📝 {body.note}")
    lines.append("\n<i>— Avizor Chart</i>")

    text = "\n".join(lines)
    result = await _send_message(cfg["token"], cfg["chat_id"], text)
    return {"ok": True, "message_id": result["result"]["message_id"]}

@router.post("/message")
async def send_custom_message(body: MessagePayload):
    """Envía un mensaje personalizado al canal."""
    cfg = _load_config()
    if not cfg.get("token") or not cfg.get("chat_id"):
        raise HTTPException(status_code=400, detail="Bot no configurado.")

    result = await _send_message(cfg["token"], cfg["chat_id"], body.text)
    return {"ok": True, "message_id": result["result"]["message_id"]}
