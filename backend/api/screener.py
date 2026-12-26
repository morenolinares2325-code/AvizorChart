
import threading

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field, model_validator
from typing import Any, Dict, List, Optional
import logging
import numpy as np

from modulos.datos import descargar_ohlcv, obtener_fundamentales, obtener_universo_base
from jobs.screener_store import get_cache_status, query_resultados, cache_vacia
from jobs.ingestor import ejecutar_ingesta
from data.universe_builder import get_universo
from modulos.analisis import (
    calcular_rsi,
    calcular_ema,
    calcular_macd,
    calcular_supertrend,
    ta_atr_simple,
    detectar_cruce_macd,
    detectar_cruce_supertrend,
    detectar_cruce_precio_ema,
    detectar_niveles,
    detectar_patron_geometrico,
    calcular_compresion,
    mapa_de_niveles,
    construir_plan_operativo,
    estimar_dias_hasta_ruptura,
    calcular_score_avizor,
    normalize_sesgo_screener,
    FIABILIDAD_PATRONES,
    EVENTOS_ALCISTAS,
    EVENTOS_BAJISTAS,
)
import math

from modulos import agentes
from call_tracker import track_screener
from security import rate_limit, require_admin
from modulos.mesa_personas import MESA_PERSONAS, persona_meta

router = APIRouter(prefix="/api", tags=["Screener y Agentes"])
logger = logging.getLogger("avizor.screener")


def decimales_activo(ticker: str, precio: float | None = None) -> int:
    """
    Cuántos decimales tiene sentido conservar en los precios de este activo.

    Redondear todo a 2 decimales destroza el forex: EURUSD a 1.16877 se queda en
    1.17, y un stop calculado así puede caer al otro lado del precio. El número
    de decimales se decide por el propio activo (y, si hace falta, por la
    magnitud del precio), igual que hace el bróker con los dígitos del símbolo.
    """
    t = (ticker or "").upper().replace("/", "").replace("-", "").replace("_", "")
    base = t.split(".")[0].split("=")[0]
    # Los metales van ANTES que las divisas: XAUUSD tiene 6 letras y, si no, lo
    # tomaba por un par de divisas y le ponía 5 decimales en vez de 2.
    if base.startswith("XAU"):
        return 2
    if base.startswith("XAG"):
        return 3
    if base.endswith("JPY") and len(base) >= 6:
        return 3
    if len(base) == 6 and base[:3].isalpha() and base[3:].isalpha():
        return 5            # par de divisas estándar
    try:
        p = abs(float(precio))
    except (TypeError, ValueError):
        return 2
    if p == 0:
        return 2
    if p < 1:
        return 5
    if p < 20:
        return 4
    return 2


def _r(valor: Any, decimales: int) -> Any:
    """round() que no explota con None ni con NaN."""
    try:
        f = float(valor)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, decimales)
    except (TypeError, ValueError):
        return None


def _num_o_nd(val: Any, mult: float = 1.0, decimals: int = 1) -> Any:
    if val is None:
        return "N/D"
    try:
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return "N/D"
        return round(f * mult, decimals)
    except (TypeError, ValueError):
        return "N/D"


def _json_safe(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: _json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(v) for v in value]
    if isinstance(value, (np.floating, np.integer)):
        value = value.item()
    if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
        return None
    return value



# ─── Detección de tipo de activo ─────────────────────────────────────────────

_CRYPTO_SUFFIXES = ("-USD", "-USDT", "-BTC", "-ETH", "-EUR", "-GBP")
_CRYPTO_BASES    = {"BTC", "ETH", "SOL", "BNB", "XRP", "ADA", "DOT", "AVAX",
                     "MATIC", "LINK", "LTC", "DOGE", "SHIB", "UNI", "ATOM"}
_COMMODITY_MAP   = {
    "XAUUSD": "gold", "XAGUSD": "silver", "WTIUSD": "oil_wti",
    "BRENTUSD": "oil_brent", "NATGASUSD": "natgas", "COPPERUSD": "copper",
    "XAUEUR": "gold",
}
_FOREX_CURRENCIES = {"EUR", "GBP", "JPY", "CHF", "AUD", "NZD", "CAD",
                      "SGD", "HKD", "MXN", "BRL", "ZAR", "TRY", "USD"}

def _detectar_tipo_activo(ticker: str) -> str:
    """Devuelve: 'stock' | 'etf' | 'crypto' | 'forex' | 'commodity'"""
    t = ticker.upper().strip()
    if t in _COMMODITY_MAP:
        return "commodity"
    # Crypto: termina en -USD o la base está en la lista
    if any(t.endswith(s) for s in _CRYPTO_SUFFIXES):
        base = t.split("-")[0]
        if base in _CRYPTO_BASES or len(base) <= 5:
            return "crypto"
    # Forex: 6 chars, ambas mitades son monedas conocidas
    if len(t) == 6 and t[:3] in _FOREX_CURRENCIES and t[3:] in _FOREX_CURRENCIES:
        return "forex"
    if len(t) == 7 and t[-3:] in _FOREX_CURRENCIES and t[:4].replace("=","") in _FOREX_CURRENCIES:
        return "forex"
    return "stock"

