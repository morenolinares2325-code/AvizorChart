import logging
import logging.handlers
from pathlib import Path as _Path

import env_loader  # noqa: F401 — carga backend/.env al arrancar

_LOG_DIR = _Path(__file__).resolve().parent / "logs"
_LOG_DIR.mkdir(parents=True, exist_ok=True)

_log_handlers = [logging.StreamHandler()]
try:
    _log_handlers.append(
        logging.handlers.RotatingFileHandler(
            _LOG_DIR / "avizorchart.log", maxBytes=10_000_000, backupCount=5, encoding="utf-8"
        )
    )
except Exception:
    pass  # si no se puede escribir a disco, seguimos solo con consola

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    handlers=_log_handlers,
)

import os
from concurrent.futures import ThreadPoolExecutor

from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware
import feedparser
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import hashlib
import re
from typing import Optional, List, Dict, Any
import math
import urllib.request

from fastapi.responses import JSONResponse
import traceback

app = FastAPI(
    title="AvizorChart Pro Backend Engine",
    description="Motor de análisis bursátil, gráficos multiactivo y agregador RSS de coste cero de IA",
    version="2.5.0"
)

@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    tb = traceback.format_exc()
    logging.error(f"Unhandled 500 on {request.url}: {exc}\n{tb}")
    try:
        from error_tracker import log_error
        log_error(request.method, str(request.url.path), type(exc).__name__, str(exc), tb)
    except Exception:
        pass  # el registro de errores nunca debe tapar el error original
    return JSONResponse(
        status_code=500,
        content={"detail": str(exc), "type": type(exc).__name__},
    )

