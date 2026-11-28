"""
ticker_loader.py
================
Descarga y mantiene la lista maestra de acciones USA desde el FTP oficial
de NASDAQ Trader (sin API key, sin rate-limit).

Fuentes:
  https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt  → tickers NASDAQ
  https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt   → tickers NYSE / AMEX

Uso:
  python ticker_loader.py              # descarga y guarda ticker_universe.json
  python ticker_loader.py --info       # muestra estadísticas sin guardar

Salida:
  data/ticker_universe.json
  data/ticker_universe_meta.json       # fecha de actualización + conteos
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

# ─── Rutas ───────────────────────────────────────────────────────────────────

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
UNIVERSE_FILE = DATA_DIR / "ticker_universe.json"
META_FILE = DATA_DIR / "ticker_universe_meta.json"

# ─── URLs FTP / HTTPS NASDAQ Trader ──────────────────────────────────────────

NASDAQ_URL = "https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt"
OTHER_URL = "https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt"

TIMEOUT = 30  # segundos

# ─── Tipos de valores a excluir ──────────────────────────────────────────────

# En nasdaqlisted.txt la columna "Financial Status" marca con "D" (deficient),
# "E" (delinquent), "Q" (bankruptcy), "N" (normal). Mantenemos "N" y "".
# Excluimos tickers con sufijos típicos de no-acciones ordinarias:
SUFFIX_BLACKLIST = {
    "W",   # warrants
    "R",   # rights
    "P",   # preferred
    "U",   # units
    "Q",   # bankruptcy (legacy suffix)
    "WS",  # warrants
    "WI",  # when-issued
    "VI",  # when-issued
}

# Columnas de nasdaqlisted.txt (separado por |)
# Symbol | Security Name | Market Category | Test Issue | Financial Status |
# Round Lot Size | ETF | NextShares
#
# Columnas de otherlisted.txt (separado por |)
# ACT Symbol | Security Name | Exchange | CQS Symbol | ETF | Round Lot Size |
# Test Issue | NASDAQ Symbol


def _fetch_text(url: str) -> list[str]:
    """Descarga texto plano desde la URL y devuelve líneas."""
    req = urllib.request.Request(url, headers={"User-Agent": "AvizorChart/1.0"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
    return raw.splitlines()


NAME_BLACKLIST_WORDS = frozenset({
    "warrant", "warrants", "right", "rights", "unit", "units",
    "preferred", "depositary", "note", "notes", "bond", "bonds",
    "debenture", "trust preferred", "senior", "subordinated",
    "redeemable", "perpetual", "contingent",
})

# Sufijos de 1 letra que se añaden al ticker base en NASDAQ/NYSE para no-acciones
# Ej: JPMWW (doble W), SPGPB (preferred B), NVDAW (warrant)
# Solo W (warrants) y R (rights) como sufijo de 5+ letras son sistemáticamente no-acciones
# No incluir P/U/Z — hay acciones legítimas con esas terminaciones
_LAST_CHAR_NONSTOCK = frozenset("WR")


def _is_valid_ticker(symbol: str) -> bool:
    """Descarta tickers con caracteres inusuales o sufijos de no-acciones."""
    if not symbol:
        return False
    # Solo letras mayúsculas (acciones ordinarias USA)
    # Algunos tienen punto: BRK.B, BF.B — los mantenemos
    clean = symbol.replace(".", "")
    if not clean.isalpha() or not clean.isupper():
        return False
    # Sufijo de warrant/preferred/etc. después de punto
    if "." in symbol:
        suffix = symbol.split(".")[-1]
        if suffix in SUFFIX_BLACKLIST:
            return False
    # Tickers de 5+ letras cuyo último carácter es W/R/U/P/Z/L
    # suelen ser warrants, rights, units, preferred en NASDAQ
    if len(symbol) >= 5 and not "." in symbol and symbol[-1] in _LAST_CHAR_NONSTOCK:
        return False
    # Longitud razonable
    if len(symbol) > 6 or len(symbol) < 1:
        return False
    return True


def _name_is_nonstock(name: str) -> bool:
    """True si el nombre sugiere que NO es una acción ordinaria."""
    lower = name.lower()
    return any(word in lower for word in NAME_BLACKLIST_WORDS)


def load_nasdaq_listed(lines: list[str]) -> list[dict[str, Any]]:
    """Parsea nasdaqlisted.txt → lista de acciones NASDAQ."""
    results: list[dict[str, Any]] = []
    # La última línea es un footer "File Creation Time: ..."
    for line in lines[1:]:  # salta cabecera
        if line.startswith("File Creation"):
            break
        parts = line.split("|")
        if len(parts) < 7:
            continue
        symbol = parts[0].strip()
        name = parts[1].strip()
        test_issue = parts[3].strip()
        fin_status = parts[4].strip()
        is_etf = parts[6].strip().upper()

        if test_issue == "Y":
            continue  # issue de prueba
        if is_etf == "Y":
            continue  # ETF
        if fin_status not in ("N", ""):
            continue  # solo estado normal
        if not _is_valid_ticker(symbol):
            continue
        if _name_is_nonstock(name):
            continue

        results.append({"ticker": symbol, "name": name, "exchange": "NASDAQ"})
    return results


def load_other_listed(lines: list[str]) -> list[dict[str, Any]]:
    """Parsea otherlisted.txt → lista de acciones NYSE / AMEX."""
    results: list[dict[str, Any]] = []
    for line in lines[1:]:
        if line.startswith("File Creation"):
            break
        parts = line.split("|")
        if len(parts) < 7:
            continue
        symbol = parts[0].strip()
        name = parts[1].strip()
        exchange_code = parts[2].strip()  # N=NYSE, A=AMEX, P=ARCA, Z=BATS...
        is_etf = parts[4].strip().upper()
        test_issue = parts[6].strip()

        if test_issue == "Y":
            continue
        if is_etf == "Y":
            continue
        # Mantener NYSE (N), AMEX (A) y NYSE ARCA (P) — excluir Z/U/otros
        if exchange_code not in ("N", "A", "P"):
            continue
        if not _is_valid_ticker(symbol):
            continue
        if _name_is_nonstock(name):
            continue

        exchange_map = {"N": "NYSE", "A": "AMEX", "P": "NYSE_ARCA"}
        results.append({
            "ticker": symbol,
            "name": name,
            "exchange": exchange_map.get(exchange_code, exchange_code),
        })
    return results


def download_universe(verbose: bool = True) -> list[dict[str, Any]]:
    """Descarga y combina NASDAQ + NYSE/AMEX. Devuelve lista deduplicada."""
    if verbose:
        print("[ticker_loader] Descargando nasdaqlisted.txt…", flush=True)
    nasdaq_lines = _fetch_text(NASDAQ_URL)

    if verbose:
        print("[ticker_loader] Descargando otherlisted.txt…", flush=True)
    other_lines = _fetch_text(OTHER_URL)

    nasdaq = load_nasdaq_listed(nasdaq_lines)
    other = load_other_listed(other_lines)

    # Deduplicar por ticker (NASDAQ tiene prioridad si aparece en ambos)
    seen: set[str] = set()
    combined: list[dict[str, Any]] = []
    for item in nasdaq + other:
        t = item["ticker"]
        if t not in seen:
            seen.add(t)
            combined.append(item)

    combined.sort(key=lambda x: x["ticker"])

    if verbose:
        nasdaq_count = len(nasdaq)
        other_count = len(other)
        total = len(combined)
        print(
            f"[ticker_loader] NASDAQ: {nasdaq_count} | NYSE/AMEX: {other_count} | "
            f"Total único: {total}",
            flush=True,
        )

    return combined


def save_universe(universe: list[dict[str, Any]]) -> None:
    """Guarda la lista maestra en data/ticker_universe.json."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    # Solo tickers para el ingestor
    tickers_only = [item["ticker"] for item in universe]

    with open(UNIVERSE_FILE, "w", encoding="utf-8") as f:
        json.dump(tickers_only, f, ensure_ascii=False)

    # Meta con nombre + exchange para posibles filtros futuros
    with open(META_FILE, "w", encoding="utf-8") as f:
        json.dump(
            {
                "updated_at": datetime.now(timezone.utc).isoformat(),
                "total": len(universe),
                "breakdown": {
                    "NASDAQ": sum(1 for x in universe if x["exchange"] == "NASDAQ"),
                    "NYSE": sum(1 for x in universe if x["exchange"] == "NYSE"),
                    "AMEX": sum(1 for x in universe if x["exchange"] == "AMEX"),
                    "NYSE_ARCA": sum(1 for x in universe if x["exchange"] == "NYSE_ARCA"),
                },
                "universe": universe,  # nombre + exchange completos
            },
            f,
            ensure_ascii=False,
            indent=2,
        )

    print(f"[ticker_loader] Guardado en {UNIVERSE_FILE} ({len(tickers_only)} tickers)")
    print(f"[ticker_loader] Metadata en {META_FILE}")


