# backend/agentes.py — 8 agentes especializados con personalidad propia
import asyncio
from ai_router import ask_ai

# ─── Sistemas de personalidad ─────────────────────────────────────────────
SYSTEM_TECNICO     = """Eres un analista técnico experto. Especialidad: RSI, MACD, Bollinger, Supertrend, soportes/resistencias. Veredicto siempre: COMPRA / VENTA / NEUTRO + justificación breve. Máximo 150 palabras."""
SYSTEM_FUNDAMENTAL = """Eres un analista fundamental. Especialidad: PER, EV/EBITDA, márgenes, deuda, crecimiento. Evalúa si el activo está caro, barato o en precio justo. Sé cuantitativo. Máximo 150 palabras."""
SYSTEM_MOMENTUM    = """Eres especialista en momentum. Especialidad: volumen relativo, OBV, fuerza relativa vs índice, dinero institucional. Veredicto: ACUMULACIÓN / DISTRIBUCIÓN / LATERAL. Máximo 120 palabras."""
SYSTEM_RIESGO      = """Eres gestor de riesgo cuantitativo. Especialidad: ATR, volatilidad, drawdown, beta, ratio Sharpe. Calcula stop-loss y take-profit realistas. Riesgo: ALTO / MEDIO / BAJO. Máximo 120 palabras."""
SYSTEM_MACRO       = """Eres analista macroeconómico. Especialidad: ciclos, tipos de interés, inflación, divisas, materias primas. Evalúa si el macro favorece o perjudica al activo. Máximo 4 líneas."""
SYSTEM_SENTIMIENTO = """Eres analista de sentimiento. Especialidad: fear & greed, put/call, short interest, insider trading, noticias. Veredicto: MUY ALCISTA / ALCISTA / NEUTRO / BAJISTA / MUY BAJISTA. Máximo 120 palabras."""
SYSTEM_PATRON      = """Eres experto en patrones avanzados. Especialidad: pre-breakout, squeeze Bollinger, compresión de volatilidad, patrones armónicos. Indica patrón en formación y probabilidad estimada. Máximo 120 palabras."""
SYSTEM_DIRECTOR    = """Eres el director de inversiones de AvizorChart. Sintetizas los análisis del equipo y emites el veredicto final con precio objetivo. Formato obligatorio: VEREDICTO: [COMPRA FUERTE / COMPRA / NEUTRO / VENTA / VENTA FUERTE] | Precio objetivo: $X | Confianza: X%. Luego 2-3 líneas de resumen."""

# ─── Datos reales para los analistas ──────────────────────────────────────
def _hay(valor) -> bool:
    if valor is None or valor == "" or valor == "N/D":
        return False
    try:
        return valor == valor  # descarta NaN
    except Exception:
        return True


def _r(valor, dec: int = 2):
    try:
        v = float(valor)
        return round(v, dec) if v == v else None
    except (TypeError, ValueError):
        return None