# -------------------------------------------------------------------------
# CONFIGURACIÓN DE CORS (Conexión sin restricciones con Next.js)
# -------------------------------------------------------------------------
# CORS_ORIGINS en backend/.env permite cerrar el acceso a tus dominios, p.ej.:
#   CORS_ORIGINS=https://avizorchart.dev,http://localhost:3000
# Sin la variable se mantiene el comportamiento anterior (cualquier origen).
_CORS_ORIGINS = [o.strip() for o in (os.getenv("CORS_ORIGINS") or "*").split(",") if o.strip()] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------------------------------
# CATÁLOGO MAESTRO DE ACTIVOS FINANCIEROS
# -------------------------------------------------------------------------
ASSET_CATALOG: Dict[str, List[Dict[str, str]]] = {
    "us_equities": [
        {"symbol": "AAPL", "name": "Apple Inc.", "category": "Tecnología"},
        {"symbol": "MSFT", "name": "Microsoft Corp.", "category": "Tecnología"},
        {"symbol": "NVDA", "name": "NVIDIA Corp.", "category": "Semiconductores"},
        {"symbol": "AMZN", "name": "Amazon.com Inc.", "category": "Consumo Discrecional"},
        {"symbol": "GOOGL", "name": "Alphabet Inc.", "category": "Tecnología"},
        {"symbol": "META", "name": "Meta Platforms Inc.", "category": "Redes / Software"},
        {"symbol": "TSLA", "name": "Tesla Inc.", "category": "Automoción"},
        {"symbol": "BRK-B", "name": "Berkshire Hathaway", "category": "Financiero"},
        {"symbol": "JPM", "name": "JPMorgan Chase & Co.", "category": "Banca"},
        {"symbol": "V", "name": "Visa Inc.", "category": "Financiero"},
        {"symbol": "UNH", "name": "UnitedHealth Group", "category": "Salud"},
        {"symbol": "LLY", "name": "Eli Lilly and Co.", "category": "Farmacéutica"},
        {"symbol": "WMT", "name": "Walmart Inc.", "category": "Consumo Básico"},
        {"symbol": "XOM", "name": "Exxon Mobil Corp.", "category": "Energía"},
        {"symbol": "AMD", "name": "Advanced Micro Devices", "category": "Semiconductores"},
        {"symbol": "INTC", "name": "Intel Corp.", "category": "Semiconductores"},
        {"symbol": "PLTR", "name": "Palantir Tech", "category": "Big Data / IA"},
        {"symbol": "BABA", "name": "Alibaba Group", "category": "E-Commerce"},
        {"symbol": "DIS", "name": "Walt Disney Co.", "category": "Entretenimiento"},
        {"symbol": "NFLX", "name": "Netflix Inc.", "category": "Streaming"}
    ],
    "indices": [
        {"symbol": "^GSPC", "name": "S&P 500 (EE.UU.)", "category": "Índice Global"},
        {"symbol": "^IXIC", "name": "Nasdaq Composite", "category": "Índice Tecnológico"},
        {"symbol": "^DJI", "name": "Dow Jones Industrial", "category": "Índice Industrial"},
        {"symbol": "^RUT", "name": "Russell 2000", "category": "Small Caps"},
        {"symbol": "^IBEX", "name": "IBEX 35 (España)", "category": "Índice Europeo"},
        {"symbol": "^GDAXI", "name": "DAX 40 (Alemania)", "category": "Índice Europeo"},
        {"symbol": "^FCHI", "name": "CAC 40 (Francia)", "category": "Índice Europeo"},
        {"symbol": "^FTSE", "name": "FTSE 100 (Reino Unido)", "category": "Índice Europeo"},
        {"symbol": "^N225", "name": "Nikkei 225 (Japón)", "category": "Índice Asiático"},
        {"symbol": "^HSI", "name": "Hang Seng (Hong Kong)", "category": "Índice Asiático"},
        {"symbol": "^STOXX50E", "name": "Euro Stoxx 50", "category": "Índice Europeo"}
    ],
    "forex": [
        # Mayores
        {"symbol": "EURUSD=X", "name": "EUR / USD", "category": "Mayor"},
        {"symbol": "GBPUSD=X", "name": "GBP / USD", "category": "Mayor"},
        {"symbol": "USDJPY=X", "name": "USD / JPY", "category": "Mayor"},
        {"symbol": "AUDUSD=X", "name": "AUD / USD", "category": "Mayor"},
        {"symbol": "USDCAD=X", "name": "USD / CAD", "category": "Mayor"},
        {"symbol": "USDCHF=X", "name": "USD / CHF", "category": "Mayor"},
        {"symbol": "NZDUSD=X", "name": "NZD / USD", "category": "Mayor"},
        # Cruces Europeos
        {"symbol": "EURGBP=X", "name": "EUR / GBP", "category": "Cruce"},
        {"symbol": "EURJPY=X", "name": "EUR / JPY", "category": "Cruce"},
        {"symbol": "EURAUD=X", "name": "EUR / AUD", "category": "Cruce"},
        {"symbol": "EURCAD=X", "name": "EUR / CAD", "category": "Cruce"},
        {"symbol": "EURCHF=X", "name": "EUR / CHF", "category": "Cruce"},
        # Cruces Libra
        {"symbol": "GBPJPY=X", "name": "GBP / JPY", "category": "Cruce"},
        {"symbol": "GBPAUD=X", "name": "GBP / AUD", "category": "Cruce"},
        {"symbol": "GBPCAD=X", "name": "GBP / CAD", "category": "Cruce"},
        {"symbol": "GBPCHF=X", "name": "GBP / CHF", "category": "Cruce"},
        # Cruces Pacífico & Asia
        {"symbol": "AUDJPY=X", "name": "AUD / JPY", "category": "Cruce"},
        {"symbol": "AUDCAD=X", "name": "AUD / CAD", "category": "Cruce"},
        {"symbol": "AUDCHF=X", "name": "AUD / CHF", "category": "Cruce"},
        {"symbol": "AUDNZD=X", "name": "AUD / NZD", "category": "Cruce"},
        {"symbol": "CADJPY=X", "name": "CAD / JPY", "category": "Cruce"},
        {"symbol": "CADCHF=X", "name": "CAD / CHF", "category": "Cruce"},
        {"symbol": "CHFJPY=X", "name": "CHF / JPY", "category": "Cruce"},
        {"symbol": "NZDJPY=X", "name": "NZD / JPY", "category": "Cruce"},
        {"symbol": "NZDCAD=X", "name": "NZD / CAD", "category": "Cruce"},
        {"symbol": "NZDCHF=X", "name": "NZD / CHF", "category": "Cruce"},
        # Exóticos
        {"symbol": "USDMXN=X", "name": "USD / MXN", "category": "Exótico"},
        {"symbol": "EURSEK=X", "name": "EUR / SEK", "category": "Exótico"},
        {"symbol": "EURNOK=X", "name": "EUR / NOK", "category": "Exótico"},
        {"symbol": "USDTRY=X", "name": "USD / TRY", "category": "Exótico"}
    ],
    "crypto": [
        {"symbol": "BTC-USD", "name": "Bitcoin", "category": "Cripto"},
        {"symbol": "ETH-USD", "name": "Ethereum", "category": "Cripto"},
        {"symbol": "SOL-USD", "name": "Solana", "category": "Cripto"},
        {"symbol": "BNB-USD", "name": "Binance Coin", "category": "Cripto"},
        {"symbol": "XRP-USD", "name": "Ripple", "category": "Cripto"},
        {"symbol": "ADA-USD", "name": "Cardano", "category": "Cripto"},
        {"symbol": "DOGE-USD", "name": "Dogecoin", "category": "Cripto"},
        {"symbol": "AVAX-USD", "name": "Avalanche", "category": "Cripto"},
        {"symbol": "LINK-USD", "name": "Chainlink", "category": "Cripto"},
        {"symbol": "SUI-USD", "name": "Sui", "category": "Cripto"},
        {"symbol": "DOT-USD", "name": "Polkadot", "category": "Cripto"},
        {"symbol": "NEAR-USD", "name": "NEAR Protocol", "category": "Cripto"},
        {"symbol": "MATIC-USD", "name": "Polygon", "category": "Cripto"},
        {"symbol": "LTC-USD", "name": "Litecoin", "category": "Cripto"},
        {"symbol": "UNI-USD", "name": "Uniswap", "category": "Cripto"},
        {"symbol": "ICP-USD", "name": "Internet Computer", "category": "Cripto"},
        {"symbol": "APT-USD", "name": "Aptos", "category": "Cripto"},
        {"symbol": "SHIB-USD", "name": "Shiba Inu", "category": "Cripto"},
        {"symbol": "XLM-USD", "name": "Stellar", "category": "Cripto"},
        {"symbol": "ATOM-USD", "name": "Cosmos", "category": "Cripto"}
    ],
    "commodities": [
        {"symbol": "GC=F", "name": "Oro (Gold Futures)", "category": "Metales Preciosos"},
        {"symbol": "SI=F", "name": "Plata (Silver Futures)", "category": "Metales Preciosos"},
        {"symbol": "PL=F", "name": "Platino (Platinum)", "category": "Metales Preciosos"},
        {"symbol": "PA=F", "name": "Paladio (Palladium)", "category": "Metales Industriales"},
        {"symbol": "HG=F", "name": "Cobre (Copper)", "category": "Metales Industriales"},
        {"symbol": "CL=F", "name": "Petróleo Crudo WTI", "category": "Energía"},
        {"symbol": "BZ=F", "name": "Petróleo Brent", "category": "Energía"},
        {"symbol": "NG=F", "name": "Gas Natural", "category": "Energía"}
    ]
}

