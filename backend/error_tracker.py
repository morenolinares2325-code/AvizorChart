"""
Registro centralizado de errores no controlados (500) del backend.

Ya existían en los logs de texto del servidor (backend/logs/avizorchart.log),
pero para verlos había que entrar por SSH y mirarlos a mano. Esto guarda lo
mismo en una tabla, para poder verlos desde el Panel de Administrador.
"""
import sqlite3
from pathlib import Path
from datetime import datetime

DB_PATH = Path(__file__).parent / "ai_usage.db"  # misma DB que visitor_tracker/ai_tracker

MAX_TRACEBACK_CHARS = 4000


def init_error_db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS error_log (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp   TEXT NOT NULL,
            method      TEXT,
            path        TEXT,
            error_type  TEXT,
            error_msg   TEXT,
            traceback   TEXT
        )
    """)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_error_log_ts ON error_log(timestamp DESC)")
    conn.commit()
    conn.close()


def log_error(method: str, path: str, error_type: str, error_msg: str, traceback_text: str) -> None:
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.execute(
            "INSERT INTO error_log (timestamp, method, path, error_type, error_msg, traceback) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (
                datetime.now().isoformat(timespec="seconds"),
                method,
                path,
                error_type,
                str(error_msg)[:2000],
                str(traceback_text)[:MAX_TRACEBACK_CHARS],
            ),
        )
        # Limpieza: nos quedamos solo con los últimos 500 errores.
        conn.execute(
            "DELETE FROM error_log WHERE id NOT IN "
            "(SELECT id FROM error_log ORDER BY id DESC LIMIT 500)"
        )
        conn.commit()
        conn.close()
    except Exception:
        pass  # el registro de errores nunca debe tumbar la petición original


def get_recent_errors(limit: int = 50) -> list[dict]:
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT id, timestamp, method, path, error_type, error_msg, traceback "
            "FROM error_log ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
        conn.close()
        return [dict(r) for r in rows]
    except Exception as e:
        return [{"error": str(e)}]
