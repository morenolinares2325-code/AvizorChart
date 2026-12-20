import os
import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
import pandas as pd

from cache_layer import TTL_YF_CANDLES, cached_response
from market_sources import load_yfinance_history
from market_symbols import FOREX_PAIRS, resolve_yahoo_symbol
from security import rate_limit

router = APIRouter(prefix="/api/market", tags=["Mercado"])

INTERVAL_RE = re.compile(r"^(\d+)(s|m|h|d|w)$")
NATIVE_MINUTE_INTERVALS = {
    1: "1m",
    2: "2m",
    5: "5m",
    15: "15m",
    30: "30m",
    60: "1h",
    90: "90m",
}
PERIOD_BY_SOURCE = {
    "1m": "5d",
    "2m": "5d",
    "5m": "1mo",
    "15m": "1mo",
    "30m": "1mo",
    "90m": "1mo",
    "1h": "2y",
    "1d": "10y",
    "1wk": "max",
    "1mo": "max",
}
YF_PERIOD_CAP = {
    "1m": "7d",
    "2m": "60d",
    "5m": "60d",
    "15m": "60d",
    "30m": "60d",
    "90m": "60d",
    "1h": "2y",
}
PERIOD_RANK = {
    "1d": 1,
    "5d": 2,
    "7d": 3,
    "1mo": 4,
    "60d": 5,
    "3mo": 6,
    "6mo": 7,
    "ytd": 7,
    "1y": 8,
    "2y": 9,
    "5y": 10,
    "10y": 11,
    "max": 12,
}
ALLOWED_PERIODS = set(PERIOD_RANK)


def _sanitize_ticker(raw: str) -> str:
    ticker = raw.strip().upper()
    if not ticker or len(ticker) > 32:
        raise HTTPException(status_code=400, detail="Ticker inválido.")
    allowed = set("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-^=_/")
    if any(char not in allowed for char in ticker):
        raise HTTPException(status_code=400, detail="Ticker contiene caracteres no permitidos.")
    return ticker


def _flatten_ohlcv(df: pd.DataFrame) -> pd.DataFrame:
    if isinstance(df.columns, pd.MultiIndex):
        df = df.copy()
        df.columns = df.columns.get_level_values(0)
    rename = {col: col.capitalize() for col in df.columns if isinstance(col, str) and col.lower() in {"open", "high", "low", "close", "volume"}}
    if rename:
        df = df.rename(columns=rename)
    required = ["Open", "High", "Low", "Close"]
    missing = [col for col in required if col not in df.columns]
    if missing:
        raise HTTPException(
            status_code=500,
            detail=f"La respuesta de mercado no incluye columnas OHLCV: {', '.join(missing)}.",
        )
    if "Volume" not in df.columns:
        df["Volume"] = 0
    return df.dropna(subset=required)


def _is_forex_symbol(symbol: str) -> bool:
    upper = symbol.strip().upper()
    yahoo = resolve_yahoo_symbol(upper)
    return yahoo.endswith("=X") or upper in FOREX_PAIRS


def _repair_forex_ohlc(frame: pd.DataFrame) -> pd.DataFrame:
    """Yahoo FX often reports Open≈Close. Rebuild Open from previous Close so Japanese candles have bodies."""
    if frame.empty or len(frame) < 8:
        return frame
    out = frame.copy()
    body = (out["Close"] - out["Open"]).abs()
    span = (out["High"] - out["Low"]).abs()
    valid = span > 0
    if not bool(valid.any()):
        return out
    ratio = float(body[valid].sum() / span[valid].sum())
    if ratio > 0.22:
        return out
    prev_close = out["Close"].shift(1)
    thin = valid & (body < span * 0.2) & prev_close.notna()
    out.loc[thin, "Open"] = prev_close[thin]
    out["High"] = out[["High", "Open", "Close"]].max(axis=1)
    out["Low"] = out[["Low", "Open", "Close"]].min(axis=1)
    return out


