# backend/agentes.py — 8 agentes especializados con personalidad propia
import asyncio
from ai_router import ask_ai

# ─── Sistemas de personalidad ─────────────────────────────────────────────
SYSTEM_TECNICO     = """Eres un analista técnico experto. Especialidad: RSI, MACD, Bollinger, Supertrend, soportes/resistencias.
Veredicto: COMPRA / VENTA / NEUTRO + justificación breve.
REGLA ESTRICTA DE ENTRADA: El campo "Zona entrada sugerida" ya viene calculado por el sistema con la lógica siguiente — úsalo como referencia, no lo ignores ni lo sustituyas por el precio actual. Comenta si esa zona es técnicamente válida según los indicadores. Si el precio ya superó esa zona sin retroceder, di "precio extendido, esperar pullback". Máximo 150 palabras."""
SYSTEM_FUNDAMENTAL = """Eres un analista fundamental. Especialidad: PER, EV/EBITDA, márgenes, deuda, crecimiento. Evalúa si el activo está caro, barato o en precio justo. Sé cuantitativo. Máximo 150 palabras."""
SYSTEM_MOMENTUM    = """Eres especialista en momentum. Especialidad: volumen relativo, OBV, fuerza relativa vs índice, dinero institucional. Veredicto: ACUMULACIÓN / DISTRIBUCIÓN / LATERAL. Máximo 120 palabras."""
SYSTEM_RIESGO      = """Eres gestor de riesgo cuantitativo. Especialidad: ATR, volatilidad, drawdown, beta, ratio Sharpe.
REGLA ESTRICTA: Usa la "Zona entrada sugerida" que el sistema ya calculó. Calcula SL = entrada - 1.5×ATR (long) o entrada + 1.5×ATR (short). Calcula TP = entrada + 3×ATR (long) o entrada - 3×ATR (short), ajustado a la resistencia/soporte más próximo. NUNCA pongas como entrada el precio actual sin justificación. Si la zona de entrada es "ESPERAR", di Riesgo: NO OPERAR ahora.
Formato: Entrada: $X | SL: $Y | TP: $Z | R/R: W:1 | Riesgo: ALTO/MEDIO/BAJO. Máximo 120 palabras."""
SYSTEM_MACRO       = """Eres analista macroeconómico. Especialidad: ciclos, tipos de interés, inflación, divisas, materias primas. Evalúa si el macro favorece o perjudica al activo. Máximo 4 líneas."""
SYSTEM_SENTIMIENTO = """Eres analista de sentimiento. Especialidad: fear & greed, put/call, short interest, insider trading, noticias. Veredicto: MUY ALCISTA / ALCISTA / NEUTRO / BAJISTA / MUY BAJISTA. Máximo 120 palabras."""
SYSTEM_PATRON      = """Eres experto en patrones avanzados. Especialidad: pre-breakout, squeeze Bollinger, compresión de volatilidad, patrones armónicos. Indica patrón en formación y probabilidad estimada. Máximo 120 palabras."""
SYSTEM_DIRECTOR    = """Eres el director de inversiones de AvizorChart. Sintetizas los análisis del equipo.
Formato obligatorio:
VEREDICTO: [COMPRA FUERTE / COMPRA / NEUTRO / VENTA / VENTA FUERTE] | Precio objetivo: $X | Confianza: X%
Zona entrada: [la zona calculada por el sistema o "Esperar pullback/confirmación"]
SL sugerido: $X | TP sugerido: $X
Resumen: 2 líneas máximo.
REGLA: La zona de entrada viene del análisis técnico (soporte, media, retroceso), NUNCA es "precio actual" a secas. Si no hay setup técnico claro di "Sin setup, esperar". Máximo 100 palabras."""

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


