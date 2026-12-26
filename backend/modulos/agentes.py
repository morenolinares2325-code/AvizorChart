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
    """David Chen — Ojeador / Head Scout (adaptado a tipo de activo)."""
    at = d.get("asset_type", "stock")
    tipo_label = {"stock": "acción", "etf": "ETF", "crypto": "criptoactivo",
                  "forex": "par de divisas", "commodity": "materia prima"}.get(at, "activo")
    comparativa_sector = {
        "crypto": "otros criptoactivos por capitalización y momentum (BTC, ETH, SOL, etc.)",
        "forex":  "otros pares de divisas principales (EUR, GBP, JPY, AUD vs USD)",
        "commodity": "otras materias primas correlacionadas (ej. oro vs plata, petróleo vs gas)",
    }.get(at, f"alternativas del sector {d.get('sector','N/D')}")

    prompt = f"""Briefing scout para {ticker} [{tipo_label.upper()}]:
Precio actual: ${d.get('precio')}
Setup detectado: {d.get('tipo_setup', 'N/D')} | Estado visual: {d.get('estado_visual', 'N/D')}
Nivel clave (soporte): ${d.get('nivel_clave', 'N/D')} | Distancia: {d.get('distancia_pct', 'N/D')}% | {d.get('distancia_atr', 'N/D')} ATR
Patrón técnico: {d.get('patron', 'N/D')}
Score cuantitativo de cribado: {d.get('score', 'N/D')}/100
Cambio 20 velas: {d.get('cambio_pct_20', 'N/D')}%
Market Cap / Capitalización: {d.get('market_cap', d.get('sector', 'N/D'))}

¿Frente a {comparativa_sector}, priorizamos {ticker} en la mesa o lo dejamos fuera?{_pie(f'comparación frente a {comparativa_sector} y scouting de oportunidad relativa; sin gráfico fino')}"""
    return _llamar(prompt, "david")


def dictamen_marcus(ticker: str, d: dict) -> str:
    """Marcus Vance — Analista Técnico."""
    prompt = f"""Briefing técnico completo para {ticker}:
Precio: ${d.get('precio')} | ATR(14): ${d.get('atr', 'N/D')}
RSI(14): {d.get('rsi', 'N/D')} | EMA19: {d.get('cruce_ema', 'N/D')} | EMA50: {d.get('cruce_ema50', 'N/D')}
Supertrend: {d.get('cruce_supertrend', 'N/D')} | MACD histograma: {d.get('cruce_macd', 'N/D')}
Volumen relativo (vs media 20v): {d.get('vol_relativo', 'N/D')}x
Patrón chartista: {d.get('patron', 'N/D')} | Fiabilidad: {d.get('fiabilidad', 'N/D')}
Cambio 20 velas: {d.get('cambio_pct_20', 'N/D')}%

ESTRUCTURA DEL ACTIVO (niveles donde el precio se ha girado de verdad, con el
número de veces que ha reaccionado en cada uno):
  Resistencias por encima: {d.get('niveles_resistencia', 'N/D')}
  Soportes por debajo:     {d.get('niveles_soporte', 'N/D')}
Situación del movimiento: {d.get('tipo_setup', 'N/D')} | Nivel en juego: ${d.get('nivel_clave', 'N/D')} ({d.get('distancia_atr', 'N/D')} ATR de distancia)

Lectura táctica del gráfico y siguiente zona probable. Razona SOBRE ESOS
NIVELES: di en cuál esperas reacción y por qué, no des zonas genéricas.{_pie('patrones, S/R, indicadores, volumen y price action; sin fundamentales')}"""
    return _llamar(prompt, "marcus")


