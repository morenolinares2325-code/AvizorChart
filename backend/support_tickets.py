"""Expedientes de atención al cliente (SQLite)."""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

DB_PATH = Path(__file__).parent / "support_tickets.db"


def init_support_db() -> None:
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        """
        CREATE TABLE IF NOT EXISTS support_tickets (
            id           TEXT PRIMARY KEY,
            created_at   TEXT NOT NULL,
            session_id   TEXT NOT NULL,
            usuario      TEXT NOT NULL,
            categoria    TEXT NOT NULL,
            severidad    TEXT NOT NULL,
            resumen      TEXT NOT NULL,
            conversacion TEXT NOT NULL,
            estado       TEXT NOT NULL DEFAULT 'abierto'
        )
        """
    )
    c.execute(
        "CREATE INDEX IF NOT EXISTS idx_support_tickets_estado ON support_tickets(estado)"
    )
    conn.commit()
    conn.close()


def create_ticket(
    *,
    session_id: str,
    usuario: str,
    categoria: str,
    severidad: str,
    resumen: str,
    conversacion: list[dict[str, Any]],
) -> str:
    init_support_db()
    ticket_id = f"AVZ-{datetime.now().strftime('%Y%m%d')}-{uuid4().hex[:8].upper()}"
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        """
        INSERT INTO support_tickets
            (id, created_at, session_id, usuario, categoria, severidad, resumen, conversacion, estado)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'abierto')
        """,
        (
            ticket_id,
            datetime.now().isoformat(),
            session_id,
            usuario[:120],
            categoria[:64],
            severidad[:32],
            resumen[:2000],
            json.dumps(conversacion, ensure_ascii=False)[:50000],
        ),
    )
    conn.commit()
    conn.close()
    return ticket_id


def list_tickets(limit: int = 50, estado: str | None = None) -> list[dict[str, Any]]:
    init_support_db()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    if estado:
        c.execute(
            """
            SELECT id, created_at, session_id, usuario, categoria, severidad, resumen, estado
            FROM support_tickets WHERE estado = ? ORDER BY created_at DESC LIMIT ?
            """,
            (estado, limit),
        )
    else:
        c.execute(
            """
            SELECT id, created_at, session_id, usuario, categoria, severidad, resumen, estado
            FROM support_tickets ORDER BY created_at DESC LIMIT ?
            """,
            (limit,),
        )
    rows = [dict(r) for r in c.fetchall()]
    conn.close()
    return rows


def get_ticket(ticket_id: str) -> dict[str, Any] | None:
    init_support_db()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT * FROM support_tickets WHERE id = ?", (ticket_id,))
    row = c.fetchone()
    conn.close()
    if not row:
        return None
    data = dict(row)
    try:
        data["conversacion"] = json.loads(data["conversacion"])
    except Exception:
        pass
    return data