def _datos_ia_desde_tecnico(tecnico: dict, fund: dict) -> dict[str, Any]:
    ticker = tecnico.get("ticker", "")
    asset_type = _detectar_tipo_activo(ticker)

    # Campos base (técnicos + fundamentales empresa)
    base = {
        "asset_type": asset_type,
        "precio": tecnico["precio"],
        "tipo_setup": tecnico["tipo_setup"],
        "estado_visual": tecnico["estado_visual"],
        "nivel_clave": tecnico["nivel_clave"],
        "distancia_pct": tecnico["distancia_pct"],
        "distancia_atr": tecnico["distancia_atr"],
        "patron": tecnico["patron"],
        "fiabilidad": tecnico["fiabilidad"],
        "atr": tecnico["atr"],
        "rsi": tecnico["rsi"],
        "cruce_ema": tecnico["cruce_ema"],
        "cruce_supertrend": tecnico["cruce_supertrend"],
        "cruce_macd": tecnico["cruce_macd"],
        "soporte": tecnico.get("soporte", "N/D"),
        "resistencia": tecnico.get("resistencia", "N/D"),
        "cambio_pct_20": tecnico.get("cambio_pct_20", "N/D"),
        "cruce_ema50": tecnico.get("cruce_ema50", "N/D"),
        "vol_relativo": tecnico.get("vol_relativo", "N/D"),
        "sector": fund.get("sector", "N/D"),
        "industria": fund.get("industry", "N/D"),
        "per_fwd": _num_o_nd(fund.get("forward_pe")),
        "per": _num_o_nd(fund.get("per")),
        "roe": _num_o_nd(fund.get("roe"), mult=100),
        "margen_neto": _num_o_nd(fund.get("margen_neto"), mult=100),
        "deuda": _num_o_nd(fund.get("deuda_equity")),
        "crec_ventas": _num_o_nd(fund.get("crecimiento_ventas"), mult=100),
        "pais": fund.get("pais", "N/D"),
        "beta": fund.get("beta", "N/D"),
        "earnings_date": fund.get("earnings_date", "N/D"),
        "dividend_date": fund.get("dividend_date", "N/D"),
        "held_institutions": f"{round(fund.get('held_institutions', 0)*100, 1)}%"
        if fund.get("held_institutions")
        else "N/D",
        "held_insiders": f"{round(fund.get('held_insiders', 0)*100, 1)}%"
        if fund.get("held_insiders")
        else "N/D",
        "short_pct_float": f"{round(fund.get('short_pct_float', 0)*100, 1)}%"
        if fund.get("short_pct_float")
        else "N/D",
        "short_ratio": fund.get("short_ratio", "N/D"),
        "recommendation_mean": fund.get("recommendation_mean", "N/D"),
        "accion": tecnico["accion"],
        "entrada": tecnico["ejecucion"]["entrada"],
        "modalidad": tecnico["modalidad"],
        "sl": tecnico["ejecucion"]["sl"],
        "tp1": tecnico["ejecucion"]["tp1"],
        "tp2": tecnico["ejecucion"]["tp2"],
        "ratio_rb": tecnico["ejecucion"]["ratio_rb"],
        # ── Contexto del plan ────────────────────────────────────────────────
        # Sin esto, los agentes opinaban sobre tres números sueltos sin saber de
        # dónde salían: ni si había entrada o no, ni por qué estaba ahí, ni qué
        # niveles tiene el activo por encima y por debajo. Juzgaban a ciegas.
        "operable": tecnico["ejecucion"].get("operable", False),
        "precio_actual": tecnico["ejecucion"].get("precio_actual"),
        "motivo_entrada": tecnico["ejecucion"].get("motivo", ""),
        "aviso_plan": tecnico["ejecucion"].get("aviso"),
        "invalidacion": tecnico["ejecucion"].get("invalidacion"),
        "riesgo_atr": tecnico["ejecucion"].get("riesgo_atr"),
        "niveles_resistencia": ", ".join(
            f"{n['precio']} ({n['toques']} toques)"
            for n in (tecnico["ejecucion"].get("niveles", {}).get("resistencias") or [])
        ) or "ninguna clara",
        "niveles_soporte": ", ".join(
            f"{n['precio']} ({n['toques']} toques)"
            for n in (tecnico["ejecucion"].get("niveles", {}).get("soportes") or [])
        ) or "ninguno claro",
        "acciones": 50,
        "riesgo_max_dinero": 200,
        "nivel_entrada": tecnico["nivel_clave"],
        "distancia_entrada_pct": tecnico["distancia_pct"],
        "score": tecnico["score"],
        # ── Crypto / Forex / Commodity extras ────────────────────────────────
        "market_cap": _num_o_nd(fund.get("market_cap"), decimals=0) if fund.get("market_cap") else "N/D",
        "circulating_supply": _num_o_nd(fund.get("circulatingSupply") or fund.get("circulating_supply"), decimals=0) if (fund.get("circulatingSupply") or fund.get("circulating_supply")) else "N/D",
        "vol_24h": _num_o_nd(fund.get("volume24Hr") or fund.get("regularMarketVolume"), decimals=0) if (fund.get("volume24Hr") or fund.get("regularMarketVolume")) else "N/D",
        "52w_high": _num_o_nd(fund.get("fiftyTwoWeekHigh")),
        "52w_low": _num_o_nd(fund.get("fiftyTwoWeekLow")),
        "quote_type": fund.get("quoteType", "N/D"),
        "long_name": fund.get("longName") or fund.get("shortName") or ticker,
    }
    return base


