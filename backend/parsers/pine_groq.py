"""Pine Script → estructura visual para lightweight-charts, vía Groq llama-3.3-70b."""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

BACKEND_ENV = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(BACKEND_ENV, override=True)

try:
    from groq import Groq
except ImportError:  # pragma: no cover
    Groq = None  # type: ignore

PINE_GROQ_PROMPT = """Eres el compilador Pine → lightweight-charts de AvizorChart.
Traduce el Pine Script de TradingView a una estructura visual JSON. No uses MQL5 ni ECharts.

Responde ÚNICAMENTE JSON válido, sin markdown, con esta forma:
{
  "name": "string",
  "generatedCode": "string TypeScript con overlay()/pane()/plot()",
  "plots": [
    {
      "title": "string",
      "method": "sma|ema|wma|hma|rsi|macd|atr|supertrend|bb_upper|bb_lower|raw|roc|stddev",
      "source": "close|open|high|low|hl2|hlc3|volume",
      "period": 14,
      "color": "#2962ff",
      "width": 1.4,
      "pane": "overlay|pane",
      "style": "line|hist",
      "steps": false
    }
  ],
  "zones": [{"name": "string", "y0": 0, "y1": 0, "color": "rgba(41,98,255,0.12)", "pane": "overlay"}],
  "levels": [{"name": "string", "price": 0, "color": "#848e9c", "steps": true}],
  "signals": [{"side": "buy|sell", "title": "BUY", "color": "#0ecb81"}],
  "notes": ["string"]
}

Reglas:
- Supertrend, Donchian, Keltner, pivotes y bandas: steps=true.
- Osciladores (RSI, MACD, ATR) van en pane="pane".
- Colores por defecto: acento #2962ff, alcista #0ecb81, bajista #f6465d.
- generatedCode debe ser TypeScript listo para copiar, con overlay()/pane() y los periodos reales.
- No inventes métodos que no estén en la lista. Si hay un cruce, añade signals.
"""


GROQ_MODELS = (
    "openai/gpt-oss-120b",
    "llama3-70b-8192",
    "llama-3.1-70b-versatile",
    "llama-3.1-8b-instant",
)


def _api_key() -> str:
    load_dotenv(BACKEND_ENV, override=True)
    return os.environ.get("GROQ_API_KEY", "").strip().strip('"').strip("'")


def _chat(system: str, user: str, *, temperature: float, max_tokens: int) -> str:
    api_key = _api_key()
    if not api_key:
        raise RuntimeError("GROQ_API_KEY no está definida en backend/.env.")
    if Groq is None:
        raise RuntimeError("Falta el paquete groq. Instálalo en el backend.")
    client = Groq(api_key=api_key)
    last_error = "Groq no respondió."
    for model in GROQ_MODELS:
        try:
            completion = client.chat.completions.create(
                model=model,
                temperature=temperature,
                max_tokens=max_tokens,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
            )
            return (completion.choices[0].message.content or "").strip()
        except Exception as exc:
            last_error = str(exc)
            lowered = last_error.lower()
            if any(token in lowered for token in ("model_not_found", "does not exist", "not have access", "404")):
                continue
            raise RuntimeError(last_error) from exc
    raise RuntimeError(last_error)


NICO_PROMPT = """Eres Nico Dávila, Técnico de Desarrollo de AvizorChart.

UNA sola respuesta. Cero teoría. Cero listas de alternativas. Cero EMA 21 de respaldo.

JSON válido, sin markdown:
{
  "headline": "listo",
  "reply": "una frase",
  "patchedSource": "Pine completo compilable",
  "apply": true
}

Reglas:
- patchedSource es el único entregable: indicator() + plot()/plotshape(), //@version=5 o 6.
- Conserva ta.pivotlow, ta.pivothigh, ta.highestbars, ta.lowestbars, ta.valuewhen, ta.barssince y el resto de ta.*. El motor oakscript las ejecuta; NO las sustituyas.
- NUNCA plot(direction). Supertrend = dos plot() con na y style_stepline.
- na, nunca 0. Colores lime/red.
"""


def nico_rewrite_pine(
    source: str = "",
    name: str = "",
    issues: list[str] | None = None,
    question: str = "",
) -> dict[str, Any]:
    issue_text = "\n".join(f"- {item}" for item in (issues or []) if str(item).strip()) or "(ninguno)"
    user = (
        f"Nombre sugerido: {name or 'Indicador Pine'}\n"
        f"Errores del motor oakscript:\n{issue_text}\n"
        f"Pregunta del usuario:\n{(question or '').strip() or '(ninguna, corrige el script)'}\n\n"
        f"Pine actual:\n{(source or '').strip()[:16000] or '(vacío)'}"
    )
    raw = _chat(NICO_PROMPT, user, temperature=0.15, max_tokens=3500)
    parsed = _parse_json(raw)
    if not parsed:
        raise RuntimeError("Groq respondió, pero el JSON de Nico no era válido.")
    pine = _strip_fence(str(parsed.get("patchedSource") or parsed.get("source") or ""))
    return {
        "headline": str(parsed.get("headline") or "Pine reescrito para oakscript"),
        "reply": str(parsed.get("reply") or "Te dejo el script limpio para el Builder."),
        "patchedSource": pine,
        "apply": bool(parsed.get("apply", True)) and bool(pine.strip()),
    }


def _strip_fence(text: str) -> str:
    block = re.search(r"```(?:pine|pinescript|javascript)?\s*([\s\S]+?)```", text, re.I)
    if block:
        return block.group(1).strip()
    return text.strip()


def compile_pine_with_groq(source: str, name: str = "") -> dict[str, Any]:
    user = (
        f"Nombre sugerido: {name or 'Indicador Pine'}\n\n"
        f"Pine Script:\n{source[:16000]}"
    )
    raw = _chat(PINE_GROQ_PROMPT, user, temperature=0.05, max_tokens=3500)
    parsed = _parse_json(raw)
    if not parsed:
        raise RuntimeError("Groq respondió, pero el JSON de Pine no era válido.")
    if name.strip():
        parsed["name"] = name.strip()
    parsed.setdefault("generatedCode", "")
    parsed.setdefault("plots", [])
    parsed.setdefault("zones", [])
    parsed.setdefault("levels", [])
    parsed.setdefault("signals", [])
    parsed.setdefault("notes", [])
    return parsed


def _parse_json(raw: str) -> dict[str, Any] | None:
    text = raw.strip()
    fenced = re.search(r"```(?:json)?\s*([\s\S]+?)```", text)
    if fenced:
        text = fenced.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start < 0 or end <= start:
        return None
    try:
        payload = json.loads(text[start : end + 1])
    except json.JSONDecodeError:
        return None
    return payload if isinstance(payload, dict) else None