def _resolve_interval(raw: str) -> tuple[str, str, Optional[str], bool]:
    match = INTERVAL_RE.match(raw)
    if not match:
        raise HTTPException(
            status_code=400,
            detail="Intervalo inválido. Usa p.ej. 1m, 15m, 4h, 1d, 1w o un valor personalizado como 45m.",
        )

    amount = int(match.group(1))
    unit = match.group(2)
    if amount < 1 or amount > 365:
        raise HTTPException(status_code=400, detail="El intervalo personalizado está fuera de rango (1–365).")

    if unit == "s":
        raise HTTPException(
            status_code=400,
            detail="Yahoo Finance no publica velas de segundos. El mínimo disponible es 1m.",
        )

    if unit == "w":
        source = "1wk"
        rule = None if amount == 1 else f"{amount}W"
        return source, PERIOD_BY_SOURCE[source], rule, False

    if unit == "d":
        source = "1d"
        rule = None if amount == 1 else f"{amount}D"
        period = "10y" if amount == 1 else "max"
        return source, period, rule, False

    if unit == "h":
        if amount == 1:
            return "1h", PERIOD_BY_SOURCE["1h"], None, True
        rule = f"{amount}h"
        return "1h", "2y", rule, True

    total_minutes = amount
    if total_minutes < 1:
        raise HTTPException(status_code=400, detail="El intervalo mínimo es 1m.")

    source = "1m"
    for minutes, label in sorted(NATIVE_MINUTE_INTERVALS.items(), reverse=True):
        if total_minutes % minutes == 0:
            source = label
            break

    native_minutes = next((mins for mins, label in NATIVE_MINUTE_INTERVALS.items() if label == source), 1)
    rule = None if total_minutes == native_minutes else f"{total_minutes}min"
    period = PERIOD_BY_SOURCE.get(source, "1mo")
    if source == "1h" and total_minutes >= 240:
        period = "2y"
    return source, period, rule, True


def _clamp_period(source_interval: str, requested: str) -> str:
    cap = YF_PERIOD_CAP.get(source_interval, "max")
    if requested == "ytd":
        return requested if PERIOD_RANK.get(cap, 12) >= PERIOD_RANK["6mo"] else cap
    want = PERIOD_RANK.get(requested, 8)
    limit = PERIOD_RANK.get(cap, 12)
    return requested if want <= limit else cap


def _resample_ohlcv(frame: pd.DataFrame, rule: str) -> pd.DataFrame:
    aggregated = (
        frame.resample(rule, label="left", closed="left")
        .agg(
            {
                "Open": "first",
                "High": "max",
                "Low": "min",
                "Close": "last",
                "Volume": "sum",
            }
        )
        .dropna(subset=["Open", "High", "Low", "Close"])
    )
    return aggregated


def _parse_export_date(raw: Optional[str], *, end_of_day: bool) -> Optional["pd.Timestamp"]:
    """Convierte 'YYYY-MM-DD' (o cualquier fecha ISO) a Timestamp naive. 400 si no se puede leer."""
    if not raw:
        return None
    try:
        ts = pd.Timestamp(raw)
    except (ValueError, TypeError) as exc:
        raise HTTPException(status_code=400, detail=f"Fecha inválida: '{raw}'. Usa formato YYYY-MM-DD.") from exc
    if ts.tzinfo is not None:
        ts = ts.tz_convert("UTC").tz_localize(None)
    if end_of_day:
        ts = ts + pd.Timedelta(hours=23, minutes=59, seconds=59)
    return ts