class ResumenEquipoBody(BaseModel):
    david: str = ""
    marcus: str = ""
    elena: str = ""
    arthur: str = ""
    sarah: str = ""
    viktor: str = ""
    adrian: str = ""


# =============================================================================
# MODELO DE ENTRADA PARA EL BARRIDO
# =============================================================================
class ScreenerFiltros(BaseModel):
    timeframe: str = "4H"
    limite_universo: int = Field(400, ge=10, le=2000)
    limite_entrega: int = Field(15, ge=1, le=50)
    limite_activos: Optional[int] = None  # compat: recorte del universo a escanear
    score_minimo: int = Field(30, ge=0, le=100)
    sesgo: str = "any"
    solo_alcistas: bool = False
    precio_min: Optional[float] = None
    precio_max: Optional[float] = None
    volumen_min: Optional[float] = None

    @model_validator(mode="after")
    def _legacy_limite(self):
        if self.limite_activos is not None:
            object.__setattr__(self, "limite_universo", self.limite_activos)
        return self


def _resolver_sesgo(filtros: ScreenerFiltros) -> str:
    sesgo = normalize_sesgo_screener(filtros.sesgo)
    if sesgo == "any" and filtros.solo_alcistas:
        return "buy"
    return sesgo


def _filtro_rapido_precio_volumen(
    ticker: str,
    precio_min: Optional[float],
    precio_max: Optional[float],
    volumen_min: Optional[float],
) -> bool:
    """Filtro ligero con velas diarias (precio y volumen medio)."""
    if precio_min is None and precio_max is None and volumen_min is None:
        return True
    df = descargar_ohlcv(ticker, timeframe="1D")
    if df is None or len(df) < 5:
        return False
    precio = float(df["Close"].iloc[-1])
    if precio_min is not None and precio < precio_min:
        return False
    if precio_max is not None and precio > precio_max:
        return False
    if volumen_min is not None:
        vol_medio = float(df["Volume"].tail(20).mean())
        if vol_medio < volumen_min:
            return False
    return True


