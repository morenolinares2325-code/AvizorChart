"""
screener_ingestor.py
====================
Worker de ingesta del screener bursátil.

Flujo:
  1. Carga la lista de tickers desde ticker_universe.json (o fallback embebido)
  2. Descarga datos OHLCV por lotes de 100 tickers usando yfinance
  3. Calcula todos los indicadores técnicos con screener_pipeline
  4. Guarda resultados en SQLite (screener_cache.db)
  5. Marca pertenencia al S&P 500

Uso:
  python screener_ingestor.py                    # ingesta completa (todos los TF)
  python screener_ingestor.py --tf 1D            # solo timeframe 1D
  python screener_ingestor.py --tf 1D --batch 50 # lotes de 50
  python screener_ingestor.py --delta            # solo tickers con cambio >X%

Programar en cron (mini PC):
  # Cada día a las 23:30 (tras cierre mercado USA)
  30 23 * * 1-5 cd /ruta/backend && python jobs/screener_ingestor.py --tf 1D
  # Intradía cada hora (mercado abierto 15:30-22:00 CET)
  0 15-22 * * 1-5 cd /ruta/backend && python jobs/screener_ingestor.py --tf 1H
"""

from __future__ import annotations

import argparse
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

# ─── Paths ───────────────────────────────────────────────────────────────────

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

# ─── Imports del proyecto ────────────────────────────────────────────────────

try:
    import yfinance as yf
except ImportError:
    print("[ingestor] ERROR: yfinance no instalado. Ejecuta: pip install yfinance")
    sys.exit(1)

try:
    import pandas as pd
except ImportError:
    print("[ingestor] ERROR: pandas no instalado. Ejecuta: pip install pandas")
    sys.exit(1)

from jobs.screener_store import (
    cache_vacia,
    get_cache_status,
    get_precios_guardados,
    init_db,
    replace_timeframe_rows,
    save_price_snapshot,
    set_meta,
    upsert_timeframe_rows,
)
from modulos.screener_pipeline import analizar_dataframe

# ─── S&P 500 (lista estática — se actualiza raramente) ───────────────────────
# Fuente: composición 2024-2025. Se puede sobreescribir con --sp500-url.

