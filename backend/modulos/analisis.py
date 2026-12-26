import numpy as np
import pandas as pd
from scipy.signal import find_peaks

FIABILIDAD_PATRONES = {
    "Cuña Descendente 📐 (alcista)": "Alta",
    "Cuña Ascendente 📐 (bajista)": "Alta",
    "Bandera Alcista 🏁": "Alta",
    "Bandera Bajista 🏳️": "Alta",
    "Canal Alcista 📈": "Media",
    "Canal Bajista 📉": "Media",
    "Triángulo Simétrico 🔺": "Media",
    "Doble Suelo 📈W": "Baja",
    "Doble Techo 📉M": "Baja",
    "Sin patrón claro": "—",
    "Datos insuficientes": "—"
}

EVENTOS_ALCISTAS = {"Ruptura Resistencia 🚀", "Rebote Soporte 📈"}
EVENTOS_BAJISTAS = {"Ruptura Soporte 🔻", "Rechazo en Resistencia 🔻"}


def calcular_rsi(df: pd.DataFrame, period: int = 14) -> pd.Series:
    delta = df['Close'].diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
    rs = gain / loss
    return 100 - (100 / (1 + rs))


def calcular_ema(df: pd.DataFrame, period: int = 19) -> pd.Series:
    return df['Close'].ewm(span=period, adjust=False).mean()


def calcular_macd(df: pd.DataFrame, rapida: int = 12, lenta: int = 26, senal: int = 9):
    exp1 = df['Close'].ewm(span=rapida, adjust=False).mean()
    exp2 = df['Close'].ewm(span=lenta, adjust=False).mean()
    macd = exp1 - exp2
    return macd, macd.ewm(span=senal, adjust=False).mean()


def calcular_supertrend(df: pd.DataFrame, period: int = 14, multiplier: float = 3.0):
    """Supertrend estándar (bandas que solo se estrechan a favor de la tendencia, ATR de Wilder).

    Devuelve (direccion, atr, banda_activa) como antes:
      - direccion: 1 alcista / -1 bajista (NaN mientras no hay ATR suficiente)
      - atr: media simple del True Range (se mantiene igual que antes: la usan SL/TP y ATR%)
      - banda_activa: línea del Supertrend
    Mismo algoritmo que el gráfico (lib/chartMath.supertrendSeries). Trabaja sobre arrays
    de numpy en vez de acceder fila a fila al DataFrame, que era lo que lo hacía lento.
    """
    high = df['High'].to_numpy(dtype=float)
    low = df['Low'].to_numpy(dtype=float)
    close = df['Close'].to_numpy(dtype=float)
    n = len(close)

    tr = high - low
    if n > 1:
        prev_close = close[:-1]
        tr[1:] = np.maximum.reduce([
            high[1:] - low[1:],
            np.abs(high[1:] - prev_close),
            np.abs(low[1:] - prev_close),
        ])
    atr = pd.Series(tr, index=df.index).rolling(period).mean()

    atr_w = np.full(n, np.nan)
    if n >= period:
        atr_w[period - 1] = tr[:period].mean()
        for i in range(period, n):
            atr_w[i] = (atr_w[i - 1] * (period - 1) + tr[i]) / period

    hl2 = (high + low) / 2.0
    upper = hl2 + multiplier * atr_w
    lower = hl2 - multiplier * atr_w

    direction = np.full(n, np.nan)
    banda = np.full(n, np.nan)
    final_upper = final_lower = np.nan
    d = 1
    for i in range(n):
        if np.isnan(atr_w[i]):
            continue
        if np.isnan(final_upper):
            final_upper, final_lower = upper[i], lower[i]
            d = 1 if close[i] >= hl2[i] else -1
        else:
            final_upper = min(upper[i], final_upper) if close[i - 1] <= final_upper else upper[i]
            final_lower = max(lower[i], final_lower) if close[i - 1] >= final_lower else lower[i]
            if d == 1:
                d = -1 if close[i] < final_lower else 1
            else:
                d = 1 if close[i] > final_upper else -1
        direction[i] = d
        banda[i] = final_lower if d == 1 else final_upper

    return pd.Series(direction, index=df.index), atr, pd.Series(banda, index=df.index)


