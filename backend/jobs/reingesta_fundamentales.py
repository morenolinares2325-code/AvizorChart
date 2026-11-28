"""
Re-ingesta de datos fundamentales para tickers ya presentes en SQLite.

Lee todos los tickers de screener_rows, descarga yf.info en lotes de 25
y actualiza el payload JSON con los campos fundamentales:
    cap_band, market_cap, pe_ratio, peg, eps_growth, sales_growth,
    debt_equity, fcf_positive, operating_margin, short_float

NO re-descarga OHLCV — es solo una actualización de metadatos/fundamentales.
Tiempo estimado: ~2-5 min para 658 tickers (1 lote de 25 cada ~2s).

Uso:
    cd backend
    python jobs/reingesta_fundamentales.py [--batch 25] [--delay 2.0] [--dry-run]
"""
from __future__ import annotations

import argparse
import json
import math
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import sqlite3
import yfinance as yf

from jobs.screener_store import init_db, _connect, DB_PATH


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _safe_float(val) -> float | None:
    try:
        v = float(val)
        return v if v == v else None  # NaN → None
    except (TypeError, ValueError):
        return None


def _cap_band(market_cap: float | None) -> str:
    if not market_cap or market_cap <= 0:
        return "N/D"
    b = market_cap / 1e9  # miles de millones (B)
    if b >= 200:  return "mega"
    if b >= 10:   return "large"
    if b >= 2:    return "mid"
    if b >= 0.3:  return "small"
    return "micro"


def _fetch_fundamentals_lote(tickers: list[str]) -> dict[str, dict]:
    """
    Llama yf.Tickers para un lote (máx 25) y devuelve un dict
    ticker → {cap_band, market_cap, pe_ratio, peg, eps_growth,
               sales_growth, debt_equity, fcf_positive,
               operating_margin, short_float}
    """
    result: dict[str, dict] = {}
    try:
        tobj = yf.Tickers(" ".join(tickers))
        for t in tickers:
            try:
                info = tobj.tickers[t].info
                mc = info.get("marketCap")
                result[t] = {
                    "cap_band":         _cap_band(mc),
                    "market_cap":       float(mc) if mc else None,
                    "pe_ratio":         _safe_float(info.get("trailingPE") or info.get("forwardPE")),
                    "peg":              _safe_float(info.get("pegRatio")),
                    "eps_growth":       _safe_float(info.get("earningsGrowth")),
                    "sales_growth":     _safe_float(info.get("revenueGrowth")),
                    "debt_equity":      _safe_float(info.get("debtToEquity")),
                    "fcf_positive":     bool((info.get("freeCashflow") or 0) > 0),
                    "operating_margin": _safe_float(info.get("operatingMargins")),
                    "short_float":      _safe_float(info.get("shortPercentOfFloat")),
                    "sector":           str(info.get("sector") or "N/D"),
                }
            except Exception:
                result[t] = {}
    except Exception as e:
        print(f"    ⚠  Error lote yfinance: {e}")
        for t in tickers:
            result.setdefault(t, {})
    return result


# ---------------------------------------------------------------------------
# Core
# ---------------------------------------------------------------------------

def get_tickers_unicos() -> list[str]:
    """Devuelve todos los tickers únicos presentes en screener_rows."""
    with _connect() as conn:
        rows = conn.execute("SELECT DISTINCT ticker FROM screener_rows ORDER BY ticker").fetchall()
    return [r[0] for r in rows]