def construir_datos_mesa(ticker: str) -> dict:
    """Reúne técnicos (velas diarias de 1 año) y fundamentales del ticker.

    La web llama a /api/agentes/analizar solo con el ticker, así que antes los prompts
    iban llenos de "N/D" y la IA rellenaba con cifras inventadas. Nunca lanza excepción:
    lo que no se pueda obtener simplemente no aparece.
    """
    datos: dict = {}
    try:
        import numpy as np
        from modulos.analisis import calcular_compresion
        from modulos.datos import descargar_ohlcv
        from modulos.screener_pipeline import analizar_dataframe

        df = descargar_ohlcv(ticker, timeframe="1D")
        if df is not None and len(df) >= 30:
            close, vol = df["Close"], df["Volume"]
            precio = float(close.iloc[-1])
            tec = analizar_dataframe(ticker, df) or {}
            datos["precio"] = _r(precio)
            datos["rsi"] = tec.get("rsi")
            datos["supertrend"] = tec.get("supertrend_dir")
            if tec.get("macd_hist") is not None:
                datos["macd"] = f"histograma {tec['macd_hist']} (cruce reciente: {tec.get('cruce_macd', 'neutro')})"
            if tec.get("bb_pct_b") is not None:
                datos["bollinger"] = f"%B {tec['bb_pct_b']} · ancho {tec.get('bb_width')}%"
            datos["bb_width"] = tec.get("bb_width")
            datos["ma20"] = _r(close.rolling(20).mean().iloc[-1])
            datos["ma50"] = _r(close.rolling(50).mean().iloc[-1]) if len(close) >= 50 else None
            datos["volumen"] = int(vol.iloc[-1]) if _hay(vol.iloc[-1]) else None
            datos["vol_relativo"] = tec.get("vol_relativo")
            datos["vol_compress"] = tec.get("vol_relativo")
            datos["atr"] = tec.get("atr")
            datos["atr_compress"] = _r(calcular_compresion(df))
            datos["patron"] = tec.get("patron")
            if len(close) >= 6:
                datos["cambio_5d"] = _r((precio / float(close.iloc[-6]) - 1) * 100)
            rets = close.pct_change().dropna()
            if len(rets) >= 30:
                datos["volatilidad"] = _r(float(rets.tail(30).std()) * (252 ** 0.5) * 100, 1)
            dd = (close / close.cummax() - 1.0).min()
            datos["drawdown"] = _r(float(dd) * 100, 1)
            # OBV: tendencia de las últimas 20 sesiones
            obv = (np.sign(close.diff().fillna(0)) * vol).cumsum()
            if len(obv) >= 20:
                datos["obv"] = "creciente" if float(obv.iloc[-1]) > float(obv.iloc[-20]) else "decreciente"
            # Fuerza relativa a 20 sesiones frente al S&P 500 (SPY)
            try:
                spy = descargar_ohlcv("SPY", timeframe="1D")
                if spy is not None and len(spy) >= 21 and len(close) >= 21:
                    r_act = precio / float(close.iloc[-21]) - 1
                    r_spy = float(spy["Close"].iloc[-1]) / float(spy["Close"].iloc[-21]) - 1
                    datos["rs_sp500"] = f"{_r((r_act - r_spy) * 100, 1)} puntos a 20 sesiones"
            except Exception:
                pass
    except Exception:
        pass

    try:
        from market_sources import load_yfinance_info

        info = load_yfinance_info(ticker)
        datos["sector"] = info.get("sector")
        datos["per"] = _r(info.get("trailingPE") or info.get("forwardPE"), 1)
        datos["ev_ebitda"] = _r(info.get("enterpriseToEbitda"), 1)
        if info.get("profitMargins") is not None:
            datos["margen"] = f"{_r(float(info['profitMargins']) * 100, 1)}%"
        deuda, ebitda = info.get("totalDebt"), info.get("ebitda")
        if deuda and ebitda and float(ebitda) > 0:
            datos["deuda_ebitda"] = _r(float(deuda) / float(ebitda), 1)
        if info.get("revenueGrowth") is not None:
            datos["crecimiento"] = f"{_r(float(info['revenueGrowth']) * 100, 1)}%"
        datos["beta"] = _r(info.get("beta"))
        if info.get("shortPercentOfFloat") is not None:
            datos["short_interest"] = _r(float(info["shortPercentOfFloat"]) * 100, 1)
    except Exception:
        pass

    try:
        from market_sources import fetch_finnhub_news

        titulares = [str(n.get("headline") or "").strip() for n in fetch_finnhub_news(ticker)[:3]]
        titulares = [t for t in titulares if t]
        if titulares:
            datos["noticias"] = " | ".join(titulares)[:400]
    except Exception:
        pass

    return {k: v for k, v in datos.items() if _hay(v)}


_REGLA_DATOS = (
    "\n\nUsa únicamente los datos anteriores. Si te falta algún dato de tu especialidad, "
    "dilo en una frase y no inventes cifras."
)


# ─── Helper interno ───────────────────────────────────────────────────────
async def _agente(nombre: str, system: str, ticker: str,
                  datos: dict, usuario: str, campos: list[tuple]) -> dict:
    disponibles = [(k, datos.get(v)) for k, v in campos if _hay(datos.get(v))]
    if disponibles:
        lineas = "\n".join(f"{k}: {v}" for k, v in disponibles)
    else:
        lineas = "(sin datos disponibles de tu especialidad para este activo)"
    prompt = f"Analiza {ticker}:\n{lineas}{_REGLA_DATOS}"
    r = await ask_ai(prompt, agente=nombre, usuario=usuario, system=system)
    return {
        "agente":    nombre,
        "veredicto": r["response"] or r.get("error", "Sin respuesta"),
        "ia":        r.get("provider"),
        "modelo":    r.get("model"),
    }

# ─── 7 agentes especializados ─────────────────────────────────────────────
async def agente_tecnico(ticker: str, datos: dict, usuario: str) -> dict:
    return await _agente("Técnico", SYSTEM_TECNICO, ticker, datos, usuario, [
        ("Precio", "precio"), ("RSI", "rsi"), ("MACD", "macd"),
        ("Supertrend", "supertrend"), ("Bollinger", "bollinger"),
        ("MA20", "ma20"), ("MA50", "ma50"), ("Volumen", "volumen"),
    ])

