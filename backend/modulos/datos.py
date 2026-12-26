import io
import time
from datetime import datetime
import pandas as pd
import requests
from market_sources import (
    fetch_finnhub_earnings,
    fetch_finnhub_quote,
    fetch_finnhub_recommendations,
    load_stooq_history,
    load_yfinance_download,
    load_yfinance_info,
)

def parametros_descarga(timeframe: str):
    """
    (periodo, intervalo, horas_de_reagrupado) para cada temporalidad.

    Faltaban 6H, 8H y 12H: al pedirlas, el mapeo caía en el valor por defecto y
    devolvía velas DIARIAS sin avisar. El usuario creía estar analizando en 6
    horas y estaba analizando en diario. Para las temporalidades largas se pide
    más histórico, porque reagrupar 3 meses de velas de 1 hora en velas de 12
    horas deja demasiadas pocas barras para las medias largas.
    """
    mapeo = {
        "1H":  ("3mo", "1h", None),
        "2H":  ("3mo", "1h", 2),
        "3H":  ("3mo", "1h", 3),
        "4H":  ("6mo", "1h", 4),
        "6H":  ("2y",  "1h", 6),
        "8H":  ("2y",  "1h", 8),
        "12H": ("2y",  "1h", 12),
        "1D":  ("1y",  "1d", None),
        "1S":  ("5y",  "1wk", None),
    }
    return mapeo.get(timeframe, ("1y", "1d", None))

def resamplear_a_xh(df_1h: pd.DataFrame, horas: int) -> pd.DataFrame:
    return df_1h.copy().resample(f"{horas}h").agg({
        'Open': 'first',
        'High': 'max',
        'Low': 'min',
        'Close': 'last',
        'Volume': 'sum'
    }).dropna()

def descargar_ohlcv(ticker: str, timeframe: str = "1H"):
    periodo, intervalo, horas = parametros_descarga(timeframe)
    try:
        df = load_yfinance_download(ticker, periodo, intervalo)
        if df is None or len(df) == 0:
            return None
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = df.columns.get_level_values(0)
        df = df.dropna()
        if len(df) == 0:
            return None
        if horas is not None:
            df = resamplear_a_xh(df, horas)
        return df
    except Exception:
        return None

def es_ticker_valido(t: str) -> bool:
    if not t.replace("-", "").isalpha(): 
        return False
    if not (1 <= len(t) <= 6): 
        return False
    if "-" in t:
        partes = t.split("-")
        if len(partes) == 2 and 1 <= len(partes[1]) <= 2: 
            return False
    return True

def obtener_universo_base():
    """Universo USA: S&P 500, Nasdaq (Nasdaq-100) y NYSE — los tres mercados del ojeador."""
    tickers = set()
    headers = {"User-Agent": "Mozilla/5.0"}
    
    # 1. S&P 500
    try:
        r = requests.get("https://en.wikipedia.org/wiki/List_of_S%26P_500_companies", headers=headers, timeout=12)
        df_sp = pd.read_html(io.StringIO(r.text))[0]
        col = "Symbol" if "Symbol" in df_sp.columns else df_sp.columns[0]
        tickers.update(df_sp[col].astype(str).str.strip().str.replace(".", "-", regex=False).tolist())
    except Exception:
        pass
        
    # 2. Nasdaq-100
    try:
        r2 = requests.get("https://en.wikipedia.org/wiki/Nasdaq-100", headers=headers, timeout=12)
        for t in pd.read_html(io.StringIO(r2.text)):
            for col_n in ["Ticker", "Symbol"]:
                if col_n in t.columns and len(t) > 50:
                    tickers.update(t[col_n].astype(str).str.strip().str.replace(".", "-", regex=False).tolist())
                    break
    except Exception:
        pass

    # 3. NYSE
    try:
        r3 = requests.get("https://datahub.io/core/nyse-other-listings/r/nyse-listed.csv", timeout=20)
        if r3.status_code == 200:
            df_nyse = pd.read_csv(io.StringIO(r3.text))
            col_sym = "ACT Symbol" if "ACT Symbol" in df_nyse.columns else df_nyse.columns[1]
            tickers.update(df_nyse[col_sym].astype(str).str.strip().str.replace(".", "-", regex=False).tolist())
    except Exception:
        pass
        
    return sorted({t for t in tickers if es_ticker_valido(t)})

