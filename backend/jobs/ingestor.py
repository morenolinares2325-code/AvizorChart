"""
Ingesta batch NYSE + Nasdaq-100 → SQLite (indicadores + score por timeframe).

Ciclo cada 15 minutos durante horario de mercado USA.

ETAPA 1 — Pre-filtro + delta (1 llamada yFinance):
    yf.download(todos_tickers, period="2d", interval="1d")
    1. Filtra tickers con precio < $0.50 o volumen < 50.000 (basura)
    2. Compara precio/volumen con el snapshot guardado en SQLite
    3. Solo pasan a Etapa 2 los que han cambiado significativamente

ETAPA 2 — Análisis completo (3 llamadas yFinance, solo tickers que cambiaron):
    yf.download(cambiados, period="60d",  interval="1d")
    yf.download(cambiados, period="59d",  interval="1h")
    yf.download(cambiados, period="5y",   interval="1wk")
    → análisis técnico → upsert en SQLite (sin borrar el resto)

Resultado: en cada ciclo de 15 min solo se re-analizan 50-150 tickers
(los que realmente han movido), con 4 llamadas a yFinance.
"""

from __future__ import annotations

import logging
import threading
import time

import pandas as pd
import yfinance as yf

from data.universe_builder import get_universo
from jobs.screener_store import (
    SCREENER_TIMEFRAMES,
    cache_vacia,
    get_precios_guardados,
    init_db,
    replace_timeframe_rows,
    save_price_snapshot,
    set_meta,
    touch_rows,
    upsert_timeframe_rows,
)
from modulos.datos import resamplear_a_xh
from modulos.screener_pipeline import analizar_dataframe

logger = logging.getLogger("avizor.ingestor")

# ---------------------------------------------------------------------------
# Configuracion
# ---------------------------------------------------------------------------
PRECIO_MIN   = 0.50
PRECIO_MAX   = 50_000.0
VOLUMEN_MIN  = 50_000

# Delta-filter: umbral para considerar que un ticker ha cambiado
DELTA_PRECIO_PCT = 0.003   # 0.3% variacion en precio
DELTA_VOL_PCT    = 0.20    # 20% variacion en volumen

LOTE_MAX = 500

# Solo una ingesta a la vez (planificador + lanzamiento manual desde admin).
_INGESTA_LOCK = threading.Lock()

_SP500: frozenset[str] | None = None


def _es_sp500(ticker: str) -> bool:
    """Pertenencia al S&P 500 con la misma lista que usa el ingestor por línea de comandos."""
    global _SP500
    if _SP500 is None:
        try:
            from jobs.screener_ingestor import SP500_TICKERS
            _SP500 = SP500_TICKERS
        except Exception:
            _SP500 = frozenset()
    return ticker in _SP500 or ticker.replace("-", ".") in _SP500


_SECTOR_CACHE: dict[str, str] = {}
_FUNDAMENTAL_CACHE: dict[str, dict] = {}  # ticker → {cap_band, pe_ratio, peg, eps_growth, sales_growth, debt_equity, fcf_positive, operating_margin}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _extract_ticker_frame(batch: pd.DataFrame, ticker: str) -> pd.DataFrame | None:
    if batch is None or len(batch) == 0:
        return None
    if isinstance(batch.columns, pd.MultiIndex):
        if ticker not in batch.columns.get_level_values(0):
            return None
        frame = batch[ticker].copy()
    else:
        frame = batch.copy()
    frame = frame.dropna(how="all")
    return frame if len(frame) > 0 else None


def _frames_por_timeframe(
    ticker: str,
    data_1d: pd.DataFrame,
    data_1h: pd.DataFrame,
    data_1w: pd.DataFrame,
) -> dict[str, pd.DataFrame]:
    out: dict[str, pd.DataFrame] = {}
    d1 = _extract_ticker_frame(data_1d, ticker)
    h1 = _extract_ticker_frame(data_1h, ticker)
    w1 = _extract_ticker_frame(data_1w, ticker)

    if h1 is not None and len(h1) > 0:
        if not isinstance(h1.index, pd.DatetimeIndex):
            h1.index = pd.to_datetime(h1.index)
        out["1H"] = h1
        for hours, label in ((3, "3H"), (4, "4H"), (6, "6H"), (12, "12H")):
            try:
                rs = resamplear_a_xh(h1, hours)
                if len(rs) >= 30:
                    out[label] = rs
            except Exception:
                continue

    if d1 is not None and len(d1) >= 30:
        out["1D"] = d1
    if w1 is not None and len(w1) >= 20:
        out["1S"] = w1
    return out