# -------------------------------------------------------------------------
# FEEDS RSS AMPLIADOS Y REGLAS LÉXICAS DE IMPACTO
# -------------------------------------------------------------------------
RSS_FEEDS = {
    "CNBC Markets": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
    "Yahoo Finance": "https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5EGSPC,%5EIXIC,SPY,QQQ&region=US&lang=en-US",
    "Yahoo MegaCaps": "https://feeds.finance.yahoo.com/rss/2.0/headline?s=AAPL,MSFT,NVDA,AMZN,GOOGL,META,TSLA,JPM,XOM&region=US&lang=en-US",
    "MarketWatch Top": "https://feeds.content.dowjones.io/public/rss/mw_topstories",
    "Investing.com": "https://www.investing.com/rss/news_301.rss",
    "Investing Macro": "https://www.investing.com/rss/news_285.rss",
}

SOURCE_ALIAS = {
    "CNBC Markets": "CNBC",
    "Yahoo Finance": "Yahoo Finance",
    "Yahoo MegaCaps": "Yahoo Finance",
    "MarketWatch Top": "MarketWatch",
    "Investing.com": "Investing",
    "Investing Macro": "Investing",
}

RSS_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
    ),
    "Accept": "application/rss+xml, application/xml, text/xml, */*",
}


def parse_rss(url: str):
    request = urllib.request.Request(url, headers=RSS_HEADERS)
    with urllib.request.urlopen(request, timeout=8) as response:
        payload = response.read()
    return feedparser.parse(payload)


def published_iso(entry) -> str:
    parsed = entry.get("published_parsed") or entry.get("updated_parsed")
    if parsed:
        try:
            return datetime(*parsed[:6], tzinfo=timezone.utc).isoformat()
        except Exception:
            pass
    raw = entry.get("published") or entry.get("updated")
    if raw:
        try:
            return parsedate_to_datetime(str(raw)).astimezone(timezone.utc).isoformat()
        except Exception:
            return str(raw)
    return datetime.now(timezone.utc).isoformat()


def published_ts(value: str) -> float:
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except Exception:
        try:
            return parsedate_to_datetime(value).timestamp()
        except Exception:
            return 0.0

KNOWN_CHART_TICKERS = {
    "AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "GOOG", "META", "TSLA", "AMD", "AVGO",
    "JPM", "GS", "XOM", "UNH", "LLY", "NFLX", "INTC", "BA", "CAT", "WMT",
    "BTC-USD", "ETH-USD", "BTC", "ETH",
    "EURUSD=X", "GBPUSD=X", "USDJPY=X", "EURUSD", "GBPUSD", "USDJPY",
    "SPX", "NDX", "QQQ", "SPY", "IWM", "GLD", "USO",
}

NAME_TO_TICKER = {
    "NVIDIA": "NVDA",
    "APPLE": "AAPL",
    "MICROSOFT": "MSFT",
    "AMAZON": "AMZN",
    "TESLA": "TSLA",
    "ALPHABET": "GOOGL",
    "GOOGLE": "GOOGL",
    "BITCOIN": "BTC-USD",
    "ETHEREUM": "ETH-USD",
    "GOLDMAN": "GS",
    "JPMORGAN": "JPM",
    "MORGAN STANLEY": "MS",
    "NETFLIX": "NFLX",
    "INTEL": "INTC",
    "DELL": "DELL",
}

KEYWORDS_HIGH_IMPACT = [
    "fed", "inflation", "cpi", "rate hike", "rate cut", "nvidia", "earnings",
    "crash", "surge", "war", "tariff", "sec", "treasury", "yield", "biden",
    "trump", "powell", "geopolitical", "opec", "bankruptcy", "default",
    "nfp", "payrolls", "ecb", "boj", "gdp", "pce", "fomc",
]