def dictamen_elena(ticker: str, d: dict) -> str:
    """Elena Rostova — Analista Fundamental (adaptada a tipo de activo)."""
    at = d.get("asset_type", "stock")

    if at == "crypto":
        # Datos disponibles en yfinance para cripto
        _mc   = d.get("market_cap", "N/D")
        _sup  = d.get("circulating_supply", "N/D")
        _vol  = d.get("vol_24h", "N/D")
        market_cap = f"{_mc:,}" if isinstance(_mc, (int, float)) else str(_mc)
        supply     = f"{_sup:,}" if isinstance(_sup, (int, float)) else str(_sup)
        vol24      = f"{_vol:,}" if isinstance(_vol, (int, float)) else str(_vol)
        high52 = d.get("52w_high", "N/D")
        low52  = d.get("52w_low", "N/D")
        precio = d.get("precio", "N/D")
        cambio20 = d.get("cambio_pct_20", "N/D")
        nombre = d.get("long_name", ticker)
        prompt = f"""Briefing fundamental/on-chain para {ticker} ({nombre}) [CRIPTOACTIVO]:
Precio actual: ${precio} | Rango 52 semanas: ${low52} – ${high52}
Market Cap: ${market_cap} | Supply circulante: {supply} unidades | Vol. 24h: ${vol24}
Cambio último mes (20 velas): {cambio20}%
RSI(14): {d.get('rsi','N/D')} | Soporte: ${d.get('soporte','N/D')} | Resistencia: ${d.get('resistencia','N/D')}

NOTA: {ticker} es un criptoactivo. No hay PER ni ROE. Evalúa:
1. Capitalización y liquidez (¿es un activo con suficiente profundidad de mercado?)
2. Distancia al máximo/mínimo anual (¿está en zona de valor o sobreextendido?)
3. Momentum relativo (cambio 20 velas vs RSI actual: ¿hay divergencia?)
4. ¿Tiene utilidad o narrativa que justifique el precio actual?

¿El perfil de riesgo/retorno de {ticker} como activo especulativo merece una tesis operativa?{_pie('evaluación de riesgo cripto: capitalización, liquidez, momentum y distancia al rango anual')}"""

    elif at == "forex":
        nombre = d.get("long_name", ticker)
        base_ccy = ticker[:3] if len(ticker) >= 3 else ticker
        quote_ccy = ticker[3:6] if len(ticker) >= 6 else "USD"
        prompt = f"""Briefing de valoración relativa para el par de divisas {ticker} ({nombre}):
Precio actual (tipo de cambio): {d.get('precio','N/D')} {quote_ccy} por 1 {base_ccy}
Rango 52 semanas: {d.get('52w_low','N/D')} – {d.get('52w_high','N/D')}
Cambio 20 velas: {d.get('cambio_pct_20','N/D')}%
RSI(14): {d.get('rsi','N/D')} | Soporte: {d.get('soporte','N/D')} | Resistencia: {d.get('resistencia','N/D')}
Beta vs mercado: {d.get('beta','N/D')}

NOTA: {ticker} es un par de divisas. No hay estados financieros. Evalúa:
1. ¿El tipo de cambio está en extremo del rango anual o en zona central?
2. RSI y momentum relativo: ¿sobreextendido o con margen?
3. ¿Qué economía respalda la divisa base ({base_ccy}) y qué factores estructurales (tipos de interés, balanza comercial) suelen moverla?
4. ¿La liquidez (par mayor o menor) favorece o penaliza la operativa?

¿El par {ticker} tiene condiciones estructurales para mantener una tesis operativa?{_pie('valoración relativa del par: rango anual, momentum y factores estructurales de las divisas')}"""

    elif at == "commodity":
        nombre = d.get("long_name", ticker)
        prompt = f"""Briefing de valoración para la materia prima {ticker} ({nombre}):
Precio actual: ${d.get('precio','N/D')} | Rango 52 semanas: ${d.get('52w_low','N/D')} – ${d.get('52w_high','N/D')}
Cambio 20 velas: {d.get('cambio_pct_20','N/D')}%
RSI(14): {d.get('rsi','N/D')} | Soporte: ${d.get('soporte','N/D')} | Resistencia: ${d.get('resistencia','N/D')}
Beta vs mercado: {d.get('beta','N/D')}

NOTA: {ticker} es una materia prima. Evalúa:
1. ¿El precio está en zona alta o baja del rango anual? (relación precio/valor histórico)
2. Momentum: ¿RSI y cambio 20v indican sobrecompra o acumulación?
3. ¿Qué factores de oferta/demanda estructural mueven históricamente esta materia prima?
4. ¿La coyuntura macroeconómica actual (tipos, USD, riesgo global) favorece o perjudica al activo?

¿Las condiciones de valoración de {ticker} como materia prima justifican una tesis operativa?{_pie('valoración de materias primas: rango histórico, momentum y factores estructurales de oferta/demanda')}"""

    else:
        # Stock / ETF estándar
        prompt = f"""Briefing fundamental para {ticker}:
Sector: {d.get('sector', 'N/D')} | Industria: {d.get('industria', 'N/D')}
PER trailing: {d.get('per', 'N/D')} | PER forward: {d.get('per_fwd', 'N/D')}
ROE: {d.get('roe', 'N/D')}% | Margen neto: {d.get('margen_neto', 'N/D')}%
Deuda/Equity: {d.get('deuda', 'N/D')} | Crecimiento ventas: {d.get('crec_ventas', 'N/D')}%
Precio actual: ${d.get('precio', 'N/D')}

¿La empresa aguanta una tesis operativa por salud financiera y valoración?{_pie('fundamentales y calidad del negocio; sin técnico ni noticias')}"""

    return _llamar(prompt, "elena")