def _cap_band(market_cap: float | None) -> str:
    if not market_cap or market_cap <= 0:
        return "N/D"
    b = market_cap / 1e9  # en miles de millones
    if b >= 200:   return "mega"
    if b >= 10:    return "large"
    if b >= 2:     return "mid"
    if b >= 0.3:   return "small"
    return "micro"


def _load_info(tickers: list[str]) -> None:
    """Carga sector + datos fundamentales desde yf.info (una sola llamada batch)."""
    nuevos = [t for t in tickers if t not in _SECTOR_CACHE]
    for i in range(0, min(len(nuevos), 400), 25):
        lote = nuevos[i:i + 25]
        try:
            tickers_obj = yf.Tickers(" ".join(lote))
            for t in lote:
                try:
                    info = tickers_obj.tickers[t].info
                    _SECTOR_CACHE[t] = str(info.get("sector") or "N/D")
                    mc = info.get("marketCap")
                    _FUNDAMENTAL_CACHE[t] = {
                        "cap_band":        _cap_band(mc),
                        "market_cap":      float(mc) if mc else None,
                        "pe_ratio":        _safe_float(info.get("trailingPE") or info.get("forwardPE")),
                        "peg":             _safe_float(info.get("pegRatio")),
                        "eps_growth":      _safe_float(info.get("earningsGrowth")),
                        "sales_growth":    _safe_float(info.get("revenueGrowth")),
                        "debt_equity":     _safe_float(info.get("debtToEquity")),
                        "fcf_positive":    bool((info.get("freeCashflow") or 0) > 0),
                        "operating_margin":_safe_float(info.get("operatingMargins")),
                        "short_float":     _safe_float(info.get("shortPercentOfFloat")),
                    }
                except Exception:
                    _SECTOR_CACHE[t] = "N/D"
                    _FUNDAMENTAL_CACHE[t] = {}
        except Exception:
            for t in lote:
                _SECTOR_CACHE.setdefault(t, "N/D")
                _FUNDAMENTAL_CACHE.setdefault(t, {})
    # Los que no han entrado en esta tanda (máx. 400 nuevos por ciclo) NO se marcan como
    # conocidos: así el siguiente ciclo sigue con ellos en vez de dejarlos en "N/D" para siempre.


def _safe_float(val) -> float | None:
    try:
        v = float(val)
        return v if v == v else None  # NaN check
    except (TypeError, ValueError):
        return None


# alias para compatibilidad si algo lo llama externamente
def _load_sectors(tickers: list[str]) -> None:
    _load_info(tickers)


def _download_lotes(
    tickers: list[str],
    period: str,
    interval: str,
    lote: int = LOTE_MAX,
) -> pd.DataFrame:
    partes: list[pd.DataFrame] = []
    for i in range(0, len(tickers), lote):
        grupo = tickers[i:i + lote]
        try:
            df = yf.download(
                " ".join(grupo),
                period=period,
                interval=interval,
                group_by="ticker",
                progress=False,
                auto_adjust=True,
                threads=True,
            )
            if df is not None and len(df) > 0:
                partes.append(df)
        except Exception as e:
            logger.warning("[ingestor] Error lote %d-%d (%s/%s): %s", i, i + lote, period, interval, e)
        time.sleep(0.3)

    if not partes:
        return pd.DataFrame()
    if len(partes) == 1:
        return partes[0]
    try:
        return pd.concat(partes, axis=1)
    except Exception:
        return partes[0]


# ---------------------------------------------------------------------------
# ETAPA 1 - Pre-filtro barato + delta-filter
# ---------------------------------------------------------------------------