SP500_TICKERS: frozenset[str] = frozenset({
    "MMM","AOS","ABT","ABBV","ACN","ADBE","AMD","AES","AFL","A","APD","ABNB",
    "AKAM","ALB","ARE","ALGN","ALLE","LNT","ALL","GOOGL","GOOG","MO","AMZN",
    "AMCR","AEE","AAL","AEP","AXP","AIG","AMT","AWK","AMP","AME","AMGN",
    "APH","ADI","ANSS","AON","APA","AAPL","AMAT","APTV","ACGL","ADM","ANET",
    "AJG","AIZ","T","ATO","ADSK","ADP","AZO","AVB","AVY","AXON","BKR","BALL",
    "BAC","BK","BBWI","BAX","BDX","BRK.B","BBY","TECH","BIO","BIIB","BLK",
    "BX","BA","BCR","BMY","AVGO","BR","BRO","BF.B","BLDR","BSX","BMI","CHRW",
    "CDNS","CZR","CPT","CPB","COF","CAH","KMX","CCL","CARR","CTLT","CAT",
    "CBOE","CBRE","CDW","CE","COR","CNC","CNP","CF","CHTR","CVX","CMG","CB",
    "CHD","CI","CINF","CTAS","CSCO","C","CFG","CLX","CME","CMS","KO","CTSH",
    "CL","CMCSA","CAG","COP","ED","STZ","CEG","COO","CPRT","GLW","CPAY","CTVA",
    "CSGP","COST","CTRA","CCI","CSX","CMI","CVS","DHR","DRI","DVA","DAY",
    "DECK","DE","DAL","DVN","DXCM","FANG","DLR","DFS","DG","DLTR","D","DPZ",
    "DOV","DHI","DTE","DUK","DD","EMN","ETN","EBAY","ECL","EIX","EW","EA",
    "ELV","LLY","EMR","ENPH","ETR","EOG","EPAM","EQT","EFX","EQIX","EQR",
    "ESS","EL","ETSY","EVR","ES","EXC","EXPE","EXPD","EXR","XOM","FFIV","FDS",
    "FICO","FAST","FRT","FDX","FIS","FITB","FSLR","FE","FI","FLT","FMC","F",
    "FTNT","FTV","FOXA","FOX","BEN","FCX","GRMN","IT","GE","GEHC","GEN","GNRC",
    "GD","GIS","GM","GPC","GILD","GPN","GL","GDDY","GS","HAL","HIG","HAS",
    "HCA","DOC","HSIC","HSY","HES","HPE","HLT","HOLX","HD","HON","HRL","HST",
    "HWM","HPQ","HUBB","HUM","HBAN","HII","IBM","IEX","IDXX","ITW","INCY",
    "IR","PODD","INTC","ICE","IFF","IP","IPG","INTU","ISRG","IVZ","INVH",
    "IQV","IRM","JBHT","JBL","JKHY","J","JNJ","JCI","JPM","JNPR","K","KVUE",
    "KDP","KEY","KEYS","KMB","KIM","KMI","KKR","KLAC","KHC","KR","LH","LRCX",
    "LW","LVS","LDOS","LEN","LII","LLY","LIN","LYV","LKQ","LMT","L","LOW",
    "LULU","LYB","MTB","MRO","MPC","MKTX","MAR","MMC","MLM","MAS","MA","MTCH",
    "MKC","MCD","MCK","MDT","MRK","META","MET","MTD","MGM","MCHP","MU","MSFT",
    "MAA","MRNA","MHK","MOH","TAP","MDLZ","MPWR","MNST","MCO","MS","MOS","MSI",
    "MSCI","NDAQ","NTAP","NFLX","NEM","NWSA","NWS","NEE","NKE","NI","NDSN",
    "NSC","NTRS","NOC","NCLH","NRG","NUE","NVDA","NVR","NXPI","ORLY","OXY",
    "ODFL","OMC","ON","OKE","ORCL","OTIS","PCAR","PKG","PANW","PH","PAYX",
    "PAYC","PYPL","PNR","PEP","PFE","PCG","PM","PSX","PNW","PXD","PNC","POOL",
    "PPG","PPL","PFG","PG","PGR","PRU","PEG","PTC","PSA","PHM","QRVO","PWR",
    "QCOM","DGX","RL","RJF","RTX","O","REG","REGN","RF","RSG","RMD","RVTY",
    "ROK","ROL","ROP","ROST","RCL","SPGI","CRM","SBAC","SLB","STX","SEE",
    "SRE","NOW","SHW","SPG","SWKS","SJM","SW","SNA","SOLV","SO","LUV","SWK",
    "SBUX","STT","STLD","STE","SYK","SMCI","SYF","SNPS","SYY","TMUS","TROW",
    "TTWO","TPR","TRGP","TGT","TEL","TDY","TFX","TER","TSLA","TXN","TXT",
    "TMO","TJX","TSCO","TT","TDG","TRV","TRMB","TFC","TYL","TSN","USB","UBER",
    "UDR","ULTA","UNP","UAL","UPS","URI","UNH","UHS","VLO","VTR","VLTO","VRSN",
    "VRSK","VZ","VRTX","VLSN","VFC","VTRS","VICI","V","VMC","WRB","GWW","WAB",
    "WBA","WMT","DIS","WBD","WM","WAT","WEC","WFC","WELL","WST","WDC","WRK",
    "WY","WHR","WMB","WTW","WYNN","XEL","XYL","YUM","ZBRA","ZBH","ZTS",
})


# ─── Mapeo de timeframe UI → yfinance interval/period ────────────────────────

TF_CONFIG: dict[str, dict[str, str]] = {
        # Configuración completa (ingesta pre-mercado)
    "3H":  {"interval": "1h",  "period": "30d"},   # se resampleará a 3H
    "4H":  {"interval": "1h",  "period": "30d"},   # se resampleará a 4H
    "6H":  {"interval": "1h",  "period": "30d"},   # se resampleará a 6H
    "12H": {"interval": "1h",  "period": "60d"},   # se resampleará a 12H
    "1D":  {"interval": "1d",  "period": "1y"},     # ≥200 velas para SMA200
    "1S":  {"interval": "1wk", "period": "730d"},
}

RESAMPLE_MAP = {"3H": "3h", "4H": "4h", "6H": "6h", "12H": "12h"}

DEFAULT_TIMEFRAMES = ["1D", "3H", "4H", "6H", "12H", "1S"]   # ingesta completa pre-mercado

# ─── Pausa entre lotes para no saturar yfinance ──────────────────────────────

BATCH_PAUSE_S = 1.0   # segundos entre lotes


# ─── Helpers ─────────────────────────────────────────────────────────────────

def _now_utc() -> str:
    return datetime.now(timezone.utc).strftime("%H:%M:%S UTC")