def dictamen_arthur(ticker: str, d: dict) -> str:
    """Richard Holt — Macro y Eventos (slot API: arthur), adaptado a tipo de activo."""
    at = d.get("asset_type", "stock")

    if at == "crypto":
        prompt = f"""Briefing macro para {ticker} [CRIPTOACTIVO]:
Precio: ${d.get('precio','N/D')} | Beta vs mercado: {d.get('beta','N/D')} | Score: {d.get('score','N/D')}/100
Cambio 20 velas: {d.get('cambio_pct_20','N/D')}% | RSI(14): {d.get('rsi','N/D')}
Market Cap: {d.get('market_cap','N/D')} | Rango 52 sem: ${d.get('52w_low','N/D')} – ${d.get('52w_high','N/D')}

NOTA: Las criptos NO tienen earnings ni dividendos. Los catalizadores macro son distintos:
1. Decisiones de tipos de la Fed y del BCE (risk-on/risk-off: Bitcoin como activo especulativo)
2. Regulación cripto: aprobaciones de ETFs, posiciones de SEC, regulación europea MiCA
3. Narrativas de ciclo: halving de Bitcoin, adopción institucional, DeFi, Layer-2
4. Correlación BTC-SPX (cuando sube el mercado tradicional, BTC suele acompañar)
5. Eventos propios del protocolo: upgrades, hackeos, delistings en exchanges

¿Qué factores macro o de mercado están catalizando el movimiento de {ticker} ahora?{_pie('catalizadores macro cripto: Fed, regulación, ciclo de adopción y correlaciones; sin earnings')}"""

    elif at == "forex":
        base_ccy = ticker[:3] if len(ticker) >= 3 else ticker
        quote_ccy = ticker[3:6] if len(ticker) >= 6 else "USD"
        prompt = f"""Briefing macro para el par {ticker} [FOREX]:
Tipo de cambio: {d.get('precio','N/D')} | Beta: {d.get('beta','N/D')} | Score: {d.get('score','N/D')}/100
Cambio 20 velas: {d.get('cambio_pct_20','N/D')}% | Rango 52 sem: {d.get('52w_low','N/D')} – {d.get('52w_high','N/D')}

NOTA: Las divisas NO tienen earnings ni dividendos. Los catalizadores macro son:
1. Diferencial de tipos de interés entre bancos centrales ({base_ccy} vs {quote_ccy})
2. Decisiones y forward guidance de los bancos centrales (BCE, Fed, BoE, BoJ…)
3. Datos macro: IPC, empleo, PIB, balanza comercial de cada país
4. Eventos geopolíticos que afecten al apetito por el riesgo
5. Posicionamiento en el rango anual: ¿cerca de máximos/mínimos históricos?

¿Qué catalizadores macro mueven el diferencial {base_ccy}/{quote_ccy} en este momento?{_pie('catalizadores macro forex: bancos centrales, diferenciales de tipos y datos macro; sin earnings')}"""

    elif at == "commodity":
        nombre = d.get("long_name", ticker)
        prompt = f"""Briefing macro para la materia prima {ticker} ({nombre}):
Precio: ${d.get('precio','N/D')} | Beta: {d.get('beta','N/D')} | Score: {d.get('score','N/D')}/100
Cambio 20 velas: {d.get('cambio_pct_20','N/D')}% | Rango 52 sem: ${d.get('52w_low','N/D')} – ${d.get('52w_high','N/D')}

NOTA: Las materias primas NO tienen earnings ni dividendos. Los catalizadores son:
1. Oferta y demanda global: producción, inventarios, decisiones OPEP (petróleo)
2. Dólar americano: correlación inversa con materias primas (especialmente el oro)
3. Inflación y tipos reales: el oro como activo refugio anti-inflación
4. Geopolítica: conflictos que afecten cadenas de suministro o zonas de producción
5. Ciclo económico global: recesión vs expansión afectan la demanda de materias primas

¿Qué factores macro o geopolíticos están moviendo el precio de {ticker} actualmente?{_pie('catalizadores macro de materias primas: oferta/demanda, USD, geopolítica y ciclo económico')}"""

    else:
        # Stock estándar
        prompt = f"""Briefing macro y de eventos para {ticker}:
Sector: {d.get('sector', 'N/D')} | País: {d.get('pais', 'N/D')} | Beta: {d.get('beta', 'N/D')}
Próximos earnings: {d.get('earnings_date', 'N/D')} | Ex-dividendo: {d.get('dividend_date', 'N/D')}
Score técnico del activo: {d.get('score', 'N/D')}/100
Acción sugerida por el screener: {d.get('accion', 'N/D')}
Cambio 20 velas: {d.get('cambio_pct_20', 'N/D')}%

Qué eventos o noticias (pasados, actuales o próximos) mueven más este activo.{_pie('calendario, earnings y catalizadores; sin dibujo de velas')}"""

    return _llamar(prompt, "richard")