KEYWORDS_MACRO = [
    "fed", "inflation", "cpi", "rate hike", "rate cut", "treasury", "yield",
    "powell", "ecb", "boj", "nfp", "payrolls", "gdp", "pce", "opec", "tariff",
    "geopolitical", "war", "fomc", "macro", "central bank", "interest rate",
]

KEYWORDS_EARNINGS = [
    "earnings", "results", "revenue", "guidance", "eps", "dividend", "buyback",
    "ipo", "merger", "acquisition", "beat estimates", "miss", "10-q", "10-k",
    "corporate", "profit", "quarter", "q1", "q2", "q3", "q4",
]

KEYWORDS_BULLISH = [
    "gain", "surge", "beat", "rally", "rise", "record", "growth", "profit",
    "jump", "soar", "bull", "upgrade", "outperform", "dividend", "breakout",
    "expansion", "boost", "positive", "high"
]

KEYWORDS_BEARISH = [
    "drop", "fall", "plunge", "miss", "recession", "loss", "crash", "slump",
    "down", "bear", "downgrade", "warning", "decline", "selloff", "inflation",
    "deficit", "tumble", "debt", "risk", "layoffs"
]

EXCLUDED_TICKERS = {
    "THE", "FOR", "AND", "NEW", "FED", "CPI", "USA", "SEC", "CEO", "WAR",
    "AI", "US", "UK", "EU", "TOP", "GDP", "NOW", "WHY", "HOW", "ALL", "ARE",
    "BIG", "CAN", "DAY", "DUE", "GET", "HAS", "ITS", "KEY", "MAY", "NOT",
    "ONE", "OUT", "SEE", "SET", "TWO", "WHO", "JOB", "PMI", "PCE", "ETF"
}

def _score_jitter(text: str) -> int:
    digest = hashlib.md5(text.encode("utf-8")).hexdigest()
    return int(digest[:8], 16)


def analyze_sentiment_and_impact(text: str):
    text_lower = text.lower()
    bullish_hits = sum(1 for word in KEYWORDS_BULLISH if word in text_lower)
    bearish_hits = sum(1 for word in KEYWORDS_BEARISH if word in text_lower)
    seed = _score_jitter(text_lower)

    if bullish_hits > bearish_hits:
        sentiment = "Bullish"
        base = 58 + min(bullish_hits, 5) * 5
        score = min(97, max(54, base + (seed % 19) - 9))
    elif bearish_hits > bullish_hits:
        sentiment = "Bearish"
        base = 58 + min(bearish_hits, 5) * 5
        score = min(97, max(54, base + (seed % 19) - 9))
    else:
        sentiment = "Neutral"
        score = 31 + (seed % 33)

    is_high = any(keyword in text_lower for keyword in KEYWORDS_HIGH_IMPACT)
    impact = "high" if is_high else ("medium" if (bullish_hits + bearish_hits) > 0 else "low")
    return sentiment, score, impact


def classify_desk_category(text: str) -> str:
    text_lower = text.lower()
    if any(keyword in text_lower for keyword in KEYWORDS_MACRO):
        return "macro"
    if any(keyword in text_lower for keyword in KEYWORDS_EARNINGS):
        return "earnings"
    return "general"


def extract_tickers(text: str) -> list[str]:
    upper = text.upper()
    found: list[str] = []

    def add(symbol: str) -> None:
        if symbol and symbol not in EXCLUDED_TICKERS and symbol not in found:
            found.append(symbol)

    for tag in re.findall(r"\$([A-Z]{1,5}(?:-[A-Z]{2,4})?(?:=X)?)", upper):
        add(tag)
    for tag in re.findall(r"\b(BTC-USD|ETH-USD|EURUSD=X|GBPUSD=X|USDJPY=X|EURUSD|GBPUSD|USDJPY)\b", upper):
        add(tag)
    for name, ticker in NAME_TO_TICKER.items():
        if re.search(rf"\b{re.escape(name)}\b", upper):
            add(ticker)
    for ticker in KNOWN_CHART_TICKERS:
        if re.search(rf"\b{re.escape(ticker)}\b", upper):
            add(ticker)
    return found[:4]


from api.market import (
    ALLOWED_PERIODS,
    router as market_router,
    _clamp_period,
    _flatten_ohlcv,
    _is_forex_symbol,
    _repair_forex_ohlc,
    _resolve_interval,
    _resample_ohlcv,
    _sanitize_ticker,
)
from cache_layer import TTL_FINNHUB_NEWS, TTL_YF_CANDLES, cache_stats, cached_response, peek_cache_status
from market_sources import fetch_finnhub_news, load_yfinance_history
from pattern_detection import detect_chart_patterns
from api.academy import router as academy_router
from api.indicators import router as indicators_router
from api.alerts import router as alerts_router
from api.screener import router as screener_router
from api.usuario import router as usuario_router
from api.admin import router as admin_router
from api.soporte import router as soporte_router
from api.calendario import router as calendario_router
from call_tracker import track_rss
from security import client_host, rate_limit, require_admin