def obtener_velas(
    ticker: str,
    interval: str,
    period: Optional[str] = None,
    start: Optional[str] = None,
    end: Optional[str] = None,
) -> tuple[str, str, str, "pd.DataFrame", bool]:
    """Fuente ÚNICA de velas OHLCV, usada tanto por /candles (Mega Gráfico) como por /export (CSV).

    Hoy lee de yfinance (vía load_yfinance_history). El día que se lea del histórico guardado
    en base de datos, SOLO esta función debe tocarse: ni el endpoint del gráfico ni el de
    exportación cambian.

    Devuelve (symbol, interval_key, resolved_period, frame, include_time) donde `frame` es un
    DataFrame indexado por fecha (DatetimeIndex, sin huecos ni multiíndice) con columnas
    Open/High/Low/Close/Volume. Si se pasan start/end (YYYY-MM-DD), el frame se recorta a ese
    rango tras la descarga.
    """
    symbol = _sanitize_ticker(ticker)
    interval_key = interval.strip().lower()
    source_interval, default_period, resample_rule, include_time = _resolve_interval(interval_key)

    start_ts = _parse_export_date(start, end_of_day=False)
    end_ts = _parse_export_date(end, end_of_day=True)
    if start_ts is not None and end_ts is not None and start_ts > end_ts:
        raise HTTPException(status_code=400, detail="El rango de fechas no es coherente: 'Desde' es posterior a 'Hasta'.")

    requested_period = (period or default_period).strip().lower()
    if start_ts is not None:
        # Con rango de fechas explícito pedimos el máximo histórico disponible para ese
        # intervalo y recortamos después: yfinance no acepta start/end junto a period aquí.
        requested_period = "max"
    if requested_period not in ALLOWED_PERIODS:
        raise HTTPException(
            status_code=400,
            detail=f"Periodo no soportado. Usa: {', '.join(sorted(ALLOWED_PERIODS))}.",
        )
    resolved_period = _clamp_period(source_interval, requested_period)

    try:
        history = load_yfinance_history(symbol, resolved_period, source_interval)
    except LookupError as exc:
        raise HTTPException(
            status_code=400,
            detail=f"No hay velas para {symbol} ({interval_key}/{resolved_period}). Comprueba el ticker.",
        ) from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Fallo al descargar datos de {symbol}: {exc}",
        ) from exc

    if history is None or history.empty:
        raise HTTPException(
            status_code=400,
            detail=f"No hay velas para {symbol} ({interval_key}/{resolved_period}). Comprueba el ticker.",
        )

    frame = _flatten_ohlcv(history)
    if resample_rule:
        if not isinstance(frame.index, pd.DatetimeIndex):
            frame.index = pd.to_datetime(frame.index)
        frame = _resample_ohlcv(frame, resample_rule)
    if _is_forex_symbol(symbol):
        frame = _repair_forex_ohlc(frame)

    if not isinstance(frame.index, pd.DatetimeIndex):
        frame.index = pd.to_datetime(frame.index)
    if frame.index.tzinfo is not None:
        frame.index = frame.index.tz_convert("UTC").tz_localize(None)

    if start_ts is not None or end_ts is not None:
        mask = pd.Series(True, index=frame.index)
        if start_ts is not None:
            mask &= frame.index >= start_ts
        if end_ts is not None:
            mask &= frame.index <= end_ts
        frame = frame.loc[mask.values]

    if frame.empty:
        raise HTTPException(
            status_code=400,
            detail=f"Los datos de {symbol} no contienen velas OHLCV válidas para {interval_key} en ese rango.",
        )

    return symbol, interval_key, resolved_period, frame, include_time


@router.get("/candles")
@cached_response(ttl=TTL_YF_CANDLES, bucket="yfinance_candles")
def get_candles(
    ticker: str = Query(..., description="Símbolo Yahoo Finance, p.ej. NVDA o BTC-USD"),
    interval: str = Query("1d", description="1m, 5m, 15m, 30m, 1h, 4h, 12h, 1d, 1w o personalizado (45m, 2h…)"),
    period: Optional[str] = Query(None, description="Periodo yfinance; si se omite, se infiere del intervalo"),
):
    symbol, interval_key, resolved_period, frame, include_time = obtener_velas(
        ticker=ticker, interval=interval, period=period,
    )

    dates: list[str] = []
    values: list[list[float]] = []
    volumes: list[float] = []
    data: list[list[float]] = []
    candles: list[dict[str, float | int]] = []

    for stamp, row in frame.iterrows():
        ts = pd.Timestamp(stamp)
        if ts.tzinfo is not None:
            ts = ts.tz_convert("UTC").tz_localize(None)
        millis = int(ts.timestamp() * 1000)
        open_px = round(float(row["Open"]), 6)
        close_px = round(float(row["Close"]), 6)
        low_px = round(float(row["Low"]), 6)
        high_px = round(float(row["High"]), 6)
        volume = float(row["Volume"]) if pd.notna(row["Volume"]) else 0.0
        dates.append(ts.strftime("%Y-%m-%d %H:%M") if include_time else ts.strftime("%Y-%m-%d"))
        values.append([open_px, close_px, low_px, high_px])
        volumes.append(volume)
        data.append([millis, open_px, close_px, low_px, high_px, volume])
        candles.append(
            {
                "time": millis // 1000,
                "open": open_px,
                "close": close_px,
                "low": low_px,
                "high": high_px,
                "volume": volume,
            }
        )

    last_close = values[-1][1]
    prev_close = values[-2][1] if len(values) > 1 else last_close
    change_pct = ((last_close - prev_close) / prev_close) * 100 if prev_close else 0.0

    return {
        "ticker": symbol,
        "interval": interval_key,
        "period": resolved_period,
        "dates": dates,
        "values": values,
        "volumes": volumes,
        "data": data,
        "candles": candles,
        "last": last_close,
        "changePct": round(change_pct, 4),
        "count": len(values),
    }