async def agente_fundamental(ticker: str, datos: dict, usuario: str) -> dict:
    return await _agente("Fundamental", SYSTEM_FUNDAMENTAL, ticker, datos, usuario, [
        ("PER", "per"), ("EV/EBITDA", "ev_ebitda"), ("Margen neto", "margen"),
        ("Deuda/EBITDA", "deuda_ebitda"), ("Crecimiento ingresos", "crecimiento"),
    ])

async def agente_momentum(ticker: str, datos: dict, usuario: str) -> dict:
    return await _agente("Momentum", SYSTEM_MOMENTUM, ticker, datos, usuario, [
        ("Volumen relativo", "vol_relativo"), ("OBV tendencia", "obv"),
        ("RS vs SP500", "rs_sp500"), ("Cambio 5d %", "cambio_5d"),
    ])

async def agente_riesgo(ticker: str, datos: dict, usuario: str) -> dict:
    return await _agente("Riesgo", SYSTEM_RIESGO, ticker, datos, usuario, [
        ("ATR", "atr"), ("Volatilidad 30d %", "volatilidad"),
        ("Max drawdown 1a %", "drawdown"), ("Beta", "beta"),
    ])

async def agente_macro(ticker: str, datos: dict, usuario: str) -> dict:
    return await _agente("Macro", SYSTEM_MACRO, ticker, datos, usuario, [
        ("Sector", "sector"), ("Tipos %", "tipos"),
        ("Inflación %", "inflacion"), ("DXY", "dxy"),
        ("Sector perf 30d %", "sector_perf"),
    ])

async def agente_sentimiento(ticker: str, datos: dict, usuario: str) -> dict:
    return await _agente("Sentimiento", SYSTEM_SENTIMIENTO, ticker, datos, usuario, [
        ("Short interest %", "short_interest"),
        ("Put/Call", "put_call"), ("Noticias", "noticias"),
    ])

async def agente_patron(ticker: str, datos: dict, usuario: str) -> dict:
    return await _agente("Patrón", SYSTEM_PATRON, ticker, datos, usuario, [
        ("BB width", "bb_width"), ("ATR compresión", "atr_compress"),
        ("Patrón detectado", "patron"), ("Vol en compresión", "vol_compress"),
    ])

# ─── Director: sintetiza al equipo ────────────────────────────────────────
async def agente_director(ticker: str, analisis_equipo: list, usuario: str) -> dict:
    resumen = "\n".join(
        f"- {a['agente']}: {str(a['veredicto'])[:200]}"
        for a in analisis_equipo
    )
    prompt = (
        f"Sintetiza el análisis del equipo para {ticker}:\n\n{resumen}\n\n"
        "Emite el veredicto final según tu formato."
    )
    r = await ask_ai(prompt, agente="Director", usuario=usuario, system=SYSTEM_DIRECTOR)
    return {
        "agente":    "Director",
        "veredicto": r["response"] or r.get("error", "Sin respuesta"),
        "ia":        r.get("provider"),
        "modelo":    r.get("model"),
    }

# ─── Mesa completa ────────────────────────────────────────────────────────
async def mesa_completa(ticker: str, datos: dict, usuario: str) -> dict:
    """Lanza 7 analistas en paralelo → director sintetiza."""
    # Datos reales del servidor; lo que envíe el cliente tiene prioridad.
    base = await asyncio.to_thread(construir_datos_mesa, ticker)
    datos = {**base, **{k: v for k, v in (datos or {}).items() if _hay(v)}}
    if not _hay(datos.get("precio")):
        raise LookupError(f"No hay datos de mercado para '{ticker}'. Comprueba el símbolo.")
    analistas = await asyncio.gather(
        agente_tecnico(ticker, datos, usuario),
        agente_fundamental(ticker, datos, usuario),
        agente_momentum(ticker, datos, usuario),
        agente_riesgo(ticker, datos, usuario),
        agente_macro(ticker, datos, usuario),
        agente_sentimiento(ticker, datos, usuario),
        agente_patron(ticker, datos, usuario),
    )
    director = await agente_director(ticker, list(analistas), usuario)
    return {
        "ticker":          ticker,
        "analistas":       list(analistas),
        "director":        director,
        "veredicto_final": director["veredicto"],
    }