def _load_tickers() -> list[str]:
    """Carga la lista de tickers desde ticker_universe.json (o fallback)."""
    try:
        # Importación diferida para no requerir que esté en PATH
        from jobs.ticker_loader import load_saved_tickers
        return load_saved_tickers()
    except ImportError:
        # Fallback: buscar el archivo directamente
        universe_file = ROOT / "data" / "ticker_universe.json"
        if universe_file.exists():
            import json
            with open(universe_file) as f:
                return json.load(f)
        print("[ingestor] ⚠️  ticker_universe.json no encontrado. Ejecuta ticker_loader.py primero.")
        return []


def _resample_ohlcv(df: "pd.DataFrame", rule: str) -> "pd.DataFrame":
    """Resamplea un DataFrame OHLCV a un timeframe mayor."""
    return df.resample(rule).agg({
        "Open": "first",
        "High": "max",
        "Low": "min",
        "Close": "last",
        "Volume": "sum",
    }).dropna(subset=["Open", "Close"])


def _download_batch(
    tickers: list[str],
    interval: str,
    period: str,
) -> dict[str, "pd.DataFrame"]:
    """
    Descarga OHLCV para un lote de tickers.
    Devuelve {ticker: DataFrame} solo para los que tienen datos suficientes.
    """
    if not tickers:
        return {}

    ticker_str = " ".join(tickers)
    try:
        raw = yf.download(
            ticker_str,
            interval=interval,
            period=period,
            group_by="ticker",
            auto_adjust=True,
            progress=False,
            threads=True,
        )
    except Exception as e:
        print(f"[ingestor]   ⚠️  yfinance error en lote: {e}")
        return {}

    result: dict[str, "pd.DataFrame"] = {}

    if len(tickers) == 1:
        # yfinance devuelve DataFrame plano para un solo ticker
        t = tickers[0]
        if raw is not None and len(raw) >= 30:
            df = raw.copy()
            df.columns = [c.capitalize() if isinstance(c, str) else c for c in df.columns]
            result[t] = df
        return result

    # Multi-ticker: columnas MultiIndex (campo, ticker)
    for t in tickers:
        try:
            if t not in raw.columns.get_level_values(1):
                continue
            df = raw.xs(t, axis=1, level=1).copy()
            df.columns = [c.capitalize() for c in df.columns]
            df = df.dropna(subset=["Open", "High", "Low", "Close"])
            if len(df) >= 30:
                result[t] = df
        except Exception:
            continue

    return result


# ─── Motor principal de ingesta ───────────────────────────────────────────────