def calcular_zona_entrada(datos: dict) -> str:
    """Determina la zona de entrada técnicamente idónea combinando:
    precio, volumen relativo, patrón detectado e indicadores (RSI, MACD, Supertrend, Bollinger).
    Devuelve una cadena descriptiva lista para pasar a la IA como dato objetivo.
    """
    precio      = datos.get("precio")
    soporte     = datos.get("soporte")
    resistencia = datos.get("resistencia")
    ma20        = datos.get("ma20")
    ma50        = datos.get("ma50")
    atr         = datos.get("atr")
    rsi         = datos.get("rsi")
    supertrend  = datos.get("supertrend")
    evento      = str(datos.get("evento_tecnico") or "")
    vol_rel     = datos.get("vol_relativo")       # ratio vs media (ej: 1.8 = 80% más)
    patron      = str(datos.get("patron") or "")
    macd_raw    = str(datos.get("macd") or "")
    bollinger   = str(datos.get("bollinger") or "")
    obv         = str(datos.get("obv") or "")

    if not precio:
        return "ESPERAR (sin datos suficientes)"

    # ── Señales alcistas y bajistas acumuladas ──────────────────────────
    puntos_alcistas = 0
    puntos_bajistas = 0
    contexto = []

    # 1. VOLUMEN: confirma o niega el movimiento
    vol_alto = False
    if vol_rel:
        try:
            vr = float(vol_rel)
            if vr >= 1.5:
                vol_alto = True
                puntos_alcistas += 1
                contexto.append(f"vol×{round(vr,1)}")
            elif vr <= 0.6:
                puntos_bajistas += 1
                contexto.append("vol bajo (sin convicción)")
        except (TypeError, ValueError):
            pass

    # 2. PATRÓN técnico detectado
    patron_lower = patron.lower()
    patrones_alcistas = ["cup", "breakout", "ascending", "bull", "doble suelo", "hombro",
                         "triangulo ascendente", "bandera alcista", "squeeze"]
    patrones_bajistas = ["head and shoulder", "doble techo", "triangulo descendente",
                         "bandera bajista", "descending"]
    if any(p in patron_lower for p in patrones_alcistas):
        puntos_alcistas += 2
        contexto.append(f"patrón {patron}")
    elif any(p in patron_lower for p in patrones_bajistas):
        puntos_bajistas += 2
        contexto.append(f"patrón bajista {patron}")

    # 3. RSI
    if rsi:
        try:
            r = float(rsi)
            if r < 35:
                puntos_alcistas += 1
                contexto.append(f"RSI sobrevendido {round(r,1)}")
            elif r > 70:
                puntos_bajistas += 1
                contexto.append(f"RSI sobrecomprado {round(r,1)}")
        except (TypeError, ValueError):
            pass

    # 4. MACD
    if "cruce reciente: alcista" in macd_raw or "cruce reciente: bullish" in macd_raw:
        puntos_alcistas += 1
        contexto.append("MACD cruce alcista")
    elif "cruce reciente: bajista" in macd_raw or "cruce reciente: bearish" in macd_raw:
        puntos_bajistas += 1
        contexto.append("MACD cruce bajista")

    # 5. SUPERTREND
    if supertrend:
        st = str(supertrend).lower()
        if st in ("alcista", "bullish", "up", "1"):
            puntos_alcistas += 1
            contexto.append("Supertrend alcista")
        elif st in ("bajista", "bearish", "down", "-1"):
            puntos_bajistas += 2
            contexto.append("Supertrend bajista")

    # 6. BOLLINGER: precio en banda baja = zona de compra potencial
    if "%b" in bollinger.lower():
        try:
            pct_b = float(bollinger.split("%B")[-1].split()[0].replace(",", "."))
            if pct_b < 0.2:
                puntos_alcistas += 1
                contexto.append(f"Bollinger banda baja (%B {round(pct_b,2)})")
            elif pct_b > 0.85:
                puntos_bajistas += 1
                contexto.append(f"Bollinger banda alta (%B {round(pct_b,2)})")
        except Exception:
            pass

    # 7. OBV
    if "creciente" in obv:
        puntos_alcistas += 1
    elif "decreciente" in obv:
        puntos_bajistas += 1

    # ── Distancias a niveles clave ──────────────────────────────────────
    d_sop  = (precio - soporte)     / precio * 100 if soporte  and precio > 0 else None
    d_ma20 = (precio - ma20)        / precio * 100 if ma20     and precio > 0 else None
    d_ma50 = (precio - ma50)        / precio * 100 if ma50     and precio > 0 else None
    d_res  = (resistencia - precio) / precio * 100 if resistencia and precio > 0 else None

    contexto_str = " · ".join(contexto) if contexto else ""

    # ── Lógica de decisión ──────────────────────────────────────────────

    # Supertrend bajista sin señales fuertes contrarias → no entrar largo
    if puntos_bajistas >= 3 and puntos_alcistas < 2:
        return f"NO OPERAR largo — señales bajistas ({contexto_str or 'Supertrend+indicadores'})"

    # Precio muy extendido sobre medias y soporte
    if d_ma20 is not None and d_sop is not None and d_ma20 > 6 and d_sop > 7:
        return (f"ESPERAR pullback — extendido {round(d_ma20,1)}% sobre MA20"
                f" · soporte en ${round(soporte,2)} ({round(d_sop,1)}% abajo)"
                + (f" · {contexto_str}" if contexto_str else ""))

    # RSI sobrecomprado y precio lejos de zonas
    if rsi and float(rsi) > 72 and (d_ma20 is None or d_ma20 > 4):
        return f"ESPERAR corrección — RSI {round(float(rsi),1)} sobrecomprado" + (f" · {contexto_str}" if contexto_str else "")

    # ── Buscar zonas de entrada válidas ────────────────────────────────
    zonas = []

    # Breakout en resistencia con volumen alto y patrón
    if d_res is not None and 0 <= d_res <= 1.5 and vol_alto and puntos_alcistas >= 2:
        return (f"${round(precio,2)} entrada breakout (resistencia ${round(resistencia,2)}"
                f" · {contexto_str})" )

    # Soporte cercano con señales alcistas
    if d_sop is not None and 0 < d_sop <= 5 and puntos_alcistas >= puntos_bajistas:
        confianza = "alta" if puntos_alcistas >= 3 else "media"
        zonas.append(f"${round(soporte,2)} zona soporte (-{round(d_sop,1)}%,"
                     f" confianza {confianza}" + (f" · {contexto_str}" if contexto_str else "") + ")")

    # Retroceso a MA20 con tendencia alcista
    if d_ma20 is not None and 0 < d_ma20 <= 4 and puntos_alcistas > puntos_bajistas:
        zonas.append(f"${round(ma20,2)} retroceso MA20 (-{round(d_ma20,1)}%)")

    # Retroceso a MA50 (soporte mayor)
    if d_ma50 is not None and 0 < d_ma50 <= 5 and puntos_alcistas >= 1:
        zonas.append(f"${round(ma50,2)} retroceso MA50 (-{round(d_ma50,1)}%)")

    # Precio justo en MA20 (dentro de 1%)
    if d_ma20 is not None and abs(d_ma20) <= 1:
        zonas.append(f"${round(ma20,2)} precio en MA20 (entrada en media)")

    if zonas:
        return " | ".join(zonas)

    # Sin setup claro
    return ("ESPERAR setup — sin confluencia técnica ahora"
            + (f" · {contexto_str}" if contexto_str else ""))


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
            datos["nivel_clave"] = tec.get("nivel_clave")
            # Soportes y resistencias desde detectar_niveles
            try:
                sop, res, d_res, d_sop, evento = detectar_niveles(df, ventana=60)
                datos["soporte"] = _r(float(sop))
                datos["resistencia"] = _r(float(res))
                datos["dist_soporte_pct"] = _r(d_sop, 1)
                datos["dist_resistencia_pct"] = _r(d_res, 1)
                datos["evento_tecnico"] = evento
            except Exception:
                pass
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
        ("Precio actual", "precio"), ("RSI", "rsi"), ("MACD", "macd"),
        ("Supertrend", "supertrend"), ("Bollinger", "bollinger"),
        ("MA20", "ma20"), ("MA50", "ma50"), ("Volumen", "volumen"),
        ("Soporte clave", "soporte"), ("Distancia soporte %", "dist_soporte_pct"),
        ("Resistencia clave", "resistencia"), ("Distancia resistencia %", "dist_resistencia_pct"),
        ("Evento técnico", "evento_tecnico"),
        ("Zona entrada sugerida", "zona_entrada"),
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
        ("Precio actual", "precio"), ("ATR", "atr"), ("Volatilidad 30d %", "volatilidad"),
        ("Max drawdown 1a %", "drawdown"), ("Beta", "beta"),
        ("Soporte clave", "soporte"), ("Resistencia clave", "resistencia"),
        ("Distancia soporte %", "dist_soporte_pct"), ("Distancia resistencia %", "dist_resistencia_pct"),
        ("Evento técnico", "evento_tecnico"), ("Nivel clave", "nivel_clave"),
        ("Zona entrada sugerida", "zona_entrada"),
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
async def agente_director(ticker: str, analisis_equipo: list, usuario: str, datos: dict | None = None) -> dict:
    resumen = "\n".join(
        f"- {a['agente']}: {str(a['veredicto'])[:200]}"
        for a in analisis_equipo
    )
    zona = (datos or {}).get("zona_entrada", "")
    zona_line = f"\n\nZona entrada calculada por sistema: {zona}" if zona else ""
    prompt = (
        f"Sintetiza el análisis del equipo para {ticker}:\n\n{resumen}{zona_line}\n\n"
        "Emite el veredicto final según tu formato."
    )
    r = await ask_ai(prompt, agente="Director", usuario=usuario, system=SYSTEM_DIRECTOR)
    return {
        "agente":    "Director",
        "veredicto": r["response"] or r.get("error", "Sin respuesta"),
        "ia":        r.get("provider"),
        "modelo":    r.get("model"),
    }