def _etapa1_prefiltro_y_delta(
    tickers: list[str],
    es_primera_ingesta: bool,
) -> tuple[list[str], dict[str, tuple[float, float]]]:
    logger.info("[ingestor] Etapa 1: snapshot %d tickers (2d/1d)...", len(tickers))
    t0 = time.perf_counter()

    try:
        snap = _download_lotes(tickers, period="2d", interval="1d")
    except Exception as e:
        logger.error("[ingestor] Etapa 1 fallo: %s - analizando universo completo", e)
        return tickers, {}

    if snap is None or len(snap) == 0:
        logger.warning("[ingestor] Etapa 1 sin datos - analizando universo completo")
        return tickers, {}

    precios_guardados: dict[str, tuple[float, float]] = {} if es_primera_ingesta else get_precios_guardados()

    snapshot_actual: dict[str, tuple[float, float]] = {}
    para_analizar: list[str] = []

    for ticker in tickers:
        try:
            frame = _extract_ticker_frame(snap, ticker)
            if frame is None or len(frame) == 0:
                continue

            ultima = frame.iloc[-1]
            precio = float(ultima.get("Close", 0) or ultima.get("close", 0) or 0)
            volumen = float(ultima.get("Volume", 0) or ultima.get("volume", 0) or 0)

            if precio < PRECIO_MIN or precio > PRECIO_MAX:
                continue
            if volumen < VOLUMEN_MIN:
                continue

            snapshot_actual[ticker] = (precio, volumen)

            if es_primera_ingesta:
                para_analizar.append(ticker)
                continue

            previo = precios_guardados.get(ticker)
            if previo is None:
                para_analizar.append(ticker)
                continue

            precio_prev, vol_prev = previo
            if precio_prev == 0:
                para_analizar.append(ticker)
                continue

            cambio_precio = abs(precio - precio_prev) / precio_prev
            cambio_vol    = abs(volumen - vol_prev) / max(vol_prev, 1)

            if cambio_precio >= DELTA_PRECIO_PCT or cambio_vol >= DELTA_VOL_PCT:
                para_analizar.append(ticker)

        except Exception:
            continue

    elapsed = time.perf_counter() - t0
    logger.info(
        "[ingestor] Etapa 1 en %.1fs: %d/%d pasan filtro -> %d con delta significativo",
        elapsed, len(snapshot_actual), len(tickers), len(para_analizar),
    )
    return para_analizar, snapshot_actual


# ---------------------------------------------------------------------------
# ETAPA 2 - Analisis completo
# ---------------------------------------------------------------------------

def _etapa2_analisis(tickers: list[str]) -> dict[str, list[dict]]:
    logger.info("[ingestor] Etapa 2: analisis completo %d tickers...", len(tickers))
    t0 = time.perf_counter()

    # 1 año de diario: hacen falta ≥200 velas para la SMA200 y ≥50 para la compresión.
    data_1d = _download_lotes(tickers, period="1y",  interval="1d")
    data_1h = _download_lotes(tickers, period="59d", interval="1h")
    data_1w = _download_lotes(tickers, period="5y",  interval="1wk")

    _load_info(tickers)

    por_tf: dict[str, list[dict]] = {tf: [] for tf in SCREENER_TIMEFRAMES}
    ok_tickers = 0

    for ticker in tickers:
        frames = _frames_por_timeframe(ticker, data_1d, data_1h, data_1w)
        if not frames:
            continue
        ok_tickers += 1
        sector = _SECTOR_CACHE.get(ticker, "N/D")
        for tf, frame in frames.items():
            if tf not in por_tf:
                continue
            row = analizar_dataframe(ticker, frame, sesgo="any")
            if not row:
                continue
            row["sector"] = sector
            row["sp500"] = _es_sp500(ticker)
            row["timeframe"] = tf
            # Enriquecer con fundamentales (misma info que el sector, sin coste extra)
            fund = _FUNDAMENTAL_CACHE.get(ticker, {})
            row["cap_band"]         = fund.get("cap_band", "N/D")
            row["market_cap"]       = fund.get("market_cap")
            row["pe_ratio"]         = fund.get("pe_ratio")   if row.get("pe_ratio") is None else row["pe_ratio"]
            row["peg"]              = fund.get("peg")
            row["eps_growth"]       = fund.get("eps_growth")
            row["sales_growth"]     = fund.get("sales_growth")
            row["debt_equity"]      = fund.get("debt_equity")
            row["fcf_positive"]     = fund.get("fcf_positive", False)
            row["operating_margin"] = fund.get("operating_margin")
            row["short_float"]      = fund.get("short_float") if row.get("short_float") is None else row["short_float"]
            por_tf[tf].append(row)

    elapsed = time.perf_counter() - t0
    logger.info("[ingestor] Etapa 2 en %.1fs - %d tickers con datos", elapsed, ok_tickers)
    return por_tf


