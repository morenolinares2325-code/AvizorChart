"""
call_tracker.py — Conteo de llamadas externas (yFinance, screener, RSS, caché)
Contadores en memoria + volcado a SQLite cada vez que se consultan.
Thread-safe con threading.Lock.
"""
import sqlite3, threading, time
from datetime import date
from pathlib import Path

DB_PATH = Path(__file__).parent / "ai_usage.db"
_lock = threading.Lock()

# ─── Contadores en memoria ────────────────────────────────────────────────────
_counters: dict[str, dict] = {
    "yfinance": {},     # {symbol_or_type: {calls, errors, cached}}
    "screener": {"calls": 0, "errors": 0},
    "rss":      {"calls": 0, "errors": 0, "items_parsed": 0},
    "cache":    {"hits": 0, "misses": 0, "saves": 0},
}
_session_start = time.time()

def _ensure_table():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS ext_calls (
                id       INTEGER PRIMARY KEY AUTOINCREMENT,
                fecha    TEXT NOT NULL,
                fuente   TEXT NOT NULL,
                detalle  TEXT DEFAULT '',
                llamadas INTEGER DEFAULT 0,
                errores  INTEGER DEFAULT 0,
                extras   INTEGER DEFAULT 0,
                UNIQUE(fecha, fuente, detalle)
            )
        """)
        conn.commit()

_ensure_table()

def _persist(fuente: str, detalle: str, llamadas: int, errores: int, extras: int = 0):
    hoy = str(date.today())
    try:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute("""
                INSERT INTO ext_calls (fecha, fuente, detalle, llamadas, errores, extras)
                VALUES (?,?,?,?,?,?)
                ON CONFLICT(fecha, fuente, detalle) DO UPDATE SET
                    llamadas = llamadas + excluded.llamadas,
                    errores  = errores  + excluded.errores,
                    extras   = extras   + excluded.extras
            """, (hoy, fuente, detalle, llamadas, errores, extras))
    except Exception:
        pass

# ─── API pública ──────────────────────────────────────────────────────────────

def track_yfinance(symbol: str = "general", call_type: str = "history",
                   error: bool = False, cached: bool = False):
    key = f"{call_type}:{symbol}"
    with _lock:
        entry = _counters["yfinance"].setdefault(key, {"calls": 0, "errors": 0, "cached": 0})
        entry["calls"] += 1
        if error:  entry["errors"] += 1
        if cached: entry["cached"] += 1
    # persist asíncrono: solo 1 en 20 veces para no saturar SQLite
    if hash(key) % 20 == 0:
        _persist("yfinance", key, 1, int(error), int(cached))

def track_screener(error: bool = False):
    with _lock:
        _counters["screener"]["calls"] += 1
        if error: _counters["screener"]["errors"] += 1

def track_rss(items: int = 0, error: bool = False):
    with _lock:
        _counters["rss"]["calls"] += 1
        _counters["rss"]["items_parsed"] += items
        if error: _counters["rss"]["errors"] += 1

def track_cache(hit: bool = False, miss: bool = False, save: bool = False):
    with _lock:
        if hit:  _counters["cache"]["hits"]  += 1
        if miss: _counters["cache"]["misses"] += 1
        if save: _counters["cache"]["saves"]  += 1

def get_stats() -> dict:
    """Resumen para el panel admin."""
    with _lock:
        yf = _counters["yfinance"]
        sc = _counters["screener"]
        rs = _counters["rss"]
        ca = _counters["cache"]

        yf_total_calls  = sum(v["calls"]  for v in yf.values())
        yf_total_errors = sum(v["errors"] for v in yf.values())
        yf_total_cached = sum(v["cached"] for v in yf.values())

        # Top 10 símbolos/tipos más consultados
        yf_top = sorted(
            [{"key": k, **v} for k, v in yf.items()],
            key=lambda x: x["calls"], reverse=True
        )[:10]

        # Desglose por tipo de llamada
        tipos: dict[str, int] = {}
        for key, vals in yf.items():
            tipo = key.split(":")[0]
            tipos[tipo] = tipos.get(tipo, 0) + vals["calls"]

        return {
            "yfinance": {
                "total_calls": yf_total_calls,
                "total_errors": yf_total_errors,
                "total_cached": yf_total_cached,
                "cache_ratio_pct": round(yf_total_cached / max(yf_total_calls, 1) * 100, 1),
                "tipos": tipos,
                "top": yf_top,
            },
            "screener": dict(sc),
            "rss": dict(rs),
            "cache": {
                **ca,
                "hit_ratio_pct": round(ca["hits"] / max(ca["hits"] + ca["misses"], 1) * 100, 1),
            },
            "uptime_min": round((time.time() - _session_start) / 60, 1),
        }

def get_today_from_db() -> list:
    """Histórico del día desde SQLite."""
    hoy = str(date.today())
    try:
        with sqlite3.connect(DB_PATH) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(
                "SELECT fuente, detalle, llamadas, errores, extras FROM ext_calls WHERE fecha=? ORDER BY llamadas DESC",
                (hoy,)
            ).fetchall()
        return [dict(r) for r in rows]
    except Exception:
        return []
