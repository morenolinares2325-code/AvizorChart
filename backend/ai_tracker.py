# backend/ai_tracker.py
import sqlite3
from datetime import datetime, date
from pathlib import Path

DB_PATH = Path(__file__).parent / "ai_usage.db"

def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS provider_usage (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            fecha       TEXT NOT NULL,
            proveedor   TEXT NOT NULL,
            modelo      TEXT NOT NULL,
            llamadas    INTEGER DEFAULT 0,
            tokens_in   INTEGER DEFAULT 0,
            tokens_out  INTEGER DEFAULT 0,
            errores     INTEGER DEFAULT 0,
            fallbacks   INTEGER DEFAULT 0,
            UNIQUE(fecha, proveedor, modelo)
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS call_log (
            id                  INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp           TEXT NOT NULL,
            usuario             TEXT NOT NULL,
            agente              TEXT NOT NULL,
            proveedor_intentado TEXT,
            proveedor_usado     TEXT,
            modelo_usado        TEXT,
            tokens_in           INTEGER DEFAULT 0,
            tokens_out          INTEGER DEFAULT 0,
            duracion_ms         INTEGER DEFAULT 0,
            es_pago             INTEGER DEFAULT 0,
            coste_usd           REAL DEFAULT 0.0,
            exito               INTEGER DEFAULT 0,
            error_msg           TEXT
        )
    """)
    conn.commit()
    conn.close()

def log_call(usuario, agente, proveedor_intentado, proveedor_usado,
             modelo_usado, tokens_in, tokens_out, duracion_ms,
             es_pago, coste_usd, exito, error_msg=None):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    hoy  = str(date.today())
    ahora = datetime.now().isoformat()
    c.execute("""
        INSERT INTO call_log VALUES
        (NULL,?,?,?,?,?,?,?,?,?,?,?,?,?)
    """, (ahora, usuario, agente, proveedor_intentado, proveedor_usado,
          modelo_usado, tokens_in, tokens_out, duracion_ms,
          int(es_pago), coste_usd, int(exito), error_msg))
    if proveedor_usado and modelo_usado:
        c.execute("""
            INSERT INTO provider_usage
                (fecha, proveedor, modelo, llamadas, tokens_in, tokens_out, errores, fallbacks)
            VALUES (?,?,?,1,?,?,?,?)
            ON CONFLICT(fecha, proveedor, modelo) DO UPDATE SET
                llamadas   = llamadas + 1,
                tokens_in  = tokens_in  + excluded.tokens_in,
                tokens_out = tokens_out + excluded.tokens_out,
                errores    = errores    + excluded.errores,
                fallbacks  = fallbacks  + excluded.fallbacks
        """, (hoy, proveedor_usado, modelo_usado, tokens_in, tokens_out,
               0 if exito else 1,
               1 if proveedor_usado != proveedor_intentado else 0))
    conn.commit()
    conn.close()

def query_db(sql, params=()):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def _limite_total_usd() -> float:
    """Un único límite de gasto: el de cost_guard (LIMITE_PAGO_TOTAL_USD en .env)."""
    try:
        from cost_guard import LIMITE_TOTAL_USD
        return float(LIMITE_TOTAL_USD)
    except Exception:
        return 2.0


def get_totals() -> dict:
    """Totales del día actual para el panel admin."""
    rows = query_db("""
        SELECT
            COALESCE(SUM(llamadas), 0)  AS total_llamadas,
            COALESCE(SUM(tokens_in + tokens_out), 0) AS total_tokens,
            COALESCE(SUM(fallbacks), 0) AS total_fallbacks,
            COALESCE(SUM(errores),   0) AS total_errores
        FROM provider_usage
        WHERE fecha = date('now', 'localtime')
    """)
    r = rows[0] if rows else {}
    cost = query_db("""
        SELECT COALESCE(SUM(coste_usd), 0.0) AS gasto
        FROM call_log
        WHERE timestamp >= date('now', 'localtime') AND es_pago = 1
    """)
    gasto = (cost[0].get("gasto") or 0.0) if cost else 0.0

    # Desglose por proveedor (hoy)
    por_proveedor = query_db("""
        SELECT proveedor,
               SUM(llamadas)  AS llamadas,
               SUM(tokens_in) AS tok_in,
               SUM(tokens_out)AS tok_out,
               SUM(errores)   AS errores,
               SUM(fallbacks) AS fallbacks
        FROM provider_usage
        WHERE fecha = date('now', 'localtime')
        GROUP BY proveedor
        ORDER BY llamadas DESC
    """)

    # Histórico 7 días
    historico = query_db("""
        SELECT fecha,
               SUM(llamadas)  AS llamadas,
               SUM(tokens_in + tokens_out) AS tokens,
               SUM(errores)   AS errores
        FROM provider_usage
        WHERE fecha >= date('now', 'localtime', '-6 days')
        GROUP BY fecha
        ORDER BY fecha
    """)

    return {
        "total_llamadas":  int(r.get("total_llamadas")  or 0),
        "total_tokens":    int(r.get("total_tokens")    or 0),
        "total_fallbacks": int(r.get("total_fallbacks") or 0),
        "total_errores":   int(r.get("total_errores")   or 0),
        "gasto_pago_usd":  round(float(gasto), 4),
        "limite_total_usd": _limite_total_usd(),
        "por_proveedor":   por_proveedor,
        "historico_7d":    historico,
    }


def get_alerts() -> list:
    """Alertas activas para el panel."""
    t = get_totals()
    alerts = []
    limite = t["limite_total_usd"]
    gasto  = t["gasto_pago_usd"]
    if limite > 0 and gasto > limite * 0.8:
        pct = round(gasto / limite * 100)
        alerts.append({"nivel": "critical", "msg": f"Gasto de pago al {pct}% del límite diario (${gasto:.4f}/${limite})"})
    if t["total_errores"] > 20:
        alerts.append({"nivel": "warning", "msg": f"{t['total_errores']} errores hoy en llamadas IA"})
    if t["total_fallbacks"] > 10:
        alerts.append({"nivel": "warning", "msg": f"{t['total_fallbacks']} fallbacks hoy — cascade activa"})
    return alerts


def get_recent_calls(limit: int = 20) -> list:
    """Últimas N llamadas del log."""
    return query_db(
        "SELECT * FROM call_log ORDER BY id DESC LIMIT ?", (limit,)
    )
