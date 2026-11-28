"""
backend/routers/mt5.py
══════════════════════════════════════════════════════════════════════════════
Bridge entre la Mesa de Analistas y MetaTrader 5.

ARQUITECTURA:
  Mesa de Analistas  →  POST /api/mt5/signal  →  SQLite (pending)
  EA (MQL5)          ←  GET  /api/mt5/pending  ←  SQLite (solo tipo≠visual)
  EA (MQL5)          →  POST /api/mt5/confirm  →  SQLite (executed/error)
  EA (MQL5)          →  POST /api/mt5/heartbeat →  SQLite (account + posiciones)

TIPOS DE SEÑAL:
  visual  → Solo alerta en la Mesa, NO se envía al EA (naranja en UI)
  market  → Orden a mercado enviada al EA (verde/rojo en UI)
  limit   → Orden limitada enviada al EA
  stop    → Stop order enviada al EA
  close   → Cierre de posición existente
  modify  → Modificar SL/TP de posición existente

REGLA FUNDAMENTAL:
  La Mesa toma TODAS las decisiones (entry, SL, TP, riesgo, dirección).
  El EA es ejecutor mecánico puro. No decide nada.
══════════════════════════════════════════════════════════════════════════════
"""

from __future__ import annotations

import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Generator, List, Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

# ── Constantes ───────────────────────────────────────────────────────────────
DB_PATH = Path(__file__).resolve().parent.parent / "data" / "mt5_bridge.db"
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

SIGNAL_TIPOS_AUTO = {"market", "limit", "stop", "close", "modify"}
SIGNAL_TIPOS_VISUAL = {"visual"}

# ── Detección de categoría de activo ─────────────────────────────────────────
# Pares forex: 6 letras, combinación de divisas reconocidas
_FOREX_CURRENCIES = {
    "EUR","USD","GBP","JPY","CHF","CAD","AUD","NZD",
    "SEK","NOK","DKK","HKD","SGD","MXN","ZAR","TRY",
    "CNH","PLN","CZK","HUF","RON","THB","INR",
}
# Sufijos/prefijos de cripto conocidos
_CRYPTO_BASE = {
    "BTC","ETH","BNB","SOL","XRP","ADA","DOT","MATIC","AVAX",
    "LINK","UNI","ATOM","LTC","BCH","DOGE","SHIB","TRX","XLM",
    "ALGO","VET","FIL","ICP","APT","ARB","OP","SUI","TON","NEAR",
}

def detect_category(ticker: str) -> str:
    """
    Devuelve la categoría del activo:
      - "forex"  → par de divisas (EURUSD, GBPJPY…)
      - "crypto" → criptomoneda (BTCUSD, ETHUSDT, BTC/USD…)
      - "equity" → acción u otro instrumento
    """
    t = ticker.upper().replace("/", "").replace("-", "").replace("_", "")
    # Cripto: alguno de los tokens base está en el ticker
    for base in _CRYPTO_BASE:
        if t.startswith(base) or t.endswith(base):
            return "crypto"
    # Forex: 6 chars donde los primeros 3 y últimos 3 son divisas conocidas
    if len(t) == 6 and t[:3] in _FOREX_CURRENCIES and t[3:] in _FOREX_CURRENCIES:
        return "forex"
    # Forex con sufijo de broker (EURUSD.m, EURUSDpro…)
    base6 = t[:6]
    if len(t) > 6 and base6[:3] in _FOREX_CURRENCIES and base6[3:] in _FOREX_CURRENCIES:
        return "forex"
    return "equity"


def is_auto_by_default(ticker: str, conn: sqlite3.Connection) -> bool:
    """
    Un símbolo es automático SOLO si el usuario lo ha añadido explícitamente
    a la tabla auto_symbols. Sin importar la categoría (forex, cripto o acción).
    Por defecto TODO es visual hasta que el usuario lo configure.
    """
    row = conn.execute(
        "SELECT 1 FROM auto_symbols WHERE symbol = ?", (ticker.upper(),)
    ).fetchone()
    return row is not None