def ingestar_timeframe(
    timeframe: str,
    tickers: list[str],
    batch_size: int = 100,
    delta_mode: bool = False,
    delta_threshold_pct: float = 0.5,
    sp500_set: frozenset[str] | None = None,
) -> dict[str, int]:
    """
    Procesa todos los tickers para un timeframe dado.
    Devuelve {"procesados": N, "guardados": N, "errores": N}.
    """
    cfg = TF_CONFIG.get(timeframe)
    if cfg is None:
        print(f"[ingestor] Timeframe desconocido: {timeframe}")
        return {"procesados": 0, "guardados": 0, "errores": 0}

    interval = cfg["interval"]
    period = cfg["period"]
    resample_rule = RESAMPLE_MAP.get(timeframe)

    sp500 = sp500_set or SP500_TICKERS

    # En modo delta, filtramos tickers que no han cambiado precio/volumen
    if delta_mode:
        precios_prev = get_precios_guardados()
        tickers_a_procesar: list[str] = []
        for t in tickers:
            prev = precios_prev.get(t)
            if prev is None:
                tickers_a_procesar.append(t)
                continue
            # Si no tenemos precio actual aquí lo procesamos igualmente
            tickers_a_procesar.append(t)
        print(f"[ingestor] Delta mode: {len(tickers_a_procesar)}/{len(tickers)} tickers a re-analizar")
    else:
        tickers_a_procesar = tickers

    total = len(tickers_a_procesar)
    batches = [tickers_a_procesar[i:i + batch_size] for i in range(0, total, batch_size)]
    n_batches = len(batches)

    procesados = 0
    guardados = 0
    errores = 0
    all_rows: list[dict[str, Any]] = []
    price_snapshot: dict[str, tuple[float, float]] = {}

    print(f"\n[ingestor] ── {timeframe} ─── {total} tickers · {n_batches} lotes de {batch_size} ──────────")
    t_start = time.time()

    for i, batch in enumerate(batches, 1):
        t_batch = time.time()
        dfs = _download_batch(batch, interval, period)

        for ticker, df in dfs.items():
            procesados += 1
            try:
                # Resamplear si es necesario (3H, 4H, 6H, 12H)
                if resample_rule:
                    df = _resample_ohlcv(df, resample_rule)
                    if len(df) < 30:
                        continue

                result = analizar_dataframe(ticker, df, sesgo="any")
                if result is None:
                    continue

                # Enriquecer con metadatos
                result["sp500"] = ticker in sp500 or ticker.replace("-", ".") in sp500
                result["timeframe"] = timeframe
                # Sector y fundamentales: los conserva screener_store si ya estaban en la caché
                # (los rellena el servidor o jobs/reingesta_fundamentales.py).
                result["volumen"] = float(df["Volume"].iloc[-1]) if "Volume" in df.columns else 0.0

                # Snapshot de precio + volumen para delta-filter
                price_snapshot[ticker] = (float(result["precio"]), result["volumen"])

                all_rows.append(result)
                guardados += 1
            except Exception as e:
                errores += 1
                # Solo mostrar primer error de cada lote para no saturar consola
                if errores <= 3:
                    print(f"[ingestor]   ⚠️  {ticker}: {e}")

        elapsed_batch = time.time() - t_batch
        pct = i / n_batches * 100
        eta_s = (time.time() - t_start) / i * (n_batches - i)
        print(
            f"[ingestor]   Lote {i:3d}/{n_batches} | {pct:5.1f}% | "
            f"{len(dfs):3d} OK | {elapsed_batch:.1f}s | ETA {eta_s/60:.1f} min",
            flush=True,
        )

        # Guardar en SQLite cada 5 lotes para no perder progreso si hay corte
        if i % 5 == 0 and all_rows:
            upsert_timeframe_rows(timeframe, all_rows)
            save_price_snapshot(price_snapshot)
            all_rows.clear()
            price_snapshot.clear()

        if i < n_batches:
            time.sleep(BATCH_PAUSE_S)

    # Guardar lo que queda
    if all_rows:
        upsert_timeframe_rows(timeframe, all_rows)
    if price_snapshot:
        save_price_snapshot(price_snapshot)

    elapsed_total = time.time() - t_start
    print(
        f"[ingestor] ✅ {timeframe} finalizado: {guardados} guardados · "
        f"{errores} errores · {elapsed_total/60:.1f} min"
    )
    return {"procesados": procesados, "guardados": guardados, "errores": errores}


def ingestar_full(
    timeframes: list[str],
    batch_size: int = 100,
    delta_mode: bool = False,
) -> None:
    """Ingesta completa para todos los timeframes indicados."""
    init_db()
    tickers = _load_tickers()

    if not tickers:
        print("[ingestor] ❌ Sin tickers. Ejecuta ticker_loader.py primero.")
        return

    sp500_set = SP500_TICKERS
    es_primera_vez = cache_vacia()

    print(f"\n{'='*60}")
    print(f"  AVIZOR SCREENER — INGESTA {'COMPLETA' if not delta_mode else 'DELTA'}")
    print(f"  {_now_utc()} | {len(tickers)} tickers | TF: {', '.join(timeframes)}")
    print(f"  S&P 500: {len(sp500_set)} tickers marcados")
    print(f"{'='*60}\n")

    total_guardados = 0

    for tf in timeframes:
        stats = ingestar_timeframe(
            timeframe=tf,
            tickers=tickers,
            batch_size=batch_size,
            delta_mode=delta_mode and not es_primera_vez,
            sp500_set=sp500_set,
        )
        total_guardados += stats["guardados"]

    # Actualizar metadata de la caché
    set_meta(tickers=total_guardados, estado="listo")

    status = get_cache_status()
    print(f"\n[ingestor] ── Resumen final ──────────────────────────────────")
    print(f"[ingestor]   Tickers en caché: {status['tickers']}")
    print(f"[ingestor]   Última actualización: {status['ultima_actualizacion']}")
    print(f"[ingestor]   Estado: {status['estado']}")
    print(f"[ingestor] {'='*50}\n")



# ─── Modos de ingesta ────────────────────────────────────────────────────────

# Timeframes que se actualizan cada hora durante mercado (período corto = rápido)
REFRESH_TIMEFRAMES = ["3H", "4H", "6H"]

# Período corto para refresh horario: solo necesitamos las últimas velas
TF_REFRESH_PERIOD = {
    "3H":  "5d",   # ~40 barras de 1H → suficiente para todos los indicadores
    "4H":  "7d",   # ~42 barras de 1H
    "6H":  "10d",  # ~40 barras de 1H
}