def ta_atr_simple(df: pd.DataFrame, period: int = 14) -> pd.Series:
    high, low, close = df['High'], df['Low'], df['Close']
    tr = pd.concat([high - low, (high - close.shift(1)).abs(), (low - close.shift(1)).abs()], axis=1).max(axis=1)
    return tr.rolling(period).mean()


def detectar_cruce_macd(macd_l: pd.Series, signal_l: pd.Series, ventana: int = 3, confirmar: bool = True):
    diff = macd_l - signal_l
    fin = len(diff) - 1 if confirmar else len(diff)
    inicio = max(1, fin - ventana)
    ultimo = None
    for i in range(inicio, fin):
        if diff.iloc[i - 1] <= 0 and diff.iloc[i] > 0:
            ultimo = "alcista"
        elif diff.iloc[i - 1] >= 0 and diff.iloc[i] < 0:
            ultimo = "bajista"
    return ultimo


def detectar_cruce_supertrend(direction: pd.Series, ventana: int = 3, confirmar: bool = True):
    fin = len(direction) - 1 if confirmar else len(direction)
    inicio = max(1, fin - ventana)
    ultimo = None
    for i in range(inicio, fin):
        if direction.iloc[i - 1] == -1 and direction.iloc[i] == 1:
            ultimo = "alcista"
        elif direction.iloc[i - 1] == 1 and direction.iloc[i] == -1:
            ultimo = "bajista"
    return ultimo


def detectar_cruce_precio_ema(precio_serie: pd.Series, ema_serie: pd.Series, ventana: int = 3, confirmar: bool = True):
    fin = len(precio_serie) - 1 if confirmar else len(precio_serie)
    inicio = max(1, fin - ventana)
    ultimo = None
    for i in range(inicio, fin):
        if precio_serie.iloc[i - 1] <= ema_serie.iloc[i - 1] and precio_serie.iloc[i] > ema_serie.iloc[i]:
            ultimo = "alcista"
        elif precio_serie.iloc[i - 1] >= ema_serie.iloc[i - 1] and precio_serie.iloc[i] < ema_serie.iloc[i]:
            ultimo = "bajista"
    return ultimo


def detectar_niveles(df: pd.DataFrame, ventana: int = 40, umbral_pct: float = 2.0):
    precios = df['Close'].tail(ventana).values
    if len(precios) < 6:
        p_act = precios[-1]
        return p_act * 0.95, p_act * 1.05, 5.0, 5.0, "Consolidación"
        
    peaks, _ = find_peaks(precios, distance=3)
    troughs, _ = find_peaks(-precios, distance=3)
    
    if len(peaks) == 0 or len(troughs) == 0:
        p_act = precios[-1]
        return p_act * 0.95, p_act * 1.05, 5.0, 5.0, "Consolidación"
        
    res, sop, p_act = precios[peaks[-1]], precios[troughs[-1]], precios[-1]
    dist_res = ((res - p_act) / p_act) * 100
    dist_sop = ((p_act - sop) / p_act) * 100
    momentum_reciente = precios[-1] - precios[-6]
    
    evento = "Consolidación"
    if abs(dist_res) <= umbral_pct:
        evento = "Ruptura Resistencia 🚀" if momentum_reciente > 0 else "Rechazo en Resistencia 🔻"
    elif abs(dist_sop) <= umbral_pct:
        evento = "Rebote Soporte 📈" if momentum_reciente >= 0 else "Ruptura Soporte 🔻"
        
    return sop, res, round(dist_res, 1), round(dist_sop, 1), evento


def _pendientes_ventana(ventana_actual):
    max_local, _ = find_peaks(ventana_actual, distance=2)
    min_local, _ = find_peaks(-ventana_actual, distance=2)
    p_altos = np.polyfit(max_local, ventana_actual[max_local], 1)[0] if len(max_local) >= 2 else None
    p_bajos = np.polyfit(min_local, ventana_actual[min_local], 1)[0] if len(min_local) >= 2 else None
    return p_altos, p_bajos, max_local, min_local