def dictamen_sarah(ticker: str, d: dict) -> str:
    """Sarah Jenkins — Sentimiento de Mercado (adaptada a tipo de activo)."""
    at = d.get("asset_type", "stock")

    if at in ("crypto", "forex", "commodity"):
        tipo_label = {"crypto": "criptoactivo", "forex": "par de divisas", "commodity": "materia prima"}[at]
        # Para estos activos no hay insiders/analistas tradicionales
        prompt = f"""Briefing de sentimiento para {ticker} [{tipo_label.upper()}]:
RSI(14): {d.get('rsi','N/D')} | Cambio 20 velas: {d.get('cambio_pct_20','N/D')}%
Sesgo técnico (EMA): {d.get('cruce_ema','N/D')} | MACD: {d.get('cruce_macd','N/D')}
Volumen relativo: {d.get('vol_relativo','N/D')}x vs media 20 velas
Rango 52 semanas: ${d.get('52w_low','N/D')} – ${d.get('52w_high','N/D')}
Precio actual: ${d.get('precio','N/D')} | Market Cap: {d.get('market_cap','N/D')}

NOTA: Para {ticker} no hay datos de insiders ni consenso de analistas bursátiles.
Evalúa el sentimiento desde:
1. RSI + volumen relativo: ¿hay interés creciente o distribución?
2. Distancia al rango anual: ¿el mercado está en modo euforia, acumulación o miedo?
3. Momentum de precio (cambio 20v + EMA + MACD): ¿el flujo de dinero acompaña o diverge?
4. Para cripto: el contexto de riesgo global (risk-on/risk-off) afecta directamente.

¿El sentimiento del mercado hacia {ticker} respalda o contradice el movimiento del precio?{_pie('sentimiento vía momentum, volumen y posición en rango anual; sin insiders ni PER')}"""
    else:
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
    operable = d.get("operable")
    if operable is False:
        # Cuando la estructura no da un punto de entrada, no hay plan que juzgar.
        # Antes esto no podía pasar (la entrada era siempre el precio de ese
        # instante), así que Viktor siempre valoraba "algo" aunque no lo hubiera.
        return _llamar(
            f"""Briefing de riesgo para {ticker}: NO HAY OPERACIÓN QUE EVALUAR.
El análisis estructural no encuentra un punto de entrada razonable ahora mismo.
Motivo: {d.get('motivo_entrada') or 'sin punto de entrada válido'}
Precio actual: ${d.get('precio_actual') or d.get('precio', 'N/D')}
Resistencias por encima: {d.get('niveles_resistencia', 'N/D')}
Soportes por debajo:     {d.get('niveles_soporte', 'N/D')}

Explica en dos frases por qué NO se opera ahora y qué tendría que pasar en el
precio para que sí mereciera la pena. No propongas entradas.{_pie('riesgo operativo; sin storytelling')}""",
            "viktor")

    plan_block = ""
    if d.get("motivo_entrada"):
        plan_block = f"\nPor qué la entrada está ahí: {d['motivo_entrada']}"
    if d.get("aviso_plan"):
        plan_block += f"\nAviso sobre el plan: {d['aviso_plan']}"

    prompt = f"""Briefing de riesgo operativo para {ticker}:
Acción sugerida: {accion} | Modalidad de orden: {d.get('modalidad', 'limit')}
Precio actual: ${d.get('precio_actual') or d.get('precio', 'N/D')}
Entrada propuesta: ${d.get('entrada', 'N/D')} | Stop-Loss: ${d.get('sl', 'N/D')}
TP1: ${d.get('tp1', 'N/D')} | TP2: ${d.get('tp2', 'N/D')}
Ratio Riesgo:Beneficio (R:B): {d.get('ratio_rb', 'N/D')} | Riesgo: {d.get('riesgo_atr', 'N/D')} ATR
Precio que invalida la idea: ${d.get('invalidacion', 'N/D')}
Riesgo máx por operación: ${d.get('riesgo_max_dinero', 'N/D')} | Tamaño: {d.get('acciones', 1)} acción(es)
ATR(14): ${d.get('atr', 'N/D')} | Beta: {d.get('beta', 'N/D')}{plan_block}

ESTRUCTURA (niveles reales, con veces que el precio ha reaccionado en cada uno):
  Resistencias por encima: {d.get('niveles_resistencia', 'N/D')}
  Soportes por debajo:     {d.get('niveles_soporte', 'N/D')}{perfil_block}

La entrada NO es el precio de mercado: está puesta sobre un nivel concreto.
Evalúa si ese punto tiene sentido, si el stop está detrás de estructura que de
verdad invalide la idea, y si el recorrido hasta TP1 es limpio o hay un nivel
intermedio que lo frene antes.{_pie('riesgo operativo y métricas del plan; sin storytelling')}"""
    return _llamar(prompt, "viktor")


