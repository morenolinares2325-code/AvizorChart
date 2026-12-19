"""Lecturas de yFinance, Finnhub y Stooq (fallback).
La clave de Finnhub sale de FINNHUB_API_KEY en backend/.env.
"""

from __future__ import annotations

import io
import os
from datetime import datetime, timedelta, timezone

import pandas as pd
import requests
import yfinance as yf

from cache_layer import (
    TTL_FINNHUB_EARNINGS,
    TTL_FINNHUB_NEWS,
    TTL_FINNHUB_QUOTE,
    TTL_STOOQ_CANDLES,
    TTL_YF_CANDLES,
    TTL_YF_FUNDAMENTALS,
    remember,
)
from market_symbols import resolve_yahoo_symbol


def _track_yf(symbol: str, call_type: str, origin: str | None = None, error: bool = False) -> None:
    try:
        from call_tracker import track_yfinance
        track_yfinance(symbol, call_type, error=error, cached=(origin == "HIT"))
    except Exception:
        pass


# ─── Helpers ──────────────────────────────────────────────────────────────

def _finnhub_key() -> str:
    return os.environ.get("FINNHUB_API_KEY", "").strip().strip('"').strip("'")


def _finnhub_get(path: str, params: dict) -> dict | list:
    """GET a Finnhub con key y timeout estándar. Lanza RuntimeError si no hay key."""
    key = _finnhub_key()
    if not key:
        raise RuntimeError("FINNHUB_API_KEY no está definida en backend/.env")
    params["token"] = key
    r = requests.get(f"https://finnhub.io/api/v1/{path}", params=params, timeout=8)
    r.raise_for_status()
    return r.json()


# ─── Stooq — histórico fallback ───────────────────────────────────────────

def _stooq_symbol(ticker: str) -> str:
    """Convierte ticker a símbolo Stooq (ej. AAPL → AAPL.US, ^GSPC → ^SPX)."""
    t = ticker.upper()
    # Índices conocidos
    _index_map = {
        "^GSPC": "^SPX", "^DJI": "^DJI", "^IXIC": "^NDQ",
        "^RUT": "^RUT", "^VIX": "^VIX",
    }
    if t in _index_map:
        return _index_map[t]
    # Si ya tiene punto (ASML.AS) no tocar
    if "." in t:
        return t
    return f"{t}.US"


def load_stooq_history(ticker: str, period: str = "1y", interval: str = "1d") -> pd.DataFrame:
    """Descarga velas de Stooq (HTTP CSV, sin API key).
    Soporta interval: 1d, 1wk. Para intraday usa yFinance.
    """
    stooq_sym = _stooq_symbol(ticker)

    # Mapeo period → días atrás
    _period_days = {
        "1mo": 30, "3mo": 90, "6mo": 180,
        "1y": 365, "2y": 730, "5y": 1825, "10y": 3650,
    }
    days = _period_days.get(period, 365)

    end   = datetime.now(timezone.utc).date()
    start = end - timedelta(days=days)

    # Stooq solo tiene diario/semanal desde URL
    freq = "d" if interval == "1d" else "w"

    def _pull():
        url = (
            f"https://stooq.com/q/d/l/"
            f"?s={stooq_sym}&d1={start.strftime('%Y%m%d')}"
            f"&d2={end.strftime('%Y%m%d')}&i={freq}"
        )
        r = requests.get(url, timeout=15, headers={"User-Agent": "Mozilla/5.0"})
        r.raise_for_status()
        df = pd.read_csv(io.StringIO(r.text))
        if df.empty or "Close" not in df.columns:
            raise LookupError(f"Stooq sin datos para {stooq_sym}")
        df["Date"] = pd.to_datetime(df["Date"])
        df = df.set_index("Date").sort_index()
        df.columns = [c.capitalize() for c in df.columns]
        return df

    frame, _ = remember("stooq_candles", TTL_STOOQ_CANDLES, f"{stooq_sym}|{period}|{freq}", _pull)
    return frame.copy()


# ─── yFinance — funciones existentes (sin cambios de firma) ───────────────

def load_yfinance_history(symbol: str, period: str, interval: str) -> pd.DataFrame:
    """Velas vía yf.Ticker.history. Fallback automático a Stooq si falla."""
    yahoo = resolve_yahoo_symbol(symbol)

    def _pull():
        history = yf.Ticker(yahoo).history(
            period=period,
            interval=interval,
            auto_adjust=True,
            actions=False,
        )
        if history is None or history.empty:
            raise LookupError(f"Sin velas yF para {symbol}")
        return history

    try:
        frame, origin = remember("yfinance_candles", TTL_YF_CANDLES, f"{yahoo}|{period}|{interval}", _pull)
        _track_yf(yahoo, "history", origin)
        return frame.copy()
    except Exception:
        _track_yf(yahoo, "history", error=True)
        # Fallback Stooq (solo diario/semanal)
        if interval in ("1d", "1wk"):
            return load_stooq_history(symbol, period, interval)
        raise


