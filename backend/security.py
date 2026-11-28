"""Seguridad compartida del backend: IP real del cliente, guarda de admin y límite de peticiones.

- client_host(): solo se fía de X-Forwarded-For cuando la conexión llega desde un proxy
  de confianza (loopback o TRUSTED_PROXIES) y entonces usa la última IP de la cadena,
  que es la que añadió ese proxy. Un cliente externo ya no puede hacerse pasar por local.
- require_admin(): acceso local o cabecera X-Admin-Token == ADMIN_TOKEN.
  Con ADMIN_LOCAL_BYPASS=0 el token es obligatorio siempre.
- rate_limit(): ventana deslizante en memoria por IP (por proceso).
"""
from __future__ import annotations

import os
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request


def _env_list(name: str) -> set[str]:
    return {p.strip() for p in (os.getenv(name) or "").split(",") if p.strip()}


def _is_loopback(host: str) -> bool:
    h = (host or "").strip().lower()
    return h in ("::1", "localhost") or h.startswith("127.") or h.startswith("::ffff:127.")


def client_host(request: Request) -> str:
    peer = (request.client.host if request.client else "") or ""
    if _is_loopback(peer) or peer in _env_list("TRUSTED_PROXIES"):
        forwarded = request.headers.get("x-forwarded-for") or ""
        partes = [p.strip() for p in forwarded.split(",") if p.strip()]
        if partes:
            return partes[-1]
    return peer


def require_admin(request: Request) -> None:
    token_ok = False
    admin_token = (os.getenv("ADMIN_TOKEN") or "").strip()
    if admin_token:
        token_ok = request.headers.get("X-Admin-Token", "") == admin_token
    local_bypass = (os.getenv("ADMIN_LOCAL_BYPASS", "1").strip() != "0")
    is_local = local_bypass and _is_loopback(client_host(request))
    if not (is_local or token_ok):
        raise HTTPException(status_code=403, detail="Acceso denegado")


# ─── Límite de peticiones ─────────────────────────────────────────────────────
_lock = threading.Lock()
_hits: dict[str, deque] = defaultdict(deque)


def check_rate(clave: str, max_calls: int, per_seconds: int) -> bool:
    """True si la llamada cabe en la ventana (y la registra)."""
    now = time.monotonic()
    with _lock:
        q = _hits[clave]
        while q and now - q[0] > per_seconds:
            q.popleft()
        if len(q) >= max_calls:
            return False
        q.append(now)
        if len(_hits) > 20000:  # limpieza defensiva
            for k in [k for k, v in _hits.items() if not v]:
                _hits.pop(k, None)
        return True


def rate_limit(nombre: str, max_calls: int, per_seconds: int):
    """Dependencia FastAPI: máx. `max_calls` por IP cada `per_seconds` segundos.

    Se puede ajustar por entorno: RATE_<NOMBRE>="llamadas/segundos" (0 = sin límite).
    """
    def _dep(request: Request) -> None:
        calls, secs = max_calls, per_seconds
        raw = (os.getenv(f"RATE_{nombre.upper()}") or "").strip()
        if raw:
            try:
                a, _, b = raw.partition("/")
                calls, secs = int(a), int(b or per_seconds)
            except ValueError:
                pass
        if calls <= 0:
            return
        if not check_rate(f"{nombre}|{client_host(request)}", calls, secs):
            raise HTTPException(
                status_code=429,
                detail="Demasiadas peticiones seguidas. Espera un momento y vuelve a intentarlo.",
                headers={"Retry-After": str(secs)},
            )
    return _dep
