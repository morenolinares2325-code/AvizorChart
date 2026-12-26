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

import hmac
import logging
import os
import re
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Generator, List, Optional

from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel, Field

logger = logging.getLogger("avizor.mt5")

# ── Constantes ───────────────────────────────────────────────────────────────
DB_PATH = Path(__file__).resolve().parent.parent / "data" / "mt5_bridge.db"
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

SIGNAL_TIPOS_AUTO = {"market", "limit", "stop", "close", "modify"}
SIGNAL_TIPOS_VISUAL = {"visual"}

# ── Clave del EA ─────────────────────────────────────────────────────────────
# /pending y /confirm son la boca por la que entran órdenes reales al terminal.
# Sin clave, cualquiera que conozca la URL puede vaciar la cola de órdenes
# (y dejar al EA sin ellas) o inventarse confirmaciones. La clave va en la
# variable de entorno MT5_EA_KEY del servidor y en el input del EA.
EA_KEY = (os.getenv("MT5_EA_KEY") or "").strip()

# ── Cuánto vale una señal ────────────────────────────────────────────────────
# No todas caducan igual, y esto antes era un único número fijo para todo:
#
#   · Una orden A MERCADO está atada al precio de ese instante. A los veinte
#     minutos el precio es otro y el stop que la acompañaba ya no protege nada,
#     sea cual sea la temporalidad.
#
#   · Una orden LIMIT o STOP está atada a un NIVEL, no al precio. Esperar un
#     retroceso a un soporte es perfectamente razonable durante varias velas. Con
#     el límite fijo de 20 minutos, una orden calculada en gráfico diario moría
#     antes de que se formara la vela siguiente: no llegaba a ejecutarse nunca.
#
# Por eso la caducidad de las órdenes en espera se mide en VELAS de su propia
# temporalidad, no en minutos de reloj.
SIGNAL_TTL_MIN = int(os.getenv("MT5_SIGNAL_TTL_MIN", "20"))     # solo a mercado
SIGNAL_TTL_VELAS = float(os.getenv("MT5_SIGNAL_TTL_VELAS", "3"))  # en espera

MINUTOS_POR_VELA = {
    "1H": 60, "2H": 120, "3H": 180, "4H": 240, "6H": 360, "8H": 480,
    "12H": 720, "1D": 1440, "1S": 10080, "1W": 10080,
}


def ttl_minutos(tipo: str, timeframe: str | None) -> int:
    """Minutos que una señal sigue siendo válida, según su tipo y temporalidad."""
    if tipo in ("market", "visual"):
        return SIGNAL_TTL_MIN
    minutos_vela = MINUTOS_POR_VELA.get((timeframe or "4H").upper().strip(), 240)
    # Tope de una semana: pasado eso, la estructura que justificaba la entrada
    # ya no es la misma por muy larga que sea la temporalidad.
    return int(min(minutos_vela * SIGNAL_TTL_VELAS, 7 * 24 * 60))


def _exigir_clave_ea(clave: str | None) -> None:
    """Comprueba la clave que manda el EA en la cabecera X-EA-Key."""
    if not EA_KEY:
        # Sin clave configurada el bridge sigue funcionando como hasta ahora,
        # pero se avisa en el log: es una puerta abierta.
        logger.warning("[MT5] MT5_EA_KEY no configurada: /pending y /confirm quedan sin autenticar")
        return
    if not clave or not hmac.compare_digest(clave.strip(), EA_KEY):
        raise HTTPException(401, "Clave de EA inválida")