# ─── Agente de Ejecución: determina entrada/TP/SL con IA ────────────────────
SYSTEM_EJECUCION = """Eres un trader profesional experto en gestión de riesgo y timing de entrada.
Tu única tarea: dado un activo con sus datos técnicos, determinar el MEJOR punto de entrada, Stop Loss y Take Profit.

REGLAS ESTRICTAS:
1. La entrada NUNCA es el precio actual salvo en breakout confirmado con volumen alto.
2. BUY: entrada siempre por DEBAJO del precio actual (soporte, media, retroceso, throwback).
3. SELL: entrada siempre por ENCIMA del precio actual (resistencia, media, rebote).
4. Usa el ATR para calcular distancias realistas.
5. SL = entrada ± 1.5×ATR como mínimo, ajustado al soporte/resistencia más lógico.
6. TP1 = primer objetivo técnico (resistencia, ratio 1.5:1 mínimo).
7. TP2 = objetivo extendido (ratio 2.5:1 mínimo).
8. Si no hay setup técnico claro, responde exactamente: SIN_SETUP

Responde SOLO en este formato JSON (sin texto extra):
{"entrada": X.XX, "sl": X.XX, "tp1": X.XX, "tp2": X.XX, "ratio": X.X, "razon": "texto breve"}"""


async def agente_ejecucion(ticker: str, datos: dict, usuario: str) -> dict:
    """Pide a la IA que determine la mejor entrada/TP/SL basándose en datos reales."""
    import json, re

    campos = [
        ("Precio actual", "precio"), ("ATR", "atr"), ("RSI", "rsi"),
        ("Supertrend", "supertrend"), ("MACD", "macd"), ("Bollinger", "bollinger"),
        ("MA20", "ma20"), ("MA50", "ma50"),
        ("Soporte", "soporte"), ("Resistencia", "resistencia"),
        ("Distancia soporte %", "dist_soporte_pct"), ("Distancia resistencia %", "dist_resistencia_pct"),
        ("Volumen relativo", "vol_relativo"), ("OBV", "obv"),
        ("Patrón", "patron"), ("Evento técnico", "evento_tecnico"),
        ("Zona entrada calculada (referencia)", "zona_entrada"),
    ]
    disponibles = [(k, datos.get(v)) for k, v in campos if _hay(datos.get(v))]
    lineas = "\n".join(f"{k}: {v}" for k, v in disponibles)
    prompt = f"Analiza {ticker} y determina entrada/SL/TP:\n{lineas}\n\nResponde SOLO en JSON."

    r = await ask_ai(prompt, agente="Ejecucion", usuario=usuario, system=SYSTEM_EJECUCION)
    raw = (r.get("response") or "").strip()

    if "SIN_SETUP" in raw:
        return {"agente": "Ejecucion", "ejecucion_ia": None, "sin_setup": True}

    # Intentar parsear JSON de la respuesta
    try:
        # Buscar JSON en la respuesta aunque haya texto alrededor
        m = re.search(r'\{[^{}]+\}', raw, re.DOTALL)
        if m:
            data = json.loads(m.group())
            precio = datos.get("precio", 0)
            accion = "BUY" if datos.get("supertrend", "").lower() in ("alcista","bullish","up","1") or                               (datos.get("rsi", 50) or 50) < 60 else "SELL"
            entrada_ia = float(data.get("entrada", 0))
            # Validar que la entrada tiene sentido (no es igual al precio actual)
            if precio and abs(entrada_ia - precio) / precio < 0.005:
                return {"agente": "Ejecucion", "ejecucion_ia": None, "error": "IA devolvió precio actual"}
            return {
                "agente": "Ejecucion",
                "ejecucion_ia": {
                    "entrada": round(entrada_ia, 2),
                    "sl":      round(float(data.get("sl", 0)), 2),
                    "tp1":     round(float(data.get("tp1", 0)), 2),
                    "tp2":     round(float(data.get("tp2", 0)), 2),
                    "ratio":   round(float(data.get("ratio", 0)), 2),
                    "razon":   str(data.get("razon", ""))[:200],
                },
                "ia": r.get("provider"),
            }
    except Exception:
        pass
    return {"agente": "Ejecucion", "ejecucion_ia": None, "error": "No se pudo parsear respuesta IA"}


