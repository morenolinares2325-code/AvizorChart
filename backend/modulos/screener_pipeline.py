"""Análisis técnico + score Avizor sobre un DataFrame OHLCV (sin descarga).

Indicadores calculados y almacenados en el payload SQLite:
  RSI, Supertrend, EMA 9/21/50/200, SMA 50, Bollinger,
  ADX, Estocástico (K/D), Williams %R, CCI,
  MACD (cruce), ATR%, distancia_pct al nivel clave, tipo_setup,
  volumen, sp500, sma200, sobre_sma200.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from modulos.analisis import (
    EVENTOS_ALCISTAS,
    EVENTOS_BAJISTAS,
    FIABILIDAD_PATRONES,
    calcular_compresion,
    calcular_ema,
    calcular_macd,
    calcular_rsi,
    calcular_score_avizor,
    calcular_supertrend,
    detectar_cruce_macd,
    detectar_cruce_precio_ema,
    detectar_cruce_supertrend,
    detectar_niveles,
    detectar_patron_geometrico,
    estimar_dias_hasta_ruptura,
    mapa_de_niveles,
    construir_plan_operativo,
)


def _decimales(ticker: str, precio: float) -> int:
    """
    Decimales con sentido para cada activo. Redondear todo a 2 decimales deja
    EURUSD en 1.17 cuando vale 1.16877: el stop y el objetivo se van al garete.
    """
    t = (ticker or "").upper().replace("/", "").replace("-", "").replace("_", "")
    base = t.split(".")[0].split("=")[0]
    if base.startswith("XAU"):
        return 2
    if base.startswith("XAG"):
        return 3
    if base.endswith("JPY") and len(base) >= 6:
        return 3
    if len(base) == 6 and base[:3].isalpha() and base[3:].isalpha():
        return 5
    try:
        pr = abs(float(precio))
    except (TypeError, ValueError):
        return 2
    if pr == 0:
        return 2
    if pr < 1:
        return 5
    if pr < 20:
        return 4
    return 2


# ---------------------------------------------------------------------------
# Helpers de indicadores técnicos extra
# ---------------------------------------------------------------------------

def _adx(frame: pd.DataFrame, period: int = 14) -> float:
    """Average Directional Index (Wilder smoothing aproximado)."""
    try:
        high, low, close = frame["High"], frame["Low"], frame["Close"]
        tr = pd.concat(
            [high - low, (high - close.shift(1)).abs(), (low - close.shift(1)).abs()],
            axis=1,
        ).max(axis=1)

        dm_plus  = high.diff().clip(lower=0)
        dm_minus = (-low.diff()).clip(lower=0)
        # Si DM+ <= DM- → 0 y viceversa
        mask_plus  = dm_plus  <= dm_minus
        mask_minus = dm_minus <= dm_plus
        dm_plus  = dm_plus.where(~mask_plus,  0.0)
        dm_minus = dm_minus.where(~mask_minus, 0.0)

        alpha = 1.0 / period
        atr_w = tr.ewm(alpha=alpha, adjust=False).mean()
        di_plus  = 100 * dm_plus.ewm(alpha=alpha,  adjust=False).mean() / atr_w.replace(0, np.nan)
        di_minus = 100 * dm_minus.ewm(alpha=alpha, adjust=False).mean() / atr_w.replace(0, np.nan)

        dx  = 100 * (di_plus - di_minus).abs() / (di_plus + di_minus).replace(0, np.nan)
        adx = dx.ewm(alpha=alpha, adjust=False).mean()
        val = float(adx.iloc[-1])
        return round(val, 1) if not np.isnan(val) else 0.0
    except Exception:
        return 0.0


def _stoch(frame: pd.DataFrame, k_period: int = 14, d_period: int = 3) -> tuple[float, float]:
    """Estocástico K y D."""
    try:
        low_min  = frame["Low"].rolling(k_period).min()
        high_max = frame["High"].rolling(k_period).max()
        rng = (high_max - low_min).replace(0, np.nan)
        k = 100 * (frame["Close"] - low_min) / rng
        d = k.rolling(d_period).mean()
        kv = float(k.iloc[-1]) if not np.isnan(k.iloc[-1]) else 50.0
        dv = float(d.iloc[-1]) if not np.isnan(d.iloc[-1]) else 50.0
        return round(kv, 1), round(dv, 1)
    except Exception:
        return 50.0, 50.0


def _williams_r(frame: pd.DataFrame, period: int = 14) -> float:
    """Williams %R."""
    try:
        high_max = frame["High"].rolling(period).max()
        low_min  = frame["Low"].rolling(period).min()
        rng = (high_max - low_min).replace(0, np.nan)
        wr = -100 * (high_max - frame["Close"]) / rng
        val = float(wr.iloc[-1]) if not np.isnan(wr.iloc[-1]) else -50.0
        return round(val, 1)
    except Exception:
        return -50.0


def _cci(frame: pd.DataFrame, period: int = 20) -> float:
    """Commodity Channel Index."""
    try:
        tp = (frame["High"] + frame["Low"] + frame["Close"]) / 3
        sma = tp.rolling(period).mean()
        mean_dev = tp.rolling(period).apply(lambda x: np.abs(x - x.mean()).mean(), raw=True)
        cci = (tp - sma) / (0.015 * mean_dev.replace(0, np.nan))
        val = float(cci.iloc[-1]) if not np.isnan(cci.iloc[-1]) else 0.0
        return round(val, 1)
    except Exception:
        return 0.0


def _ema_val(series: pd.Series, span: int) -> float | None:
    """EMA de span períodos; None si no hay suficientes datos."""
    if len(series) < span // 2:
        return None
    val = float(series.ewm(span=span, adjust=False).mean().iloc[-1])
    return round(val, 4) if not np.isnan(val) else None


def _sma_val(series: pd.Series, span: int) -> float | None:
    """SMA de span períodos; None si no hay suficientes datos."""
    if len(series) < span:
        return None
    val = float(series.rolling(span).mean().iloc[-1])
    return round(val, 4) if not np.isnan(val) else None


# ---------------------------------------------------------------------------
# Preparación del DataFrame
# ---------------------------------------------------------------------------

def _prepare_ohlcv(df: pd.DataFrame) -> pd.DataFrame | None:
    if df is None or len(df) < 30:
        return None
    frame = df.copy()
    if isinstance(frame.columns, pd.MultiIndex):
        frame.columns = frame.columns.get_level_values(0)
    rename = {
        c: c.capitalize()
        for c in frame.columns
        if isinstance(c, str) and c.lower() in {"open", "high", "low", "close", "volume"}
    }
    if rename:
        frame = frame.rename(columns=rename)
    needed = ["Open", "High", "Low", "Close"]
    for col in needed:
        if col not in frame.columns:
            return None
    if "Volume" not in frame.columns:
        frame["Volume"] = 0.0
    frame = frame.dropna(subset=needed)
    if len(frame) < 30:
        return None
    if not isinstance(frame.index, pd.DatetimeIndex):
        frame.index = pd.to_datetime(frame.index)
    return frame.sort_index()


# ---------------------------------------------------------------------------
# Función principal: analizar_dataframe
# ---------------------------------------------------------------------------

def analizar_dataframe(
    ticker: str,
    df: pd.DataFrame,
    sesgo: str = "any",
    sp500: bool = False,
) -> dict | None:
    frame = _prepare_ohlcv(df)
    if frame is None:
        return None

    p_act = float(frame["Close"].iloc[-1])
    p_prev = float(frame["Close"].iloc[-2])
    cambio_pct = round((p_act - p_prev) / p_prev * 100, 2) if p_prev > 0 else 0.0
    # Decimales propios del activo: 2 para acciones, 5 para divisas, 3 para yenes.
    _dec = _decimales(ticker, p_act)

    # --- Medias móviles -------------------------------------------------------
    sma200_v  = _sma_val(frame["Close"], 200)
    ema200_v  = _ema_val(frame["Close"], 200)
    ema50_v   = _ema_val(frame["Close"], 50)
    ema21_v   = _ema_val(frame["Close"], 21)
    ema9_v    = _ema_val(frame["Close"], 9)

    sobre_sma200 = bool(sma200_v is not None and p_act > sma200_v)
    sobre_ema50  = bool(ema50_v  is not None and p_act > ema50_v)
    sobre_ema200 = bool(ema200_v is not None and p_act > ema200_v)

    # --- RSI ------------------------------------------------------------------
    rsi_serie = calcular_rsi(frame, 14)
    rsi_v    = float(rsi_serie.iloc[-1])
    rsi_prev = float(rsi_serie.iloc[-2])

    # --- EMA 19 (scoring / cruce) --------------------------------------------
    ema_serie = calcular_ema(frame, 19)
    ema_v     = float(ema_serie.iloc[-1])
    cruce_ema = detectar_cruce_precio_ema(frame["Close"], ema_serie, 3) or "neutro"

    # --- Supertrend -----------------------------------------------------------
    dir_st, atr_s, _banda_st = calcular_supertrend(frame, 14, 3.0)
    cruce_st     = detectar_cruce_supertrend(dir_st, 3) or "neutro"
    dir_st_last  = int(dir_st.iloc[-1]) if not np.isnan(dir_st.iloc[-1]) else 1
    atr_v        = float(atr_s.iloc[-1])
    if atr_v <= 0 or np.isnan(atr_v):
        return None
    atr_pct = round((atr_v / p_act) * 100, 2)

    # --- MACD -----------------------------------------------------------------
    macd_l, signal_l = calcular_macd(frame, 12, 26, 9)
    cruce_macd       = detectar_cruce_macd(macd_l, signal_l, 3) or "neutro"
    macd_last        = round(float(macd_l.iloc[-1] - signal_l.iloc[-1]), 4)  # histograma

    # --- Volumen --------------------------------------------------------------
    volumen_actual = float(frame["Volume"].iloc[-1])
    media_vol20    = frame["Volume"].tail(20).mean()
    vol_relativo   = round(float(volumen_actual / media_vol20), 2) if media_vol20 > 0 else 1.0

    # --- Niveles / setup ------------------------------------------------------
    sop, res, _d_res, _d_sop, evento_p = detectar_niveles(frame, ventana=40)
    patron_geo  = detectar_patron_geometrico(frame, ventana=15)
    fiab_patron = FIABILIDAD_PATRONES.get(patron_geo, "—")

    senales_bull = sum([
        cruce_ema  == "alcista",
        cruce_st   == "alcista",
        cruce_macd == "alcista",
        evento_p in EVENTOS_ALCISTAS,
    ])
    senales_bear = sum([
        cruce_ema  == "bajista",
        cruce_st   == "bajista",
        cruce_macd == "bajista",
        evento_p in EVENTOS_BAJISTAS,
    ])

    dist_res_pct = ((res - p_act) / p_act) * 100 if res > p_act else 999.0
    dist_sop_pct = ((p_act - sop) / p_act) * 100 if sop < p_act else 999.0

    if senales_bull >= senales_bear:
        nivel_clave     = res if res > p_act else p_act
        direccion_nivel = "resistencia"
        distancia_pct   = dist_res_pct
        direccion       = "Alcista 🟢"
        accion_setup    = "BUY"
    else:
        nivel_clave     = sop if sop < p_act else p_act
        direccion_nivel = "soporte"
        distancia_pct   = dist_sop_pct
        direccion       = "Bajista 🔴"
        accion_setup    = "SELL"

    distancia_atr = (distancia_pct / 100 * p_act) / atr_v if atr_v > 0 else 999.0
    factor_comp   = calcular_compresion(frame)

    ruptura_reciente   = False
    dias_desde_ruptura = None
    checks = frame["Close"].iloc[-3:]
    if direccion_nivel == "resistencia":
        for i, val in enumerate(checks[::-1], start=0):
            if val > res:
                ruptura_reciente   = True
                dias_desde_ruptura = i
                break
    else:
        for i, val in enumerate(checks[::-1], start=0):
            if val < sop:
                ruptura_reciente   = True
                dias_desde_ruptura = i
                break

    if ruptura_reciente and dias_desde_ruptura is not None and dias_desde_ruptura <= 2:
        tipo_setup = "ruptura_fresca"
    elif distancia_pct < 1.0 and factor_comp < 0.75:
        tipo_setup = "inminente"
    elif distancia_pct < 3.0 and patron_geo not in ("Sin patrón claro", "Datos insuficientes"):
        tipo_setup = "patron_listo"
    else:
        tipo_setup = "vigilar"

    if tipo_setup == "ruptura_fresca":
        modalidad    = "MERCADO" if distancia_atr < 0.3 else "LIMIT"
        dias_estimados = "ya roto"
        estado_visual  = "🔥 ROMPIENDO AHORA" if dias_desde_ruptura == 0 else "🎯 RECIÉN ROTO"
    elif tipo_setup == "inminente":
        modalidad      = "STOP"
        dias_estimados = estimar_dias_hasta_ruptura(distancia_pct, atr_pct, factor_comp)
        estado_visual  = "⏳ INMINENTE"
    else:
        modalidad      = "VIGILAR"
        dias_estimados = estimar_dias_hasta_ruptura(distancia_pct, atr_pct, factor_comp)
        estado_visual  = "👀 VIGILAR"

    # --- Score Avizor ---------------------------------------------------------
    score_pack = calcular_score_avizor(
        sesgo=sesgo,
        rsi_v=rsi_v,
        rsi_prev=rsi_prev,
        cruce_ema=cruce_ema,
        cruce_st=cruce_st,
        cruce_macd=cruce_macd,
        factor_comp=factor_comp,
        dist_res_pct=dist_res_pct,
        dist_sop_pct=dist_sop_pct,
        vol_relativo=vol_relativo,
        tipo_setup=tipo_setup,
        ruptura_reciente=ruptura_reciente,
        evento_p=evento_p,
        p_act=p_act,
        ema_v=ema_v,
        dir_st_last=dir_st_last,
        senales_bull=senales_bull,
        senales_bear=senales_bear,
    )
    score  = score_pack["score"]
    accion = score_pack["accion_orientada"]

    # --- Indicadores extra para filtros UI ------------------------------------
    adx_v            = _adx(frame, 14)
    stoch_k, stoch_d = _stoch(frame, 14, 3)
    williams_r_v     = _williams_r(frame, 14)
    cci_v            = _cci(frame, 20)

    # --- Bollinger Bands (distancia al upper/lower en %) ----------------------
    bb_mid   = frame["Close"].rolling(20).mean()
    bb_std   = frame["Close"].rolling(20).std()
    bb_upper = bb_mid + 2 * bb_std
    bb_lower = bb_mid - 2 * bb_std
    bb_width = round(float(((bb_upper - bb_lower) / bb_mid.replace(0, np.nan)).iloc[-1]) * 100, 2)
    bb_pct_b = round(float(((frame["Close"] - bb_lower) / (bb_upper - bb_lower).replace(0, np.nan)).iloc[-1]) * 100, 1)

    # --- Zona de entrada inteligente -----------------------------------------
    # La entrada NO es siempre el precio actual.
    # Se calcula según el tipo de setup y la posición del precio respecto a
    # soportes, resistencias, MA20, MA50 y ATR.

    # Medias móviles actuales
    _ma20 = float(frame["Close"].rolling(20).mean().iloc[-1]) if len(frame) >= 20 else p_act
    _ma50 = float(frame["Close"].rolling(50).mean().iloc[-1]) if len(frame) >= 50 else p_act

    # REGLA FUNDAMENTAL: BUY → entrada SIEMPRE por debajo del precio actual
    #                    SELL → entrada SIEMPRE por encima del precio actual
    # Excepción única: breakout inminente confirmado (tipo_setup=inminente con STOP)

    if accion == "BUY":
        if tipo_setup == "ruptura_fresca":
            # Ya rompió → esperar throwback al nivel roto (antiguo techo = nuevo suelo)
            # Entrada = nivel_clave si está bajo precio, si no, 1.5×ATR de pullback
            if nivel_clave < p_act:
                entrada = round(nivel_clave * 1.002, _dec)   # ligeramente sobre el nivel roto
            else:
                entrada = round(p_act - atr_v * 1.5, _dec)

        elif tipo_setup == "inminente":
            # Aún no rompió → entrada en la ruptura del nivel (orden STOP)
            entrada = round(nivel_clave + atr_v * 0.2, _dec)
            # Esta es la ÚNICA vez que entrada puede estar sobre precio actual

        else:
            # Prioridad 1: soporte técnico por debajo del precio actual
            candidatos = []
            if sop > 0 and sop < p_act:
                candidatos.append(sop)
            # MA50 si está por debajo
            if _ma50 > 0 and _ma50 < p_act:
                candidatos.append(_ma50)
            # MA20 si está por debajo
            if _ma20 > 0 and _ma20 < p_act:
                candidatos.append(_ma20)

            if candidatos:
                # Usar el nivel más cercano por debajo (máximo de los candidatos)
                mejor = max(candidatos)
                dist_pct = (p_act - mejor) / p_act * 100
                if dist_pct <= 12:   # solo si no está demasiado lejos
                    entrada = round(mejor, _dec)
                else:
                    entrada = round(p_act - atr_v * 1.5, _dec)
            else:
                # Ningún nivel técnico claro → pullback de 1.5×ATR
                entrada = round(p_act - atr_v * 1.5, _dec)

        # Garantía final: entrada debe estar al menos 0.8% por debajo del precio actual
        MIN_DIST = p_act * 0.008
        if tipo_setup != "inminente" and p_act - entrada < MIN_DIST:
            entrada = round(p_act - atr_v * 1.0, _dec)

    else:  # SELL
        if tipo_setup == "ruptura_fresca":
            # Rompió soporte → throwback al nivel roto (antiguo suelo = nueva resistencia)
            if nivel_clave > p_act:
                entrada = round(nivel_clave * 0.998, _dec)
            else:
                entrada = round(p_act + atr_v * 1.5, _dec)

        elif tipo_setup == "inminente":
            # Ruptura bajista inminente (orden STOP)
            entrada = round(nivel_clave - atr_v * 0.2, _dec)

        else:
            candidatos = []
            if res > 0 and res > p_act:
                candidatos.append(res)
            if _ma50 > 0 and _ma50 > p_act:
                candidatos.append(_ma50)
            if _ma20 > 0 and _ma20 > p_act:
                candidatos.append(_ma20)

            if candidatos:
                mejor = min(candidatos)
                dist_pct = (mejor - p_act) / p_act * 100
                if dist_pct <= 12:
                    entrada = round(mejor, _dec)
                else:
                    entrada = round(p_act + atr_v * 1.5, _dec)
            else:
                entrada = round(p_act + atr_v * 1.5, _dec)

        # Garantía final: entrada debe estar al menos 0.8% por encima del precio actual
        MIN_DIST = p_act * 0.008
        if tipo_setup != "inminente" and entrada - p_act < MIN_DIST:
            entrada = round(p_act + atr_v * 1.0, _dec)

    # --- SL / TP sobre la estructura del activo ------------------------------
    # Antes el stop era siempre 1,5 ATR por debajo de la entrada y el objetivo
    # 2 ATR por encima, midiendo desde la entrada. Una distancia fija no sabe
    # dónde está el soporte: lo mismo lo deja justo encima (y lo barre el ruido)
    # que a mitad de camino de la estructura siguiente. Ahora se usa la misma
    # lógica que la Mesa de Analistas, con la zona de entrada que ya se ha
    # calculado arriba: stop detrás del nivel que invalida la idea y objetivos
    # en los siguientes niveles reales.
    _niveles = mapa_de_niveles(frame, atr_v, ventana=150)
    _plan = construir_plan_operativo(
        precio=p_act,
        accion=accion,
        atr=atr_v,
        tipo_setup=tipo_setup,
        nivel_clave=nivel_clave if nivel_clave else None,
        niveles=_niveles,
        patron=patron_geo,
        decimales=_dec,
        entrada_fijada=entrada,
    )
    sl = _plan["sl"] if _plan["sl"] is not None else (
        entrada - atr_v * 1.5 if accion == "BUY" else entrada + atr_v * 1.5)
    tp1 = _plan["tp1"] if _plan["tp1"] is not None else (
        entrada + atr_v * 2.0 if accion == "BUY" else entrada - atr_v * 2.0)
    tp2 = _plan["tp2"] if _plan["tp2"] is not None else (
        entrada + atr_v * 3.5 if accion == "BUY" else entrada - atr_v * 3.5)
    riesgo_u = abs(entrada - sl)
    ratio_rb = _plan["ratio_rb"] if _plan["ratio_rb"] is not None else (
        round(abs(tp1 - entrada) / riesgo_u, 2) if riesgo_u > 0 else 1.0)

    # --- VWAP aproximado (precio vs precio medio ponderado por volumen, 20 velas) --
    try:
        tp_series = (frame["High"] + frame["Low"] + frame["Close"]) / 3
        vol_series = frame["Volume"].replace(0, np.nan)
        vwap_20 = float((tp_series * vol_series).tail(20).sum() / vol_series.tail(20).sum())
        vwap_dist_pct = round(((p_act - vwap_20) / vwap_20) * 100, 2) if vwap_20 > 0 else 0.0
    except Exception:
        vwap_dist_pct = 0.0

    # --- Volatilidad histórica anualizada (20 velas) --------------------------
    try:
        ret = frame["Close"].pct_change().dropna()
        hvol_pct = round(float(ret.tail(20).std() * (252 ** 0.5) * 100), 2) if len(ret) >= 10 else atr_pct * 16
    except Exception:
        hvol_pct = atr_pct * 16

    # --- Ichimoku simplificado ------------------------------------------------
    try:
        n = len(frame)
        if n >= 52:
            high_9  = frame["High"].rolling(9).max().iloc[-1]
            low_9   = frame["Low"].rolling(9).min().iloc[-1]
            high_26 = frame["High"].rolling(26).max().iloc[-1]
            low_26  = frame["Low"].rolling(26).min().iloc[-1]
            high_52 = frame["High"].rolling(52).max().iloc[-1]
            low_52  = frame["Low"].rolling(52).min().iloc[-1]
            tenkan  = (high_9 + low_9) / 2
            kijun   = (high_26 + low_26) / 2
            senkou_a = (tenkan + kijun) / 2
            senkou_b = (high_52 + low_52) / 2
            cloud_top = max(senkou_a, senkou_b)
            cloud_bot = min(senkou_a, senkou_b)
            if p_act > cloud_top:
                ichimoku_cloud = "above"
            elif p_act < cloud_bot:
                ichimoku_cloud = "below"
            else:
                ichimoku_cloud = "inside"
            if tenkan > kijun:
                ichimoku_tk = "alcista"
            elif tenkan < kijun:
                ichimoku_tk = "bajista"
            else:
                ichimoku_tk = "neutro"
            # Señal global
            if ichimoku_cloud == "above" and ichimoku_tk == "alcista":
                ichimoku_signal = "bull"
            elif ichimoku_cloud == "below" and ichimoku_tk == "bajista":
                ichimoku_signal = "bear"
            else:
                ichimoku_signal = "neutro"
        else:
            ichimoku_cloud  = "inside"
            ichimoku_tk     = "neutro"
            ichimoku_signal = "neutro"
    except Exception:
        ichimoku_cloud  = "inside"
        ichimoku_tk     = "neutro"
        ichimoku_signal = "neutro"

    # --- Estructura de mercado (HH/HL vs LH/LL) --------------------------------
    try:
        n_mkt = min(40, len(frame))
        highs = frame["High"].tail(n_mkt).values
        lows  = frame["Low"].tail(n_mkt).values
        mid   = n_mkt // 2
        h1, h2 = float(np.max(highs[:mid])), float(np.max(highs[mid:]))
        l1, l2 = float(np.min(lows[:mid])),  float(np.min(lows[mid:]))
        if h2 > h1 and l2 > l1:
            market_structure = "alcista"   # HH + HL
        elif h2 < h1 and l2 < l1:
            market_structure = "bajista"   # LH + LL
        else:
            market_structure = "lateral"
    except Exception:
        market_structure = "lateral"

    # -------------------------------------------------------------------------
    return {
        # Identificación
        "ticker":    ticker,
        "sp500":     sp500,
        # Precio / volumen
        "precio":    round(p_act, 2),
        "cambio_pct": cambio_pct,          # variación frente a la vela anterior (en 1D = cambio del día)
        "volumen":   volumen_actual,
        "vol_relativo": vol_relativo,
        # Score Avizor
        "score":     score,
        "score_buy": score_pack["score_buy"],
        "score_sell": score_pack["score_sell"],
        # Dirección y setup
        "direccion":  direccion,
        "accion":     accion,
        "accion_setup": accion_setup,
        "tipo_setup":   tipo_setup,
        "estado_visual": estado_visual,
        "modalidad":     modalidad,
        # Nivel clave y distancias
        "nivel_clave":    round(nivel_clave, 2),
        "distancia_pct":  round(distancia_pct, 2) if distancia_pct != 999.0 else 0.0,
        "distancia_res_pct": round(dist_res_pct, 2) if dist_res_pct != 999.0 else 0.0,
        "distancia_sop_pct": round(dist_sop_pct, 2) if dist_sop_pct != 999.0 else 0.0,
        "distancia_atr": round(distancia_atr, 2) if distancia_atr != 999.0 else 0.0,
        "dias_estimados": dias_estimados,
        # Indicadores clásicos
        "rsi":         round(rsi_v, 1),
        "atr":         round(atr_v, 2),
        "atr_pct":     atr_pct,
        # Nuevos indicadores para filtros
        "adx":         adx_v,
        "stoch_k":     stoch_k,
        "stoch_d":     stoch_d,
        "williams_r":  williams_r_v,
        "cci":         cci_v,
        "macd_hist":   macd_last,
        # Bollinger
        "bb_width":    bb_width,
        "bb_pct_b":    bb_pct_b,
        # Cruces
        "cruce_ema":        cruce_ema,
        "cruce_supertrend": cruce_st,
        "supertrend_dir":   "alcista" if dir_st_last == 1 else "bajista",
        "cruce_macd":       cruce_macd,
        # EMAs / SMAs
        "ema9":   ema9_v,
        "ema21":  ema21_v,
        "ema50":  ema50_v,
        "ema200": ema200_v,
        "sma200": sma200_v,
        "sobre_sma200":  sobre_sma200,
        "sobre_ema50":   sobre_ema50,
        "sobre_ema200":  sobre_ema200,
        # Patrón
        "patron":    patron_geo,
        "fiabilidad": fiab_patron,
        # Nuevos indicadores
        "vwap_dist_pct":    vwap_dist_pct,
        "hvol_pct":         hvol_pct,
        "ichimoku_signal":  ichimoku_signal,
        "ichimoku_cloud":   ichimoku_cloud,
        "ichimoku_tk":      ichimoku_tk,
        "market_structure": market_structure,
        # Fundamentales (rellena el ingestor)
        "sector":    None,
        "pe_ratio":  None,
        "short_float": None,
        # Ejecución
        "ejecucion": {
            "entrada":  entrada,
            "sl":       round(sl, _dec),
            "tp1":      round(tp1, _dec),
            "tp2":      round(tp2, _dec),
            "ratio_rb": ratio_rb,
            # Si el plan dice que no hay operación razonable, se dice. Antes el
            # buscador siempre daba tres números aunque no hubiera nada que hacer.
            "operable":    _plan["operable"],
            "modalidad":   _plan["modalidad"],
            "motivo":      _plan["motivo"],
            "aviso":       _plan["aviso"],
            "invalidacion": _plan["invalidacion"],
            "riesgo_atr":  _plan["riesgo_atr"],
            "precio_actual": round(p_act, _dec),
        },
    }