def detectar_patron_geometrico(df: pd.DataFrame, ventana: int = 15, impulso_min: float = 0.08):
    if len(df) < ventana + 10:
        return "Datos insuficientes"
        
    cierre = df['Close'].values
    ventana_actual = cierre[-ventana:]
    
    max_local, _ = find_peaks(ventana_actual, distance=2)
    min_local, _ = find_peaks(-ventana_actual, distance=2)
    
    if len(max_local) >= 2:
        p1, p2 = ventana_actual[max_local[-2]], ventana_actual[max_local[-1]]
        if abs(p1 - p2) / ((p1 + p2) / 2) * 100 <= 1.5:
            return "Doble Techo 📉M"
            
    if len(min_local) >= 2:
        t1, t2 = ventana_actual[min_local[-2]], ventana_actual[min_local[-1]]
        if abs(t1 - t2) / ((t1 + t2) / 2) * 100 <= 1.5:
            return "Doble Suelo 📈W"
            
    p_altos, p_bajos, _, _ = _pendientes_ventana(ventana_actual)
    rango_inicio = ventana_actual[:5].max() - ventana_actual[:5].min()
    rango_final = ventana_actual[-5:].max() - ventana_actual[-5:].min()
    contraccion = rango_final < rango_inicio * 0.7
    
    if p_altos is not None and p_bajos is not None:
        if contraccion:
            if p_altos < 0 and p_bajos > 0:
                return "Triángulo Simétrico 🔺"
            if p_altos > 0 and p_bajos > 0:
                return "Cuña Ascendente 📐 (bajista)"
            if p_altos < 0 and p_bajos < 0:
                return "Cuña Descendente 📐 (alcista)"
        else:
            if p_altos > 0 and p_bajos > 0 and abs(p_altos - p_bajos) < abs(p_altos) * 0.4:
                return "Canal Alcista 📈"
            if p_altos < 0 and p_bajos < 0 and abs(p_altos - p_bajos) < abs(p_altos) * 0.4:
                return "Canal Bajista 📉"
            
    tramo_previo = cierre[-(ventana + 10):-ventana]
    if len(tramo_previo) > 0:
        variacion_previa = (tramo_previo[-1] - tramo_previo[0]) / tramo_previo[0]
        amplitud_canal = (ventana_actual.max() - ventana_actual.min()) / ventana_actual.mean()
        if variacion_previa >= impulso_min and amplitud_canal < 0.08:
            return "Bandera Alcista 🏁"
        if variacion_previa <= -impulso_min and amplitud_canal < 0.08:
            return "Bandera Bajista 🏳️"
        
    return "Sin patrón claro"


def calcular_compresion(df: pd.DataFrame) -> float:
    try:
        atr_actual = float(ta_atr_simple(df, 14).iloc[-1])
        atr_medio = float(ta_atr_simple(df, 50).iloc[-1])
        # Sin 50 velas el ATR medio es NaN: antes eso devolvía 1.5 fijo y nunca había setup "inminente".
        if np.isnan(atr_actual) or np.isnan(atr_medio) or atr_medio <= 0:
            return 1.0
        return max(0.5, min(1.5, atr_actual / atr_medio))
    except Exception:
        return 1.0


def _clamp_score_avizor(value: float) -> int:
    return int(max(0, min(100, round(value))))


def normalize_sesgo_screener(sesgo: str) -> str:
    s = (sesgo or "any").strip().lower()
    if s in ("buy", "long", "alcista", "bull", "compra"):
        return "buy"
    if s in ("sell", "short", "bajista", "bear", "venta"):
        return "sell"
    if s in ("both", "ambos", "dual"):
        return "both"
    return "any"