router = APIRouter(prefix="/api/mt5", tags=["MT5 Bridge"])


# ── Helpers de base de datos ─────────────────────────────────────────────────
def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _init_db() -> None:
    """Crear tablas si no existen."""
    with _db() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS signals (
            id              TEXT PRIMARY KEY,
            tipo            TEXT NOT NULL,
            ticker          TEXT NOT NULL,
            direction       TEXT,
            entry_price     REAL,
            stop_loss       REAL,
            take_profit     REAL,
            risk_pct        REAL,
            lot_size        REAL,
            timeframe       TEXT,
            rationale       TEXT,
            status          TEXT NOT NULL DEFAULT 'pending',
            source          TEXT NOT NULL DEFAULT 'mesa',
            magic           INTEGER NOT NULL DEFAULT 20250101,
            created_at      TEXT NOT NULL,
            sent_at         TEXT,
            executed_at     TEXT,
            cancelled_at    TEXT,
            ticket          INTEGER,
            executed_price  REAL,
            error           TEXT
        );

        CREATE TABLE IF NOT EXISTS account (
            id          INTEGER PRIMARY KEY CHECK (id = 1),
            account_no  TEXT,
            balance     REAL,
            equity      REAL,
            margin      REAL,
            free_margin REAL,
            last_hb     TEXT
        );

        CREATE TABLE IF NOT EXISTS positions (
            ticket      INTEGER PRIMARY KEY,
            symbol      TEXT NOT NULL,
            type        TEXT NOT NULL,
            volume      REAL NOT NULL,
            open_price  REAL NOT NULL,
            sl          REAL,
            tp          REAL,
            profit      REAL,
            swap        REAL,
            magic       INTEGER,
            comment     TEXT,
            open_time   TEXT,
            updated_at  TEXT NOT NULL
        );

        -- Símbolos configurados como automáticos (cripto o cualquier activo)
        -- Forex se autodetecta y siempre es automático sin necesidad de estar aquí.
        CREATE TABLE IF NOT EXISTS auto_symbols (
            symbol      TEXT PRIMARY KEY,
            category    TEXT NOT NULL DEFAULT 'crypto',
            added_at    TEXT NOT NULL
        );
        """)


@contextmanager
def _db() -> Generator[sqlite3.Connection, None, None]:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _row_to_dict(row: sqlite3.Row) -> dict:
    return dict(row)


# ── Schemas Pydantic ──────────────────────────────────────────────────────────
class SignalCreate(BaseModel):
    """Señal que crea la Mesa de Analistas (con todas las decisiones tomadas)."""
    tipo: str = Field(description="visual | market | limit | stop | close | modify")
    ticker: str
    direction: Optional[str] = Field(None, description="buy | sell | None para visual/close")
    entry_price: Optional[float] = Field(None, description="None = orden a mercado")
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    risk_pct: Optional[float] = Field(None, description="% del balance a arriesgar (ej: 1.0 = 1%)")
    lot_size: Optional[float] = Field(None, description="Lotes calculados por la Mesa")
    timeframe: Optional[str] = None
    rationale: Optional[str] = Field(None, description="Razonamiento del analista")
    magic: int = 20250101
    source: str = "mesa"


class SignalModify(BaseModel):
    """Modificar SL/TP de una señal pendiente o de una posición abierta."""
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    rationale: Optional[str] = None


class MT5Confirm(BaseModel):
    """El EA confirma la ejecución de una orden."""
    signal_id: str
    ticket: int
    executed_price: float
    executed_at: Optional[str] = None
    error: Optional[str] = None


class MT5Heartbeat(BaseModel):
    """El EA envía estado de cuenta y posiciones abiertas."""
    account_no: str
    balance: float
    equity: float
    margin: Optional[float] = 0.0
    free_margin: Optional[float] = None
    positions: Optional[List[dict]] = Field(default_factory=list)


# ── Inicializar BD al importar ────────────────────────────────────────────────
_init_db()


# ── Endpoints de la Mesa de Analistas ────────────────────────────────────────
@router.post("/signal")
async def crear_senal(body: SignalCreate) -> dict:
    """
    La Mesa de Analistas envía una señal ya analizada.
    - tipo=visual → solo alerta, NO va al EA
    - tipo=market/limit/stop/close/modify → va al EA para ejecución mecánica

    La categoría del activo se autodetecta:
      - Forex  → automático por defecto
      - Cripto → automático solo si está en la lista configurada
      - Equity → visual por defecto
    """
    tipo = body.tipo.lower().strip()
    valid_tipos = SIGNAL_TIPOS_AUTO | SIGNAL_TIPOS_VISUAL
    if tipo not in valid_tipos:
        raise HTTPException(400, f"tipo inválido '{tipo}'. Válidos: {sorted(valid_tipos)}")

    signal_id = str(uuid.uuid4())
    now = _now()
    status = "pending" if tipo in SIGNAL_TIPOS_AUTO else "visual_only"
    categoria = detect_category(body.ticker)

    with _db() as conn:
        conn.execute(
            """
            INSERT INTO signals (
                id, tipo, ticker, direction, entry_price, stop_loss, take_profit,
                risk_pct, lot_size, timeframe, rationale, status, source, magic,
                created_at
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            (
                signal_id, tipo, body.ticker.upper(), body.direction,
                body.entry_price, body.stop_loss, body.take_profit,
                body.risk_pct, body.lot_size, body.timeframe, body.rationale,
                status, body.source, body.magic, now,
            ),
        )

    return {
        "ok": True,
        "signal_id": signal_id,
        "tipo": tipo,
        "status": status,
        "categoria": categoria,
        "ira_al_EA": tipo in SIGNAL_TIPOS_AUTO,
    }