_admin_guard = Depends(require_admin)

app.include_router(market_router)
app.include_router(academy_router)
app.include_router(indicators_router)
app.include_router(alerts_router)
app.include_router(screener_router)
app.include_router(usuario_router)
app.include_router(admin_router)
app.include_router(calendario_router)
# El despacho de la Mesa (POST /api/agentes/{ticker}/despacho/{slot}) vive solo en
# api/screener.py; api/agentes.py definía la misma ruta y nunca llegaba a ejecutarse.
app.include_router(soporte_router)


@app.on_event("startup")
async def _screener_mvp_startup() -> None:
    import asyncio

    from jobs.ingestor import ensure_cache_ready
    from jobs.scheduler import refrescar_universo, start_screener_scheduler
    from health_checker import health_check_loop, run_health_checks
    from visitor_tracker import init_visitor_db
    from error_tracker import init_error_db

    # Inicializar BD de visitantes
    init_visitor_db()

    # Inicializar tabla de errores (Panel de Administrador -> Errores)
    init_error_db()

    # Alertas de usuario: se evalúan en el servidor para que funcionen con el
    # navegador cerrado, y el aviso llega a quien creó la alerta.
    from routers.user_alerts import iniciar_evaluador
    from routers.telegram_link import iniciar_sondeo
    iniciar_evaluador()
    iniciar_sondeo()

    # Primer health check inmediato (sin bloquear startup)
    asyncio.create_task(run_health_checks())

    # Loop de health checks cada 5 minutos
    asyncio.create_task(health_check_loop())

    def _universo_y_cache() -> None:
        """
        Primero asegura la lista maestra de tickers (NASDAQ + NYSE completos),
        y solo después lanza la ingesta: así la caché se construye sobre el
        universo real y no sobre la lista estática de respaldo.
        """
        refrescar_universo()      # no descarga si ya existe y es válida
        ensure_cache_ready()

    # No bloquear uvicorn: la ingesta completa puede tardar varios minutos (yFinance masivo).
    asyncio.create_task(asyncio.to_thread(_universo_y_cache))
    start_screener_scheduler()


class VisitorTrackingMiddleware:
    """Registra visitas web en SQLite (excluyendo /api/admin y assets)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        import time, asyncio
        t0 = time.perf_counter()
        path_str = scope.get("path", "")

        # Respuesta wrapper para capturar status_code
        response_started = {}

        async def capture_send(message):
            if message["type"] == "http.response.start":
                response_started["status"] = message.get("status", 200)
            await send(message)

        await self.app(scope, receive, capture_send)

        # Registrar solo páginas reales (no health/docs/admin-api/assets)
        skip_prefixes = (
            "/api/admin", "/docs", "/openapi", "/health", "/cache", "/favicon", "/static",
            # Llamadas de datos repetitivas (sondeos, velas, buscador): no son visitas.
            "/api/usuario", "/api/market/candles", "/api/market/history", "/api/market/search",
            "/api/patterns", "/api/indicators", "/api/screener/cache-status", "/api/agentes/personas",
        )
        if scope.get("method") != "OPTIONS" and not any(path_str.startswith(p) for p in skip_prefixes):
            status_code = response_started.get("status", 200)
            duracion_ms = int((time.perf_counter() - t0) * 1000)
            headers_dict = {k.decode(): v.decode() for k, v in scope.get("headers", [])}
            client = scope.get("client")
            peer = client[0] if client else "?"
            ip = peer
            if peer.startswith("127.") or peer in ("::1", "localhost") or peer.startswith("::ffff:127."):
                _fwd = [p.strip() for p in headers_dict.get("x-forwarded-for", "").split(",") if p.strip()]
                if _fwd:
                    ip = _fwd[-1]
            metodo = scope.get("method", "GET")
            user_agent = headers_dict.get("user-agent", "")
            referer = headers_dict.get("referer", "")

            try:
                from visitor_tracker import log_visit
                # Fire-and-forget en thread para no bloquear
                asyncio.create_task(
                    asyncio.to_thread(log_visit, ip, path_str, metodo, status_code, duracion_ms, user_agent, referer)
                )
            except Exception:
                pass


class CacheHeaderMiddleware:
    """Añade X-Cache en la misma tarea ASGI. BaseHTTPMiddleware no devuelve el ContextVar."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return
        from cache_layer import set_cache_status

        set_cache_status(None)

        async def send_with_cache(message):
            if message["type"] == "http.response.start":
                status = peek_cache_status()
                if status in {"HIT", "MISS"}:
                    headers = list(message.get("headers") or [])
                    headers.append((b"x-cache", status.encode("ascii")))
                    message = {**message, "headers": headers}
            await send(message)

        await self.app(scope, receive, send_with_cache)


app.add_middleware(CacheHeaderMiddleware)
app.add_middleware(VisitorTrackingMiddleware)


@app.get("/cache/stats")
def read_cache_stats():
    return cache_stats()


