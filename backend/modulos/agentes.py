"""
Lógica de dictamen de cada personaje de la Mesa AvizorChart.
Cada función construye el briefing específico del especialista y lo envía
al motor IA con el system prompt de su personalidad (mesa_personas.py).
"""

import asyncio
import sys
import threading
from pathlib import Path

# ─── Path al raíz del backend ────────────────────────────────────────────────
_BACKEND = Path(__file__).resolve().parents[1]
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))

from ai_router import ask_ai
from modulos.mesa_personas import (
    MESA_SLOTS,
    MESA_SLOT_PERSONA,
    persona_capacidades,
    persona_meta,
    persona_system,
    persona_tono,
)

# Estado por hilo: cada despacho se ejecuta en su propio hilo del threadpool, así que con
# peticiones simultáneas ya no se mezcla qué proveedor/modelo respondió a cada una.
_MESA_LOOP_TLS = threading.local()


def _last_ia() -> dict:
    return getattr(_MESA_LOOP_TLS, "last_ia", None) or {}


def _mesa_event_loop() -> asyncio.AbstractEventLoop:
    loop = getattr(_MESA_LOOP_TLS, "loop", None)
    if loop is None or loop.is_closed():
        loop = asyncio.new_event_loop()
        _MESA_LOOP_TLS.loop = loop
    asyncio.set_event_loop(loop)
    return loop


def _row(agent_id: str) -> dict[str, str]:
    meta = persona_meta(agent_id)
    return {"nombre": meta["nombre"], "rol": meta["rol"]}


AGENTES: dict[str, dict[str, str]] = {
    kid: _row(kid)
    for kid in ("david", "marcus", "elena", "richard", "sarah", "viktor", "adrian", "arthur")
}
AGENTES["diana"]   = _row("arthur")
AGENTES["william"] = {"nombre": "Prof. William Hartley", "rol": "Profesor / Academia"}
AGENTES["maya"]    = {"nombre": "Maya Santos",           "rol": "Atención al Cliente"}
AGENTES["jake"]    = {"nombre": "Jake Morrison",         "rol": "Comentarista / Trading League"}


# ─── Helper IA con loop seguro ───────────────────────────────────────────────

def _llamar(prompt: str, agente: str = "agente", system: str | None = None) -> str:
    if system is None:
        system = persona_system(agente)

    try:
        loop = _mesa_event_loop()
        r = loop.run_until_complete(
            ask_ai(prompt, agente=agente, usuario="mesa_despacho", system=system)
        )
        _MESA_LOOP_TLS.last_ia = {
            "provider":   r.get("provider"),
            "model":      r.get("model"),
            "persona_id": agente,
        }
        if r.get("error") == "stack_exhausted":
            return (
                "⚠️ El analista no pudo cerrar el informe ahora. "
                "Mantén la nota de la sala o vuelve a pedir el despacho en unos instantes."
            )
        return r.get("response") or (
            "⚠️ Nota incompleta: el especialista no pudo terminar el informe. "
            "Prueba de nuevo desde «Pedir informe actualizado»."
        )
    except Exception as exc:
        _MESA_LOOP_TLS.last_ia = {"provider": None, "model": None, "persona_id": agente}
        return (
            "⚠️ El despacho quedó a medias. "
            f"Reintenta en breve ({str(exc)[:80]})."
        )


# ─── Despacho central ────────────────────────────────────────────────────────

def ejecutar_despacho(
    slot: str,
    ticker: str,
    datos: dict,
    resumen_equipo: dict | None = None,
) -> dict:
    """Un despacho = un personaje + análisis en su campo (IA con system persona)."""
    key = slot.strip().lower()
    if key not in MESA_SLOTS:
        raise ValueError(f"Despacho desconocido: {slot!r}")

    runners = {
        "david":  lambda: dictamen_david(ticker, datos),
        "marcus": lambda: dictamen_marcus(ticker, datos),
        "elena":  lambda: dictamen_elena(ticker, datos),
        "arthur": lambda: dictamen_arthur(ticker, datos),
        "sarah":  lambda: dictamen_sarah(ticker, datos),
        "viktor": lambda: dictamen_viktor(ticker, datos),
        "adrian": lambda: dictamen_adrian(ticker, datos),
        "diana":  lambda: dictamen_diana(
            ticker, datos,
            resumen_equipo
            or {
                "david": "N/D",
                "marcus": "N/D",
                "elena": "N/D",
                "arthur": "N/D",
                "sarah": "N/D",
                "viktor": "N/D",
                "adrian": "N/D",
            },
        ),
    }

    _MESA_LOOP_TLS.last_ia = {}
    dictamen   = runners[key]()
    persona_id = MESA_SLOT_PERSONA[key]
    meta       = persona_meta(persona_id)

    return {
        "slot":        key,
        "ticker":      ticker,
        "persona_id":  persona_id,
        "nombre":      meta["nombre"],
        "rol":         meta["rol"],
        "personalidad": persona_tono(persona_id),
        "capacidades": persona_capacidades(persona_id),
        "dictamen":    dictamen,
        "ia_provider": _last_ia().get("provider"),
        "ia_model":    _last_ia().get("model"),
    }