def calcular_score_avizor(
    *,
    sesgo: str = "any",
    rsi_v: float,
    rsi_prev: float,
    cruce_ema,
    cruce_st,
    cruce_macd,
    factor_comp: float,
    dist_res_pct: float,
    dist_sop_pct: float,
    vol_relativo: float,
    tipo_setup: str,
    ruptura_reciente: bool,
    evento_p: str,
    p_act: float,
    ema_v: float,
    dir_st_last: int,
    senales_bull: int,
    senales_bear: int,
) -> dict:
    """
    Puntúa proximidad al punto de inflexión (giro), no la tendencia ya consolidada.
    sesgo orienta qué puntuación devolver (buy / sell / both / any).
    """
    buy = 42.0
    sell = 42.0

    if rsi_v <= 32 and rsi_v > rsi_prev:
        buy += 22
    elif 32 < rsi_v <= 48 and rsi_v > rsi_prev:
        buy += 14
    elif rsi_v < 25 and rsi_v <= rsi_prev:
        buy -= 18
    elif rsi_v > 68:
        buy -= 12
    elif rsi_v > 58 and p_act > ema_v * 1.015:
        buy -= 16

    if rsi_v >= 68 and rsi_v < rsi_prev:
        sell += 22
    elif 52 <= rsi_v < 68 and rsi_v < rsi_prev:
        sell += 14
    elif rsi_v > 75 and rsi_v >= rsi_prev:
        sell -= 18
    elif rsi_v < 32:
        sell -= 12
    elif rsi_v < 42 and p_act < ema_v * 0.985:
        sell -= 16

    if cruce_st == "alcista":
        buy += 18
    elif cruce_st == "bajista":
        buy -= 6
    if cruce_st == "bajista":
        sell += 18
    elif cruce_st == "alcista":
        sell -= 6

    if cruce_ema == "alcista":
        buy += 10
    if cruce_ema == "bajista":
        sell += 10
    if cruce_macd == "alcista":
        buy += 8
    if cruce_macd == "bajista":
        sell += 8

    if dir_st_last == -1 and dist_sop_pct < 3.0:
        buy += 8
    if dir_st_last == 1 and dist_res_pct < 3.0:
        sell += 8

    if factor_comp < 0.78:
        buy += 10
        sell += 10

    if dist_sop_pct < 2.5:
        buy += 12
        if evento_p == "Rebote Soporte 📈":
            buy += 6
    if dist_res_pct < 2.5:
        sell += 12
        if evento_p == "Rechazo en Resistencia 🔻":
            sell += 6

    if tipo_setup == "inminente":
        buy += 12
        sell += 12
    elif tipo_setup == "patron_listo":
        buy += 8
        sell += 8
    elif tipo_setup == "ruptura_fresca":
        buy += 5
        sell += 5
        if senales_bull >= 3:
            buy -= 12
        if senales_bear >= 3:
            sell -= 12

    if vol_relativo >= 1.15:
        buy += 4
        sell += 4

    if senales_bull >= 3 and cruce_st != "alcista" and rsi_v > 55:
        buy -= 10
    if senales_bear >= 3 and cruce_st != "bajista" and rsi_v < 45:
        sell -= 10

    if ruptura_reciente and tipo_setup == "ruptura_fresca":
        buy -= 4
        sell -= 4

    score_buy = _clamp_score_avizor(buy)
    score_sell = _clamp_score_avizor(sell)
    sesgo_n = normalize_sesgo_screener(sesgo)

    if sesgo_n == "buy":
        score = score_buy
        accion_orientada = "BUY"
    elif sesgo_n == "sell":
        score = score_sell
        accion_orientada = "SELL"
    elif sesgo_n == "both":
        score = max(score_buy, score_sell)
        accion_orientada = "BUY" if score_buy >= score_sell else "SELL"
    else:
        score = _clamp_score_avizor(max(score_buy, score_sell, (score_buy + score_sell) / 2))
        accion_orientada = "BUY" if score_buy >= score_sell else "SELL"

    return {
        "score": score,
        "score_buy": score_buy,
        "score_sell": score_sell,
        "accion_orientada": accion_orientada,
    }