@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "AvizorChart Engine",
        "endpoints": [
            "/api/market/history",
            "/api/market/candles",
            "/api/market/news",
            "/api/patterns/{ticker}",
            "/api/builder/transpile",
            "/api/builder/convert",
            "/api/academy/coach",
        ],
    }


def _finnhub_articles(symbol: str) -> list[dict]:
    import os

    if not os.environ.get("FINNHUB_API_KEY", "").strip().strip('"').strip("'"):
        return []
    try:
        rows = fetch_finnhub_news(symbol)
    except Exception:
        return []
    articles = []
    for item in rows[:30]:
        if not isinstance(item, dict):
            continue
        stamp = item.get("datetime")
        published = ""
        if isinstance(stamp, (int, float)):
            published = datetime.fromtimestamp(int(stamp), tz=timezone.utc).isoformat()
        articles.append(
            {
                "id": str(item.get("id") or item.get("url") or item.get("headline")),
                "source": str(item.get("source") or "Finnhub"),
                "title": str(item.get("headline") or ""),
                "summary": str(item.get("summary") or ""),
                "url": str(item.get("url") or "#"),
                "published": published,
                "tickers": [symbol] if symbol else [],
                "sentiment": "neutral",
                "score": 0,
                "impact": "medium",
                "category": "general",
            }
        )
    return articles


@app.get("/api/market/news")
@cached_response(ttl=TTL_FINNHUB_NEWS, bucket="finnhub_news")
def get_free_market_news(
    source: Optional[str] = Query(None, description="Filtrar por fuente"),
    ticker: Optional[str] = Query(None, description="Filtrar por mención de ticker"),
):
    articles = _finnhub_articles((ticker or "").strip().upper())
    seen: set[str] = {str(item.get("id")) for item in articles}
    if source:
        feeds_to_fetch = {
            key: url
            for key, url in RSS_FEEDS.items()
            if key == source or SOURCE_ALIAS.get(key) == source
        } or RSS_FEEDS
    else:
        feeds_to_fetch = RSS_FEEDS

    def _descargar(item):
        nombre, url = item
        try:
            feed = parse_rss(url)
            entradas = list(feed.entries[:18])
            track_rss(items=len(entradas))
            return nombre, entradas
        except Exception:
            track_rss(error=True)
            return nombre, []

    # Los feeds se bajan a la vez: antes iban en serie y un feed lento bloqueaba al resto.
    with ThreadPoolExecutor(max_workers=max(1, min(6, len(feeds_to_fetch)))) as pool:
        descargas = list(pool.map(_descargar, feeds_to_fetch.items()))

    for source_name, entradas in descargas:
        for entry in entradas:
            try:
                title = entry.get("title", "")
                summary = entry.get("summary", "")
                link = entry.get("link", "#")
                article_id = str(entry.get("id") or link or title)
                if article_id in seen:
                    continue
                seen.add(article_id)
                full_text = f"{title} {summary}"
                detected_tickers = extract_tickers(full_text)
                if ticker and ticker.upper() not in detected_tickers and ticker.lower() not in full_text.lower():
                    continue
                sentiment, score, impact = analyze_sentiment_and_impact(full_text)
                category = classify_desk_category(full_text)
                if category == "macro" and impact == "low":
                    impact = "high"
                articles.append(
                    {
                        "id": article_id,
                        "source": SOURCE_ALIAS.get(source_name, source_name),
                        "title": title,
                        "summary": summary,
                        "url": link,
                        "published": published_iso(entry),
                        "tickers": detected_tickers,
                        "sentiment": sentiment,
                        "score": score,
                        "impact": impact,
                        "category": category,
                    }
                )
            except Exception:
                continue

    articles.sort(key=lambda item: published_ts(str(item.get("published", ""))), reverse=True)
    return {"count": len(articles), "articles": articles}


@app.get("/api/patterns/{ticker}")
@cached_response(ttl=TTL_YF_CANDLES, bucket="yfinance_candles")
def get_chart_patterns(
    ticker: str,
    period: Optional[str] = Query(None, description="Periodo yfinance alineado con el gráfico"),
    interval: str = Query("1d", description="Intervalo del Mega Gráfico"),
):
    """Soportes, resistencias y patrones chartistas a partir de velas Yahoo Finance."""
    symbol = _sanitize_ticker(ticker)
    interval_key = interval.strip().lower()
    if interval_key in {"1s", "s"}:
        interval_key = "1w"
    source_interval, default_period, resample_rule, _include_time = _resolve_interval(interval_key)
    requested_period = (period or default_period).strip().lower()
    if requested_period not in ALLOWED_PERIODS:
        requested_period = default_period
    resolved_period = _clamp_period(source_interval, requested_period)

    try:
        history = load_yfinance_history(symbol, resolved_period, source_interval)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=f"No se encontraron datos para {symbol}") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Fallo al descargar {symbol}: {exc}") from exc

    if history is None or history.empty:
        raise HTTPException(status_code=404, detail=f"No se encontraron datos para {symbol}")

    frame = _flatten_ohlcv(history)
    if resample_rule:
        frame = _resample_ohlcv(frame, resample_rule)
    if _is_forex_symbol(symbol):
        frame = _repair_forex_ohlc(frame)
    if frame.empty:
        raise HTTPException(status_code=404, detail=f"Sin OHLCV válido para {symbol}")

    return {
        "ticker": symbol,
        "status": "success",
        "period": resolved_period,
        "interval": interval_key,
        "data": detect_chart_patterns(frame),
    }


