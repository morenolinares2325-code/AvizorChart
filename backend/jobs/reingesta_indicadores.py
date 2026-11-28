"""
Re-ingesta rápida de indicadores técnicos faltantes.

Lee los tickers ya presentes en SQLite, descarga datos frescos de yfinance
y actualiza los payloads con ADX, Stoch, Williams %R, CCI y el resto de
indicadores del nuevo pipeline.

Uso:
    cd backend
    python jobs/reingesta_indicadores.py [--timeframe 1D] [--solo-tf 1D 1S]
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

# Ajustar path para importaciones internas
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import sqlite3
import yfinance as yf
import pandas as pd

from jobs.screener_store import init_db, upsert_timeframe_rows, _connect, DB_PATH
from modulos.screener_pipeline import analizar_dataframe

# Mapeo timeframe → parámetros yfinance
_TF_MAP = {
    "1H":  ("7d",  "1h"),
    "3H":  ("60d", "1h"),   # Yfinance no tiene 3h, agrupamos en pipeline
    "4H":  ("60d", "1h"),
    "6H":  ("60d", "1h"),
    "12H": ("60d", "1h"),
    "1D":  ("2y",  "1d"),
    "1S":  ("5y",  "1wk"),
}

# Para TFs intradiarios agrupamos velas yfinance
_RESAMPLE_MAP = {
    "3H":  "3h",
    "4H":  "4h",
    "6H":  "6h",
    "12H": "12h",
}

SP500_URL = "https://en.wikipedia.org/wiki/List_of_S%26P_500_companies"
_sp500_set: set[str] | None = None

def _get_sp500() -> set[str]:
    global _sp500_set
    if _sp500_set is None:
        try:
            tables = pd.read_html(SP500_URL)
            _sp500_set = set(tables[0]["Symbol"].str.replace(".", "-", regex=False).tolist())
        except Exception:
            _sp500_set = set()
    return _sp500_set


def _get_tickers_in_db(timeframe: str) -> list[str]:
    """Lee los tickers que ya están en SQLite para ese timeframe."""
    init_db()
    with _connect() as conn:
        rows = conn.execute(
            "SELECT DISTINCT ticker FROM screener_rows WHERE timeframe = ?",
            (timeframe,)
        ).fetchall()
    return [r[0] for r in rows]


def _download_df(ticker: str, timeframe: str) -> pd.DataFrame | None:
    period, interval = _TF_MAP[timeframe]
    try:
        df = yf.download(
            ticker, period=period, interval=interval,
            progress=False, auto_adjust=True, timeout=15,
        )
        if df is None or len(df) < 30:
            return None
        # Aplanar columnas multi-nivel si existen
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = [c[0] for c in df.columns]
        df = df.rename(columns={"Open":"open","High":"high","Low":"low","Close":"close","Volume":"volume"})
        # Remuestrear si es necesario
        if timeframe in _RESAMPLE_MAP:
            resample_rule = _RESAMPLE_MAP[timeframe]
            df = df.resample(resample_rule, closed="right", label="right").agg({
                "open": "first", "high": "max", "low": "min",
                "close": "last", "volume": "sum"
            }).dropna()
        if len(df) < 20:
            return None
        return df
    except Exception:
        return None


def reingestar_timeframe(timeframe: str, batch_size: int = 10, delay: float = 1.0):
    tickers = _get_tickers_in_db(timeframe)
    if not tickers:
        print(f"  [{timeframe}] Sin tickers en SQLite, saltando.")
        return

    sp500 = _get_sp500()
    print(f"  [{timeframe}] {len(tickers)} tickers a re-calcular…")

    ok = 0
    fail = 0
    for i in range(0, len(tickers), batch_size):
        batch = tickers[i:i+batch_size]
        rows_ok = []
        for ticker in batch:
            df = _download_df(ticker, timeframe)
            if df is None:
                fail += 1
                continue
            result = analizar_dataframe(ticker, df, sesgo="any", sp500=(ticker in sp500))
            if result:
                rows_ok.append(result)
                ok += 1
            else:
                fail += 1

        if rows_ok:
            upsert_timeframe_rows(timeframe, rows_ok)

        done = min(i + batch_size, len(tickers))
        pct = done / len(tickers) * 100
        print(f"    [{timeframe}] {done}/{len(tickers)} ({pct:.0f}%)  OK={ok} FAIL={fail}", end="\r")
        time.sleep(delay)

    print(f"\n  [{timeframe}] Completado: {ok} actualizados, {fail} fallidos.")


def main():
    parser = argparse.ArgumentParser(description="Re-ingesta de indicadores técnicos")
    parser.add_argument("--timeframe", nargs="*", default=["1D", "1S"],
                        choices=list(_TF_MAP.keys()),
                        help="Timeframes a procesar (default: 1D 1S)")
    args = parser.parse_args()

    print(f"=== Re-ingesta de indicadores: {args.timeframe} ===")
    print(f"Base de datos: {DB_PATH}")

    for tf in args.timeframe:
        reingestar_timeframe(tf)

    print("\n✓ Re-ingesta completada. Reinicia el servidor backend para usar los datos frescos.")


if __name__ == "__main__":
    main()