def estimar_dias_hasta_ruptura(distancia_pct: float, atr_pct: float, factor_compresion: float) -> str:
    if atr_pct <= 0:
        return "—"
    dias = (distancia_pct / atr_pct) * factor_compresion
    if dias <= 0.3:
        return "hoy"
    if dias <= 1.2:
        return "mañana"
    if dias <= 3.5:
        return "2-3 días"
    if dias <= 5.5:
        return "4-5 días"
    if dias <= 8:
        return "una semana"
    return "más de una semana"


# =============================================================================
#  MAPA DE NIVELES Y PLAN OPERATIVO
# =============================================================================
#  Por qué existe esto
#  ───────────────────
#  Hasta ahora la Mesa decidía así:
#
#      sl  = precio_actual - 1.5 * ATR
#      tp1 = precio_actual + 2.0 * ATR
#
#  Es decir: la entrada era SIEMPRE el precio de ahora mismo, y el stop y el
#  objetivo eran dos distancias fijas medidas desde ahí. Daba igual que el
#  activo acabara de romper y se hubiera ido tres ATR (entrabas tarde, en el
#  peor sitio), que estuviera a punto de romper (entrabas antes de que pasara
#  nada), o que el soporte real estuviera justo debajo de donde se ponía el
#  stop (te barría el ruido).
#
#  Lo más sangrante: el análisis YA calculaba soportes, resistencias, patrones
#  y tipo de setup, y no usaba nada de eso para decidir dónde entrar. Decía
#  "orden STOP" en la modalidad y luego te daba una entrada a precio de mercado.
#
#  Aquí se arregla: la entrada sale de la estructura del activo, el stop se pone
#  DETRÁS de la estructura que invalidaría la idea, y el objetivo en el siguiente
#  nivel donde es razonable que el precio se pare. Y cuando no hay un sitio
#  sensato para entrar, no se inventa: se dice que toca esperar.
# =============================================================================

def mapa_de_niveles(df: pd.DataFrame, atr: float, ventana: int = 150,
                    separacion: int = 3, tolerancia_atr: float = 0.6) -> dict:
    """
    Niveles reales del activo: dónde se ha girado el precio de verdad.

    A diferencia de detectar_niveles (que solo mira cierres y devuelve el ÚLTIMO
    máximo y mínimo), aquí se usan máximos y mínimos de cada vela, se recogen
    todos los giros de la ventana, se agrupan los que están pegados y se cuenta
    cuántas veces ha reaccionado el precio en cada uno. Un nivel tocado cuatro
    veces no vale lo mismo que uno tocado una.

    Devuelve {"resistencias": [...], "soportes": [...]} ordenados por cercanía
    al precio actual. Cada nivel: {"precio", "toques", "antiguedad"}.
    """
    vacio = {"resistencias": [], "soportes": []}
    if df is None or len(df) < 20 or atr is None or atr <= 0:
        return vacio

    d = df.tail(ventana)
    altos = d["High"].values.astype(float)
    bajos = d["Low"].values.astype(float)
    p_act = float(d["Close"].values[-1])
    n = len(d)
    if n < 20:
        return vacio

    try:
        picos, _ = find_peaks(altos, distance=separacion)
        valles, _ = find_peaks(-bajos, distance=separacion)
    except Exception:
        return vacio

    tol = tolerancia_atr * atr

    def agrupar(indices, serie):
        """Junta los giros que están a menos de 'tol' y cuenta los toques."""
        if len(indices) == 0:
            return []
        crudos = sorted(((float(serie[i]), int(i)) for i in indices), key=lambda x: x[0])
        grupos = []
        actual = [crudos[0]]
        for precio, idx in crudos[1:]:
            if precio - actual[-1][0] <= tol:
                actual.append((precio, idx))
            else:
                grupos.append(actual)
                actual = [(precio, idx)]
        grupos.append(actual)

        niveles = []
        for g in grupos:
            precios = [x[0] for x in g]
            ultimo_idx = max(x[1] for x in g)
            nivel = float(np.mean(precios))
            # Toques reales: velas cuyo rango llegó a rozar el nivel.
            toques = int(np.sum((bajos <= nivel + tol) & (altos >= nivel - tol)))
            niveles.append({
                "precio": nivel,
                "toques": max(len(g), min(toques, 20)),
                "antiguedad": int(n - 1 - ultimo_idx),   # velas desde el último toque
            })
        return niveles

    todos = agrupar(picos, altos) + agrupar(valles, bajos)

    resistencias = sorted((x for x in todos if x["precio"] > p_act + tol * 0.25),
                          key=lambda x: x["precio"])
    soportes = sorted((x for x in todos if x["precio"] < p_act - tol * 0.25),
                      key=lambda x: -x["precio"])

    return {"resistencias": resistencias[:6], "soportes": soportes[:6]}