@router.get("/history")
async def get_history(
    ticker: str = Query("NVDA", description="Símbolo bursátil"),
    period: Optional[str] = Query(None, description="Periodo yfinance"),
    interval: str = Query("1d", description="Intervalo temporal"),
):
    return await get_candles(ticker=ticker, interval=interval, period=period)


@router.get("/search")
def search_tickers(
    q: str = Query(..., description="Texto de búsqueda: nombre o ticker"),
    limit: int = Query(8, ge=1, le=20),
):
    """Busca activos en Yahoo Finance usando yfinance.search()."""
    import yfinance as yf
    query = q.strip()
    if not query or len(query) > 50:
        raise HTTPException(status_code=400, detail="Consulta inválida.")
    try:
        raw = yf.search(query, max_results=limit * 2)
        quotes = []
        if isinstance(raw, dict):
            quotes = raw.get("quotes", [])
        elif hasattr(raw, "quotes"):
            quotes = raw.quotes if isinstance(raw.quotes, list) else []
        results = []
        seen: set[str] = set()
        for item in quotes:
            sym = (item.get("symbol") or "").strip().upper()
            if not sym or sym in seen:
                continue
            seen.add(sym)
            results.append({
                "symbol": sym,
                "name": item.get("longname") or item.get("shortname") or sym,
                "type": item.get("quoteType", "").lower(),
                "exchange": item.get("exchange", ""),
            })
            if len(results) >= limit:
                break
        return {"query": query, "results": results}
    except Exception as exc:
        # fallback: devolver lista estática filtrada
        from market_symbols import ALIASES
        q_up = query.upper()
        fallback = [
            {"symbol": sym, "name": sym, "type": "equity", "exchange": ""}
            for sym in sorted(ALIASES.keys())
            if sym.startswith(q_up)
        ][:limit]
        return {"query": query, "results": fallback, "fallback": True}


# ---------------------------------------------------------------------------
# ENDPOINT: Cotizaciones reales + análisis técnico (Score/RSI/Patrón/Timing)
# para /cartera. Reutiliza el MISMO motor que /api/analizar (Screener y
# Búsqueda directa), para que cualquier ticker válido de NASDAQ (o cualquier
# otro mercado soportado) tenga datos reales — no solo un puñado de ejemplos.
# ---------------------------------------------------------------------------
from pydantic import BaseModel as _BaseModel
from typing import List as _List
from modulos.datos import descargar_ohlcv as _dl_ohlcv
from api.screener import procesar_analisis_ticker as _analizar_ticker

class QuotesRequest(_BaseModel):
    tickers: _List[str]

@router.post("/quotes")
def get_quotes(body: QuotesRequest):
    """
    Recibe una lista de tickers y devuelve precio, cambio %, Supertrend y el
    análisis técnico completo (Score Avizor, RSI, Patrón, Timing) en 1D.
    Se usa en /cartera para mostrar datos reales en la watchlist — antes,
    cualquier ticker fuera de un pequeño listado de ejemplo se rellenaba con
    un número inventado a partir del propio nombre del ticker.
    """
    results = []
    for ticker in body.tickers[:50]:  # máximo 50
        try:
            analisis = _analizar_ticker(ticker, timeframe="1D", sesgo="any")
            if analisis is None:
                results.append({"ticker": ticker, "error": "sin datos"})
                continue

            df = _dl_ohlcv(ticker, timeframe="1D")
            prev = float(df["Close"].iloc[-2]) if df is not None and len(df) > 1 else analisis["precio"]
            change_pct = (
                round(((analisis["precio"] - prev) / prev) * 100, 4) if prev else 0.0
            )
            st_signal = "bullish" if analisis["direccion"].startswith("Alcista") else "bearish"

            results.append({
                "ticker": ticker,
                "last": analisis["precio"],
                "changePct": change_pct,
                "supertrend": st_signal,
                "score": analisis["score"],
                "rsi": analisis["rsi"],
                "pattern": analisis["patron"],
                "patternReliability": analisis["fiabilidad"],
                "timing": analisis["tipo_setup"],
                "timingLabel": analisis["estado_visual"],
                "setupRR": analisis["ejecucion"]["ratio_rb"],
                "atrPct": round((analisis["atr"] / analisis["precio"]) * 100, 2) if analisis["precio"] else 0.0,
            })
        except Exception as exc:
            results.append({"ticker": ticker, "error": str(exc)})
    return {"quotes": results}