def obtener_fundamentales(ticker: str) -> dict:
    try:
        info = load_yfinance_info(ticker)
        try:
            quote = fetch_finnhub_quote(ticker)
            if quote.get("c"):
                info["currentPrice"] = quote["c"]
        except Exception:
            pass
        g = lambda k, d=None: info.get(k, d)
        
        def ts_a_fecha(ts):
            try:
                if ts is None: return "N/D"
                return datetime.utcfromtimestamp(int(ts)).strftime("%Y-%m-%d")
            except Exception:
                return "N/D"
                
        return {
            "sector": g("sector", "N/D"),
            "industry": g("industry", "N/D"),
            "per": g("trailingPE"),
            "forward_pe": g("forwardPE"),
            "roe": g("returnOnEquity"),
            "margen_neto": g("profitMargins"),
            "margen_bruto": g("grossMargins"),
            "deuda_equity": g("debtToEquity"),
            "market_cap": g("marketCap"),
            "volumen_medio": g("averageVolume"),
            "recomendacion": g("recommendationKey", "none"),
            "crecimiento_ventas": g("revenueGrowth"),
            "crecimiento_beneficios": g("earningsGrowth"),
            "pb": g("priceToBook"),
            "dividendo_yield": g("dividendYield"),
            "flujo_caja_libre": g("freeCashflow"),
            "current_ratio": g("currentRatio"),
            "beta": g("beta"),
            "earnings_date": ts_a_fecha(g("earningsTimestamp") or g("earningsTimestampStart")),
            "ex_dividend_date": ts_a_fecha(g("exDividendDate")),
            "dividend_date": ts_a_fecha(g("dividendDate")),
            "pais": g("country", "N/D"),
            "held_insiders": g("heldPercentInsiders"),
            "held_institutions": g("heldPercentInstitutions"),
            "short_ratio": g("shortRatio"),
            "short_pct_float": g("shortPercentOfFloat"),
            "recommendation_mean": g("recommendationMean"),
            "num_analysts": g("numberOfAnalystOpinions"),
            "target_mean_price": g("targetMeanPrice"),
            "target_high_price": g("targetHighPrice"),
            "target_low_price": g("targetLowPrice"),
            "current_price": g("currentPrice")
        }
    except Exception:
        return {}

# ─── Datos enriquecidos (yFinance + Finnhub earnings + recomendaciones) ───

def obtener_datos_enriquecidos(ticker: str) -> dict:
    """
    Combina fundamentales (yFinance) + precio real (Finnhub quote) +
    earnings históricos + recomendaciones de analistas.
    Devuelve un dict listo para el frontend — nunca lanza excepción.
    """
    # 1. Base fundamentales
    base = obtener_fundamentales(ticker)

    # 2. Earnings históricos (Finnhub)
    earnings = []
    try:
        raw = fetch_finnhub_earnings(ticker.upper())
        for e in raw:
            earnings.append({
                "periodo":    e.get("period", ""),
                "eps_real":   e.get("actual"),
                "eps_est":    e.get("estimate"),
                "sorpresa":   round(e.get("surprise", 0) or 0, 4),
                "sorpresa_pct": round(e.get("surprisePercent", 0) or 0, 2),
            })
    except Exception:
        pass
    base["earnings_historico"] = earnings

    # 3. Recomendaciones analistas (Finnhub)
    recomendaciones = []
    try:
        raw_r = fetch_finnhub_recommendations(ticker.upper())
        for r in raw_r:
            recomendaciones.append({
                "periodo":    r.get("period", ""),
                "strong_buy": r.get("strongBuy", 0),
                "buy":        r.get("buy", 0),
                "hold":       r.get("hold", 0),
                "sell":       r.get("sell", 0),
                "strong_sell":r.get("strongSell", 0),
            })
    except Exception:
        pass
    base["recomendaciones_analistas"] = recomendaciones

    # 4. Resumen de consenso rápido (último mes disponible)
    if recomendaciones:
        ultimo = recomendaciones[0]
        total_r = sum([
            ultimo["strong_buy"], ultimo["buy"],
            ultimo["hold"],
            ultimo["sell"], ultimo["strong_sell"],
        ])
        if total_r > 0:
            score_r = (
                ultimo["strong_buy"] * 2 + ultimo["buy"] * 1
                - ultimo["sell"] * 1 - ultimo["strong_sell"] * 2
            ) / total_r
            if score_r > 0.5:
                consenso = "Comprar fuerte"
            elif score_r > 0.1:
                consenso = "Comprar"
            elif score_r > -0.1:
                consenso = "Mantener"
            elif score_r > -0.5:
                consenso = "Vender"
            else:
                consenso = "Vender fuerte"
            base["consenso_analistas"] = consenso
            base["score_consenso"] = round(score_r, 3)

    return base