class BuilderTranspileBody(BaseModel):
    source: str = Field(..., min_length=1, description="Código Pine Script, MQL5, cTrader o TypeScript")
    name: Optional[str] = Field(None, description="Nombre sugerido del indicador")
    language: Optional[str] = Field(None, description="Pestaña de origen: pine, mql5, ctrader, typescript")


class PineGroqBody(BaseModel):
    source: str = Field(..., min_length=1, description="Pine Script de TradingView")
    name: Optional[str] = Field(None, description="Nombre personalizado del indicador")


class DevTechBody(BaseModel):
    source: str = Field("", description="Pine actual del Builder")
    name: Optional[str] = Field(None, description="Nombre del indicador")
    issues: List[str] = Field(default_factory=list, description="Errores de oakscript")
    question: Optional[str] = Field(None, description="Mensaje del usuario al Técnico")


@app.post("/api/builder/transpile")
@app.post("/api/builder/convert")
def builder_transpile(payload: BuilderTranspileBody):
    """Parser estructural (metadatos/inputs/indicadores) + IA de lógica → TypeScript ECharts."""
    from parsers.mql5_parser import RobustMQL5Parser
    from parsers.pine_parser import RobustPineScriptParser
    from parsers.transpile_core import detect_language, transpile

    source = (payload.source or "").strip()
    if not source:
        raise HTTPException(status_code=400, detail="El código de origen está vacío.")
    hinted = (payload.language or "").strip().lower()
    language = hinted if hinted in {"pine", "mql5", "ctrader", "typescript", "avizor"} else detect_language(source)
    try:
        if language == "mql5":
            RobustMQL5Parser(source).parse()
        elif language == "pine":
            RobustPineScriptParser(source).parse()
        result = transpile(source, payload.name or "", language)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Fallo al convertir con el parser Python: {exc}") from exc
    return result


@app.post("/api/builder/pine-groq", dependencies=[Depends(rate_limit("builder_ia", 20, 300))])
def builder_pine_groq(payload: PineGroqBody):
    """Compila Pine Script con Groq llama-3.3-70b a plots para lightweight-charts."""
    from parsers.pine_groq import compile_pine_with_groq

    source = (payload.source or "").strip()
    if not source:
        raise HTTPException(status_code=400, detail="El Pine Script está vacío.")
    try:
        result = compile_pine_with_groq(source, payload.name or "")
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Fallo al compilar Pine con Groq: {exc}") from exc
    return result