# =============================================================================
# LÓGICA DE ANÁLISIS DE UN TICKER INDIVIDUAL
# =============================================================================
def procesar_analisis_ticker(ticker: str, timeframe: str = "4H", sesgo: str = "any"):
    df = descargar_ohlcv(ticker, timeframe=timeframe)
    if df is None or len(df) < 50:
        return None

    p_act = float(df["Close"].iloc[-1])
    rsi_serie = calcular_rsi(df, 14)
    rsi_v = float(rsi_serie.iloc[-1])
    rsi_prev = float(rsi_serie.iloc[-2])

    ema_serie = calcular_ema(df, 19)
    ema_v = float(ema_serie.iloc[-1])
    cruce_ema = detectar_cruce_precio_ema(df['Close'], ema_serie, 3)

    dir_st, atr_s, banda_st = calcular_supertrend(df, 14, 3.0)
    cruce_st = detectar_cruce_supertrend(dir_st, 3)
    dir_st_last = int(dir_st.iloc[-1]) if not np.isnan(dir_st.iloc[-1]) else 1
    atr_v = float(atr_s.iloc[-1])
    if atr_v <= 0 or np.isnan(atr_v):
        return None

    macd_l, signal_l = calcular_macd(df, 12, 26, 9)
    cruce_macd = detectar_cruce_macd(macd_l, signal_l, 3)

    media_vol20 = df['Volume'].tail(20).mean()
    vol_relativo = float(df['Volume'].iloc[-1] / media_vol20) if media_vol20 > 0 else 1.0

    sop, res, d_res, d_sop, evento_p = detectar_niveles(df, ventana=40)
    patron_geo = detectar_patron_geometrico(df, ventana=15)
    fiab_patron = FIABILIDAD_PATRONES.get(patron_geo, "—")

    senales_bull = sum([cruce_ema == "alcista", cruce_st == "alcista", cruce_macd == "alcista", evento_p in EVENTOS_ALCISTAS])
    senales_bear = sum([cruce_ema == "bajista", cruce_st == "bajista", cruce_macd == "bajista", evento_p in EVENTOS_BAJISTAS])

    dist_res_pct = ((res - p_act) / p_act) * 100 if res > p_act else 999
    dist_sop_pct = ((p_act - sop) / p_act) * 100 if sop < p_act else 999

    if senales_bull >= senales_bear:
        nivel_clave = res if res > p_act else None
        direccion_nivel = "resistencia"
        distancia_pct = dist_res_pct
        direccion = "Alcista 🟢"
        accion_setup = "BUY"
    else:
        nivel_clave = sop if sop < p_act else None
        direccion_nivel = "soporte"
        distancia_pct = dist_sop_pct
        direccion = "Bajista 🔴"
        accion_setup = "SELL"

    distancia_atr = (distancia_pct / 100 * p_act) / atr_v if atr_v > 0 else 999
    atr_pct = (atr_v / p_act) * 100
    factor_comp = calcular_compresion(df)

    ruptura_reciente = False
    dias_desde_ruptura = None
    if direccion_nivel == "resistencia":
        for i in range(1, 4):
            if df['Close'].iloc[-i] > res:
                ruptura_reciente = True
                dias_desde_ruptura = i - 1
                break
    else:
        for i in range(1, 4):
            if df['Close'].iloc[-i] < sop:
                ruptura_reciente = True
                dias_desde_ruptura = i - 1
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
        modalidad = "MERCADO" if distancia_atr < 0.3 else "LIMIT"
        dias_estimados = "ya roto"
        estado_visual = "🔥 ROMPIENDO AHORA" if dias_desde_ruptura == 0 else "🎯 RECIÉN ROTO"
    elif tipo_setup == "inminente":
        modalidad = "STOP"
        dias_estimados = estimar_dias_hasta_ruptura(distancia_pct, atr_pct, factor_comp)
        estado_visual = "⏳ INMINENTE"
    else:
        modalidad = "VIGILAR"
        dias_estimados = estimar_dias_hasta_ruptura(distancia_pct, atr_pct, factor_comp)
        estado_visual = "👀 VIGILAR"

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
    score = score_pack["score"]
    accion = score_pack["accion_orientada"]

    dec = decimales_activo(ticker, p_act)

    # ── Plan operativo ────────────────────────────────────────────────────────
    # Antes aquí había esto:
    #     sl  = p_act - atr*1.5   ·   tp1 = p_act + atr*2.0
    # O sea: la entrada era SIEMPRE el precio de este instante y el stop una
    # distancia fija desde ahí. Daba igual que el activo acabara de romper y se
    # hubiera ido tres ATR (entrabas tarde y con el stop lejísimos), que todavía
    # no hubiera roto nada (entrabas antes de tiempo), o que el soporte de verdad
    # estuviera justo por debajo del stop (te barría el ruido).
    #
    # Y lo peor: todo lo que hace falta para decidirlo bien ya estaba calculado
    # unas líneas más arriba —soportes, resistencias, patrón, tipo de setup— y no
    # se usaba. El análisis llegaba a decir "modalidad: STOP" y a continuación
    # proponía una entrada a precio de mercado, que es justo lo contrario.
    #
    # Ahora la entrada sale del momento del movimiento y de la estructura, el
    # stop se pone detrás del nivel que invalidaría la idea, y el objetivo en el
    # siguiente sitio donde es razonable que el precio se frene. Cuando no hay
    # un punto sensato para entrar, no se inventa ninguno.
    niveles_mapa = mapa_de_niveles(df, atr_v, ventana=150)
    plan = construir_plan_operativo(
        precio=p_act,
        accion=accion,
        atr=atr_v,
        tipo_setup=tipo_setup,
        nivel_clave=nivel_clave,
        niveles=niveles_mapa,
        patron=patron_geo,
        decimales=dec,
    )

    # La modalidad la manda el plan: es quien de verdad sabe si hay que entrar a
    # mercado, dejar una orden esperando o no hacer nada.
    if plan["modalidad"] != "ESPERAR":
        modalidad = plan["modalidad"]
    elif not plan["operable"]:
        modalidad = "VIGILAR"

    sl = plan["sl"]
    tp1 = plan["tp1"]
    tp2 = plan["tp2"]
    ratio_rb = plan["ratio_rb"] if plan["ratio_rb"] is not None else 0.0

    cambio_pct_20 = None
    if len(df) >= 20:
        base_20 = float(df["Close"].iloc[-20])
        if base_20 > 0:
            cambio_pct_20 = round((p_act / base_20 - 1) * 100, 1)
    ema50_v = float(df["Close"].ewm(span=50, adjust=False).mean().iloc[-1])

    return {
        "ticker": ticker,
        "precio": _r(p_act, dec),
        "decimales": dec,
        "soporte": _r(float(sop), dec),
        "resistencia": _r(float(res), dec),
        "cambio_pct_20": cambio_pct_20,
        "cruce_ema50": "alcista" if p_act > ema50_v else "bajista",
        "direccion": direccion,
        "accion": accion,
        "accion_setup": accion_setup,
        "score": score,
        "score_buy": score_pack["score_buy"],
        "score_sell": score_pack["score_sell"],
        "tipo_setup": tipo_setup,
        "estado_visual": estado_visual,
        "modalidad": modalidad,
        "nivel_clave": _r(nivel_clave, dec) if nivel_clave else _r(p_act, dec),
        "distancia_pct": round(distancia_pct, 2) if distancia_pct != 999 else 0.0,
        "distancia_atr": round(distancia_atr, 2) if distancia_atr != 999 else 0.0,
        "dias_estimados": dias_estimados,
        "atr": _r(atr_v, dec),
        "rsi": round(rsi_v, 1),
        # El bot lee estas tres: sin ellas contaba 0 señales concordantes
        # siempre y la dirección del Supertrend le llegaba vacía.
        "senales_bull": int(senales_bull),
        "senales_bear": int(senales_bear),
        "supertrend_dir": dir_st_last,
        "patron": patron_geo,
        "fiabilidad": fiab_patron,
        "cruce_ema": cruce_ema or "neutro",
        "cruce_supertrend": cruce_st or "neutro",
        "cruce_macd": cruce_macd or "neutro",
        "vol_relativo": round(vol_relativo, 2),
        # Plan operativo: la entrada es la que dicta la estructura, NO el precio
        # de este instante. Cuando no hay entrada razonable, entrada/sl/tp van a
        # null y "operable" es false: quien lo lea sabe que no hay que hacer nada,
        # en vez de encontrarse tres números inventados.
        "ejecucion": {
            "operable":    plan["operable"],
            "modalidad":   plan["modalidad"],
            "entrada":     plan["entrada"],
            "sl":          plan["sl"],
            "tp1":         plan["tp1"],
            "tp2":         plan["tp2"],
            "ratio_rb":    plan["ratio_rb"],
            "invalidacion": plan["invalidacion"],
            "riesgo_atr":  plan["riesgo_atr"],
            "motivo":      plan["motivo"],
            "aviso":       plan["aviso"],
            "precio_actual": _r(p_act, dec),
            "soporte":     _r(float(sop), dec),
            "resistencia": _r(float(res), dec),
            "niveles":     {
                "resistencias": [
                    {"precio": _r(n["precio"], dec), "toques": n["toques"]}
                    for n in niveles_mapa.get("resistencias", [])[:4]
                ],
                "soportes": [
                    {"precio": _r(n["precio"], dec), "toques": n["toques"]}
                    for n in niveles_mapa.get("soportes", [])[:4]
                ],
            },
        }
    }