# ---------------------------------------------------------------------------
# Funcion principal
# ---------------------------------------------------------------------------

def ejecutar_ingesta(forzar_completa: bool = False) -> float:
    """
    Pipeline con delta-filter para ciclos de 15 minutos.

    Primera ingesta o forzar_completa=True:
        -> Analiza todos los tickers que pasan filtro basico
        -> replace_timeframe_rows (reemplaza todo en SQLite)

    Ciclos delta:
        -> Solo analiza tickers con cambio precio > 0.3% o volumen > 20%
        -> upsert_timeframe_rows (actualiza solo los cambiados)
    """
    if not _INGESTA_LOCK.acquire(blocking=False):
        logger.info("[ingestor] Ya hay una ingesta en curso - se omite esta llamada")
        return 0.0
    try:
        return _ejecutar_ingesta(forzar_completa)
    finally:
        _INGESTA_LOCK.release()


def _ejecutar_ingesta(forzar_completa: bool = False) -> float:
    init_db()
    todos = get_universo()
    t0 = time.perf_counter()

    es_primera = cache_vacia() or forzar_completa
    set_meta(len(todos), "actualizando")
    logger.info(
        "[ingestor] Inicio %s - universo %d tickers",
        "COMPLETA" if es_primera else "delta",
        len(todos),
    )

    # Etapa 1
    para_analizar, snapshot_actual = _etapa1_prefiltro_y_delta(todos, es_primera)

    # El snapshot de referencia solo avanza para lo que se re-analiza. Antes se guardaba
    # entero en cada ciclo y un valor que subía un 0,2% cada 15 min nunca se re-analizaba.
    a_guardar = {t: snapshot_actual[t] for t in para_analizar if t in snapshot_actual}
    if a_guardar:
        save_price_snapshot(a_guardar)

    # Revisados sin cambio relevante: sus filas siguen vigentes.
    if not es_primera:
        analizar_set = set(para_analizar)
        touch_rows([t for t in snapshot_actual if t not in analizar_set])

    if not para_analizar:
        logger.info("[ingestor] Sin cambios significativos - SQLite al dia")
        set_meta(len(todos), "listo")
        return time.perf_counter() - t0

    # Etapa 2
    por_tf = _etapa2_analisis(para_analizar)

    # Persistir
    if es_primera:
        for tf in SCREENER_TIMEFRAMES:
            replace_timeframe_rows(tf, por_tf.get(tf, []))
            logger.info("[ingestor] TF %s -> %d filas (completo)", tf, len(por_tf.get(tf, [])))
    else:
        total_upsert = 0
        for tf in SCREENER_TIMEFRAMES:
            filas = por_tf.get(tf, [])
            upsert_timeframe_rows(tf, filas)
            total_upsert += len(filas)
        logger.info("[ingestor] Upsert delta: %d filas actualizadas", total_upsert)

    elapsed = time.perf_counter() - t0
    set_meta(len(todos), "listo")
    logger.info(
        "[ingestor] Ciclo %s en %.1fs (universo %d -> analizados %d)",
        "completo" if es_primera else "delta",
        elapsed,
        len(todos),
        len(para_analizar),
    )
    return elapsed


def ensure_cache_ready() -> None:
    init_db()
    if cache_vacia():
        ejecutar_ingesta(forzar_completa=True)
