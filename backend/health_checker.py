"""
health_checker.py — Monitor de salud para proveedores IA
Hace pings de prueba cada 5 minutos en background y mantiene
un mapa de health scores para que ai_router.py pueda skipear
proveedores degradados antes de intentarlos.
"""
import env_loader  # noqa: F401

import asyncio
import time
import httpx
import os
import json
from typing import Optional
from datetime import datetime, timezone

# ─── Estado global de salud ───────────────────────────────────────────────
_health: dict[str, dict] = {}
_last_full_check: float = 0.0
_CHECK_INTERVAL = 300  # segundos (5 min)
_PING_TIMEOUT   = 8    # segundos por proveedor

def _now_utc() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")

def _init_provider(name: str):
    if name not in _health:
        _health[name] = {
            "name": name,
            "ok": True,          # disponible según último ping
            "score": 100,        # 0-100, baja con fallos
            "latency_ms": None,
            "last_check": None,
            "last_ok": None,
            "consecutive_fails": 0,
            "total_checks": 0,
            "total_ok": 0,
        }

# ─── Endpoints de verificación por proveedor ──────────────────────────────
# Usamos el modelo más barato / endpoint de modelos disponibles
_PING_CFG: dict[str, dict] = {
    "groq": {
        "url": "https://api.groq.com/openai/v1/models",
        "headers_key": "GROQ_API_KEY",
        "method": "GET",
    },
    "gemini": {
        "url": "https://generativelanguage.googleapis.com/v1beta/models?key={key}",
        "headers_key": "GEMINI_API_KEY",
        "method": "GET",
        "key_in_url": True,
    },
    "cohere": {
        "url": "https://api.cohere.com/v1/models",
        "headers_key": "COHERE_API_KEY",
        "method": "GET",
    },
    "openrouter": {
        "url": "https://openrouter.ai/api/v1/models",
        "headers_key": "OPENROUTER_API_KEY",
        "method": "GET",
    },
    "openai_payg": {
        "url": "https://api.openai.com/v1/models",
        "headers_key": "OPENAI_API_KEY",
        "method": "GET",
    },
}

async def _ping_provider(name: str) -> dict:
    """Hace un ping al proveedor y retorna resultado."""
    cfg = _PING_CFG.get(name)
    if not cfg:
        return {"ok": False, "latency_ms": None, "error": "no_cfg"}

    api_key = os.getenv(cfg["headers_key"], "")
    if not api_key or api_key.startswith("YOUR_"):
        return {"ok": False, "latency_ms": None, "error": "no_key"}

    url = cfg["url"]
    if cfg.get("key_in_url"):
        url = url.replace("{key}", api_key)
        headers = {}
    else:
        headers = {"Authorization": f"Bearer {api_key}"}

    t0 = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=_PING_TIMEOUT) as client:
            resp = await client.get(url, headers=headers)
        latency_ms = int((time.perf_counter() - t0) * 1000)
        ok = resp.status_code < 500  # 2xx/4xx = API viva; 5xx = problema server
        return {"ok": ok, "latency_ms": latency_ms, "status": resp.status_code}
    except Exception as exc:
        latency_ms = int((time.perf_counter() - t0) * 1000)
        return {"ok": False, "latency_ms": latency_ms, "error": str(exc)[:80]}

def _update_score(name: str, ok: bool, latency_ms: Optional[int]):
    h = _health[name]
    h["total_checks"] += 1
    h["last_check"]    = _now_utc()
    h["latency_ms"]    = latency_ms

    if ok:
        h["ok"] = True
        h["consecutive_fails"] = 0
        h["total_ok"] += 1
        h["last_ok"] = _now_utc()
        # Score sube suavemente, baja con latencia alta
        bonus = 5 if (latency_ms or 9999) < 1500 else 2
        h["score"] = min(100, h["score"] + bonus)
    else:
        h["consecutive_fails"] += 1
        # Score cae según fallos consecutivos
        penalty = min(40, h["consecutive_fails"] * 15)
        h["score"] = max(0, h["score"] - penalty)
        if h["consecutive_fails"] >= 2:
            h["ok"] = False

async def run_health_checks():
    """Lanza pings a todos los proveedores en paralelo."""
    global _last_full_check
    for name in _PING_CFG:
        _init_provider(name)

    tasks = {name: _ping_provider(name) for name in _PING_CFG}
    results = await asyncio.gather(*tasks.values(), return_exceptions=True)

    for name, result in zip(tasks.keys(), results):
        if isinstance(result, Exception):
            _update_score(name, ok=False, latency_ms=None)
        else:
            _update_score(name, ok=result["ok"], latency_ms=result.get("latency_ms"))

    _last_full_check = time.time()

async def health_check_loop():
    """Loop infinito — llama desde main.py con asyncio.create_task()."""
    while True:
        try:
            await run_health_checks()
        except Exception as exc:
            print(f"[health_checker] Error en ciclo: {exc}")
        await asyncio.sleep(_CHECK_INTERVAL)

# ─── API pública ──────────────────────────────────────────────────────────

def get_health_status() -> dict[str, dict]:
    """Retorna el mapa de salud actual (snapshot inmutable para JSON)."""
    return {k: dict(v) for k, v in _health.items()}

def is_provider_ok(name: str) -> bool:
    """True si el proveedor parece operativo según el último check."""
    h = _health.get(name)
    if h is None:
        return True   # sin datos → intentar (ai_router decide)
    return h["ok"] and h["score"] > 10

def get_sorted_providers(names: list[str]) -> list[str]:
    """
    Reordena la lista de proveedores poniendo primero los más saludables.
    Los degradados (score < 30) van al final pero no se eliminan.
    """
    def sort_key(n: str):
        h = _health.get(n, {})
        # Score descendente; si sin datos, tratar como 50
        return -(h.get("score", 50))

    return sorted(names, key=sort_key)

def seconds_since_last_check() -> float:
    if _last_full_check == 0:
        return float("inf")
    return time.time() - _last_full_check

def get_summary_for_admin() -> dict:
    """Resumen compacto para el panel admin."""
    providers = []
    for name, h in _health.items():
        providers.append({
            "name": name,
            "ok": h["ok"],
            "score": h["score"],
            "latency_ms": h["latency_ms"],
            "last_check": h["last_check"],
            "last_ok": h["last_ok"],
            "consecutive_fails": h["consecutive_fails"],
            "uptime_pct": round(h["total_ok"] / h["total_checks"] * 100, 1) if h["total_checks"] else None,
        })
    return {
        "providers": providers,
        "last_full_check": _now_utc() if _last_full_check else None,
        "seconds_since_check": round(seconds_since_last_check()),
        "check_interval_s": _CHECK_INTERVAL,
    }