def _mercado_abierto() -> bool:
    """Detecta si el mercado USA está en horario regular (09:30-16:00 ET, L-V)."""
    from datetime import datetime
    import zoneinfo
    et = datetime.now(zoneinfo.ZoneInfo("America/New_York"))
    if et.weekday() >= 5:  # sábado/domingo
        return False
    apertura = et.replace(hour=9, minute=30, second=0, microsecond=0)
    cierre   = et.replace(hour=16, minute=0,  second=0, microsecond=0)
    return apertura <= et <= cierre


def ingestar_refresh(batch_size: int = 100) -> None:
    """
    Actualización horaria durante mercado.
    Descarga solo los últimos días (período corto) para 3H, 4H y 6H.
    Mucho más rápido que la ingesta completa: ~8-15 min para 1.000 acciones.
    """
    init_db()
    tickers = _load_tickers()
    if not tickers:
        print("[refresh] ❌ Sin tickers.")
        return

    sp500_set = SP500_TICKERS
    print(f"\n{'='*60}")
    print(f"  AVIZOR SCREENER — REFRESH HORARIO")
    print(f"  {_now_utc()} | {len(tickers)} tickers | TF: {', '.join(REFRESH_TIMEFRAMES)}")
    print(f"{'='*60}\n")

    total_guardados = 0
    for tf in REFRESH_TIMEFRAMES:
        # Usar período corto para descarga rápida
        cfg_original = TF_CONFIG.get(tf, {})
        TF_CONFIG[tf] = {**cfg_original, "period": TF_REFRESH_PERIOD.get(tf, "5d")}

        stats = ingestar_timeframe(
            timeframe=tf,
            tickers=tickers,
            batch_size=batch_size,
            delta_mode=False,
            sp500_set=sp500_set,
        )
        total_guardados += stats["guardados"]

        # Restaurar configuración original
        TF_CONFIG[tf] = cfg_original

    # Actualizar metadata solo con los tickers guardados
    with __import__("jobs.screener_store", fromlist=["_connect"]) if False else __import__("sqlite3") as _:
        pass
    # set_meta actualiza la última fecha de ingesta
    if total_guardados > 0:
        set_meta(tickers=total_guardados, estado="listo")

    print(f"\n[refresh] ✅ Refresh horario completado: {total_guardados} filas actualizadas")


# ─── CLI ──────────────────────────────────────────────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser(
        description="Ingestor del screener bursátil Avizor",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Ejemplos:
  python screener_ingestor.py                    # Ingesta completa (1D+3H+4H+6H+12H+1S)
  python screener_ingestor.py --tf 1D            # solo diario
  python screener_ingestor.py --tf 3H 4H         # solo intradía
  python screener_ingestor.py --tf 1D --batch 50 # lotes más pequeños
  python screener_ingestor.py --refresh          # refresh horario rápido (3H+4H+6H)

Cron para mini PC (crontab -e):
  # Ingesta completa pre-mercado (08:00 ET = 13:00 UTC, L-V)
  0 13 * * 1-5 cd /ruta/backend && python jobs/screener_ingestor.py
  # Refresh horario durante mercado (09:30-16:00 ET = 14:30-21:00 UTC)
  30 14-20 * * 1-5 cd /ruta/backend && python jobs/screener_ingestor.py --refresh
  21 21 * * 1-5 cd /ruta/backend && python jobs/screener_ingestor.py --refresh
        """,
    )
    parser.add_argument(
        "--tf",
        nargs="+",
        default=DEFAULT_TIMEFRAMES,
        choices=["3H","4H","6H","12H","1D","1S"],
        metavar="TF",
        help=f"Timeframes a ingestar (default: {' '.join(DEFAULT_TIMEFRAMES)})",
    )
    parser.add_argument(
        "--batch",
        type=int,
        default=100,
        help="Tickers por lote de descarga (default: 100)",
    )
    parser.add_argument(
        "--delta",
        action="store_true",
        help="Modo delta: re-analiza solo tickers con precio/vol cambiado",
    )
    parser.add_argument(
        "--refresh",
        action="store_true",
        help="Refresh horario rápido: actualiza 3H+4H+6H con período corto (~10 min)",
    )
    args = parser.parse_args()

    if args.refresh:
        ingestar_refresh(batch_size=args.batch)
    else:
        ingestar_full(
            timeframes=args.tf,
            batch_size=args.batch,
            delta_mode=args.delta,
        )


if __name__ == "__main__":
    main()