# ─── Lista de respaldo embebida (~600 acciones USA más líquidas) ──────────────
# Usada si UNIVERSE_FILE no existe y la descarga falla.
# Cubre S&P 500 líderes + grandes caps NASDAQ + NYSE relevantes para trading.

_FALLBACK_TICKERS: list[str] = [
    # Mega-cap tech
    "AAPL","MSFT","GOOGL","GOOG","AMZN","NVDA","META","TSLA","AVGO","ORCL",
    "CRM","CSCO","INTC","AMD","QCOM","TXN","AMAT","LRCX","KLAC","MCHP",
    "SNPS","CDNS","ADI","NXPI","MRVL","ON","MPWR","ENTG","WOLF","QRVO",
    # Software / SaaS
    "NOW","INTU","WDAY","PANW","CRWD","NET","SNOW","DDOG","ZS","OKTA",
    "TEAM","HUBS","TTD","BILL","VEEV","PAYC","ZI","MDB","ESTC","GTLB",
    # Internet / e-commerce
    "NFLX","BKNG","ABNB","UBER","LYFT","DASH","RBLX","COIN","HOOD","SOFI",
    # Financials
    "JPM","BAC","GS","MS","WFC","C","BLK","SCHW","AXP","V","MA","PYPL",
    "SPGI","MCO","CME","ICE","CB","PGR","ALL","TRV","MET","PRU","AFL",
    "USB","PNC","TFC","COF","DFS","SYF","BK","STT","NTRS","FI","FIS",
    # Healthcare
    "UNH","LLY","JNJ","ABBV","MRK","PFE","TMO","ABT","BMY","AMGN",
    "GILD","VRTX","REGN","MRNA","BIIB","ILMN","ZBH","EW","ISRG","MDT",
    "BSX","BDX","SYK","HUM","CVS","CI","AET","MOH","CNC","HCA",
    # Consumer
    "AMZN","WMT","COST","TGT","HD","LOW","TJX","ROST","DLTR","DG",
    "MCD","SBUX","YUM","QSR","CMG","DPZ","WING","BJRI","TXRH","EAT",
    "PG","KO","PEP","PM","MO","BTI","MDLZ","KHC","GIS","CPB","CAG",
    "CL","CHD","KMB","CLX","EL","ULTA","LULU","NKE","UAA","VFC",
    # Energy
    "XOM","CVX","COP","EOG","PXD","SLB","HAL","BKR","OXY","MPC",
    "PSX","VLO","HES","DVN","FANG","APA","MRO","OVV","CTRA","PR",
    # Industrials
    "GE","HON","MMM","CAT","DE","EMR","ETN","ROK","PH","ITW",
    "DOV","GWW","FTV","XYL","AME","GNRC","SWK","TT","IR","CARR",
    "OTIS","RTX","LMT","NOC","GD","BA","HII","L3H","TDG","HXL",
    "UPS","FDX","CSX","NSC","UNP","KSU","EXPD","CH","CHRW","XPO",
    # Materials
    "LIN","APD","ECL","SHW","PPG","NEM","GOLD","FCX","AA","ALB",
    "MOS","CF","NUE","STLD","RS","ATI","MP","VALE","RIO","BHP",
    # Real estate
    "AMT","PLD","EQIX","CCI","DLR","PSA","EXR","AVB","EQR","VTR",
    "SPG","O","VICI","WPC","STOR","FR","ELS","UDR","ESS","CPT",
    # Utilities
    "NEE","DUK","SO","D","SRE","AEP","EXC","XEL","WEC","DTE",
    "ETR","PPL","CMS","NI","AES","OGE","PNW","IDA","SR","BKH",
    # Telecom / Media
    "T","VZ","TMUS","CHTR","CMCSA","DIS","PARA","WBD","NWSA","FOX",
    "NFLX","SPOT","SNAP","PINS","MTCH","IAC","ZG","TRIP","EXPE",
    # Semiconductors extended
    "ASML","TSM","MU","WDC","SMCI","NTAP","STX","PSTG","IONQ","QUBT",
    # EV / clean energy
    "TSLA","RIVN","LCID","FSR","NIO","XPEV","LI","NKLA","GOEV","AYRO",
    "PLUG","FCEL","BE","BLDP","ENPH","SEDG","FSLR","ARRY","RUN","NOVA",
    # Biotech / pharma additional
    "ACAD","RARE","SRPT","BLUE","FOLD","EXAS","NTRA","PACB","BEAM","EDIT",
    "CRSP","NTLA","ALNY","IONS","DNLI","KYMR","ARVN","ROIV","LEGN","AXSM",
    # REITs / finance additional
    "BX","KKR","APO","CG","TPG","OWL","ARES","BAM","BN","MKL",
    "RGA","GL","UNM","BHF","FG","CRBG","VOYA","IVZ","AMG","HLNE",
    # Industrials / defense additional
    "LDOS","SAIC","DRS","KTOS","BWXT","HEI","TDG","AXON","TASER","ZURN",
    # Banks regional
    "ZION","CFG","RF","FITB","KEY","HBAN","MTB","WAL","PACW","FHN",
    "EWBC","BOKF","UMBF","CVBF","IBCP","SFNC","HTBK","CCBG","FULT","WSBC",
    # Consumer discretionary additional
    "F","GM","RIVN","LCID","TSLA","HMC","TM","STLA","RACE","ALV",
    "MGA","BWA","APTV","LEA","DAN","SAH","LAD","KMX","AN","GPI",
    # Airlines / travel
    "DAL","UAL","AAL","LUV","JBLU","ALK","SAVE","SKYW","MESA","ULCC",
    "MAR","HLT","H","IHG","WH","HGV","TNL","VAC","VCNX","SHO",
    # E-commerce / tech platforms
    "SHOP","ETSY","EBAY","WISH","BIGC","GDDY","WIX","SQUARESPACE","WEAVE","COVA",
    # Cloud / enterprise
    "MSFT","GOOGL","AMZN","IBM","HPE","HPQ","DELL","NTDOY","SAP","NICE",
    "NICE","CSGP","ZEN","FROG","ESTC","ELASTIC","SUMO","DT","NEWR","HCP",
]