@router.get("/signals")
async def listar_senales(
    tipo: Optional[str] = None,
    status: Optional[str] = None,
    ticker: Optional[str] = None,
    limit: int = 100,
) -> dict:
    """Lista de señales con filtros opcionales."""
    query = "SELECT * FROM signals WHERE 1=1"
    params: list = []
    if tipo:
        query += " AND tipo = ?"
        params.append(tipo.lower())
    if status:
        query += " AND status = ?"
        params.append(status.lower())
    if ticker:
        query += " AND ticker = ?"
        params.append(ticker.upper())
    query += " ORDER BY created_at DESC LIMIT ?"
    params.append(limit)

    with _db() as conn:
        rows = conn.execute(query, params).fetchall()

    return {"signals": [_row_to_dict(r) for r in rows]}


@router.patch("/signal/{signal_id}")
async def modificar_senal(signal_id: str, body: SignalModify) -> dict:
    """Modificar SL/TP de una señal pendiente."""
    with _db() as conn:
        row = conn.execute(
            "SELECT * FROM signals WHERE id = ?", (signal_id,)
        ).fetchone()
        if not row:
            raise HTTPException(404, "Señal no encontrada")

        updates: dict = {}
        if body.stop_loss is not None:
            updates["stop_loss"] = body.stop_loss
        if body.take_profit is not None:
            updates["take_profit"] = body.take_profit
        if body.rationale is not None:
            updates["rationale"] = body.rationale

        if not updates:
            return {"ok": True, "changed": False}

        set_clause = ", ".join(f"{k} = ?" for k in updates)
        conn.execute(
            f"UPDATE signals SET {set_clause} WHERE id = ?",
            [*updates.values(), signal_id],
        )

    return {"ok": True, "changed": True, "signal_id": signal_id}


@router.delete("/signal/{signal_id}")
async def cancelar_senal(signal_id: str) -> dict:
    """Cancelar una señal pendiente (solo si no ha sido enviada al EA todavía)."""
    with _db() as conn:
        row = conn.execute(
            "SELECT status FROM signals WHERE id = ?", (signal_id,)
        ).fetchone()
        if not row:
            raise HTTPException(404, "Señal no encontrada")
        if row["status"] not in ("pending", "visual_only"):
            raise HTTPException(409, f"No se puede cancelar: estado actual = '{row['status']}'")
        conn.execute(
            "UPDATE signals SET status = 'cancelled', cancelled_at = ? WHERE id = ?",
            (_now(), signal_id),
        )

    return {"ok": True, "signal_id": signal_id, "status": "cancelled"}


