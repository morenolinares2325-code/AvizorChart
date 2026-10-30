"""Lecturas de Finnhub y yfinance. La clave sale de FINNHUB_API_KEY en backend/.env."""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

import requests
import yfinance as yf

from cache_layer import (
    TTL_FINNHUB_NEWS,
    TTL_FINNHUB_QUOTE,
    TTL_YF_CANDLES,
    TTL_YF_FUNDAMENTALS,
    remember,
)
from market_symbols import resolve_yahoo_symbol


def _finnhub_key() -> str:
    return os.environ.get("FINNHUB_API_KEY", "").strip().strip('"').strip("'")


def load_yfinance_history(symbol: str, period: str, interval: str):
    yahoo = resolve_yahoo_symbol(symbol)

    def _pull():
        history = yf.Ticker(yahoo).history(
            period=period,
            interval=interval,
            auto_adjust=True,
            actions=False,
        )
        if history is None or history.empty:
            raise LookupError(f"Sin velas para {symbol}")
        return history

    frame, _origin = remember(
        "yfinance_candles",
        TTL_YF_CANDLES,
        f"{yahoo}|{period}|{interval}",
        _pull,
    )
    return frame.copy()


def load_yfinance_download(ticker: str, period: str, interval: str):
    yahoo = resolve_yahoo_symbol(ticker)

    def _pull():
        frame = yf.download(yahoo, period=period, interval=interval, progress=False, auto_adjust=True)
        if frame is None or len(frame) == 0:
            raise LookupError(f"Sin descarga para {ticker}")
        return frame

    frame, _origin = remember(
        "yfinance_candles",
        TTL_YF_CANDLES,
        f"download|{yahoo}|{period}|{interval}",
        _pull,
    )
    return frame.copy()


def load_yfinance_info(ticker: str) -> dict:
    yahoo = resolve_yahoo_symbol(ticker)

    def _pull():
        info = yf.Ticker(yahoo).info
        if not isinstance(info, dict) or not info:
            raise LookupError(f"Sin fundamentales para {ticker}")
        return info

    info, _origin = remember("yfinance_fundamentals", TTL_YF_FUNDAMENTALS, yahoo, _pull)
    return dict(info)


def fetch_finnhub_quote(symbol: str) -> dict:
    def _pull():
        key = _finnhub_key()
        if not key:
            raise RuntimeError("FINNHUB_API_KEY no está definida en backend/.env")
        response = requests.get(
            "https://finnhub.io/api/v1/quote",
            params={"symbol": symbol, "token": key},
            timeout=8,
        )
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, dict) or payload.get("c") in (None, 0):
            raise LookupError(f"Sin cotización Finnhub para {symbol}")
        return payload

    quote, _origin = remember("finnhub_quote", TTL_FINNHUB_QUOTE, symbol.upper(), _pull)
    return dict(quote)


def fetch_finnhub_news(symbol: str = "") -> list:
    def _pull():
        key = _finnhub_key()
        if not key:
            raise RuntimeError("FINNHUB_API_KEY no está definida en backend/.env")
        if symbol:
            today = datetime.now(timezone.utc).date()
            response = requests.get(
                "https://finnhub.io/api/v1/company-news",
                params={
                    "symbol": symbol,
                    "from": (today - timedelta(days=7)).isoformat(),
                    "to": today.isoformat(),
                    "token": key,
                },
                timeout=8,
            )
        else:
            response = requests.get(
                "https://finnhub.io/api/v1/news",
                params={"category": "general", "token": key},
                timeout=8,
            )
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, list):
            raise LookupError("Finnhub no devolvió una lista de noticias")
        return payload

    rows, _origin = remember("finnhub_news", TTL_FINNHUB_NEWS, (symbol or "general").upper(), _pull)
    return list(rows)
