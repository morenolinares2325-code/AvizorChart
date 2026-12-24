"""
Vinculación del Telegram de cada usuario con su cuenta de AvizorChart.

Para qué
--------
Las alertas tienen que llegar a quien las creó, no a un chat común. Para eso
cada usuario vincula su propio chat con el bot:

  1. En su perfil pulsa "Vincular Telegram" y recibe un código de 6 caracteres
     válido 15 minutos.
  2. Le escribe ese código al bot (@AvizorChartAlertasBot).
  3. Un hilo en segundo plano lee los mensajes nuevos del bot, encuentra el
     código y guarda el chat_id en la cuenta de ese usuario.

Por qué sondeo y no webhook
---------------------------
Un webhook exige que Telegram pueda entrar a la web desde fuera, y ahora mismo
el sitio está detrás de una contraseña de acceso temporal que lo bloquearía.
El sondeo (getUpdates) funciona igual sin exponer nada, así que es lo que hay
que usar mientras esa contraseña siga puesta.

Solo debe existir un sondeador: dos procesos leyendo getUpdates a la vez se
roban los mensajes el uno al otro.
"""

from __future__ import annotations

import logging
import os
import secrets
import string
import threading
import time
import urllib.parse
import urllib.request
import json
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Request

from routers.auth import get_current_user
from routers.db_users import get_conn

logger = logging.getLogger("avizor.telegram_link")

router = APIRouter(prefix="/api/telegram-usuario", tags=["telegram-usuario"])

VALIDEZ_MINUTOS = 15
INTERVALO_SONDEO = 20  # segundos
_ALFABETO = string.ascii_uppercase + string.digits

_stop = threading.Event()
_hilo: threading.Thread | None = None
_ultimo_update_id = 0