# ── Endpoint de estado general ────────────────────────────────────────────────
@router.get("/status")
async def estado() -> dict:
    """Estado del bridge: conexión EA, cuenta, posiciones abiertas."""
    with _db() as conn:
        acct = conn.execute("SELECT * FROM account WHERE id = 1").fetchone()
        positions = conn.execute("SELECT * FROM positions ORDER BY open_time DESC").fetchall()
        pending_count = conn.execute(
            "SELECT COUNT(*) FROM signals WHERE status = 'pending'"
        ).fetchone()[0]
        visual_count = conn.execute(
            "SELECT COUNT(*) FROM signals WHERE status = 'visual_only'"
        ).fetchone()[0]

    if acct:
        last_hb = acct["last_hb"]
        connected = False
        secs_ago = None
        if last_hb:
            try:
                dt = datetime.fromisoformat(last_hb)
                secs_ago = int((datetime.now(timezone.utc) - dt).total_seconds())
                connected = secs_ago < 60
            except Exception:
                pass
        account_info = {
            "account_no": acct["account_no"],
            "balance": acct["balance"],
            "equity": acct["equity"],
            "margin": acct["margin"],
            "free_margin": acct["free_margin"],
            "last_heartbeat": last_hb,
            "seconds_ago": secs_ago,
        }
    else:
        connected = False
        secs_ago = None
        account_info = None

    return {
        "connected": connected,
        "seconds_ago": secs_ago,
        "account": account_info,
        "positions": [_row_to_dict(p) for p in positions],
        "pending_orders": pending_count,
        "visual_alerts": visual_count,
    }