@app.post("/api/builder/dev-tech", dependencies=[Depends(rate_limit("builder_ia", 20, 300))])
def builder_dev_tech(payload: DevTechBody):
    """Técnico de Desarrollo (Nico): reescribe Pine vía Groq (mismo stack que los agentes)."""
    from parsers.pine_groq import nico_rewrite_pine

    source = (payload.source or "").strip()
    question = (payload.question or "").strip()
    if not source and not question:
        raise HTTPException(status_code=400, detail="Pega un Pine o escribe qué indicador quieres.")
    try:
        return nico_rewrite_pine(
            source,
            payload.name or "",
            payload.issues or [],
            question,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Fallo del Técnico de Desarrollo: {exc}") from exc


# ═══════════════════════════════════════════════════════════════════════════
# MOTOR IA MULTI-PROVEEDOR — Mesa de Agentes + Panel Admin
# ═══════════════════════════════════════════════════════════════════════════
from ai_router  import get_providers_status, ask_ai as _ask_ai
from ai_tracker import query_db, init_db as _init_db
from cost_guard import get_gasto_hoy_usd, LIMITE_TOTAL_USD
from agentes    import mesa_completa
from datetime   import date as _date

# Inicializar BD al arrancar
_init_db()

class AnalizarBody(BaseModel):
    ticker:  str = ""
    datos:   Dict[str, Any] = {}
    usuario: str = "anonimo"

class AskAIBody(BaseModel):
    prompt:  str
    system:  Optional[str] = None
    agente:  str = "agente"
    usuario: str = "anonimo"

# ── Endpoint: análisis con mesa completa ──────────────────────────────────
@app.post("/api/agentes/analizar", dependencies=[Depends(rate_limit("mesa_analizar", 20, 300))])
async def analizar(body: AnalizarBody, ticker: str = ""):
    """Lanza 7 analistas en paralelo + director para un ticker."""
    # ticker puede venir por query param o en el body
    resolved_ticker = ticker or body.ticker
    if not resolved_ticker:
        raise HTTPException(status_code=422, detail="Se requiere el campo 'ticker'")
    resolved_ticker = _sanitize_ticker(resolved_ticker)  # el ticker acaba dentro del prompt
    try:
        return await mesa_completa(resolved_ticker, body.datos, body.usuario[:64])
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

# ── Endpoint: ask_ai directo ──────────────────────────────────────────────
# Pregunta libre al motor IA: la web no la usa, queda solo para admin.
@app.post("/api/agentes/ask", dependencies=[_admin_guard])
async def ask_direct(body: AskAIBody):
    """Pregunta directa al motor IA con fallback automático."""
    result = await _ask_ai(body.prompt, body.agente, body.usuario, body.system)
    if result["error"] and not result["response"]:
        raise HTTPException(status_code=503, detail=result["error"])
    return result

# ── Admin: estado de proveedores ──────────────────────────────────────────
@app.get("/api/admin/ai/estado", dependencies=[_admin_guard])
def estado_proveedores():
    return get_providers_status()

# ── Admin: resumen del día ────────────────────────────────────────────────
@app.get("/api/admin/ai/resumen-hoy", dependencies=[_admin_guard])
def resumen_hoy():
    hoy = str(_date.today())
    totales_raw = query_db("""
        SELECT
            COALESCE(SUM(llamadas), 0)              AS total_llamadas,
            COALESCE(SUM(tokens_in + tokens_out), 0) AS total_tokens,
            COALESCE(SUM(fallbacks), 0)             AS total_fallbacks,
            COALESCE(SUM(errores),  0)              AS total_errores
        FROM provider_usage WHERE fecha=?""", (hoy,))
    totales = totales_raw[0] if totales_raw else {}
    totales["gasto_pago_usd"]   = get_gasto_hoy_usd()
    totales["limite_total_usd"] = LIMITE_TOTAL_USD
    return {
        "por_proveedor": query_db(
            "SELECT * FROM provider_usage WHERE fecha=? ORDER BY llamadas DESC", (hoy,)
        ),
        "totales": totales,
    }

# ── Admin: historial ──────────────────────────────────────────────────────
@app.get("/api/admin/ai/historial", dependencies=[_admin_guard])
def historial(dias: int = 7):
    return query_db("""
        SELECT fecha,
               SUM(llamadas)              AS llamadas,
               SUM(tokens_in + tokens_out) AS tokens,
               SUM(fallbacks)             AS fallbacks,
               SUM(errores)               AS errores
        FROM provider_usage
        GROUP BY fecha
        ORDER BY fecha DESC
        LIMIT ?""", (dias,))

# ── Admin: actividad por usuario ──────────────────────────────────────────
@app.get("/api/admin/ai/usuarios", dependencies=[_admin_guard])
def actividad_usuarios(dias: int = 7):
    return query_db("""
        SELECT usuario,
               COUNT(*)                       AS llamadas,
               SUM(tokens_in + tokens_out)    AS tokens_totales,
               COALESCE(SUM(coste_usd), 0)    AS coste_usd,
               COUNT(DISTINCT DATE(timestamp)) AS dias_activo,
               MAX(timestamp)                  AS ultima_actividad
        FROM call_log
        WHERE timestamp >= DATE('now', 'localtime', ?)
        GROUP BY usuario
        ORDER BY llamadas DESC""", (f"-{dias} days",))

# ── Admin: alertas activas ────────────────────────────────────────────────
@app.get("/api/admin/ai/alertas", dependencies=[_admin_guard])
def alertas():
    items = []
    for p in get_providers_status():
        if p["porcentaje"] >= 80:
            items.append({
                "nivel": "critical" if p["porcentaje"] >= 95 else "warning",
                "msg":   f"{p['proveedor']}/{p['modelo']} al {p['porcentaje']}% del límite diario",
            })
    gasto = get_gasto_hoy_usd()
    if gasto > LIMITE_TOTAL_USD * 0.5:
        items.append({
            "nivel": "warning",
            "msg":   f"Gasto de pago hoy: ${gasto:.3f} / ${LIMITE_TOTAL_USD}",
        })
    return items


# ── Integraciones: Telegram, IBKR, MT5 ───────────────────────────────────────
from routers.telegram  import router as telegram_router
from routers.broker    import router as broker_router
from routers.mt5       import router as mt5_router
from routers.bot_auto  import router as bot_auto_router
from routers.email_router import router as email_router
from routers.alertas_router import router as alertas_router

app.include_router(telegram_router)
app.include_router(broker_router)
app.include_router(mt5_router)
app.include_router(bot_auto_router)
app.include_router(email_router)
app.include_router(alertas_router)

from routers.auth import router as auth_router
from routers.suscripcion import router as suscripcion_router
from routers.cartera import router as cartera_router
from routers.user_data import router as user_data_router
from routers.user_alerts import router as user_alerts_router
from routers.telegram_link import router as telegram_link_router
app.include_router(auth_router)
app.include_router(suscripcion_router)
app.include_router(cartera_router)
app.include_router(user_data_router)
app.include_router(user_alerts_router)
app.include_router(telegram_link_router)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8000")),
        reload=os.getenv("RELOAD", "false").strip().lower() == "true",
    )
