"""Atención al cliente — Maya Santos (chat + expedientes)."""
from __future__ import annotations

import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from modulos.support_persona import (
    ESCALATION_KEYWORDS,
    JAILBREAK_PATTERNS,
    JAILBREAK_RESPONSE,
    MAYA_SYSTEM,
)
from security import rate_limit
from support_tickets import create_ticket, init_support_db, list_tickets

router = APIRouter(prefix="/api/soporte", tags=["soporte"])


# ── Modelos ────────────────────────────────────────────────────────────────────

class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., max_length=4000)


class SupportChatBody(BaseModel):
    session_id: str = Field(..., min_length=8, max_length=64)
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatTurn] = Field(default_factory=list, max_length=40)
    usuario: str = Field(default="visitante", max_length=120)


# ── Helpers ────────────────────────────────────────────────────────────────────

def _build_prompt(body: SupportChatBody) -> str:
    lines = ["Conversación de soporte AvizorChart:"]
    for turn in body.history[-12:]:
        who = "Usuario" if turn.role == "user" else "Maya"
        lines.append(f"{who}: {turn.content}")
    lines.append(f"Usuario: {body.message}")
    lines.append("Responde como Maya (solo temas de plataforma):")
    return "\n".join(lines)


def _strip_expediente_tag(text: str) -> tuple[str, bool]:
    if "[EXPEDIENTE]" not in text:
        return text.strip(), False
    clean = text.replace("[EXPEDIENTE]", "").strip()
    return clean, True


def _user_wants_escalation(message: str) -> bool:
    low = message.lower()
    return any(k in low for k in ESCALATION_KEYWORDS)


def _is_jailbreak_attempt(message: str) -> bool:
    """Detecta intentos de manipular o saltarse el rol de la IA."""
    low = message.lower()
    return any(pattern in low for pattern in JAILBREAK_PATTERNS)


def _guess_categoria(message: str) -> str:
    low = message.lower()
    if any(x in low for x in ("pago", "factura", "cobro", "suscri", "plan", "reembolso")):
        return "pagos_suscripcion"
    if any(x in low for x in ("caída", "caida", "error", "500", "offline", "lento", "bug")):
        return "averia_plataforma"
    if any(x in low for x in ("cuenta", "login", "acceso", "contraseña", "password")):
        return "acceso_cuenta"
    if any(x in low for x in ("mt5", "broker", "conex")):
        return "conexion_broker"
    return "consulta_general"


def _get_optional_user(request: Request) -> dict | None:
    """Devuelve el usuario si tiene sesión válida, o None si no está autenticado."""
    try:
        from routers.auth import _get_token, _decode_token
        from routers.db_users import get_user_by_id
        token = _get_token(request)
        uid = _decode_token(token)
        return get_user_by_id(uid)
    except Exception:
        return None


# ── Endpoints ──────────────────────────────────────────────────────────────────

@router.post("/chat", dependencies=[Depends(rate_limit("soporte_chat", 30, 300))])
async def soporte_chat(body: SupportChatBody, request: Request):
    init_support_db()

    # ── 1. Verificar autenticación ──────────────────────────────────────────
    current_user = _get_optional_user(request)
    if current_user is None:
        raise HTTPException(
            status_code=401,
            detail="Debes iniciar sesión para usar el chat de soporte.",
        )

    # Sobrescribir usuario con el nombre real del token (no confiar en el body)
    usuario_real = current_user.get("email", body.usuario)[:64]

    # ── 2. Filtro anti-jailbreak antes de llegar a la IA ───────────────────
    if _is_jailbreak_attempt(body.message):
        return {
            "reply": JAILBREAK_RESPONSE,
            "escalated": False,
            "ticket_id": None,
            "ia_provider": "filter",
            "ia_model": "local",
        }

    # ── 3. Llamada a la IA ─────────────────────────────────────────────────
    from ai_router import ask_ai

    prompt = _build_prompt(body)
    try:
        result = await ask_ai(
            prompt,
            agente="maya_soporte",
            usuario=usuario_real,
            system=MAYA_SYSTEM,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Soporte temporalmente no disponible: {exc}",
        ) from exc

    raw = (result.get("response") or "").strip()
    if not raw:
        raw = (
            "Ahora mismo no puedo conectar con el asistente. "
            "Revisa que el backend esté en marcha o inténtalo en unos segundos."
        )

    reply, ai_escalate = _strip_expediente_tag(raw)
    user_escalate = _user_wants_escalation(body.message)
    escalated = ai_escalate or user_escalate

    # ── 4. Crear expediente si se escala ───────────────────────────────────
    ticket_id = None
    if escalated:
        historial = [*body.history, ChatTurn(role="user", content=body.message)]
        historial.append(ChatTurn(role="assistant", content=reply))
        conversacion = [t.model_dump() for t in historial]
        categoria = _guess_categoria(body.message)
        severidad = "alta" if ai_escalate or any(
            x in body.message.lower()
            for x in ("fraude", "cobro indebido", "hacke", "urgente")
        ) else "media"
        resumen = re.sub(r"\s+", " ", body.message)[:500]
        ticket_id = create_ticket(
            session_id=body.session_id,
            usuario=usuario_real,
            categoria=categoria,
            severidad=severidad,
            resumen=resumen,
            conversacion=conversacion,
        )
        if "[EXPEDIENTE]" not in reply and ticket_id:
            reply = (
                f"{reply}\n\nHe abierto el expediente **{ticket_id}**. "
                "El equipo lo revisará y te daremos solución por este mismo canal o por email."
            )

        # Avisar por Telegram al admin para no tener que vigilar el panel.
        try:
            from api.alerts import _send_telegram, NotifyIn
            _send_telegram(NotifyIn(
                title=f"🎫 Ticket de soporte ({severidad}): {ticket_id}",
                message=f"Usuario: {usuario_real}\nCategoría: {categoria}\nResumen: {resumen}",
                ticker="SOPORTE",
                side="buy",
                telegram=True,
            ))
        except Exception:
            pass  # un fallo al avisar nunca debe romper la respuesta al usuario

    return {
        "reply": reply,
        "escalated": escalated,
        "ticket_id": ticket_id,
        "ia_provider": result.get("provider"),
        "ia_model": result.get("model"),
    }


@router.get("/tickets")
def soporte_tickets_admin(request: Request, limit: int = 40, estado: str | None = None):
    """Listado de expedientes (solo admin local / token)."""
    from api.admin import _require_admin

    _require_admin(request)
    return {"tickets": list_tickets(limit=min(limit, 200), estado=estado)}