# ── Nombre del símbolo en el terminal ────────────────────────────────────────
# La web usa los tickers de Yahoo (EURUSD=X, GC=F, ^GSPC, BTC-USD) y MT5 usa los
# suyos (EURUSD, XAUUSD, BTCUSD), a veces con sufijo de bróker (EURUSD.m). Si no
# se traduce, el EA recibe órdenes de un símbolo que no existe y no ejecuta
# nada, o peor: el servidor no encuentra la posición abierta que sí existe.
_MAPA_SIMBOLOS = {
    "GC=F": "XAUUSD", "SI=F": "XAGUSD", "CL=F": "USOIL", "NG=F": "NATGAS",
    "^GSPC": "SP500", "^NDX": "NAS100", "^DJI": "US30", "^IXIC": "NAS100",
    "^GDAXI": "GER40", "^FTSE": "UK100", "^IBEX": "SPA35", "^STOXX50E": "EU50",
    "^VIX": "VIX", "XAUUSD=X": "XAUUSD", "XAGUSD=X": "XAGUSD",
}


def simbolo_mt5(ticker: str, sufijo: str | None = None) -> str:
    """Ticker de la web → símbolo tal y como lo conoce el terminal."""
    t = (ticker or "").upper().strip()
    if not t:
        return t
    if t in _MAPA_SIMBOLOS:
        base = _MAPA_SIMBOLOS[t]
    elif t.endswith("=X"):
        base = t[:-2]                       # EURUSD=X → EURUSD
        if len(base) == 3:                  # EUR=X → EURUSD (cotizado contra dólar)
            base = base + "USD"
    elif t.endswith("=F"):
        base = t[:-2]
    elif t.startswith("^"):
        base = t[1:]
    elif "-" in t and t.split("-")[-1] in ("USD", "USDT", "EUR"):
        base = t.replace("-", "")           # BTC-USD → BTCUSD
    else:
        base = t
    suf = (sufijo if sufijo is not None else os.getenv("MT5_SYMBOL_SUFFIX", "")).strip()
    return base + suf


def mismo_simbolo(a: str, b: str) -> bool:
    """¿Son el mismo instrumento aunque se escriban distinto? (EURUSD=X vs EURUSD.m)"""
    na = simbolo_mt5(a, sufijo="").split(".")[0]
    nb = simbolo_mt5(b, sufijo="").split(".")[0]
    return na == nb


def limpiar_rationale(texto: str | None) -> str:
    """
    El EA extrae la lista de órdenes buscando el primer ']' del JSON, así que un
    corchete dentro del texto explicativo le partía la respuesta y se perdían
    órdenes. Aquí se le quitan los corchetes y las comillas al texto; el EA
    nuevo ya no es tan frágil, pero el viejo sigue instalado en terminales.
    """
    if not texto:
        return ""
    limpio = re.sub(r"[\[\]{}\"\\]", "", str(texto))
    return re.sub(r"\s+", " ", limpio).strip()[:400]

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
    bruto = ticker.upper().strip()
    # Índices y futuros de Yahoo: ^GSPC, GC=F… no son ni forex ni cripto.
    if bruto.startswith("^"):
        return "index"
    if bruto.endswith("=F"):
        return "metal_xau" if bruto in ("GC=F",) else "future"
    t = bruto.replace("/", "").replace("-", "").replace("_", "")
    if t.endswith("=X"):
        t = t[:-2]
    if t.startswith("XAU"):
        return "metal_xau"
    if t.startswith("XAG"):
        return "metal_xag"
    # Forex: 6 chars donde los primeros 3 y últimos 3 son divisas conocidas.
    # Se comprueba ANTES que cripto: si no, ticker como "USDCAD" (CAD no es
    # cripto, pero "SOLV" u "OPEN" sí daban falso positivo) se clasificaban mal.
    if len(t) == 6 and t[:3] in _FOREX_CURRENCIES and t[3:] in _FOREX_CURRENCIES:
        return "forex"
    # Cripto: el ticker EMPIEZA por un token conocido y termina en una moneda de
    # cotización. Antes bastaba con que terminase en el token y acciones como
    # OPEN, SOLV o ICPT acababan tratadas como criptomonedas.
    for base in _CRYPTO_BASE:
        if t.startswith(base):
            resto = t[len(base):]
            if resto in ("", "USD", "USDT", "USDC", "EUR", "BUSD"):
                return "crypto"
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
            error           TEXT,
            modalidad       TEXT          -- MERCADO | LIMIT | STOP (plan de la Mesa)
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
        _migrar_columnas(conn)