# =============================================================================
# ENDPOINT 1: ANÁLISIS DE UN TICKER INDIVIDUAL
# =============================================================================
@router.get("/analizar/{ticker}")
def analizar_ticker(ticker: str, timeframe: str = Query("1D", description="4H, 1D, 1S")):
    import logging as _log
    ticker_clean = ticker.strip().upper()
    try:
        resultado = procesar_analisis_ticker(ticker_clean, timeframe=timeframe)
    except Exception as exc:
        _log.getLogger(__name__).exception("procesar_analisis_ticker(%s) falló", ticker_clean)
        raise HTTPException(status_code=503, detail=f"Error analizando {ticker_clean}: {exc}") from exc
    if not resultado:
        raise HTTPException(status_code=404, detail=f"No se pudieron obtener datos para {ticker_clean}")
    return resultado


# =============================================================================
# MVP SQLite — screener con filtros técnicos completos
# =============================================================================
class ScreenerEjecutarBody(BaseModel):
    timeframe: str = "1D"
    top_n: int = Field(30, ge=1, le=500)
    score_minimo: int = Field(0, ge=0, le=100)
    sesgo: str = "any"
    # Precio / volumen
    precio_min: Optional[float] = None
    precio_max: Optional[float] = None
    volumen_min: Optional[float] = None
    sobre_sma200: bool = False
    # RSI
    rsi_min: Optional[float] = None
    rsi_max: Optional[float] = None
    # ADX
    adx_min: Optional[float] = None
    adx_max: Optional[float] = None
    # Estocástico (K)
    stoch_min: Optional[float] = None
    stoch_max: Optional[float] = None
    # Williams %R
    williams_min: Optional[float] = None
    williams_max: Optional[float] = None
    # CCI
    cci_min: Optional[float] = None
    cci_max: Optional[float] = None
    # Setup / posicionamiento pre-movimiento
    tipos_setup: Optional[List[str]] = None           # ["ruptura_fresca","inminente","patron_listo","vigilar"]
    distancia_min_pct: Optional[float] = None
    distancia_max_pct: Optional[float] = None
    # Cruces
    cruce_ema: Optional[str] = None                   # "alcista" | "bajista" | None
    cruce_supertrend: Optional[str] = None
    cruce_macd: Optional[str] = None
    # Universo
    sp500_only: bool = False
    # "acciones" (por defecto) | "multi": divisas, cripto, índices y materias primas
    clase_activo: Optional[str] = None
    # Fundamentales
    cap_band: Optional[str] = None           # "mega" | "large" | "mid" | "small" | "micro"
    pe_min: Optional[float] = None
    pe_max: Optional[float] = None
    peg_max: Optional[float] = None
    eps_creciendo: bool = False
    sales_creciendo: bool = False
    deuda_max: Optional[float] = None
    fcf_positivo: bool = False
    # Filtros avanzados
    bb_pct_b_min: Optional[float] = None
    bb_pct_b_max: Optional[float] = None
    vwap_dist_min: Optional[float] = None
    vwap_dist_max: Optional[float] = None
    ichimoku_cloud: Optional[str] = None      # "above" | "below" | "inside"
    ichimoku_tk: Optional[str] = None         # "alcista" | "bajista" | "neutro"
    market_structure: Optional[str] = None   # "alcista" | "bajista" | "lateral"
    hvol_min: Optional[float] = None
    hvol_max: Optional[float] = None
    patron: Optional[str] = None             # substring del patrón chartista


def _normalizar_timeframe_mvp(raw: str) -> str:
    tf = (raw or "1D").strip().upper()
    if tf == "1W":
        return "1S"
    return tf


@router.get("/screener/cache-status")
def screener_cache_status():
    status = get_cache_status()
    status["universo"] = len(get_universo())
    return status