# ─── Mesa completa ────────────────────────────────────────────────────────
async def mesa_completa(ticker: str, datos: dict, usuario: str) -> dict:
    """Lanza 7 analistas en paralelo → director sintetiza."""
    # Datos reales del servidor; lo que envíe el cliente tiene prioridad.
    base = await asyncio.to_thread(construir_datos_mesa, ticker)
    datos = {**base, **{k: v for k, v in (datos or {}).items() if _hay(v)}}
    if not _hay(datos.get("precio")):
        raise LookupError(f"No hay datos de mercado para '{ticker}'. Comprueba el símbolo.")
    # Calcular zona de entrada objetiva con lógica Python antes de llamar a la IA
    datos["zona_entrada"] = calcular_zona_entrada(datos)
    analistas, ejecucion = await asyncio.gather(
        asyncio.gather(
            agente_tecnico(ticker, datos, usuario),
            agente_fundamental(ticker, datos, usuario),
            agente_momentum(ticker, datos, usuario),
            agente_riesgo(ticker, datos, usuario),
            agente_macro(ticker, datos, usuario),
            agente_sentimiento(ticker, datos, usuario),
            agente_patron(ticker, datos, usuario),
        ),
        agente_ejecucion(ticker, datos, usuario),
    )
    director = await agente_director(ticker, list(analistas), usuario, datos=datos)
    return {
        "ticker":          ticker,
        "analistas":       list(analistas),
        "director":        director,
        "veredicto_final": director["veredicto"],
        "ejecucion_ia":    ejecucion.get("ejecucion_ia"),
    }
