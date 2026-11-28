"""
backend/api/usuario.py
Endpoints para la app móvil: acciones seguidas por el usuario y push notifications.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import logging
import json
import os
import sqlite3
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

router = APIRouter(prefix="/api/usuario", tags=["Usuario y Mobile"])
logger = logging.getLogger("avizor.usuario")

# ---------------------------------------------------------------------------
# Persistencia ligera: JSON en disco para watchlist de usuario
# (sin auth todavía — single-user MVP)
# ---------------------------------------------------------------------------
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(exist_ok=True)

WATCHLIST_FILE = DATA_DIR / "watchlist.json"
PUSH_SUBS_FILE = DATA_DIR / "push_subscriptions.json"

SCREENER_DB = DATA_DIR / "screener_cache.db"


# Un único candado para leer-modificar-escribir: dos peticiones simultáneas ya no se pisan.
_FILE_LOCK = threading.RLock()


def _write_json_atomic(path: Path, data) -> None:
    """Escribe en un temporal y lo renombra: si el proceso muere a mitad, el JSON anterior sigue intacto."""
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, path)


def _load_watchlist() -> dict:
    if WATCHLIST_FILE.exists():
        try:
            data = json.loads(WATCHLIST_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception:
            logger.warning("watchlist.json ilegible; se usa la lista por defecto")
    # Default watchlist
    return {
        "PRINCIPAL": ["NVDA", "TSLA", "AAPL"],
        "WATCHLIST": ["META", "AMD"],
    }


def _save_watchlist(data: dict):
    with _FILE_LOCK:
        _write_json_atomic(WATCHLIST_FILE, data)


def _load_push_subs() -> list:
    if PUSH_SUBS_FILE.exists():
        try:
            return json.loads(PUSH_SUBS_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return []


def _save_push_subs(subs: list):
    with _FILE_LOCK:
        _write_json_atomic(PUSH_SUBS_FILE, subs)


WATCHLIST_TIMEFRAME = "1D"  # la watchlist y las señales se leen siempre en diario


def _normalizar_fila(payload: dict, updated_at: Optional[str] = None) -> dict:
    """Adapta el payload del screener a los nombres que usa este módulo (sin pisar los que ya existan)."""
    row = dict(payload)
    ej = row.get("ejecucion") or {}
    row.setdefault("rvol", row.get("vol_relativo"))
    row.setdefault("supertrend", row.get("supertrend_dir"))
    row.setdefault("entry", ej.get("entrada"))
    row.setdefault("tp1", ej.get("tp1"))
    row.setdefault("tp2", ej.get("tp2"))
    row.setdefault("sl", ej.get("sl"))
    if updated_at:
        row.setdefault("updated_at", updated_at)
    return row


def _get_screener_data(tickers: List[str]) -> dict:
    """
    Lee del screener cache SQLite la fila DIARIA de cada ticker.
    Devuelve {ticker: row_dict}; los tickers sin fila se completan después con precio en vivo.
    (Antes no se filtraba por timeframe y, con 7 filas por ticker, ganaba una al azar.)
    """
    result: dict = {}
    if not tickers or not SCREENER_DB.exists():
        return result
    try:
        con = sqlite3.connect(str(SCREENER_DB))
        con.row_factory = sqlite3.Row
        try:
            tables = [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
            placeholders = ",".join("?" * len(tickers))
            if "screener_rows" in tables:
                rows = con.execute(
                    f"SELECT ticker, payload, updated_at FROM screener_rows "
                    f"WHERE timeframe = ? AND ticker IN ({placeholders}) ORDER BY updated_at ASC",
                    [WATCHLIST_TIMEFRAME, *tickers],
                ).fetchall()
                for row in rows:
                    try:
                        result[row["ticker"]] = _normalizar_fila(json.loads(row["payload"]), row["updated_at"])
                    except Exception:
                        continue
            elif "ticker_snapshot" in tables:
                rows = con.execute(
                    f"SELECT * FROM ticker_snapshot WHERE ticker IN ({placeholders}) AND timeframe='1D'",
                    tickers,
                ).fetchall()
                for row in rows:
                    result[row["ticker"]] = _normalizar_fila(dict(row))
        finally:
            con.close()
    except Exception as e:
        logger.warning(f"Error leyendo screener cache: {e}")
    return result


_LIVE_TTL = 60  # segundos


def _fetch_live_price(ticker: str) -> dict:
    """Precio en vivo vía yfinance, con caché de 60 s. cambio_pct = variación frente al cierre anterior."""
    from cache_layer import remember
    from market_symbols import resolve_yahoo_symbol

    def _pull() -> dict:
        import yfinance as yf

        info = yf.Ticker(resolve_yahoo_symbol(ticker)).fast_info
        precio = float(info.last_price or 0)
        if precio <= 0:
            raise LookupError(f"Sin precio para {ticker}")
        previo = float(getattr(info, "previous_close", 0) or 0)
        cambio = ((precio - previo) / previo * 100) if previo > 0 else 0.0
        return {
            "precio": round(precio, 2),
            "cambio_pct": round(cambio, 2),
            "volumen": int(getattr(info, "last_volume", 0) or 0),
        }

    try:
        value, _ = remember("live_price", _LIVE_TTL, ticker.upper(), _pull)
        return dict(value)
    except Exception:
        return {"precio": 0.0, "cambio_pct": 0.0, "volumen": 0}


def _live_prices(tickers: List[str]) -> dict:
    """Varios precios en vivo a la vez (antes iban uno detrás de otro)."""
    unicos = list(dict.fromkeys(tickers))
    if not unicos:
        return {}
    with ThreadPoolExecutor(max_workers=min(8, len(unicos))) as pool:
        return dict(zip(unicos, pool.map(_fetch_live_price, unicos)))


# ---------------------------------------------------------------------------
# NOMBRE Y SECTOR desde ASSET_CATALOG en main (importamos para evitar duplicar)
# ---------------------------------------------------------------------------
NOMBRES_CONOCIDOS = {
    "AAPL": ("Apple Inc.", "Tecnología"),
    "MSFT": ("Microsoft Corp.", "Tecnología"),
    "NVDA": ("NVIDIA Corp.", "Semiconductores"),
    "AMZN": ("Amazon.com Inc.", "Consumo Discrecional"),
    "GOOGL": ("Alphabet Inc.", "Tecnología"),
    "META": ("Meta Platforms Inc.", "Redes / Software"),
    "TSLA": ("Tesla Inc.", "Automoción"),
    "AMD": ("Advanced Micro Devices", "Semiconductores"),
    "JPM": ("JPMorgan Chase & Co.", "Banca"),
    "V": ("Visa Inc.", "Financiero"),
}


def _build_accion(ticker: str, portafolio: str, cache_row: Optional[dict] = None, live: Optional[dict] = None) -> dict:
    nombre, sector = NOMBRES_CONOCIDOS.get(ticker, (ticker, None))

    precio = 0.0
    cambio_pct = 0.0
    score_buy = 0
    score_sell = 0
    estado_avizor = 0
    rsi = None
    supertrend = None
    rvol = None
    market_cap = None

    if cache_row:
        precio = float(cache_row.get("precio", 0) or 0)
        if cache_row.get("cambio_pct") is not None:
            cambio_pct = float(cache_row.get("cambio_pct") or 0)
        elif live:
            # Fila antigua de la caché sin cambio diario: se toma del precio en vivo.
            cambio_pct = live.get("cambio_pct", 0.0)
        market_cap = cache_row.get("market_cap")
        sector = sector or (cache_row.get("sector") if cache_row.get("sector") not in (None, "N/D", "") else None)
        score_buy = int(cache_row.get("score_buy", 0) or 0)
        score_sell = int(cache_row.get("score_sell", 0) or 0)
        estado_avizor = int(cache_row.get("estado_avizor", 0) or 0)
        rsi = cache_row.get("rsi")
        supertrend = cache_row.get("supertrend")
        rvol = cache_row.get("rvol")
    else:
        live = live or _fetch_live_price(ticker)
        precio = live["precio"]
        cambio_pct = live["cambio_pct"]

    from datetime import datetime, timezone
    return {
        "ticker": ticker,
        "nombre": nombre,
        "sector": sector,
        "precio": round(precio, 2),
        "cambio_pct": round(cambio_pct, 2),
        "score_buy": score_buy,
        "score_sell": score_sell,
        "estado_avizor": estado_avizor,
        "rsi": round(float(rsi), 1) if rsi else None,
        "supertrend": supertrend,
        "rvol": round(float(rvol), 2) if rvol else None,
        "market_cap": market_cap,
        "alerta_activa": False,
        "portafolio": portafolio,
        "ultima_actualizacion": datetime.now(timezone.utc).isoformat(),
    }


# ---------------------------------------------------------------------------
# ENDPOINTS
# ---------------------------------------------------------------------------

@router.get("/acciones-seguidas")
def get_acciones_seguidas():
    """
    Devuelve la watchlist del usuario enriquecida con datos del screener cache.
    Estructura: { portafolios: [{nombre, acciones:[...]}], meta: {...} }
    """
    watchlist = _load_watchlist()
    all_tickers = [t for tickers in watchlist.values() for t in tickers]
    cache_data = _get_screener_data(all_tickers)
    # Precio en vivo solo para lo que la caché no cubre (ticker ausente o fila sin cambio diario).
    sin_dato = [
        t for t in all_tickers
        if t not in cache_data or cache_data[t].get("cambio_pct") is None
    ]
    live = _live_prices(sin_dato)

    portafolios_out = []
    for portafolio, tickers in watchlist.items():
        acciones = [
            _build_accion(ticker, portafolio, cache_data.get(ticker), live.get(ticker))
            for ticker in tickers
        ]
        portafolios_out.append({
            "nombre": portafolio,
            "acciones": acciones,
        })

    from datetime import datetime, timezone
    return {
        "portafolios": portafolios_out,
        "meta": {
            "total_acciones": len(all_tickers),
            "cache_disponible": SCREENER_DB.exists(),
            "generado": datetime.now(timezone.utc).isoformat(),
        }
    }


class AddTickerBody(BaseModel):
    ticker: str
    portafolio: str = "WATCHLIST"


@router.post("/acciones-seguidas")
def add_accion(body: AddTickerBody):
    """Añade un ticker al portafolio del usuario."""
    ticker = body.ticker.upper().strip()
    portafolio = body.portafolio.upper().strip() or "WATCHLIST"
    if not ticker or len(ticker) > 32:
        raise HTTPException(status_code=400, detail="Ticker inválido.")
    with _FILE_LOCK:
        watchlist = _load_watchlist()
        if portafolio not in watchlist:
            watchlist[portafolio] = []
        if ticker not in watchlist[portafolio]:
            watchlist[portafolio].append(ticker)
            _save_watchlist(watchlist)
    return {"ok": True, "ticker": ticker, "portafolio": portafolio}


@router.delete("/acciones-seguidas/{ticker}")
def remove_accion(ticker: str):
    """Elimina un ticker de todos los portafolios."""
    ticker = ticker.upper()
    with _FILE_LOCK:
        watchlist = _load_watchlist()
        for p in watchlist:
            if ticker in watchlist[p]:
                watchlist[p].remove(ticker)
        _save_watchlist(watchlist)
    return {"ok": True, "ticker": ticker}


# ---------------------------------------------------------------------------
# PUSH NOTIFICATIONS
# ---------------------------------------------------------------------------

class PushSubscription(BaseModel):
    endpoint: str
    keys: dict
    user_agent: Optional[str] = None


@router.post("/push/suscribir")
def suscribir_push(sub: PushSubscription):
    """Guarda una suscripción Web Push para enviar señales al móvil."""
    with _FILE_LOCK:
        subs = _load_push_subs()
        # Evitar duplicados por endpoint
        subs = [s for s in subs if s.get("endpoint") != sub.endpoint]
        subs.append(sub.model_dump())
        _save_push_subs(subs)
    logger.info(f"Push subscription registrada: {sub.endpoint[:60]}...")
    return {"ok": True, "total_subscriptions": len(subs)}


@router.delete("/push/suscribir")
def desuscribir_push(endpoint: str):
    """Elimina una suscripción push por endpoint."""
    with _FILE_LOCK:
        subs = _load_push_subs()
        subs = [s for s in subs if s.get("endpoint") != endpoint]
        _save_push_subs(subs)
    return {"ok": True}


# ---------------------------------------------------------------------------
# ENDPOINT: Señales activas para el Radar móvil
# ---------------------------------------------------------------------------

@router.get("/senales/activas")
def get_senales_activas():
    """
    Devuelve las señales activas (estado_avizor >= 1) de la watchlist del usuario.
    Usado por la app móvil (Radar) para mostrar alarmas y enviar notificaciones.
    
    Estructura de respuesta:
    { senales: [Senal], meta: { total, timestamp } }
    """
    from datetime import datetime, timezone

    watchlist = _load_watchlist()
    all_tickers = [t for tickers in watchlist.values() for t in tickers]

    if not all_tickers:
        return {"senales": [], "meta": {"total": 0, "timestamp": datetime.now(timezone.utc).isoformat()}}

    cache_data = _get_screener_data(all_tickers)

    senales = []
    for portafolio, tickers in watchlist.items():
        for ticker in tickers:
            row = cache_data.get(ticker)
            if not row:
                continue

            estado_avizor = int(row.get("estado_avizor", 0) or 0)
            if estado_avizor < 1:
                continue

            score_buy = int(row.get("score_buy", 0) or 0)
            score_sell = int(row.get("score_sell", 0) or 0)
            tipo = "BUY" if score_buy >= score_sell else "SELL"

            precio = float(row.get("precio", 0) or 0)
            cambio_pct = float(row.get("cambio_pct", 0) or 0)
            rsi_raw = row.get("rsi")
            rvol_raw = row.get("rvol")
            supertrend = row.get("supertrend")

            # Intentar extraer entry/TP/SL del cache (pueden existir o no según versión)
            entry = row.get("entry") or row.get("entrada")
            tp1 = row.get("tp1") or row.get("objetivo1")
            tp2 = row.get("tp2") or row.get("objetivo2")
            sl = row.get("sl") or row.get("stop_loss")
            nota_ia = row.get("nota_ia") or row.get("nota") or row.get("ai_note")

            # Calcular R:R básico si hay entry/TP/SL
            rr = None
            if entry and tp1 and sl:
                try:
                    e, t, s = float(entry), float(tp1), float(sl)
                    if e != s:
                        rr = round(abs(t - e) / abs(e - s), 1)
                except Exception:
                    pass

            nombre, _ = NOMBRES_CONOCIDOS.get(ticker, (ticker, None))

            # Usar timestamp del cache si existe, sino ahora
            ts_raw = row.get("timestamp") or row.get("updated_at")
            if ts_raw:
                try:
                    ts = str(ts_raw)
                except Exception:
                    ts = datetime.now(timezone.utc).isoformat()
            else:
                ts = datetime.now(timezone.utc).isoformat()

            senales.append({
                "id": f"{ticker}_{estado_avizor}_{tipo}",
                "ticker": ticker,
                "nombre": nombre,
                "tipo": tipo,
                "nivel": estado_avizor,  # 1=pre-señal, 2=activa
                "precio": round(precio, 2),
                "cambio_pct": round(cambio_pct, 2),
                "entry": round(float(entry), 2) if entry else None,
                "tp1": round(float(tp1), 2) if tp1 else None,
                "tp2": round(float(tp2), 2) if tp2 else None,
                "sl": round(float(sl), 2) if sl else None,
                "rr": rr,
                "rsi": round(float(rsi_raw), 1) if rsi_raw else None,
                "supertrend": supertrend,
                "rvol": round(float(rvol_raw), 2) if rvol_raw else None,
                "nota_ia": nota_ia,
                "timestamp": ts,
                "portafolio": portafolio,
            })

    # Ordenar: nivel 2 primero, luego por ticker
    senales.sort(key=lambda s: (-s["nivel"], s["ticker"]))

    return {
        "senales": senales,
        "meta": {
            "total": len(senales),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    }