def _migrar_columnas(conn: sqlite3.Connection) -> None:
    """Añade columnas nuevas a bases creadas por versiones anteriores."""
    try:
        conn.execute("ALTER TABLE signals ADD COLUMN modalidad TEXT")
    except sqlite3.OperationalError:
        pass  # ya existe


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
async def heartbeat(request: Request,
                    x_ea_key: str | None = Header(None, alias="X-EA-Key")) -> dict:
    """
    El EA envía pulso de vida con estado de cuenta y posiciones abiertas.
    Frecuencia recomendada: cada 5-10 segundos.
    Tolerante a separadores decimales con coma (locale español de MQL5).
    """
    _exigir_clave_ea(x_ea_key)
    import json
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
async def obtener_pendientes(x_ea_key: str | None = Header(None, alias="X-EA-Key")) -> dict:
    """
    El EA llama a este endpoint para recoger las órdenes que debe ejecutar.
    Solo devuelve señales tipo≠visual con status='pending'.
    Las marca como 'sent' para evitar doble entrega.

    Dos protecciones añadidas:
      · hace falta la clave del EA (X-EA-Key), porque esta llamada VACÍA la cola
      · las órdenes rancias (más de SIGNAL_TTL_MIN minutos) caducan en vez de
        enviarse: una entrada a mercado calculada hace horas abre a un precio
        que ya no tiene nada que ver con el stop que la acompaña.
    """
    _exigir_clave_ea(x_ea_key)
    ahora = datetime.now(timezone.utc)

    with _db() as conn:
        # Caducar primero lo viejo, cada señal según LO SUYO: a mercado por
        # minutos, en espera por velas de su temporalidad. Los cierres y las
        # modificaciones de stop no caducan nunca: proteger una posición abierta
        # sigue siendo válido más tarde.
        for fila in conn.execute(
            "SELECT id, tipo, timeframe, created_at FROM signals "
            "WHERE status = 'pending' AND tipo IN ('market','limit','stop')"
        ).fetchall():
            try:
                creada = datetime.fromisoformat(fila["created_at"])
            except Exception:
                continue
            if (ahora - creada).total_seconds() / 60 > ttl_minutos(fila["tipo"], fila["timeframe"]):
                conn.execute(
                    "UPDATE signals SET status = 'expired', cancelled_at = ? WHERE id = ?",
                    (_now(), fila["id"]),
                )
                logger.info("[MT5] Señal %s caducada (%s · %s)", fila["id"], fila["tipo"], fila["timeframe"])

        rows = conn.execute(
            """
            SELECT * FROM signals
            WHERE status = 'pending' AND tipo IN ('market','limit','stop','close','modify')
            ORDER BY created_at ASC
            """,
        ).fetchall()

        orders = []
        for r in rows:
            o = _row_to_dict(r)
            # El EA opera con el nombre del símbolo en el terminal, no con el de la web.
            o["ticker"] = simbolo_mt5(o.get("ticker", ""))
            o["rationale"] = limpiar_rationale(o.get("rationale"))
            orders.append(o)

        if orders:
            ids = [o["id"] for o in orders]
            placeholders = ",".join("?" * len(ids))
            conn.execute(
                f"UPDATE signals SET status = 'sent', sent_at = ? WHERE id IN ({placeholders})",
                [_now(), *ids],
            )

    return {"orders": orders}


@router.post("/confirm")
async def confirmar_ejecucion(body: MT5Confirm,
                              x_ea_key: str | None = Header(None, alias="X-EA-Key")) -> dict:
    """El EA confirma que ejecutó (o falló) una orden."""
    _exigir_clave_ea(x_ea_key)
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


