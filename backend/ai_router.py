# backend/ai_router.py
import env_loader  # noqa: F401

import os, time, asyncio, logging
from datetime import datetime, date
from collections import defaultdict
from ai_tracker import log_call, init_db
from cost_guard import can_use_paid, calcular_coste
import httpx

logger = logging.getLogger(__name__)
init_db()

# ─── Árbol de proveedores ─────────────────────────────────────────────────
PROVIDER_TREE = [
    {
        "name": "groq", "api_key_env": "GROQ_API_KEY", "paid": False,
        "models": [
            {"id": "openai/gpt-oss-20b",  "rpm": 30, "daily": 14400},
            {"id": "openai/gpt-oss-120b", "rpm": 10, "daily": 1000},
            {"id": "qwen/qwen3.8-27b",    "rpm": 20, "daily": 5000},
        ]
    },
    {
        "name": "gemini", "api_key_env": "GEMINI_API_KEY", "paid": False,
        "models": [
            # Cascada: modelos rápidos primero; 3.8 suele devolver 503 por saturación
            {"id": "gemini-3.1-flash-lite", "rpm": 15, "daily": 1500},
            {"id": "gemini-3.5-flash-lite", "rpm": 15, "daily": 1500},
            {"id": "gemini-3.6-flash",      "rpm": 15, "daily": 1500},
            {"id": "gemini-3.8-flash",      "rpm": 15, "daily": 1500},
        ]
    },
    {
        "name": "cohere", "api_key_env": "COHERE_API_KEY", "paid": False,
        "models": [
            {"id": "command-r7b-12-2024",    "rpm": 20, "daily": 1000},
            {"id": "command-r-plus-08-2024", "rpm": 20, "daily": 1000},
        ]
    },
    {
        "name": "openrouter", "api_key_env": "OPENROUTER_API_KEY", "paid": False,
        "models": [
            {"id": "meta-llama/llama-3.2-3b-instruct", "rpm": 30, "daily": 5000},
        ]
    },
    {
        "name": "openai_payg", "api_key_env": "OPENAI_API_KEY", "paid": True,
        "models": [
            {"id": "gpt-4o-mini", "rpm": 500, "daily": 99999},
        ]
    },
]

# ─── Estado en memoria ────────────────────────────────────────────────────
_state: dict = defaultdict(lambda: {
    "calls_today": 0, "calls_this_minute": 0,
    "last_reset_day": None, "last_reset_min": None, "exhausted": False,
    "cooldown_until": 0.0, "strikes_429": 0,
})

# Pausa tras un 429 por minuto: 60 s, y se duplica si se repite (máx. 15 min).
_COOLDOWN_BASE_S = 60
_COOLDOWN_MAX_S = 900
_MARCAS_LIMITE_DIARIO = ("per day", "perday", "per_day", "daily", "(rpd)", "(tpd)", "requests per day", "tokens per day")


def _penalizar_429(key: str, err: str) -> None:
    """Un 429 de cuota diaria agota el modelo hasta mañana; uno por minuto solo lo pausa un rato."""
    _check_reset(key)
    s = _state[key]
    low = err.lower()
    if any(m in low for m in _MARCAS_LIMITE_DIARIO):
        s["exhausted"] = True
        return
    s["strikes_429"] = min(s["strikes_429"] + 1, 5)
    pausa = min(_COOLDOWN_BASE_S * (2 ** (s["strikes_429"] - 1)), _COOLDOWN_MAX_S)
    s["cooldown_until"] = time.time() + pausa


def _providers_por_salud() -> list[dict]:
    """Mismo orden de siempre, pero los proveedores que el health checker da por caídos
    se dejan para el final (no se descartan: si todo lo demás falla, se intentan)."""
    try:
        from health_checker import is_provider_ok
    except Exception:
        return list(PROVIDER_TREE)
    sanos = [p for p in PROVIDER_TREE if is_provider_ok(p["name"])]
    caidos = [p for p in PROVIDER_TREE if not is_provider_ok(p["name"])]
    return sanos + caidos