def dictamen_gestion_posicion(ticker: str, d: dict) -> str:
    """
    Viktor Krum — gestión de una posición YA ABIERTA.

    Los demás dictámenes deciden si entrar. Este decide qué hacer con lo que
    ya está en mercado: mantener, cerrar o mover el stop. Antes esta parte no
    existía: el bot cerraba mecánicamente al detectar una señal inversa y el
    stop no se tocaba nunca desde el servidor.

    Se le exige una última línea en formato fijo para poder automatizarlo sin
    interpretar texto libre. La decisión se valida después en bot_auto.py
    contra reglas duras (nunca alejar el stop), así que un error de la IA no
    puede empeorar el riesgo de la posición.
    """
    direccion = d.get("direccion", "BUY")
    prompt = f"""Gestión de una posición ABIERTA en {ticker} (no es una entrada nueva):

Dirección: {direccion} | Abierta desde: {d.get('abierta_desde', 'N/D')}
Precio de entrada: ${d.get('entrada', 'N/D')} | Precio actual: ${d.get('precio', 'N/D')}
Stop-Loss actual: ${d.get('sl', 'N/D')} | Take-Profit actual: ${d.get('tp', 'N/D')}
Resultado latente: {d.get('resultado_r', 'N/D')} R ({d.get('resultado_dinero', 'N/D')})
ATR(14): ${d.get('atr', 'N/D')}

Lectura técnica de ahora mismo:
Señal actual del sistema: {d.get('accion_actual', 'N/D')} | Puntuación: {d.get('score', 'N/D')}
Supertrend: {d.get('supertrend', 'N/D')} | RSI: {d.get('rsi', 'N/D')} | ADX: {d.get('adx', 'N/D')}
Soporte más cercano: ${d.get('soporte', 'N/D')} | Resistencia más cercana: ${d.get('resistencia', 'N/D')}

Decide qué hacer con esta posición. Criterios:
  · Si la tesis que la abrió sigue intacta y no hay beneficio suficiente, mantener.
  · Si la tesis se ha roto (giro de estructura, pérdida de nivel clave), cerrar.
  · Si acumula beneficio, proteger: llevar el stop a punto de entrada o
    arrastrarlo por detrás del último nivel válido.
  · Nunca propongas alejar el stop ni ampliar el riesgo: solo puede moverse a
    favor de la posición.

Termina OBLIGATORIAMENTE con una última línea con este formato exacto, sin nada después:
DECISION: MANTENER
o bien
DECISION: CERRAR
o bien
DECISION: MOVER_SL <precio>{_pie('gestión de la posición abierta; sin storytelling')}"""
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
    # Si no hay punto de entrada, no hay nada que aprobar. Se dice explícito para
    # que el director no pueda dar un visto bueno a una operación inexistente.
    sin_entrada = (d.get("operable") is False) or d.get("entrada") in (None, "N/D")
    bloque_plan = (
        f"""NO HAY ENTRADA: el análisis estructural no sitúa un punto de entrada ahora.
Motivo: {d.get('motivo_entrada') or 'sin punto de entrada válido'}
El veredicto DEBE ser RECHAZADA: no se aprueba una operación sin punto de entrada."""
        if sin_entrada else
        f"""Precio actual: ${d.get('precio_actual') or d.get('precio', 'N/D')} | Entrada ({d.get('modalidad', 'N/D')}): ${d.get('entrada', 'N/D')} | SL: ${d.get('sl', 'N/D')} | TP1: ${d.get('tp1', 'N/D')}
Riesgo: {d.get('riesgo_atr', 'N/D')} ATR | Invalida la idea: ${d.get('invalidacion', 'N/D')}
Por qué ahí: {d.get('motivo_entrada', 'N/D')}
Resistencias: {d.get('niveles_resistencia', 'N/D')}
Soportes: {d.get('niveles_soporte', 'N/D')}"""
    )

    prompt = f"""Síntesis ejecutiva para {ticker}:
Acción técnica base: {accion} | Score cuantitativo: {d.get('score', 'N/D')}/100
Ratio R:B calculado: {d.get('ratio_rb', 'N/D')}
{bloque_plan}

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