# ── Visto bueno de la Mesa IA para una entrada del experto ───────────────────
class VistoBuenoBody(BaseModel):
    """Lo que el experto propone hacer, para que la Mesa lo apruebe o lo vete."""
    ticker:    str
    direccion: str                      # buy | sell
    entrada:   float
    sl:        float
    tp:        Optional[float] = 0.0
    lotes:     Optional[float] = 0.0
    timeframe: Optional[str] = None
    motivo:    Optional[str] = None     # por qué quiere entrar (texto del EA)
    balance:   Optional[float] = None
    equity:    Optional[float] = None
    magic:     int = 20250101


@router.post("/visto-bueno")
async def visto_bueno(body: VistoBuenoBody,
                      x_ea_key: str | None = Header(None, alias="X-EA-Key")) -> dict:
    """
    El experto ya ha decidido la entrada por reglas y pide el visto bueno antes
    de ejecutar. Aquí solo se puede decir SÍ o NO: la Mesa no cambia el precio,
    ni el stop, ni el tamaño. Si no se puede consultar a la IA, se responde que
    no, porque la regla acordada es que sin aprobación no se abre nada.
    """
    _exigir_clave_ea(x_ea_key)

    # Antes de molestar a la IA, lo básico: una entrada sin stop, o con el stop
    # del lado equivocado, no se aprueba ni aunque la IA diga que sí.
    es_compra = body.direccion.lower().startswith("b")
    if not body.sl or body.sl <= 0:
        return {"veredicto": "rechazada", "motivo": "la entrada venía sin stop-loss"}
    if es_compra and body.sl >= body.entrada:
        return {"veredicto": "rechazada", "motivo": "compra con el stop por encima de la entrada"}
    if not es_compra and body.sl <= body.entrada:
        return {"veredicto": "rechazada", "motivo": "venta con el stop por debajo de la entrada"}

    datos = {
        "accion": "BUY" if es_compra else "SELL",
        "modalidad": "market",
        "precio": body.entrada,
        "entrada": body.entrada,
        "sl": body.sl,
        "tp1": body.tp,
        "ratio_rb": (abs((body.tp or 0) - body.entrada) / abs(body.entrada - body.sl))
                    if body.tp and abs(body.entrada - body.sl) > 0 else None,
        "acciones": body.lotes,
        "riesgo_max_dinero": None,
        "atr": None,
        "beta": "N/D",
        "score": None,
        "motivo_experto": body.motivo,
        "balance": body.balance,
        "equity": body.equity,
    }

    try:
        from modulos.agentes import dictamen_viktor, dictamen_diana
        texto_viktor = dictamen_viktor(body.ticker, datos)
        texto_arthur = dictamen_diana(body.ticker, datos, {"viktor": texto_viktor}) or ""
    except Exception as exc:
        logger.warning("[MT5] Mesa IA no disponible para %s: %s", body.ticker, exc)
        return {"veredicto": "rechazada",
                "motivo": "la Mesa IA no está disponible y sin su visto bueno no se abre"}

    bloque = texto_arthur.upper()
    if "RECHAZADA" in bloque:
        veredicto, motivo = "rechazada", "la Mesa ve más riesgo que recorrido"
    elif "CONDICIONADA" in bloque:
        veredicto, motivo = "rechazada", "la Mesa la aprueba solo con condiciones: no se abre sola"
    elif "APROBADA" in bloque:
        veredicto, motivo = "aprobada", "aprobada por la Mesa"
    else:
        veredicto, motivo = "rechazada", "la Mesa no dio un veredicto claro"

    with _db() as conn:
        conn.execute(
            """INSERT INTO signals
               (id, tipo, ticker, direction, entry_price, stop_loss, take_profit,
                risk_pct, lot_size, timeframe, rationale, status, source, magic, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (str(uuid.uuid4()), "visual", body.ticker.upper(),
             "buy" if es_compra else "sell", body.entrada, body.sl, body.tp,
             None, body.lotes, body.timeframe,
             limpiar_rationale(f"Experto MT5: {body.motivo} · Mesa IA: {veredicto} ({motivo})"),
             "visual_only", "ea", body.magic, _now()),
        )

    return {"veredicto": veredicto, "motivo": motivo}


@router.get("/config-ea")
async def config_para_ea(x_ea_key: str | None = Header(None, alias="X-EA-Key")) -> dict:
    """
    Las reglas de la firma que el usuario ha configurado en el editor de la web.

    El experto las compara con las suyas y se queda con la MÁS ESTRICTA de las
    dos. Así desde la web se puede apretar (bajar el riesgo, reducir el límite
    diario) pero nunca aflojar: si la web no responde, o responde una barbaridad,
    el experto sigue protegido por sus propios parámetros.
    """
    _exigir_clave_ea(x_ea_key)
    try:
        from routers.bot_auto import CONFIG_POR_DEFECTO, _db as _bot_db, _leer_config
        import json
        with _bot_db() as conn:
            # El experto no se identifica como usuario, así que se usa la
            # configuración más estricta de las guardadas. Con una sola cuenta
            # operando, que es el caso, es exactamente la suya.
            filas = conn.execute("SELECT datos FROM bot_config").fetchall()
        if not filas:
            cfg = dict(CONFIG_POR_DEFECTO)
        else:
            cfg = dict(CONFIG_POR_DEFECTO)
            for fila in filas:
                try:
                    otra = json.loads(fila["datos"]) or {}
                except Exception:
                    continue
                for clave in ("riesgo_pct", "max_perdida_diaria_pct", "max_drawdown_total_pct",
                              "max_posiciones", "max_operaciones_dia"):
                    if clave in otra:
                        cfg[clave] = min(cfg.get(clave, otra[clave]), otra[clave])
                for clave in ("min_segundos_en_mercado", "ventana_noticias_min"):
                    if clave in otra:
                        cfg[clave] = max(cfg.get(clave, otra[clave]), otra[clave])
                for clave in ("hora_reset_utc", "drawdown_trailing"):
                    if clave in otra:
                        cfg[clave] = otra[clave]
    except Exception as exc:
        logger.warning("[MT5] No se pudo leer la configuración del bot: %s", exc)
        return {"ok": False}

    return {
        "ok": True,
        "riesgo_pct": cfg["riesgo_pct"],
        "max_perdida_diaria_pct": cfg["max_perdida_diaria_pct"],
        "max_drawdown_total_pct": cfg["max_drawdown_total_pct"],
        "max_posiciones": cfg["max_posiciones"],
        "max_operaciones_dia": cfg["max_operaciones_dia"],
        "min_segundos_en_mercado": cfg["min_segundos_en_mercado"],
        "ventana_noticias_min": cfg["ventana_noticias_min"],
        "hora_reset_utc": cfg["hora_reset_utc"],
        "drawdown_trailing": bool(cfg["drawdown_trailing"]),
    }


class EventoEA(BaseModel):
    ticker:  str
    evento:  str          # BUY | SELL | PARADA | …
    detalle: Optional[str] = None
    magic:   int = 20250101


@router.post("/evento")
async def evento_ea(body: EventoEA,
                    x_ea_key: str | None = Header(None, alias="X-EA-Key")) -> dict:
    """El experto cuenta lo que ha hecho, para que quede registrado y avisado."""
    _exigir_clave_ea(x_ea_key)
    with _db() as conn:
        conn.execute(
            """INSERT INTO signals
               (id, tipo, ticker, direction, rationale, status, source, magic, created_at)
               VALUES (?,?,?,?,?,?,?,?,?)""",
            (str(uuid.uuid4()), "visual", body.ticker.upper(),
             "buy" if body.evento.upper() == "BUY" else ("sell" if body.evento.upper() == "SELL" else None),
             limpiar_rationale(f"Experto MT5 · {body.evento}: {body.detalle or ''}"),
             "visual_only", "ea", body.magic, _now()),
        )
    logger.info("[MT5] Evento del experto %s: %s · %s", body.ticker, body.evento, body.detalle)
    return {"ok": True}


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