# ─── Dictámenes individuales ─────────────────────────────────────────────────

def _pie(scope: str) -> str:
    return (
        f"\n\nDesarrolla exclusivamente tu ámbito: {scope}. "
        "Respuesta breve y profesional (máx. 5 frases) y termina con «Consejo de deliberación: …»."
    )


def dictamen_david(ticker: str, d: dict) -> str:
    """David Chen — Ojeador / Head Scout."""
    prompt = f"""Briefing scout para {ticker}:
Precio actual: ${d.get('precio')}
Setup detectado: {d.get('tipo_setup', 'N/D')} | Estado visual: {d.get('estado_visual', 'N/D')}
Nivel clave (soporte): ${d.get('nivel_clave', 'N/D')} | Distancia: {d.get('distancia_pct', 'N/D')}% | {d.get('distancia_atr', 'N/D')} ATR
Patrón técnico: {d.get('patron', 'N/D')}
Score cuantitativo de cribado: {d.get('score', 'N/D')}/100
Cambio 20 velas: {d.get('cambio_pct_20', 'N/D')}%
Sector: {d.get('sector', 'N/D')}

¿Frente a alternativas del mismo sector, priorizamos este ticker en la mesa o lo dejamos fuera?{_pie('comparación sectorial y scouting, sin gráfico fino ni macro')}"""
    return _llamar(prompt, "david")


def dictamen_marcus(ticker: str, d: dict) -> str:
    """Marcus Vance — Analista Técnico."""
    prompt = f"""Briefing técnico completo para {ticker}:
Precio: ${d.get('precio')} | ATR(14): ${d.get('atr', 'N/D')}
RSI(14): {d.get('rsi', 'N/D')} | EMA19: {d.get('cruce_ema', 'N/D')} | EMA50: {d.get('cruce_ema50', 'N/D')}
Supertrend: {d.get('cruce_supertrend', 'N/D')} | MACD histograma: {d.get('cruce_macd', 'N/D')}
Volumen relativo (vs media 20v): {d.get('vol_relativo', 'N/D')}x
Patrón chartista: {d.get('patron', 'N/D')} | Fiabilidad: {d.get('fiabilidad', 'N/D')}
Soporte: ${d.get('soporte', 'N/D')} | Resistencia: ${d.get('resistencia', 'N/D')}
Cambio 20 velas: {d.get('cambio_pct_20', 'N/D')}%

Lectura táctica del gráfico y siguiente zona probable.{_pie('patrones, S/R, indicadores, volumen y price action; sin fundamentales')}"""
    return _llamar(prompt, "marcus")


def dictamen_elena(ticker: str, d: dict) -> str:
    """Elena Rostova — Analista Fundamental."""
    prompt = f"""Briefing fundamental para {ticker}:
Sector: {d.get('sector', 'N/D')} | Industria: {d.get('industria', 'N/D')}
PER trailing: {d.get('per', 'N/D')} | PER forward: {d.get('per_fwd', 'N/D')}
ROE: {d.get('roe', 'N/D')}% | Margen neto: {d.get('margen_neto', 'N/D')}%
Deuda/Equity: {d.get('deuda', 'N/D')} | Crecimiento ventas: {d.get('crec_ventas', 'N/D')}%
Precio actual: ${d.get('precio', 'N/D')}

¿La empresa aguanta una tesis operativa por salud financiera y valoración?{_pie('fundamentales y calidad del negocio; sin técnico ni noticias')}"""
    return _llamar(prompt, "elena")


def dictamen_arthur(ticker: str, d: dict) -> str:
    """Richard Holt — Macro y Eventos (slot API: arthur)."""
    prompt = f"""Briefing macro y de eventos para {ticker}:
Sector: {d.get('sector', 'N/D')} | País: {d.get('pais', 'N/D')} | Beta: {d.get('beta', 'N/D')}
Próximos earnings: {d.get('earnings_date', 'N/D')} | Ex-dividendo: {d.get('dividend_date', 'N/D')}
Score técnico del activo: {d.get('score', 'N/D')}/100
Acción sugerida por el screener: {d.get('accion', 'N/D')}
Cambio 20 velas: {d.get('cambio_pct_20', 'N/D')}%

Qué eventos o noticias (pasados, actuales o próximos) mueven más este activo.{_pie('calendario, earnings y catalizadores; sin dibujo de velas')}"""
    return _llamar(prompt, "richard")


def dictamen_sarah(ticker: str, d: dict) -> str:
    """Sarah Jenkins — Sentimiento de Mercado."""
    prompt = f"""Briefing de sentimiento y flujos para {ticker}:
Posicionamiento institucional: {d.get('held_institutions', 'N/D')}
Posicionamiento insiders: {d.get('held_insiders', 'N/D')}
Short float: {d.get('short_pct_float', 'N/D')} | Short ratio (días cobertura): {d.get('short_ratio', 'N/D')}
Consenso analistas: {d.get('recommendation_mean', 'N/D')}
Sesgo técnico actual del precio: {d.get('cruce_ema', 'N/D')}
RSI(14): {d.get('rsi', 'N/D')} (sobrecompra >70, sobreventa <30)

¿El sentimiento y el flujo de dinero respaldan o contradicen el movimiento del precio?{_pie('analistas, insiders, objetivos, shorts e institucionales; sin PER ni S/R')}"""
    return _llamar(prompt, "sarah")