# ── Endpoints que llama el EA de MT5 ─────────────────────────────────────────
@router.post("/heartbeat")
async def heartbeat(request: Request) -> dict:
    """
    El EA envía pulso de vida con estado de cuenta y posiciones abiertas.
    Frecuencia recomendada: cada 5-10 segundos.
    Tolerante a separadores decimales con coma (locale español de MQL5).
    """
    import json, re
    raw = await request.body()
    # Sanitizar: reemplazar coma decimal europea (1.234,56 → 1234.56)
    # Solo afecta a números, no a comas que separan claves JSON
    text = raw.decode("utf-8", errors="replace")
    # Patrón: dígito,dígito dentro de números → dígito.dígito
    text = re.sub(r'(\d),(\d)', lambda m: m.group(1)+'.'+m.group(2), text)
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise HTTPException(422, f"JSON inválido tras sanitizar: {e} | raw={text[:200]}")
    try:
        body = MT5Heartbeat(**data)
    except Exception as e:
        raise HTTPException(422, f"Validación fallida: {e}")
    now = _now()
    free_margin = body.free_margin if body.free_margin is not None else (body.equity - body.margin)

    with _db() as conn:
        conn.execute(
            """
            INSERT INTO account (id, account_no, balance, equity, margin, free_margin, last_hb)
            VALUES (1, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                account_no = excluded.account_no,
                balance = excluded.balance,
                equity = excluded.equity,
                margin = excluded.margin,
                free_margin = excluded.free_margin,
                last_hb = excluded.last_hb
            """,
            (body.account_no, body.balance, body.equity, body.margin, free_margin, now),
        )

        conn.execute("DELETE FROM positions")
        for pos in (body.positions or []):
            conn.execute(
                """
                INSERT OR REPLACE INTO positions (
                    ticket, symbol, type, volume, open_price, sl, tp,
                    profit, swap, magic, comment, open_time, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                (
                    pos.get("ticket"), pos.get("symbol", ""), pos.get("type", "BUY"),
                    pos.get("volume", 0), pos.get("open_price", 0),
                    pos.get("sl"), pos.get("tp"),
                    pos.get("profit", 0), pos.get("swap", 0),
                    pos.get("magic"), pos.get("comment"),
                    pos.get("open_time"), now,
                ),
            )

        pending_count = conn.execute(
            "SELECT COUNT(*) FROM signals WHERE status = 'pending'"
        ).fetchone()[0]

    return {"ok": True, "server_time": now, "pending_count": pending_count}


@router.get("/pending")
async def obtener_pendientes() -> dict:
    """
    El EA llama a este endpoint para recoger las órdenes que debe ejecutar.
    Solo devuelve señales tipo≠visual con status='pending'.
    Las marca como 'sent' para evitar doble entrega.
    """
    with _db() as conn:
        rows = conn.execute(
            """
            SELECT * FROM signals
            WHERE status = 'pending' AND tipo IN ('market','limit','stop','close','modify')
            ORDER BY created_at ASC
            """,
        ).fetchall()

        orders = [_row_to_dict(r) for r in rows]

        if orders:
            ids = [o["id"] for o in orders]
            placeholders = ",".join("?" * len(ids))
            conn.execute(
                f"UPDATE signals SET status = 'sent', sent_at = ? WHERE id IN ({placeholders})",
                [_now(), *ids],
            )

    return {"orders": orders}


@router.post("/confirm")
async def confirmar_ejecucion(body: MT5Confirm) -> dict:
    """El EA confirma que ejecutó (o falló) una orden."""
    with _db() as conn:
        row = conn.execute(
            "SELECT id, status FROM signals WHERE id = ?", (body.signal_id,)
        ).fetchone()
        if not row:
            raise HTTPException(404, f"Señal '{body.signal_id}' no encontrada")
        if row["status"] not in ("sent", "pending"):
            raise HTTPException(409, f"Estado inesperado '{row['status']}'")

        new_status = "executed" if not body.error else "error"
        conn.execute(
            """
            UPDATE signals SET
                status = ?,
                ticket = ?,
                executed_price = ?,
                executed_at = ?,
                error = ?
            WHERE id = ?
            """,
            (new_status, body.ticket, body.executed_price,
             body.executed_at or _now(), body.error, body.signal_id),
        )

    return {"ok": True, "signal_id": body.signal_id, "status": new_status}


# ── Gestión de categorías y símbolos automáticos ─────────────────────────────

@router.get("/category/{ticker}")
async def categoria_ticker(ticker: str) -> dict:
    """
    Devuelve la categoría del ticker y si es automático por defecto.
    El formulario del frontend la usa para preseleccionar el tipo de señal.
    """
    t = ticker.upper()
    cat = detect_category(t)
    with _db() as conn:
        auto = is_auto_by_default(t, conn)
    return {
        "ticker": t,
        "categoria": cat,
        "auto_por_defecto": auto,
        "tipo_sugerido": "market" if auto else "visual",
    }


@router.get("/auto-symbols")
async def listar_auto_symbols() -> dict:
    """Lista de símbolos cripto configurados como automáticos."""
    with _db() as conn:
        rows = conn.execute(
            "SELECT symbol, category, added_at FROM auto_symbols ORDER BY added_at DESC"
        ).fetchall()
    return {"auto_symbols": [_row_to_dict(r) for r in rows]}


@router.post("/auto-symbols/{symbol}")
async def add_auto_symbol(symbol: str) -> dict:
    """
    Añadir un símbolo cripto a la lista de automáticos.
    Los forex no necesitan añadirse: ya son automáticos por diseño.
    """
    t = symbol.upper()
    cat = detect_category(t)
    # Cualquier activo puede añadirse: el usuario decide qué es auto
    _ = cat  # usamos cat solo para guardarlo en la tabla
    with _db() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO auto_symbols (symbol, category, added_at) VALUES (?,?,?)",
            (t, cat, _now()),
        )
    return {"ok": True, "symbol": t, "categoria": cat}


@router.delete("/auto-symbols/{symbol}")
async def remove_auto_symbol(symbol: str) -> dict:
    """Quitar un símbolo de la lista de automáticos (vuelve a ser visual)."""
    t = symbol.upper()
    with _db() as conn:
        conn.execute("DELETE FROM auto_symbols WHERE symbol = ?", (t,))
    return {"ok": True, "symbol": t}