# Deduplicar y limpiar
_FALLBACK_TICKERS = sorted(set(t.strip() for t in _FALLBACK_TICKERS if t.strip()))


def load_saved_tickers() -> list[str]:
    """
    Carga la lista de tickers guardada en disco.
    Si no existe, intenta descargarla; si falla, usa la lista de respaldo embebida.
    """
    if UNIVERSE_FILE.exists():
        with open(UNIVERSE_FILE, encoding="utf-8") as f:
            return json.load(f)

    print("[ticker_loader] No hay universo guardado — descargando desde NASDAQ Trader…")
    try:
        universe = download_universe(verbose=True)
        save_universe(universe)
        with open(UNIVERSE_FILE, encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        print(f"[ticker_loader] ⚠️  Descarga fallida ({e}). Usando lista de respaldo embebida ({len(_FALLBACK_TICKERS)} tickers).")
        return list(_FALLBACK_TICKERS)


def main() -> None:
    parser = argparse.ArgumentParser(description="Descarga universo NYSE + NASDAQ")
    parser.add_argument("--info", action="store_true", help="Mostrar estadísticas sin guardar")
    args = parser.parse_args()

    universe = download_universe(verbose=True)

    if args.info:
        print("\n── Muestra de tickers ──────────────────────────────")
        for item in universe[:20]:
            print(f"  {item['ticker']:<8} {item['exchange']:<12} {item['name'][:50]}")
        print(f"\n  … y {len(universe) - 20} más")
        return

    save_universe(universe)
    print("[ticker_loader] Listo.")


if __name__ == "__main__":
    main()