def actualizar_payload_fundamental(
    ticker: str,
    fund: dict,
    conn: sqlite3.Connection,
    dry_run: bool = False,
) -> int:
    """
    Actualiza TODAS las filas (todos los timeframes) de este ticker
    con los campos fundamentales extraídos de fund.
    Devuelve el número de filas actualizadas.
    """
    if not fund:
        return 0

    rows = conn.execute(
        "SELECT timeframe, payload FROM screener_rows WHERE ticker = ?",
        (ticker,)
    ).fetchall()

    updated = 0
    for row in rows:
        tf = row[0]
        try:
            payload = json.loads(row[1])
        except (json.JSONDecodeError, TypeError):
            continue

        # Actualizar campos fundamentales
        payload["cap_band"]         = fund.get("cap_band", "N/D")
        payload["market_cap"]       = fund.get("market_cap")
        payload["peg"]              = fund.get("peg")
        payload["eps_growth"]       = fund.get("eps_growth")
        payload["sales_growth"]     = fund.get("sales_growth")
        payload["debt_equity"]      = fund.get("debt_equity")
        payload["fcf_positive"]     = fund.get("fcf_positive", False)
        payload["operating_margin"] = fund.get("operating_margin")
        # pe_ratio: solo si no estaba ya en el payload
        if payload.get("pe_ratio") is None:
            payload["pe_ratio"] = fund.get("pe_ratio")
        # short_float: solo si no estaba ya
        if payload.get("short_float") is None:
            payload["short_float"] = fund.get("short_float")
        # sector: actualizar si era N/D
        if payload.get("sector") in (None, "N/D", ""):
            payload["sector"] = fund.get("sector", "N/D")

        if not dry_run:
            conn.execute(
                "UPDATE screener_rows SET payload = ? WHERE ticker = ? AND timeframe = ?",
                (json.dumps(payload), ticker, tf)
            )
        updated += 1

    return updated


def run(batch_size: int = 25, delay: float = 2.0, dry_run: bool = False):
    init_db()
    tickers = get_tickers_unicos()
    if not tickers:
        print("⚠  No hay tickers en SQLite. Ejecuta primero la ingesta completa.")
        return

    total = len(tickers)
    lotes = math.ceil(total / batch_size)
    print(f"{'[DRY-RUN] ' if dry_run else ''}=== Re-ingesta fundamentales ===")
    print(f"Base de datos : {DB_PATH}")
    print(f"Tickers       : {total}")
    print(f"Lotes de      : {batch_size}  ({lotes} lotes)")
    print(f"Delay entre   : {delay}s")
    print()

    filas_actualizadas = 0
    tickers_ok = 0
    tickers_fail = 0
    t0 = time.perf_counter()

    with _connect() as conn:
        for i in range(0, total, batch_size):
            lote = tickers[i:i + batch_size]
            lote_num = i // batch_size + 1

            fund_map = _fetch_fundamentals_lote(lote)

            for t in lote:
                fund = fund_map.get(t, {})
                n = actualizar_payload_fundamental(t, fund, conn, dry_run=dry_run)
                if n > 0:
                    filas_actualizadas += n
                    tickers_ok += 1
                else:
                    tickers_fail += 1

            if not dry_run:
                conn.commit()

            done = min(i + batch_size, total)
            pct = done / total * 100
            elapsed = time.perf_counter() - t0
            eta = (elapsed / done) * (total - done) if done > 0 else 0
            print(
                f"  Lote {lote_num:3d}/{lotes}  |  {done:4d}/{total}  ({pct:5.1f}%)"
                f"  |  filas={filas_actualizadas}  |  ETA {eta:.0f}s     ",
                end="\r"
            )

            if i + batch_size < total:
                time.sleep(delay)

    elapsed_total = time.perf_counter() - t0
    print(f"\n\n{'[DRY-RUN] ' if dry_run else ''}✓ Completado en {elapsed_total:.1f}s")
    print(f"  Tickers actualizados : {tickers_ok}")
    print(f"  Tickers sin datos    : {tickers_fail}")
    print(f"  Filas de payload     : {filas_actualizadas}")
    if not dry_run:
        print("\n  Reinicia el servidor backend para que los filtros fundamentales usen datos frescos.")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(
        description="Actualiza datos fundamentales en SQLite sin re-descargar OHLCV"
    )
    parser.add_argument(
        "--batch", type=int, default=25,
        help="Tickers por lote en yf.Tickers (default: 25)"
    )
    parser.add_argument(
        "--delay", type=float, default=2.0,
        help="Segundos de pausa entre lotes (default: 2.0)"
    )
    parser.add_argument(
        "--dry-run", action="store_true",
        help="Simula la actualización sin escribir en SQLite"
    )
    args = parser.parse_args()
    run(batch_size=args.batch, delay=args.delay, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