def _check_reset(key: str):
    s = _state[key]
    today    = date.today()
    this_min = datetime.now().strftime("%Y-%m-%d-%H-%M")
    if s["last_reset_day"] != today:
        s["calls_today"] = 0; s["last_reset_day"] = today; s["exhausted"] = False
        s["cooldown_until"] = 0.0; s["strikes_429"] = 0
    if s["last_reset_min"] != this_min:
        s["calls_this_minute"] = 0; s["last_reset_min"] = this_min

def _is_available(key: str, model: dict) -> bool:
    _check_reset(key)
    s = _state[key]
    if s["exhausted"]:                           return False
    if time.time() < s["cooldown_until"]:        return False
    if s["calls_today"]       >= model["daily"]: return False
    if s["calls_this_minute"] >= model["rpm"]:   return False
    return True

def _register(key: str):
    _state[key]["strikes_429"]        = 0
    _state[key]["calls_today"]       += 1
    _state[key]["calls_this_minute"] += 1

# ─── Callers ──────────────────────────────────────────────────────────────

async def _call_groq(api_key: str, model_id: str, prompt: str) -> dict:
    from groq import AsyncGroq
    r = await AsyncGroq(api_key=api_key).chat.completions.create(
        model=model_id,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=1000,
    )
    return {
        "text":       r.choices[0].message.content,
        "tokens_in":  r.usage.prompt_tokens,
        "tokens_out": r.usage.completion_tokens,
    }

_GEMINI_CALL_TIMEOUT_S = 26.0


async def _call_gemini(api_key: str, model_id: str, prompt: str) -> dict:
    # SDK google-genai — compatible con claves formato AQ.xxx (Google AI Studio 2025)
    from google import genai

    client = genai.Client(api_key=api_key)

    def _generate():
        return client.models.generate_content(model=model_id, contents=prompt)

    try:
        resp = await asyncio.wait_for(asyncio.to_thread(_generate), timeout=_GEMINI_CALL_TIMEOUT_S)
    except asyncio.TimeoutError as exc:
        raise TimeoutError(f"Gemini {model_id}: sin respuesta en {_GEMINI_CALL_TIMEOUT_S:.0f}s") from exc
    text = resp.text or ""
    try:
        ti = resp.usage_metadata.prompt_token_count     or 0
        to = resp.usage_metadata.candidates_token_count or 0
    except Exception:
        ti, to = len(prompt) // 4, len(text) // 4
    return {"text": text, "tokens_in": int(ti), "tokens_out": int(to)}