def init_telegram_link_db() -> None:
    with get_conn() as conn:
        # Columna en users: el chat personal de Telegram de cada cuenta.
        try:
            conn.execute("ALTER TABLE users ADD COLUMN telegram_chat_id TEXT")
        except Exception:
            pass  # ya existe

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS telegram_link_codes (
                codigo     TEXT PRIMARY KEY,
                user_id    INTEGER NOT NULL,
                expira_at  TEXT NOT NULL,
                usado      INTEGER NOT NULL DEFAULT 0
            )
            """
        )


def _token() -> str:
    return (os.getenv("TELEGRAM_BOT_TOKEN") or "").strip()


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/estado")
def estado(request: Request):
    user = get_current_user(request)
    init_telegram_link_db()
    with get_conn() as conn:
        fila = conn.execute(
            "SELECT telegram_chat_id FROM users WHERE id=?", (user["id"],)
        ).fetchone()
    vinculado = bool(fila and fila["telegram_chat_id"])
    return {
        "vinculado": vinculado,
        "bot_disponible": bool(_token()),
    }


@router.post("/codigo")
def generar_codigo(request: Request):
    """Crea un código de un solo uso para vincular el Telegram del usuario."""
    user = get_current_user(request)
    init_telegram_link_db()
    if not _token():
        raise HTTPException(503, "El bot de Telegram no está configurado en el servidor")

    codigo = "".join(secrets.choice(_ALFABETO) for _ in range(6))
    expira = datetime.now(timezone.utc) + timedelta(minutes=VALIDEZ_MINUTOS)

    with get_conn() as conn:
        # Un código vivo por usuario: se limpian los anteriores.
        conn.execute("DELETE FROM telegram_link_codes WHERE user_id=? OR expira_at < ?",
                     (user["id"], datetime.now(timezone.utc).isoformat()))
        conn.execute(
            "INSERT INTO telegram_link_codes (codigo, user_id, expira_at) VALUES (?,?,?)",
            (codigo, user["id"], expira.isoformat()),
        )

    return {
        "codigo": codigo,
        "valido_minutos": VALIDEZ_MINUTOS,
        "instrucciones": "Abre el bot de AvizorChart en Telegram y envíale este código.",
    }


@router.delete("/vinculo")
def desvincular(request: Request):
    user = get_current_user(request)
    with get_conn() as conn:
        conn.execute("UPDATE users SET telegram_chat_id=NULL WHERE id=?", (user["id"],))
    return {"ok": True}


# ---------------------------------------------------------------------------
# Sondeo de mensajes entrantes
# ---------------------------------------------------------------------------

def _leer_updates(offset: int) -> list[dict]:
    token = _token()
    if not token:
        return []
    url = f"https://api.telegram.org/bot{token}/getUpdates?timeout=10&offset={offset}"
    try:
        with urllib.request.urlopen(url, timeout=25) as resp:
            datos = json.loads(resp.read().decode("utf-8"))
        return datos.get("result", []) if datos.get("ok") else []
    except Exception as exc:
        logger.debug("[telegram] getUpdates falló: %s", exc)
        return []


def _responder(chat_id: str, texto: str) -> None:
    token = _token()
    if not token:
        return
    try:
        datos = urllib.parse.urlencode({"chat_id": chat_id, "text": texto}).encode()
        req = urllib.request.Request(
            f"https://api.telegram.org/bot{token}/sendMessage", data=datos, method="POST"
        )
        urllib.request.urlopen(req, timeout=10).read()
    except Exception:
        pass


def _procesar_mensaje(chat_id: str, texto: str) -> None:
    """Si el texto es un código válido, vincula ese chat con la cuenta."""
    codigo = texto.strip().upper().replace("/START", "").strip()
    if len(codigo) != 6 or not all(c in _ALFABETO for c in codigo):
        return

    ahora = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        fila = conn.execute(
            "SELECT user_id, expira_at, usado FROM telegram_link_codes WHERE codigo=?",
            (codigo,),
        ).fetchone()

        if not fila:
            _responder(chat_id, "Ese código no es válido. Genera uno nuevo desde tu perfil en AvizorChart.")
            return
        if fila["usado"]:
            _responder(chat_id, "Ese código ya se ha usado. Genera uno nuevo desde tu perfil.")
            return
        if fila["expira_at"] < ahora:
            _responder(chat_id, "Ese código ha caducado. Genera uno nuevo desde tu perfil.")
            return

        conn.execute("UPDATE users SET telegram_chat_id=? WHERE id=?", (chat_id, fila["user_id"]))
        conn.execute("UPDATE telegram_link_codes SET usado=1 WHERE codigo=?", (codigo,))
        usuario = conn.execute("SELECT nombre FROM users WHERE id=?", (fila["user_id"],)).fetchone()

    nombre = (usuario["nombre"] if usuario else "") or ""
    _responder(
        chat_id,
        f"Listo{', ' + nombre if nombre else ''}. Tu Telegram ya está vinculado a AvizorChart: "
        f"a partir de ahora recibirás aquí las alertas que configures.",
    )
    logger.info("[telegram] Chat vinculado al usuario %s", fila["user_id"])


def _bucle() -> None:
    global _ultimo_update_id
    while not _stop.is_set():
        try:
            for update in _leer_updates(_ultimo_update_id + 1):
                _ultimo_update_id = max(_ultimo_update_id, int(update.get("update_id", 0)))
                mensaje = update.get("message") or update.get("edited_message") or {}
                chat = mensaje.get("chat") or {}
                chat_id = str(chat.get("id") or "")
                texto = mensaje.get("text") or ""
                if chat_id and texto:
                    _procesar_mensaje(chat_id, texto)
        except Exception as exc:
            logger.warning("[telegram] Fallo en el sondeo: %s", exc)
        _stop.wait(INTERVALO_SONDEO)


def iniciar_sondeo() -> None:
    global _hilo
    if _hilo and _hilo.is_alive():
        return
    if not _token():
        logger.info("[telegram] Sin TELEGRAM_BOT_TOKEN: no se activa la vinculación de usuarios")
        return
    init_telegram_link_db()
    _stop.clear()
    _hilo = threading.Thread(target=_bucle, name="telegram-link", daemon=True)
    _hilo.start()
    logger.info("[telegram] Sondeo de vinculación activo (cada %ds)", INTERVALO_SONDEO)


def detener_sondeo() -> None:
    _stop.set()