def load_yfinance_download(ticker: str, period: str, interval: str) -> pd.DataFrame:
    """Velas vía yf.download. Fallback a Stooq si falla y es intervalo diario/semanal."""
    yahoo = resolve_yahoo_symbol(ticker)

    def _pull():
        frame = yf.download(yahoo, period=period, interval=interval, progress=False, auto_adjust=True)
        if frame is None or len(frame) == 0:
            raise LookupError(f"Sin descarga yF para {ticker}")
        return frame

    try:
        frame, origin = remember("yfinance_candles", TTL_YF_CANDLES, f"download|{yahoo}|{period}|{interval}", _pull)
        _track_yf(yahoo, "download", origin)
        return frame.copy()
    except Exception:
        _track_yf(yahoo, "download", error=True)
        if interval in ("1d", "1wk"):
            return load_stooq_history(ticker, period, interval)
        raise


def load_yfinance_info(ticker: str) -> dict:
    """Fundamentales vía yf.Ticker.info. Sin fallback (Stooq no tiene fundamentales)."""
    yahoo = resolve_yahoo_symbol(ticker)

    def _pull():
        info = yf.Ticker(yahoo).info
        if not isinstance(info, dict) or not info:
            raise LookupError(f"Sin fundamentales yF para {ticker}")
        return info

    try:
        info, origin = remember("yfinance_fundamentals", TTL_YF_FUNDAMENTALS, yahoo, _pull)
    except Exception:
        _track_yf(yahoo, "info", error=True)
        raise
    _track_yf(yahoo, "info", origin)
    return dict(info)


# ─── Finnhub — cotización ─────────────────────────────────────────────────

def fetch_finnhub_quote(symbol: str) -> dict:
    """Cotización en tiempo real (~15s delay en tier gratis)."""
    def _pull():
        payload = _finnhub_get("quote", {"symbol": symbol})
        if not isinstance(payload, dict) or payload.get("c") in (None, 0):
            raise LookupError(f"Sin cotización Finnhub para {symbol}")
        return payload

    quote, _ = remember("finnhub_quote", TTL_FINNHUB_QUOTE, symbol.upper(), _pull)
    return dict(quote)


# ─── Finnhub — noticias ───────────────────────────────────────────────────

def fetch_finnhub_news(symbol: str = "") -> list:
    """Noticias por ticker (últimos 7 días) o noticias generales de mercado."""
    def _pull():
        if symbol:
            today = datetime.now(timezone.utc).date()
            payload = _finnhub_get("company-news", {
                "symbol": symbol,
                "from":   (today - timedelta(days=7)).isoformat(),
                "to":     today.isoformat(),
            })
        else:
            payload = _finnhub_get("news", {"category": "general"})
        if not isinstance(payload, list):
            raise LookupError("Finnhub no devolvió lista de noticias")
        return payload

    rows, _ = remember("finnhub_news", TTL_FINNHUB_NEWS, (symbol or "general").upper(), _pull)
    return list(rows)


# ─── Finnhub — earnings calendar ─────────────────────────────────────────

def fetch_finnhub_earnings(symbol: str) -> list:
    """Histórico de earnings (EPS real vs estimado, sorpresa %)."""
    def _pull():
        payload = _finnhub_get("stock/earnings", {"symbol": symbol})
        if not isinstance(payload, list):
            return []
        return payload[:8]  # últimos 8 trimestres

    rows, _ = remember("finnhub_earnings", TTL_FINNHUB_EARNINGS, symbol.upper(), _pull)
    return list(rows)


def fetch_finnhub_earnings_calendar(from_date: str, to_date: str) -> list:
    """Próximos earnings de empresas en un rango de fechas."""
    def _pull():
        payload = _finnhub_get("calendar/earnings", {"from": from_date, "to": to_date})
        return payload.get("earningsCalendar", []) if isinstance(payload, dict) else []

    key = f"{from_date}|{to_date}"
    rows, _ = remember("finnhub_earnings", TTL_FINNHUB_EARNINGS, key, _pull)
    return list(rows)


# ─── Finnhub — recomendaciones de analistas ──────────────────────────────

def fetch_finnhub_recommendations(symbol: str) -> list:
    """Recomendaciones agregadas de analistas (buy/hold/sell counts por mes)."""
    def _pull():
        payload = _finnhub_get("stock/recommendation", {"symbol": symbol})
        if not isinstance(payload, list):
            return []
        return payload[:4]  # últimos 4 meses

    from cache_layer import TTL_FINNHUB_EARNINGS as TTL_RECO
    rows, _ = remember("finnhub_reco", TTL_RECO, symbol.upper(), _pull)
    return list(rows)


# ─── Finnhub — sentimiento insider ───────────────────────────────────────

def fetch_finnhub_insider_sentiment(symbol: str) -> dict:
    """Sentimiento de insiders (MSPR — Monthly Share Purchase Ratio)."""
    def _pull():
        today = datetime.now(timezone.utc).date()
        from_d = (today - timedelta(days=365)).isoformat()
        payload = _finnhub_get("stock/insider-sentiment", {
            "symbol": symbol,
            "from":   from_d,
            "to":     today.isoformat(),
        })
        return payload if isinstance(payload, dict) else {}

    from cache_layer import TTL_FINNHUB_EARNINGS as TTL_SENT
    data, _ = remember("finnhub_reco", TTL_SENT, f"sentiment|{symbol.upper()}", _pull)
    return dict(data)