# ─── Exportación CSV (Mega Gráfico → "Descargar datos") ──────────────────
# Límites de seguridad para /export.
MAX_EXPORT_ROWS = 100_000
_EXPORT_INDICATOR_RE = re.compile(r"^(ema|sma|atr|bollinger|supertrend|vwap)(\d*)(?:x(\d+(?:\.\d+)?))?$")


def _require_export_permission(request: Request) -> None:
    """Punto único para el futuro control de permisos por plan de suscripción.

    Hoy no restringe nada (EXPORT_REQUIRE_PLAN=0 por defecto). Cuando exista el sistema de
    planes, aquí se debe comprobar el plan del usuario autenticado y lanzar 403 si no incluye
    la exportación de datos — el resto del endpoint no necesita cambiar.
    """
    if os.getenv("EXPORT_REQUIRE_PLAN", "0").strip() != "1":
        return
    # TODO: sustituir por la comprobación real de sesión/plan cuando exista.
    raise HTTPException(
        status_code=403,
        detail="La descarga de datos en CSV no está incluida en tu plan actual.",
    )


def _parse_indicator_tokens(raw: Optional[str]) -> list[tuple[str, Optional[int], Optional[float]]]:
    """Convierte 'ema20,atr14,supertrend10x3,vwap' en tuplas (tipo, periodo, multiplicador).

    Los tokens no reconocidos se ignoran en silencio: un indicador mal escrito no debe tumbar
    la descarga del resto de columnas.
    """
    if not raw:
        return []
    tokens: list[tuple[str, Optional[int], Optional[float]]] = []
    seen: set[str] = set()
    for piece in raw.split(","):
        piece = piece.strip().lower()
        if not piece or piece in seen:
            continue
        match = _EXPORT_INDICATOR_RE.match(piece)
        if not match:
            continue
        seen.add(piece)
        kind = match.group(1)
        period = int(match.group(2)) if match.group(2) else None
        mult = float(match.group(3)) if match.group(3) else None
        tokens.append((kind, period, mult))
    return tokens


def _export_ema(close: pd.Series, period: int) -> pd.Series:
    return close.ewm(span=period, adjust=False).mean()