@router.post("/screener/ejecutar")
def screener_ejecutar(body: ScreenerEjecutarBody | None = None):
    filtros = body or ScreenerEjecutarBody()
    track_screener()
    if cache_vacia():
        raise HTTPException(
            status_code=503,
            detail="Caché del screener vacío. Espera a que termine la ingesta al arrancar el servidor.",
        )
    tf    = _normalizar_timeframe_mvp(filtros.timeframe)
    sesgo = normalize_sesgo_screener(filtros.sesgo)

    clase = (filtros.clase_activo or "acciones").lower()

    # Pre-filtros de calidad de acciones USA: precio ≥ 5 $ y volumen ≥ 500K.
    # No se aplican a multiactivo: una divisa cotiza por debajo de 5 y el
    # proveedor no da volumen para divisas ni índices (devuelve 0), así que
    # estos mínimos los eliminarían todos.
    if clase == "multi":
        _precio_min = filtros.precio_min
        _vol_min    = filtros.volumen_min
    else:
        _precio_min = max(filtros.precio_min or 0.0, 5.0)
        _vol_min    = max(filtros.volumen_min or 0.0, 500_000.0)

    resultados = query_resultados(
        tf,
        top_n          = filtros.top_n,
        score_minimo   = filtros.score_minimo,
        sesgo          = sesgo,
        # Precio / volumen (con pre-filtros de calidad mínimos)
        precio_min     = _precio_min,
        precio_max     = filtros.precio_max,
        volumen_min    = _vol_min,
        sobre_sma200   = filtros.sobre_sma200,
        # RSI
        rsi_min        = filtros.rsi_min,
        rsi_max        = filtros.rsi_max,
        # ADX
        adx_min        = filtros.adx_min,
        adx_max        = filtros.adx_max,
        # Estocástico
        stoch_min      = filtros.stoch_min,
        stoch_max      = filtros.stoch_max,
        # Williams %R
        williams_min   = filtros.williams_min,
        williams_max   = filtros.williams_max,
        # CCI
        cci_min        = filtros.cci_min,
        cci_max        = filtros.cci_max,
        # Setup
        tipos_setup    = filtros.tipos_setup,
        distancia_min_pct = filtros.distancia_min_pct,
        distancia_max_pct = filtros.distancia_max_pct,
        # Cruces
        cruce_ema      = filtros.cruce_ema,
        cruce_supertrend = filtros.cruce_supertrend,
        cruce_macd     = filtros.cruce_macd,
        # Universo
        sp500_only     = filtros.sp500_only,
        clase_activo   = clase,
        # Fundamentales
        cap_band       = filtros.cap_band,
        pe_min         = filtros.pe_min,
        pe_max         = filtros.pe_max,
        peg_max        = filtros.peg_max,
        eps_creciendo  = filtros.eps_creciendo,
        sales_creciendo= filtros.sales_creciendo,
        deuda_max      = filtros.deuda_max,
        fcf_positivo   = filtros.fcf_positivo,
        # Filtros avanzados
        bb_pct_b_min   = filtros.bb_pct_b_min,
        bb_pct_b_max   = filtros.bb_pct_b_max,
        vwap_dist_min  = filtros.vwap_dist_min,
        vwap_dist_max  = filtros.vwap_dist_max,
        ichimoku_cloud = filtros.ichimoku_cloud,
        ichimoku_tk    = filtros.ichimoku_tk,
        market_structure = filtros.market_structure,
        hvol_min       = filtros.hvol_min,
        hvol_max       = filtros.hvol_max,
        patron         = filtros.patron,
    )
    meta = get_cache_status()
    return {
        "timeframe":      tf,
        "total_universo": meta.get("tickers") or len(get_universo()),
        "total":          len(resultados),
        "resultados":     resultados,
        "cache":          meta,
    }


@router.post("/screener/reingestar", dependencies=[Depends(require_admin)])
def screener_forzar_ingesta():
    """Solo admin (local o X-Admin-Token): relanzar ingesta manual."""
    seconds = ejecutar_ingesta()
    return {"ok": True, "segundos": round(seconds, 2), "cache": get_cache_status()}


# =============================================================================
# ENDPOINT 2: BARRIDO MASIVO DEL SCREENER (legacy live yfinance)
# =============================================================================
# El barrido en vivo descarga cientos de tickers: máximo 2 a la vez en todo el servidor
# y 3 por minuto por IP, para que nadie pueda tumbar la API lanzándolo en bucle.
_BARRIDO_SLOTS = threading.BoundedSemaphore(2)


@router.post("/screener/barrido", dependencies=[Depends(rate_limit("barrido", 3, 60))])
def ejecutar_screener(filtros: ScreenerFiltros):
    if not _BARRIDO_SLOTS.acquire(blocking=False):
        raise HTTPException(
            status_code=429,
            detail="Hay otros barridos en curso. Espera unos segundos y vuelve a lanzarlo.",
        )
    try:
        track_screener()
        return _barrido(filtros)
    except Exception:
        track_screener(error=True)
        raise
    finally:
        _BARRIDO_SLOTS.release()