def _nivel_mas_cercano(niveles: list, referencia: float, por_encima: bool,
                       minimo_distancia: float = 0.0):
    """Primer nivel por encima (o por debajo) de la referencia."""
    for n in niveles:
        if por_encima and n["precio"] >= referencia + minimo_distancia:
            return n
        if not por_encima and n["precio"] <= referencia - minimo_distancia:
            return n
    return None


def construir_plan_operativo(
    *,
    precio: float,
    accion: str,
    atr: float,
    tipo_setup: str,
    nivel_clave: float | None,
    niveles: dict,
    patron: str = "",
    decimales: int = 2,
    entrada_fijada: float | None = None,
) -> dict:
    """
    Dónde entrar, dónde poner el stop y dónde recoger — según la estructura del
    activo, no según dónde esté el precio en este instante.

    La entrada depende de EN QUÉ MOMENTO está el movimiento:

      · ruptura_fresca, aún pegado al nivel  → MERCADO. Está rompiendo ahora.
      · ruptura_fresca, ya se ha ido lejos   → LIMIT en el retroceso al nivel
                                               roto. Perseguir el precio es la
                                               forma más cara de entrar.
      · inminente (a punto de romper)        → STOP justo al otro lado del nivel.
                                               Se entra si rompe de verdad, no
                                               porque parezca que va a romper.
      · patron_listo                         → LIMIT en el borde del patrón.
      · vigilar                              → NO HAY ENTRADA. Y se dice.

    El stop va detrás del nivel que invalidaría la idea, con un colchón para el
    ruido; nunca a una distancia fija del precio. Si la estructura obliga a un
    stop tan lejos que la operación deja de tener sentido, se marca como no
    operable en vez de recortarlo para que "quepa".

    Devuelve siempre las mismas claves, con entrada/sl/tp a None cuando no hay
    plan, para que nadie se encuentre un número inventado.
    """
    def r(v):
        return None if v is None else round(float(v), decimales)

    plan = {
        "operable": False,
        "modalidad": "ESPERAR",
        "entrada": None,
        "sl": None,
        "tp1": None,
        "tp2": None,
        "ratio_rb": None,
        "invalidacion": None,
        "riesgo_atr": None,
        "motivo": "",
        "aviso": None,
    }

    if not precio or precio <= 0 or not atr or atr <= 0:
        plan["motivo"] = "sin precio o sin ATR fiables: no se puede plantear nada"
        return plan

    es_compra = str(accion).upper() in ("BUY", "COMPRA", "LARGO")
    resistencias = (niveles or {}).get("resistencias") or []
    soportes = (niveles or {}).get("soportes") or []

    # ── 1. Dónde entrar ──────────────────────────────────────────────────────
    entrada = None
    modalidad = "ESPERAR"
    motivo = ""
    invalidacion = None

    # El buscador de acciones ya calcula su propia zona de entrada (soporte más
    # cercano, media de 20 o 50, retroceso al nivel roto). Cuando viene dada, no
    # se recalcula: se le pone el stop y los objetivos sobre la estructura, que
    # es lo que allí faltaba. Así hay una sola lógica de riesgo en todo el sitio.
    if entrada_fijada is not None and entrada_fijada > 0:
        entrada = float(entrada_fijada)
        if tipo_setup == "inminente":
            modalidad = "STOP"
            invalidacion = (nivel_clave - 0.8 * atr) if (nivel_clave and es_compra) else \
                           ((nivel_clave + 0.8 * atr) if nivel_clave else None)
            motivo = (f"aún no ha roto {r(nivel_clave)}: la orden espera al otro lado "
                      f"para entrar solo si rompe de verdad")
        elif abs(entrada - precio) <= 0.1 * atr:
            modalidad = "MERCADO"
            motivo = "la zona de entrada coincide con el precio actual"
        else:
            modalidad = "LIMIT"
            distancia = abs(precio - entrada) / atr
            motivo = (f"se espera un retroceso de {distancia:.1f} ATR hasta {r(entrada)}, "
                      f"en vez de entrar al precio de ahora")

    elif tipo_setup == "ruptura_fresca" and nivel_clave:
        recorrido = (precio - nivel_clave) if es_compra else (nivel_clave - precio)
        if recorrido <= 0.5 * atr:
            entrada, modalidad = precio, "MERCADO"
            motivo = (f"acaba de romper el nivel {r(nivel_clave)} y sigue pegado a él "
                      f"({recorrido / atr:.2f} ATR): entrar aquí es entrar en la ruptura, no detrás")
        else:
            # Perseguir una ruptura ya extendida es pagar de más y poner el stop
            # absurdamente lejos. Se espera el retroceso al nivel roto, que es
            # donde la ruptura se confirma o se cae.
            entrada = nivel_clave + (0.10 * atr if es_compra else -0.10 * atr)
            modalidad = "LIMIT"
            motivo = (f"ya ha roto y se ha ido {recorrido / atr:.1f} ATR del nivel {r(nivel_clave)}. "
                      f"Entrar al precio de ahora es llegar tarde: se espera el retroceso al nivel roto, "
                      f"que es donde la ruptura se confirma")
            invalidacion = nivel_clave - (0.6 * atr if es_compra else -0.6 * atr)

    elif tipo_setup == "inminente" and nivel_clave:
        # Todavía no ha pasado nada. Se deja la orden al otro lado del nivel
        # para entrar solo si rompe de verdad.
        entrada = nivel_clave + (0.15 * atr if es_compra else -0.15 * atr)
        modalidad = "STOP"
        motivo = (f"está comprimido justo debajo de {r(nivel_clave)} pero aún no ha roto. "
                  f"La orden se deja al otro lado: si rompe, entras; si no rompe, no entras")
        invalidacion = nivel_clave - (0.8 * atr if es_compra else -0.8 * atr)

    elif tipo_setup == "patron_listo":
        # Comprar el retroceso dentro del patrón, no el medio del rango.
        borde = _nivel_mas_cercano(soportes if es_compra else resistencias,
                                   precio, por_encima=not es_compra)
        if borde and abs(precio - borde["precio"]) <= 3.0 * atr:
            entrada = borde["precio"] + (0.10 * atr if es_compra else -0.10 * atr)
            modalidad = "LIMIT"
            motivo = (f"patrón {patron or 'en formación'}: se entra en el borde "
                      f"({r(borde['precio'])}, {borde['toques']} toques), no a mitad de rango")
            invalidacion = borde["precio"] - (0.8 * atr if es_compra else -0.8 * atr)
        else:
            plan["motivo"] = ("hay patrón pero el borde está demasiado lejos para plantear "
                              "una entrada con riesgo sano: toca esperar al retroceso")
            return plan
    else:
        plan["motivo"] = ("no hay nada que operar todavía: ni ruptura, ni compresión junto a un "
                          "nivel, ni patrón aprovechable. La Mesa no propone entrada")
        return plan

    if entrada is None or entrada <= 0:
        plan["motivo"] = "no se pudo situar una entrada con sentido sobre la estructura"
        return plan

    # ── 2. Stop: detrás de la estructura que mata la idea ────────────────────
    if modalidad == "STOP":
        # Si rompe y se vuelve para dentro del rango, la ruptura era falsa.
        base = nivel_clave
    else:
        apoyo = _nivel_mas_cercano(soportes if es_compra else resistencias,
                                   entrada, por_encima=not es_compra,
                                   minimo_distancia=0.2 * atr)
        base = apoyo["precio"] if apoyo else (nivel_clave if nivel_clave else None)

    if base is None:
        # Sin estructura detrás no hay stop estructural posible. Se dice, no se
        # disimula con una distancia fija.
        sl = entrada - 1.5 * atr if es_compra else entrada + 1.5 * atr
        plan["aviso"] = ("no hay soporte/resistencia claro detrás de la entrada: el stop es por "
                         "volatilidad (1,5 ATR), no estructural. Menos fiable de lo normal")
    else:
        colchon = 0.5 * atr
        sl = (base - colchon) if es_compra else (base + colchon)

    # Suelo: un stop demasiado pegado lo barre el ruido normal del activo.
    distancia_minima = 0.8 * atr
    if es_compra and entrada - sl < distancia_minima:
        sl = entrada - distancia_minima
    if not es_compra and sl - entrada < distancia_minima:
        sl = entrada + distancia_minima

    riesgo = abs(entrada - sl)
    riesgo_atr = riesgo / atr if atr > 0 else 0

    # Techo: si la estructura obliga a arriesgar más de 3 ATR, la operación no
    # se puede dimensionar con un riesgo sano. No se recorta el stop para que
    # "quepa": se descarta.
    if riesgo_atr > 3.0:
        plan["motivo"] = (f"el stop estructural queda a {riesgo_atr:.1f} ATR de la entrada: "
                          f"demasiado lejos para arriesgar poco. Mejor esperar un retroceso "
                          f"más cerca del nivel")
        plan["riesgo_atr"] = round(riesgo_atr, 2)
        return plan

    # ── 3. Objetivos: el siguiente sitio donde es razonable que se pare ─────
    candidatos = resistencias if es_compra else soportes
    if es_compra:
        siguientes = [n for n in candidatos if n["precio"] > entrada + riesgo]
    else:
        siguientes = [n for n in candidatos if n["precio"] < entrada - riesgo]

    def objetivo(indice: int, erre_por_defecto: float):
        if len(siguientes) > indice:
            nivel = siguientes[indice]["precio"]
            # Se recoge un poco antes del nivel: esperar a que lo toque exacto
            # es regalar la parte en la que el precio suele girarse.
            return nivel - 0.10 * atr if es_compra else nivel + 0.10 * atr
        return (entrada + erre_por_defecto * riesgo) if es_compra \
            else (entrada - erre_por_defecto * riesgo)

    tp1 = objetivo(0, 2.0)
    tp2 = objetivo(1, 3.5)

    # Coherencia: el segundo objetivo SIEMPRE más lejos que el primero.
    # Puede pasar que el primer objetivo salga de un nivel estructural lejano y
    # el segundo, al no haber otro nivel, caiga en el 3,5R por defecto, que queda
    # más cerca. Si se dejara así, el plan diría "recoge primero en lo lejos y
    # después en lo cerca", que no tiene ningún sentido.
    if es_compra and tp2 <= tp1:
        tp2 = max(tp1 + riesgo, entrada + 3.5 * riesgo)
    if not es_compra and tp2 >= tp1:
        tp2 = min(tp1 - riesgo, entrada - 3.5 * riesgo)

    ratio = abs(tp1 - entrada) / riesgo if riesgo > 0 else 0

    # ── 4. ¿Compensa? ────────────────────────────────────────────────────────
    if ratio < 1.2:
        plan["motivo"] = (f"el primer nivel de resistencia está a solo {ratio:.1f} veces el riesgo: "
                          f"no compensa. Se arriesga casi lo mismo que se puede ganar")
        plan.update({"entrada": r(entrada), "sl": r(sl), "tp1": r(tp1),
                     "ratio_rb": round(ratio, 2), "riesgo_atr": round(riesgo_atr, 2),
                     "modalidad": modalidad})
        return plan

    plan.update({
        "operable": True,
        "modalidad": modalidad,
        "entrada": r(entrada),
        "sl": r(sl),
        "tp1": r(tp1),
        "tp2": r(tp2),
        "ratio_rb": round(ratio, 2),
        "invalidacion": r(invalidacion),
        "riesgo_atr": round(riesgo_atr, 2),
        "motivo": motivo,
    })
    return plan