def _export_true_range(frame: pd.DataFrame) -> pd.Series:
    prev_close = frame["Close"].shift(1)
    return pd.concat(
        [
            frame["High"] - frame["Low"],
            (frame["High"] - prev_close).abs(),
            (frame["Low"] - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)


def _export_atr(frame: pd.DataFrame, period: int) -> pd.Series:
    return _export_true_range(frame).ewm(alpha=1 / period, adjust=False).mean()


def _export_bollinger(close: pd.Series, period: int, num_std: float = 2.0) -> tuple[pd.Series, pd.Series, pd.Series]:
    mid = close.rolling(period).mean()
    std = close.rolling(period).std(ddof=0)
    return mid + num_std * std, mid, mid - num_std * std


def _export_supertrend(frame: pd.DataFrame, period: int, mult: float) -> pd.Series:
    atr = _export_atr(frame, period)
    hl2 = (frame["High"] + frame["Low"]) / 2
    upper_basic = hl2 + mult * atr
    lower_basic = hl2 - mult * atr
    close = frame["Close"]
    n = len(frame)
    final_upper = [0.0] * n
    final_lower = [0.0] * n
    trend = [1] * n
    for i in range(n):
        if i == 0:
            final_upper[i] = float(upper_basic.iloc[i])
            final_lower[i] = float(lower_basic.iloc[i])
            continue
        ub = float(upper_basic.iloc[i])
        lb = float(lower_basic.iloc[i])
        prev_close = float(close.iloc[i - 1])
        final_upper[i] = ub if (ub < final_upper[i - 1] or prev_close > final_upper[i - 1]) else final_upper[i - 1]
        final_lower[i] = lb if (lb > final_lower[i - 1] or prev_close < final_lower[i - 1]) else final_lower[i - 1]
        if trend[i - 1] == 1:
            trend[i] = -1 if float(close.iloc[i]) < final_lower[i] else 1
        else:
            trend[i] = 1 if float(close.iloc[i]) > final_upper[i] else -1
    line = [final_lower[i] if trend[i] == 1 else final_upper[i] for i in range(n)]
    return pd.Series(line, index=frame.index)


def _export_vwap(frame: pd.DataFrame) -> pd.Series:
    typical = (frame["High"] + frame["Low"] + frame["Close"]) / 3
    cum_vol = frame["Volume"].cumsum()
    cum_vol_px = (typical * frame["Volume"]).cumsum()
    safe_cum_vol = cum_vol.where(cum_vol > 0)
    vwap = cum_vol_px / safe_cum_vol
    return vwap.fillna(typical)


def _export_indicator_columns(
    frame: pd.DataFrame, tokens: list[tuple[str, Optional[int], Optional[float]]]
) -> dict[str, pd.Series]:
    columns: dict[str, pd.Series] = {}
    for kind, period, mult in tokens:
        try:
            if kind == "ema":
                p = period or 20
                columns[f"ema{p}"] = _export_ema(frame["Close"], p)
            elif kind == "sma":
                p = period or 20
                columns[f"sma{p}"] = frame["Close"].rolling(p).mean()
            elif kind == "atr":
                p = period or 14
                columns[f"atr{p}"] = _export_atr(frame, p)
            elif kind == "bollinger":
                p = period or 20
                upper, mid, lower = _export_bollinger(frame["Close"], p)
                columns[f"bollinger{p}_sup"] = upper
                columns[f"bollinger{p}_media"] = mid
                columns[f"bollinger{p}_inf"] = lower
            elif kind == "supertrend":
                p = period or 10
                m = mult or 3.0
                mult_tag = f"{m:g}"
                columns[f"supertrend{p}x{mult_tag}"] = _export_supertrend(frame, p, m)
            elif kind == "vwap":
                columns["vwap"] = _export_vwap(frame)
        except Exception:
            # Un indicador roto no debe tumbar el resto de la descarga.
            continue
    return columns


@router.get("/export/{ticker}")
def export_candles_csv(
    ticker: str,
    request: Request,
    interval: str = Query("1d", description="1m, 5m, 15m, 30m, 1h, 4h, 1d, 1w…"),
    start: Optional[str] = Query(None, description="Fecha inicial YYYY-MM-DD"),
    end: Optional[str] = Query(None, description="Fecha final YYYY-MM-DD"),
    indicators: Optional[str] = Query(
        None, description="Lista separada por comas: ema20,sma50,atr14,bollinger20,supertrend10x3,vwap"
    ),
    _rate=Depends(rate_limit("market_export", 20, 60)),
) -> Response:
    """Descarga en CSV las velas OHLCV del activo/temporalidad/rango pedidos.

    Usa obtener_velas() como única fuente de datos (la misma que /candles), así que si el día
    de mañana esa función lee de base de datos en vez de yfinance, esta ruta no cambia.
    """
    _require_export_permission(request)

    symbol, interval_key, _resolved_period, frame, include_time = obtener_velas(
        ticker=ticker, interval=interval, start=start, end=end,
    )

    truncated = len(frame) > MAX_EXPORT_ROWS
    if truncated:
        frame = frame.tail(MAX_EXPORT_ROWS)

    tokens = _parse_indicator_tokens(indicators)
    extra_cols = _export_indicator_columns(frame, tokens)

    out = pd.DataFrame(index=frame.index)
    out["date"] = [
        ts.strftime("%Y-%m-%dT%H:%M:%S") if include_time else ts.strftime("%Y-%m-%d")
        for ts in frame.index
    ]
    out["open"] = frame["Open"].round(6)
    out["high"] = frame["High"].round(6)
    out["low"] = frame["Low"].round(6)
    out["close"] = frame["Close"].round(6)
    out["volume"] = frame["Volume"]
    for name, series in extra_cols.items():
        out[name] = series.reindex(frame.index).round(6)

    csv_text = out.to_csv(index=False, lineterminator="\n")

    desde_tag = frame.index[0].strftime("%Y%m%d")
    hasta_tag = frame.index[-1].strftime("%Y%m%d")
    filename = f"{symbol}_{interval_key}_{desde_tag}_{hasta_tag}.csv"

    headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
    if truncated:
        headers["X-Export-Truncated"] = "1"

    return Response(content=csv_text, media_type="text/csv", headers=headers)