def _barrido(filtros: ScreenerFiltros):
    sesgo = _resolver_sesgo(filtros)
    universo = obtener_universo_base()
    fase = {"universo_total": len(universo)}

    logger.info("[screener] Fase 0 — universo base: %d tickers", len(universo))

    muestra = universo[: filtros.limite_universo]
    fase["muestra_universo"] = len(muestra)
    logger.info("[screener] Fase 1 — muestra a escanear: %d", len(muestra))

    tras_rapido: List[str] = []
    omitidos_rapido = 0
    for ticker in muestra:
        try:
            if _filtro_rapido_precio_volumen(
                ticker,
                filtros.precio_min,
                filtros.precio_max,
                filtros.volumen_min,
            ):
                tras_rapido.append(ticker)
        except Exception as exc:
            omitidos_rapido += 1
            logger.debug("[screener] Filtro rápido omitido %s: %s", ticker, exc)

    fase["tras_filtro_precio_volumen"] = len(tras_rapido)
    fase["omitidos_filtro_rapido"] = omitidos_rapido
    logger.info(
        "[screener] Fase 2 — tras precio/volumen: %d (omitidos %d)",
        len(tras_rapido),
        omitidos_rapido,
    )

    candidatas = []
    errores_analisis = 0
    bajo_score = 0
    for ticker in tras_rapido:
        try:
            res = procesar_analisis_ticker(ticker, timeframe=filtros.timeframe, sesgo=sesgo)
            if not res:
                errores_analisis += 1
                continue
            if res["score"] < filtros.score_minimo:
                bajo_score += 1
                continue
            candidatas.append(res)
        except Exception as exc:
            errores_analisis += 1
            logger.debug("[screener] Análisis omitido %s: %s", ticker, exc)
            continue

    fase["analizados_ok"] = len(candidatas) + bajo_score
    fase["descartados_score_minimo"] = bajo_score
    fase["errores_analisis"] = errores_analisis
    logger.info(
        "[screener] Fase 3 — candidatas score>=%s: %d (bajo score %d, errores %d)",
        filtros.score_minimo,
        len(candidatas),
        bajo_score,
        errores_analisis,
    )

    candidatas.sort(key=lambda x: x["score"], reverse=True)
    entrega = candidatas[: filtros.limite_entrega]
    fase["entrega"] = len(entrega)
    logger.info("[screener] Fase 4 — entrega top %d", len(entrega))

    return {
        "total_escaneados": len(muestra),
        "total_candidatas": len(candidatas),
        "candidatas": entrega,
        "sesgo_aplicado": sesgo,
        "fases": fase,
    }


# =============================================================================
# ENDPOINT: PERSONAS DE LA MESA (IA)
# =============================================================================
@router.get("/agentes/personas")
def listar_personas_mesa():
    """Catálogo de personajes conectados al motor IA (system prompts)."""
    out = []
    for agent_id, row in MESA_PERSONAS.items():
        meta = persona_meta(agent_id)
        cap = ""
        if "Capacidades:" in row["system"]:
            cap = row["system"].split("Capacidades:", 1)[1].split("Reglas:", 1)[0].strip()
        out.append(
            {
                "id": agent_id,
                "nombre": meta["nombre"],
                "rol": meta["rol"],
                "capacidades": cap,
            }
        )
    return {"personas": out}


# =============================================================================
# ENDPOINT: DESPACHO INDIVIDUAL (un trabajador + personalidad IA)
# =============================================================================
@router.post(
    "/agentes/{ticker}/despacho/{slot}",
    dependencies=[Depends(rate_limit("mesa_despacho", 80, 300))],
)
def despacho_individual(
    ticker: str,
    slot: str,
    timeframe: str = Query("1D"),
    body: ResumenEquipoBody | None = None,
    request: Request = None,
):
    ticker_clean = ticker.strip().upper()
    tecnico = procesar_analisis_ticker(ticker_clean, timeframe=timeframe)
    if not tecnico:
        raise HTTPException(status_code=404, detail="No se pudo analizar el activo")
    fund = obtener_fundamentales(ticker_clean) or {}
    datos_ia = _datos_ia_desde_tecnico(tecnico, fund)

    # Inyectar perfil del trader si el usuario está autenticado
    try:
        if request is not None:
            from routers.auth import get_current_user
            from routers.db_users import get_conn
            user = get_current_user(request)
            with get_conn() as conn:
                row = conn.execute(
                    """SELECT risk_pct, rr_min, max_positions, trade_sesgo,
                              max_leverage, max_trades_day, daily_profit_target,
                              max_daily_loss, trailing_drawdown, account_type,
                              funded_rules
                       FROM users WHERE id=?""",
                    (user["id"],)
                ).fetchone()
            datos_ia["trader_profile"] = dict(row) if row else {}
    except Exception:
        datos_ia["trader_profile"] = {}

    resumen = None
    if slot.strip().lower() == "diana" and body:
        resumen = {
            "david": body.david,
            "marcus": body.marcus,
            "elena": body.elena,
            "arthur": body.arthur,
            "sarah": body.sarah,
            "viktor": body.viktor,
            "adrian": body.adrian,
        }
    try:
        payload = agentes.ejecutar_despacho(slot, ticker_clean, datos_ia, resumen)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        import logging as _log
        _log.getLogger(__name__).exception("ejecutar_despacho(%s, %s) falló", slot, ticker_clean)
        raise HTTPException(status_code=503, detail=f"El despacho falló: {exc}") from exc
    payload["datos_tecnicos"] = tecnico
    return payload