async def _call_cohere(api_key: str, model_id: str, prompt: str) -> dict:
    async with httpx.AsyncClient() as c:
        r = await c.post(
            "https://api.cohere.com/v2/chat",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model":    model_id,
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=45,
        )
        r.raise_for_status()
        data = r.json()
    msg = data.get("message") or {}
    content = msg.get("content") or []
    text = content[0].get("text", "") if content else ""
    tokens = (data.get("usage") or {}).get("tokens") or {}
    return {
        "text":       text,
        "tokens_in":  int(tokens.get("input_tokens", len(prompt) // 4)),
        "tokens_out": int(tokens.get("output_tokens", len(text) // 4)),
    }

async def _call_openrouter(api_key: str, model_id: str, prompt: str) -> dict:
    async with httpx.AsyncClient() as c:
        r = await c.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type":  "application/json",
                "HTTP-Referer":  "http://localhost:3000",
                "X-Title":       "AvizorChart",
            },
            json={
                "model":      model_id,
                "messages":   [{"role": "user", "content": prompt}],
                "max_tokens": 256,
            },
            timeout=60,
        )
        r.raise_for_status()
        data = r.json()
    u = data.get("usage") or {}
    choices = data.get("choices") or []
    text = choices[0].get("message", {}).get("content", "") if choices else ""
    return {
        "text":       text,
        "tokens_in":  int(u.get("prompt_tokens", len(prompt) // 4)),
        "tokens_out": int(u.get("completion_tokens", len(text) // 4)),
    }

async def _call_openai(api_key: str, model_id: str, prompt: str) -> dict:
    async with httpx.AsyncClient() as c:
        r = await c.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}"},
            json={
                "model":      model_id,
                "messages":   [{"role": "user", "content": prompt}],
                "max_tokens": 1000,
            },
            timeout=30,
        )
        r.raise_for_status()
        d = r.json()
        u = d.get("usage", {})
        return {
            "text":       d["choices"][0]["message"]["content"],
            "tokens_in":  u.get("prompt_tokens",     0),
            "tokens_out": u.get("completion_tokens", 0),
        }

_CALLERS = {
    "groq":        _call_groq,
    "gemini":      _call_gemini,
    "cohere":      _call_cohere,
    "openrouter":  _call_openrouter,
    "openai_payg": _call_openai,
}

# ─── Función principal ────────────────────────────────────────────────────
async def ask_ai(prompt: str, agente: str = "agente",
                 usuario: str = "anonimo", system: str | None = None) -> dict:
    full_prompt      = f"{system}\n\n{prompt}" if system else prompt
    primer_proveedor = None

    for provider in _providers_por_salud():
        api_key = os.getenv(provider["api_key_env"])
        if not api_key:
            continue
        if provider["paid"]:
            ok, _ = can_use_paid(usuario)
            if not ok:
                continue

        for model in provider["models"]:
            key = f"{provider['name']}:{model['id']}"
            if not _is_available(key, model):
                continue
            if primer_proveedor is None:
                primer_proveedor = provider["name"]

            t0 = time.time()
            try:
                result   = await _CALLERS[provider["name"]](api_key, model["id"], full_prompt)
                duracion = int((time.time() - t0) * 1000)
                coste    = (
                    calcular_coste(model["id"], result["tokens_in"], result["tokens_out"])
                    if provider["paid"] else 0.0
                )
                _register(key)
                log_call(
                    usuario, agente,
                    primer_proveedor or provider["name"],
                    provider["name"], model["id"],
                    result["tokens_in"], result["tokens_out"],
                    duracion, provider["paid"], coste, True,
                )
                logger.info("ask_ai OK %s/%s  %dms", provider["name"], model["id"], duracion)
                return {
                    "response":   result["text"],
                    "provider":   provider["name"],
                    "model":      model["id"],
                    "paid":       provider["paid"],
                    "tokens_in":  result["tokens_in"],
                    "tokens_out": result["tokens_out"],
                    "error":      None,
                }

            except Exception as exc:
                err = str(exc)
                low = err.lower()
                log_call(
                    usuario, agente,
                    primer_proveedor or provider["name"],
                    provider["name"], model["id"],
                    0, 0, int((time.time() - t0) * 1000),
                    provider["paid"], 0.0, False, err,
                )
                logger.warning("ask_ai FAIL %s/%s: %s", provider["name"], model["id"], err[:120])
                if "429" in err:
                    _penalizar_429(key, err)
                    continue
                # Saturación / modelo inexistente / lento → siguiente modelo del mismo proveedor
                if any(x in low for x in (
                    "503", "unavailable", "high demand", "not found", "404",
                    "timeout", "readtimeout",
                )):
                    continue
                if "connect" in low:
                    break
                continue

    return {
        "response": None, "provider": None, "model": None,
        "paid": False, "tokens_in": 0, "tokens_out": 0,
        "error": "stack_exhausted",
    }

# ─── Estado público ───────────────────────────────────────────────────────
def get_providers_status() -> list[dict]:
    from env_loader import ensure_env_loaded
    ensure_env_loaded()
    result = []
    for p in PROVIDER_TREE:
        for m in p["models"]:
            key = f"{p['name']}:{m['id']}"
            _check_reset(key)
            s = _state[key]
            result.append({
                "proveedor":     p["name"],
                "modelo":        m["id"],
                "paid":          p["paid"],
                "calls_hoy":     s["calls_today"],
                "limite_diario": m["daily"],
                "porcentaje":    round(s["calls_today"] / m["daily"] * 100, 1),
                "disponible":    not s["exhausted"] and time.time() >= s["cooldown_until"],
                "en_pausa_s":    max(0, int(s["cooldown_until"] - time.time())),
                "clave_ok":      bool(os.getenv(p["api_key_env"])),
            })
    return result