def dictamen_viktor(ticker: str, d: dict) -> str:
    """Viktor Krum — Gestor de Riesgo."""
    accion = d.get("accion", "BUY")
    # Perfil del trader (si está disponible)
    trader = d.get("trader_profile") or {}
    perfil_lines = []
    if trader.get("risk_pct"):
        perfil_lines.append(f"Riesgo máx. por trade del trader: {trader['risk_pct']}%")
    if trader.get("rr_min"):
        perfil_lines.append(f"R:R mínimo exigido por el trader: {trader['rr_min']}")
    if trader.get("max_positions"):
        perfil_lines.append(f"Máx. posiciones abiertas: {trader['max_positions']}")
    if trader.get("max_leverage"):
        perfil_lines.append(f"Apalancamiento máx.: {trader['max_leverage']}x")
    if trader.get("account_type") == "fondeada" and trader.get("funded_rules"):
        perfil_lines.append(f"Reglas del fondo: {trader['funded_rules']}")
    perfil_block = ""
    if perfil_lines:
        perfil_block = "\nPerfil del trader:\n" + "\n".join(f"  · {l}" for l in perfil_lines) + "\n"
    prompt = f"""Briefing de riesgo operativo para {ticker}:
Acción sugerida: {accion} | Modalidad de orden: {d.get('modalidad', 'limit')}
Precio actual: ${d.get('precio', 'N/D')}
Entrada propuesta: ${d.get('entrada', 'N/D')} | Stop-Loss: ${d.get('sl', 'N/D')}
TP1: ${d.get('tp1', 'N/D')} | TP2: ${d.get('tp2', 'N/D')}
Ratio Riesgo:Beneficio (R:B): {d.get('ratio_rb', 'N/D')}
Riesgo máx por operación: ${d.get('riesgo_max_dinero', 'N/D')} | Tamaño: {d.get('acciones', 1)} acción(es)
ATR(14): ${d.get('atr', 'N/D')} | Beta: {d.get('beta', 'N/D')}{perfil_block}
¿Compensa operar con entrada/SL/TP propuestos y qué riesgo máximo asumes?{_pie('riesgo operativo y métricas del plan; sin storytelling')}"""
    return _llamar(prompt, "viktor")


def dictamen_adrian(ticker: str, d: dict) -> str:
    """Adriana Vega — Jefa de Seguimiento."""
    prompt = f"""Estado de seguimiento para {ticker}:
Precio actual: ${d.get('precio', 'N/D')} | Nivel de entrada objetivo: ${d.get('nivel_entrada', 'N/D')}
Distancia a la entrada: {d.get('distancia_entrada_pct', '0')}%
Stop-Loss configurado: ${d.get('sl', 'N/D')} | TP1: ${d.get('tp1', 'N/D')}
Acción: {d.get('accion', 'N/D')}

Plan de seguimiento: interferencias, alertas, ampliación o salida en escenarios próximos.{_pie('presente y futuro operativo; no scouting ni veredicto final')}"""
    return _llamar(prompt, "adrian")


def dictamen_diana(ticker: str, d: dict, resumen_agentes: dict) -> str:
    """Arthur Pendelton — Director General (slot API: diana)."""
    accion = d.get("accion", "BUY")
    prompt = f"""Síntesis ejecutiva para {ticker}:
Acción técnica base: {accion} | Score cuantitativo: {d.get('score', 'N/D')}/100
Ratio R:B calculado: {d.get('ratio_rb', 'N/D')}
Precio actual: ${d.get('precio', 'N/D')} | Entrada: ${d.get('entrada', 'N/D')} | SL: ${d.get('sl', 'N/D')}

Notas del equipo (respeta cada área):
• Scout (David): {str(resumen_agentes.get('david', 'N/D'))[:280]}
• Técnico (Marcus): {str(resumen_agentes.get('marcus', 'N/D'))[:280]}
• Fundamental (Elena): {str(resumen_agentes.get('elena', 'N/D'))[:280]}
• Eventos (Richard): {str(resumen_agentes.get('arthur', 'N/D'))[:280]}
• Sentimiento (Sarah): {str(resumen_agentes.get('sarah', 'N/D'))[:280]}
• Riesgo (Viktor): {str(resumen_agentes.get('viktor', 'N/D'))[:280]}
• Seguimiento (Adriana): {str(resumen_agentes.get('adrian', 'N/D'))[:280]}

Integra tensiones y emite visto bueno a la operación (entrada/salida).{_pie('síntesis ejecutiva y veredicto APROBADA/RECHAZADA/CONDICIONADA')}"""
    return _llamar(prompt, "arthur")