# =============================================================================
# ENDPOINT 3: MESA — datos técnicos + posicionamientos estáticos (SIN IA)
# La IA se llama bajo demanda desde POST /agentes/{ticker}/despacho/{slot}
# =============================================================================

def _dictamen_estatico(accion: str, ticker: str, tecnico: dict) -> dict:
    """Aparadores de sala: notas breves del equipo (sin jerga de producto ni IA)."""
    es_alcista = accion in ("BUY", "COMPRA")
    sesgo = "comprador" if es_alcista else "vendedor"
    setup = tecnico.get("tipo_setup", "patrón en formación")
    score = tecnico.get("score", 50)
    rsi = tecnico.get("rsi", "—")
    ej = tecnico.get("ejecucion") or {}
    sl = ej.get("sl") if ej.get("sl") is not None else "—"
    tp1 = ej.get("tp1") if ej.get("tp1") is not None else "—"
    entrada_plan = ej.get("entrada")
    modalidad_plan = (ej.get("modalidad") or "").upper()
    operable_plan = ej.get("operable", False)
    tk = ticker.strip().upper()
    sector = tecnico.get("sector", "su sector")
    patron = tecnico.get("patron", "estructura en formación")
    return {
        "david": (
            f"Comparo {tk} con referentes de {sector}: cribado {score}/100 y setup {setup}. "
            "En el despacho explico si conviene este nombre frente a pares similares."
        ),
        "marcus": (
            f"Lectura de gráfico en {tk}: patrón {patron}, RSI {rsi}, sesgo {sesgo}. "
            "En el despacho desarrollo S/R, volumen e indicadores sin pisar a Elena."
        ),
        "elena": (
            f"Radiografía fundamental de {tk}: salud del negocio y valoración vs sector. "
            "En el despacho no repito técnico ni titulares."
        ),
        "arthur": (
            f"Calendario de {tk}: earnings, ex-div y catalizadores macro que encajan con {sector}. "
            "En el despacho pasado, presente y ventana futura."
        ),
        "sarah": (
            f"Flujos y consenso en {tk}: institucionales, shorts y clima {'alcista' if es_alcista else 'defensivo'} del mercado. "
            "En el despacho objetivos y rotación sectorial."
        ),
        "viktor": (
            # Esta es la nota corta que se ve sin abrir el despacho. Si no hay
            # punto de entrada, lo primero que tiene que leerse es eso, no tres
            # cifras sueltas que inviten a entrar al precio de ahora mismo.
            (f"Ahora mismo no hay entrada: {ej.get('motivo', 'la estructura no da un punto razonable')}. "
             "En el despacho explico qué tendría que pasar para que la hubiera.")
            if not operable_plan else
            (f"Plan de riesgo: entrada {modalidad_plan or 'LIMIT'} en {entrada_plan}, "
             f"SL {sl}, TP1 {tp1}. En el despacho invalidación y tamaño.")
        ),
        "adrian": (
            f"Seguimiento operativo de {tk}: qué puede tumbar la tesis o ampliar la posición. "
            "En el despacho alertas de salida y escenarios próximos."
        ),
        "diana": (
            f"Integro scout, técnico, valoración, eventos, sentimiento, riesgo y seguimiento sobre {tk}. "
            "El visto bueno a entrada/salida está en mi despacho."
        ),
    }


@router.get("/agentes/{ticker}")
def obtener_dictamenes_agentes(ticker: str, timeframe: str = Query("1D", description="4H, 1D, 1S")):
    """
    Devuelve análisis técnico + notas de sala del equipo (respuesta rápida).
    El informe extendido de cada analista se pide desde POST /despacho/{slot}.
    """
    ticker_clean = ticker.strip().upper()
    try:
        tecnico = procesar_analisis_ticker(ticker_clean, timeframe=timeframe)
        if not tecnico:
            raise HTTPException(status_code=404, detail="Error al calcular métricas técnicas del activo")

        accion = tecnico.get("accion", "BUY")
        est = _dictamen_estatico(accion, ticker_clean, tecnico)

        return _json_safe(
            {
                "ticker": ticker_clean,
                "datos_tecnicos": tecnico,
                "dictamenes": {
                    "david":  {"agente": "David Chen",      "rol": "Ojeador",          "dictamen": est["david"]},
                    "marcus": {"agente": "Marcus Vance",    "rol": "Analista Técnico",  "dictamen": est["marcus"]},
                    "elena":  {"agente": "Elena Rostova",   "rol": "Fundamental",       "dictamen": est["elena"]},
                    "arthur": {"agente": "Richard Holt",    "rol": "Macro & Eventos",   "dictamen": est["arthur"]},
                    "sarah":  {"agente": "Sarah Jenkins",   "rol": "Sentimiento",       "dictamen": est["sarah"]},
                    "viktor": {"agente": "Viktor Krum",     "rol": "Gestión de Riesgo", "dictamen": est["viktor"]},
                    "adrian": {"agente": "Adriana Vega",    "rol": "Seguimiento",       "dictamen": est["adrian"]},
                    "diana":  {"agente": "Arthur Pendelton","rol": "Director General",  "dictamen": est["diana"]},
                },
            }
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Mesa agentes falló para %s", ticker_clean)
        raise HTTPException(
            status_code=503,
            detail=f"Error al analizar {ticker_clean}: {str(exc)[:160]}",
        ) from exc
