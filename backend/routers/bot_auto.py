"""
backend/routers/bot_auto.py
══════════════════════════════════════════════════════════════════════════════
Bot Autónomo — Mesa de Analistas como motor de decisión.

ARQUITECTURA:
  Usuario activa un ticker en modo auto → tabla auto_bots
  Worker background → cada ciclo analiza tickers activos con procesar_analisis_ticker
  Si señal fuerte (score ≥ 65 o ≥ 3/4 señales concordantes):
      1) se calcula el tamaño real de la posición (lotes/unidades) por riesgo% real
         de cuenta + distancia al SL (ver calcular_tamano_posicion)
      2) se consulta a la Mesa IA (Viktor = riesgo, Arthur = director) como filtro
         extra antes de ejecutar (ver _consultar_ia_mesa):
           APROBADA     → ejecuta a mercado
           CONDICIONADA → se degrada a alerta visual (no ejecuta, pide confirmación)
           RECHAZADA    → no se crea ninguna señal
           error/IA caída → se degrada a alerta visual por precaución
  Si señal media (score ≥ 50) → crea señal visual_only (alerta sin ejecución), sin pasar por la IA

GESTIÓN DE LO YA ABIERTO (ver _gestionar_posicion_abierta):
  Antes de buscar entradas nuevas, si hay posición viva se consulta a Viktor
  (gestor de riesgo) qué hacer con ella:
      MANTENER     → no se toca
      CERRAR       → señal de cierre, ya validada por la Mesa
      MOVER_SL <p> → señal modify al EA para proteger beneficio
  Las reglas duras de _sl_valido mandan sobre la IA: un stop solo puede moverse
  A FAVOR de la posición, nunca alejarse ni cruzar el precio. Aunque la IA se
  equivocara, el riesgo de una posición abierta no puede crecer por su culpa.
  Si la IA falla o no da veredicto claro, se mantiene la posición (no se toca).

  Si posición abierta + señal inversa → señal de cierre automática

REGLA FUNDAMENTAL:
  La decisión base la toma el análisis técnico de la Mesa (procesar_analisis_ticker).
  La Mesa IA es un filtro adicional de validación, no sustituye el análisis cuantitativo.
  El EA solo ejecuta mecánicamente lo que el sistema decide.
══════════════════════════════════════════════════════════════════════════════
"""

from __future__ import annotations

import logging
import os
import sqlite3
import threading
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Generator, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

# ── Constantes ────────────────────────────────────────────────────────────────
DB_PATH = Path(__file__).resolve().parent.parent / "data" / "mt5_bridge.db"
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

# Umbrales de señal
SCORE_FUERTE    = 65   # score ≥ 65  → ejecución automática
SCORE_MEDIO     = 50   # score ≥ 50  → alerta visual
SENALES_FUERTES = 3    # ≥ 3 de 4 indicadores concordando → ejecución automática

# Intervalo de ciclo del worker (segundos)
WORKER_INTERVAL = 60   # cada minuto comprueba si toca analizar algún bot

# Timeframe → intervalo de ciclo en segundos
TIMEFRAME_CYCLE: dict[str, int] = {
    "3H":  3 * 3600,
    "4H":  4 * 3600,
    "1D":  24 * 3600,
    "1W":  7 * 24 * 3600,
}

# ── Tamaño de posición por riesgo real de cuenta ─────────────────────────────
# NOTA sobre precisión: no hay conversor de divisas en vivo en este backend, así
# que el valor del pip para forex asume ~10 USD/pip en lote estándar (razonable
# para majors cotizados en USD; en cruces no-USD puede desviarse algo). Para
# materias primas se usa el tamaño de contrato real (oz/lote). Para acciones y
# cripto se calcula en unidades directamente a partir del riesgo en USD.
PIP_VALUE_STANDARD_LOT_USD = 10.0
METAL_CONTRACT_SIZE = {"XAU": 100.0, "XAG": 5000.0}


def _account_balance(conn: sqlite3.Connection) -> float | None:
    """Balance real de la cuenta MT5 (tabla compartida con routers/mt5.py, mismo DB_PATH)."""
    try:
        row = conn.execute("SELECT balance, equity FROM account WHERE id = 1").fetchone()
        if not row:
            return None
        bal = row["balance"] if row["balance"] is not None else row["equity"]
        return float(bal) if bal else None
    except Exception:
        return None


def _detectar_categoria(ticker: str) -> str:
    """forex | metal_xau | metal_xag | crypto | equity."""
    t = ticker.upper().replace("/", "").replace("-", "").replace("_", "")
    if t.startswith("XAU") or t.endswith("XAU"):
        return "metal_xau"
    if t.startswith("XAG") or t.endswith("XAG"):
        return "metal_xag"
    try:
        from routers.mt5 import detect_category
        return detect_category(ticker)
    except Exception:
        return "equity"


def calcular_tamano_posicion(
    ticker: str,
    entrada: float,
    sl: float,
    risk_pct: float,
    balance: float | None,
    lot_size_fijo: float | None = None,
) -> dict:
    """
    Tamaño real de la posición (lotes para forex/metales, unidades para acciones/
    cripto) a partir del % de riesgo configurado en el bot, el balance real de la
    cuenta (heartbeat del EA) y la distancia al Stop-Loss. Si el bot tiene un lote
    fijo configurado, ese valor manda siempre (comportamiento manual sin cambios).

    Devuelve {"size": float, "unidad": "lotes"|"unidades", "categoria": str,
              "riesgo_dinero": float|None, "nota": str}
    """
    categoria = _detectar_categoria(ticker)
    unidad = "lotes" if categoria in ("forex", "metal_xau", "metal_xag") else "unidades"
    distancia = abs(entrada - sl) if entrada is not None and sl is not None else 0.0

    if lot_size_fijo:
        return {"size": lot_size_fijo, "unidad": unidad, "categoria": categoria,
                "riesgo_dinero": None, "nota": "lote fijo configurado por el usuario"}

    if balance is None or balance <= 0:
        return {"size": 0.01, "unidad": unidad, "categoria": categoria,
                "riesgo_dinero": None,
                "nota": "sin balance de cuenta (EA sin heartbeat aún) · fallback 0.01"}

    riesgo_dinero = balance * (risk_pct / 100.0)

    if distancia <= 0:
        return {"size": 0.01, "unidad": unidad, "categoria": categoria,
                "riesgo_dinero": round(riesgo_dinero, 2),
                "nota": "distancia a SL inválida (0) · fallback 0.01"}

    if categoria == "forex":
        pip_size = 0.01 if ticker.upper().endswith("JPY") else 0.0001
        distancia_pips = distancia / pip_size
        valor_riesgo_por_lote = distancia_pips * PIP_VALUE_STANDARD_LOT_USD
        lotes = riesgo_dinero / valor_riesgo_por_lote if valor_riesgo_por_lote > 0 else 0.01
        lotes = max(0.01, min(50.0, round(lotes, 2)))
        return {"size": lotes, "unidad": "lotes", "categoria": categoria,
                "riesgo_dinero": round(riesgo_dinero, 2),
                "nota": f"{distancia_pips:.1f} pips de riesgo · ~${PIP_VALUE_STANDARD_LOT_USD:.0f}/pip por lote (aprox. USD)"}

    if categoria in ("metal_xau", "metal_xag"):
        contract = METAL_CONTRACT_SIZE["XAU" if categoria == "metal_xau" else "XAG"]
        lotes = riesgo_dinero / (distancia * contract)
        lotes = max(0.01, min(50.0, round(lotes, 2)))
        return {"size": lotes, "unidad": "lotes", "categoria": categoria,
                "riesgo_dinero": round(riesgo_dinero, 2),
                "nota": f"contrato {contract:.0f} oz/lote"}

    if categoria == "crypto":
        unidades = max(0.0001, round(riesgo_dinero / distancia, 4))
        return {"size": unidades, "unidad": "unidades", "categoria": categoria,
                "riesgo_dinero": round(riesgo_dinero, 2), "nota": "unidades fraccionarias"}

    # equity / índice: acciones enteras
    unidades = int(riesgo_dinero // distancia)
    if unidades < 1:
        unidades = 1
        nota = "riesgo real > objetivo (1 acción ya supera el % configurado)"
    else:
        nota = "acciones enteras"
    return {"size": float(unidades), "unidad": "unidades", "categoria": categoria,
            "riesgo_dinero": round(riesgo_dinero, 2), "nota": nota}


def _consultar_ia_mesa(ticker: str, tecnico: dict, tam: dict) -> dict:
    """
    Visto bueno de la Mesa IA (Viktor = riesgo, Arthur = director) antes de ejecutar
    una señal FUERTE a mercado. Es una capa extra de validación sobre el filtro
    cuantitativo (score/señales), que ya decidió disparar esta señal; no lo sustituye.

    Devuelve {"veredicto": "aprobada"|"condicionada"|"rechazada"|"error",
              "texto_viktor": str, "texto_arthur": str}
    """
    try:
        from modulos.agentes import dictamen_viktor, dictamen_diana
    except Exception as exc:
        logger.warning("[BotAuto] Mesa IA no disponible: %s", exc)
        return {"veredicto": "error", "texto_viktor": "", "texto_arthur": str(exc)}

    ejec = tecnico.get("ejecucion", {}) or {}
    datos = {
        "accion":     tecnico.get("accion"),
        "modalidad":  tecnico.get("modalidad", "market"),
        "precio":     tecnico.get("precio"),
        "entrada":    ejec.get("entrada"),
        "sl":         ejec.get("sl"),
        "tp1":        ejec.get("tp1"),
        "tp2":        ejec.get("tp2"),
        "ratio_rb":   ejec.get("ratio_rb"),
        "riesgo_max_dinero": tam.get("riesgo_dinero"),
        "acciones":   tam.get("size"),
        "atr":        tecnico.get("atr"),
        "beta":       "N/D",
        "score":      tecnico.get("score"),
    }
    try:
        texto_viktor = dictamen_viktor(ticker, datos)
        texto_arthur = dictamen_diana(ticker, datos, {"viktor": texto_viktor})
    except Exception as exc:
        logger.warning("[BotAuto] Error consultando Mesa IA para %s: %s", ticker, exc)
        return {"veredicto": "error", "texto_viktor": "", "texto_arthur": str(exc)}

    texto = texto_arthur or ""
    bloque = texto.split("Consejo de deliberación", 1)[1] if "Consejo de deliberación" in texto else texto
    bloque_up = bloque.upper()
    if "RECHAZADA" in bloque_up:
        veredicto = "rechazada"
    elif "CONDICIONADA" in bloque_up:
        veredicto = "condicionada"
    elif "APROBADA" in bloque_up:
        veredicto = "aprobada"
    else:
        veredicto = "error"
    return {"veredicto": veredicto, "texto_viktor": texto_viktor, "texto_arthur": texto_arthur}


# ══════════════════════════════════════════════════════════════════════════════
#  Gestión de posiciones ya abiertas: cuándo cerrar y cuándo mover el stop
#
#  Hasta ahora el bot solo sabía ABRIR. El cierre ocurría mecánicamente al
#  detectar una señal inversa, sin pasar por la IA, y el stop no se tocaba
#  jamás desde el servidor. Aquí se cubre la otra mitad de la operativa.
#
#  La IA propone; las reglas duras de abajo deciden si se puede hacer. Un stop
#  solo puede moverse A FAVOR de la posición: aunque la IA se equivocara o
#  devolviera un disparate, el riesgo de una posición abierta nunca puede
#  crecer por su culpa.
# ══════════════════════════════════════════════════════════════════════════════

# Para no inundar al EA con modificaciones insignificantes, el stop solo se
# mueve si el cambio supera esta fracción del ATR.
MIN_MOVIMIENTO_SL_ATR = 0.25


def _posicion_abierta(ticker: str, magic: int) -> dict | None:
    """Posición viva de este ticker según lo último que reportó el EA."""
    try:
        with _db() as conn:
            fila = conn.execute(
                "SELECT * FROM positions WHERE symbol = ? ORDER BY open_time DESC LIMIT 1",
                (ticker,),
            ).fetchone()
        return dict(fila) if fila else None
    except Exception:
        return None


def _resultado_en_r(pos: dict, precio_actual: float) -> float | None:
    """
    Beneficio latente medido en múltiplos del riesgo inicial (R). Es la unidad
    que de verdad importa para decidir si toca proteger: "voy +2R" dice mucho
    más que "voy +37 dólares".
    """
    try:
        entrada = float(pos["open_price"])
        sl = float(pos["sl"] or 0)
        if not sl or not entrada:
            return None
        riesgo = abs(entrada - sl)
        if riesgo <= 0:
            return None
        es_compra = str(pos["type"]).lower().startswith("buy")
        avance = (precio_actual - entrada) if es_compra else (entrada - precio_actual)
        return round(avance / riesgo, 2)
    except Exception:
        return None


def _sl_valido(pos: dict, nuevo_sl: float, precio_actual: float, atr: float | None) -> tuple[bool, str]:
    """
    Reglas duras sobre el stop. La IA no puede saltárselas.

    1. Nunca alejarlo: en una compra solo puede subir; en una venta solo bajar.
    2. Nunca ponerlo al otro lado del precio, que cerraría la posición al instante.
    3. Nunca mover por mover: el cambio debe ser apreciable frente al ATR.
    """
    try:
        sl_actual = float(pos["sl"] or 0)
        es_compra = str(pos["type"]).lower().startswith("buy")

        if es_compra:
            if nuevo_sl >= precio_actual:
                return False, "el stop quedaría por encima del precio y cerraría la posición"
            if sl_actual and nuevo_sl <= sl_actual:
                return False, "alejaría o no mejoraría el stop actual"
        else:
            if nuevo_sl <= precio_actual:
                return False, "el stop quedaría por debajo del precio y cerraría la posición"
            if sl_actual and nuevo_sl >= sl_actual:
                return False, "alejaría o no mejoraría el stop actual"

        if sl_actual and atr and atr > 0:
            if abs(nuevo_sl - sl_actual) < MIN_MOVIMIENTO_SL_ATR * atr:
                return False, "el movimiento es demasiado pequeño para justificar una modificación"

        return True, ""
    except Exception as exc:
        return False, f"no se pudo validar ({exc})"


def _consultar_ia_gestion(ticker: str, tecnico: dict, pos: dict, precio: float) -> dict:
    """
    Pregunta a Viktor qué hacer con la posición abierta.
    Devuelve {"decision": "mantener"|"cerrar"|"mover_sl"|"error",
              "nuevo_sl": float|None, "texto": str}
    """
    try:
        from modulos.agentes import dictamen_gestion_posicion
    except Exception as exc:
        return {"decision": "error", "nuevo_sl": None, "texto": str(exc)}

    r_actual = _resultado_en_r(pos, precio)
    datos = {
        "direccion":   "BUY" if str(pos["type"]).lower().startswith("buy") else "SELL",
        "abierta_desde": pos.get("open_time"),
        "entrada":     pos.get("open_price"),
        "precio":      precio,
        "sl":          pos.get("sl"),
        "tp":          pos.get("tp"),
        "resultado_r": r_actual,
        "resultado_dinero": pos.get("profit"),
        "atr":         tecnico.get("atr"),
        "accion_actual": tecnico.get("accion"),
        "score":       tecnico.get("score"),
        "supertrend":  tecnico.get("supertrend_dir"),
        "rsi":         tecnico.get("rsi"),
        "adx":         tecnico.get("adx"),
        "soporte":     (tecnico.get("ejecucion") or {}).get("soporte") or tecnico.get("soporte"),
        "resistencia": (tecnico.get("ejecucion") or {}).get("resistencia") or tecnico.get("resistencia"),
    }

    try:
        texto = dictamen_gestion_posicion(ticker, datos) or ""
    except Exception as exc:
        logger.warning("[BotAuto] Error consultando gestión IA de %s: %s", ticker, exc)
        return {"decision": "error", "nuevo_sl": None, "texto": str(exc)}

    # Se lee solo la última línea con formato fijo, para no interpretar prosa.
    decision, nuevo_sl = "error", None
    for linea in reversed([l.strip() for l in texto.splitlines() if l.strip()]):
        arriba = linea.upper()
        if not arriba.startswith("DECISION"):
            continue
        if "MANTENER" in arriba:
            decision = "mantener"
        elif "CERRAR" in arriba:
            decision = "cerrar"
        elif "MOVER_SL" in arriba:
            decision = "mover_sl"
            try:
                crudo = arriba.split("MOVER_SL", 1)[1]
                limpio = "".join(c for c in crudo if c.isdigit() or c in ".,-").replace(",", ".")
                nuevo_sl = float(limpio.strip(".-")) if limpio.strip(".-") else None
            except Exception:
                nuevo_sl = None
            if nuevo_sl is None:
                decision = "error"
        break

    return {"decision": decision, "nuevo_sl": nuevo_sl, "texto": texto}


def _crear_senal_modify(ticker: str, pos: dict, nuevo_sl: float, magic: int, rationale: str) -> str | None:
    """Pide al EA que mueva el stop de la posición abierta."""
    try:
        signal_id = str(uuid.uuid4())
        with _db() as conn:
            conn.execute(
                """INSERT INTO signals
                   (id, tipo, ticker, direction, entry_price, stop_loss, take_profit,
                    risk_pct, lot_size, timeframe, rationale, status, source, magic, created_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    signal_id, "modify", ticker,
                    "buy" if str(pos["type"]).lower().startswith("buy") else "sell",
                    pos.get("open_price"), nuevo_sl, pos.get("tp"),
                    0.0, pos.get("volume") or 0.01, "", rationale,
                    "pending", "bot_auto", magic, _now(),
                ),
            )
        return signal_id
    except Exception as exc:
        logger.error("[BotAuto] Error creando señal modify: %s", exc)
        return None


def _gestionar_posicion_abierta(bot: dict, tecnico: dict) -> dict | None:
    """
    Si hay posición viva, consulta a la IA y aplica lo que decida, siempre
    dentro de las reglas duras. Devuelve el resultado del ciclo si actuó, o
    None si no había nada que gestionar.
    """
    ticker = bot["ticker"]
    bot_id = bot["id"]
    magic = bot.get("magic", 20250101)

    pos = _posicion_abierta(ticker, magic)
    if not pos or not pos.get("open_price"):
        return None

    precio = float(tecnico.get("precio") or 0)
    if precio <= 0:
        return None

    ia = _consultar_ia_gestion(ticker, tecnico, pos, precio)
    r_actual = _resultado_en_r(pos, precio)
    etiqueta_r = f"{r_actual:+.2f}R" if r_actual is not None else "R N/D"

    # ── Cerrar ────────────────────────────────────────────────────────────
    if ia["decision"] == "cerrar":
        rationale = f"[Bot Auto] Cierre validado por la Mesa · {etiqueta_r} · tesis agotada"
        signal_id = _create_mt5_signal(ticker, "close", tecnico, bot.get("risk_pct", 1.0),
                                       bot.get("lot_size"), magic, "close", rationale)
        _notify_signal(ticker, "CLOSE", tecnico, rationale)
        with _db() as conn:
            _log(conn, bot_id, ticker, "signal_close", rationale,
                 float(tecnico.get("score", 0)), tecnico.get("accion"), signal_id)
            conn.execute(
                "UPDATE auto_bots SET last_analysis=?, last_direction=NULL, "
                "signals_sent=signals_sent+1, cycles=cycles+1, last_signal_id=?, updated_at=? WHERE id=?",
                (_now(), signal_id, _now(), bot_id),
            )
        return {"status": "gestion_cierre", "signal_id": signal_id, "resultado_r": r_actual}

    # ── Mover el stop ─────────────────────────────────────────────────────
    if ia["decision"] == "mover_sl" and ia["nuevo_sl"]:
        atr = tecnico.get("atr")
        ok, motivo = _sl_valido(pos, float(ia["nuevo_sl"]), precio,
                                float(atr) if atr else None)
        if not ok:
            # La propuesta no pasa las reglas duras: se registra y no se toca nada.
            with _db() as conn:
                _log(conn, bot_id, ticker, "gestion_sl_rechazada",
                     f"[Bot Auto] Propuesta de stop a {ia['nuevo_sl']} descartada: {motivo}",
                     float(tecnico.get("score", 0)), tecnico.get("accion"), None)
                conn.execute("UPDATE auto_bots SET cycles=cycles+1, updated_at=? WHERE id=?",
                             (_now(), bot_id))
            return {"status": "gestion_sl_rechazada", "motivo": motivo}

        rationale = (f"[Bot Auto] Stop movido a {ia['nuevo_sl']} por la Mesa · "
                     f"{etiqueta_r} · protegiendo beneficio")
        signal_id = _crear_senal_modify(ticker, pos, float(ia["nuevo_sl"]), magic, rationale)
        _notify_signal(ticker, "AJUSTE SL", tecnico, rationale)
        with _db() as conn:
            _log(conn, bot_id, ticker, "gestion_sl", rationale,
                 float(tecnico.get("score", 0)), tecnico.get("accion"), signal_id)
            conn.execute("UPDATE auto_bots SET cycles=cycles+1, last_analysis=?, updated_at=? WHERE id=?",
                         (_now(), _now(), bot_id))
        return {"status": "gestion_sl", "signal_id": signal_id, "nuevo_sl": ia["nuevo_sl"]}

    # ── Mantener (o la IA falló: ante la duda, no se toca nada) ───────────
    if ia["decision"] == "error":
        logger.info("[BotAuto] Gestión IA sin veredicto claro para %s: se mantiene la posición", ticker)
    return None


router = APIRouter(prefix="/api/bot", tags=["Bot Autónomo"])

# ── Helpers BD ────────────────────────────────────────────────────────────────
def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def _db() -> Generator[sqlite3.Connection, None, None]:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _init_db() -> None:
    with _db() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS auto_bots (
            id              TEXT PRIMARY KEY,
            ticker          TEXT NOT NULL,
            timeframe       TEXT NOT NULL DEFAULT '4H',
            status          TEXT NOT NULL DEFAULT 'active',   -- active | paused | stopped
            risk_pct        REAL NOT NULL DEFAULT 1.0,
            lot_size        REAL,
            magic           INTEGER NOT NULL DEFAULT 20250101,
            last_analysis   TEXT,
            last_signal_id  TEXT,
            last_direction  TEXT,                             -- BUY | SELL | None (última dirección ejecutada)
            exec_mode       TEXT NOT NULL DEFAULT 'semi',     -- auto | semi | manual (ver _run_bot_cycle)
            cycles          INTEGER NOT NULL DEFAULT 0,
            signals_sent    INTEGER NOT NULL DEFAULT 0,
            created_at      TEXT NOT NULL,
            updated_at      TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bot_logs (
            id          TEXT PRIMARY KEY,
            bot_id      TEXT NOT NULL,
            ticker      TEXT NOT NULL,
            event       TEXT NOT NULL,   -- analysis | signal_auto | signal_visual | signal_close | error | paused
            detail      TEXT,
            score       REAL,
            accion      TEXT,
            signal_id   TEXT,
            created_at  TEXT NOT NULL
        );
        """)
        # Migración idempotente: añade exec_mode si la tabla ya existía de antes.
        try:
            conn.execute("ALTER TABLE auto_bots ADD COLUMN exec_mode TEXT NOT NULL DEFAULT 'semi'")
        except sqlite3.OperationalError:
            pass  # la columna ya existe


_init_db()


# ── Schemas ───────────────────────────────────────────────────────────────────
EXEC_MODES = {"auto", "semi", "manual"}
# auto   → la Mesa IA solo informa (se registra en el log), nunca bloquea ni degrada la ejecución.
# semi   → la Mesa IA decide: APROBADA ejecuta, CONDICIONADA/fallo de IA se degrada a alerta, RECHAZADA bloquea.
# manual → la Mesa IA solo informa, pero NUNCA se ejecuta sola: toda señal fuerte queda como alerta a confirmar.


class BotCreate(BaseModel):
    ticker:     str
    timeframe:  str = Field("4H", description="3H | 4H | 1D | 1W")
    risk_pct:   float = Field(1.0, description="% de balance a arriesgar por operación")
    lot_size:   Optional[float] = Field(None, description="Lotes fijos (None = calculado por riesgo)")
    exec_mode:  str = Field("semi", description="auto | semi | manual")
    magic:      int = 20250101


class BotUpdate(BaseModel):
    status:     Optional[str] = None   # active | paused | stopped
    risk_pct:   Optional[float] = None
    lot_size:   Optional[float] = None
    exec_mode:  Optional[str] = None   # auto | semi | manual


# ── Endpoints ─────────────────────────────────────────────────────────────────
@router.post("/activate")
async def activar_bot(body: BotCreate) -> dict:
    """Activa el bot autónomo para un ticker."""
    ticker = body.ticker.upper().strip()
    if not ticker:
        raise HTTPException(400, "ticker requerido")
    timeframe = body.timeframe.upper().strip()
    if timeframe not in TIMEFRAME_CYCLE:
        raise HTTPException(400, f"timeframe debe ser uno de: {list(TIMEFRAME_CYCLE.keys())}")
    exec_mode = (body.exec_mode or "semi").strip().lower()
    if exec_mode not in EXEC_MODES:
        raise HTTPException(400, f"exec_mode debe ser uno de: {sorted(EXEC_MODES)}")

    bot_id = str(uuid.uuid4())
    now    = _now()
    with _db() as conn:
        # Verificar si ya existe un bot activo para ese ticker
        existing = conn.execute(
            "SELECT id, status FROM auto_bots WHERE ticker = ? AND status != 'stopped'",
            (ticker,)
        ).fetchone()
        if existing:
            # Reactivar si estaba pausado
            conn.execute(
                "UPDATE auto_bots SET status='active', timeframe=?, risk_pct=?, lot_size=?, exec_mode=?, updated_at=? WHERE id=?",
                (timeframe, body.risk_pct, body.lot_size, exec_mode, now, existing["id"])
            )
            return {"ok": True, "bot_id": existing["id"], "action": "reactivated"}

        conn.execute(
            """INSERT INTO auto_bots
               (id, ticker, timeframe, status, risk_pct, lot_size, exec_mode, magic, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (bot_id, ticker, timeframe, "active", body.risk_pct, body.lot_size, exec_mode, body.magic, now, now)
        )
        _log(conn, bot_id, ticker, "analysis", f"Bot activado para {ticker} · {timeframe}")

    return {"ok": True, "bot_id": bot_id, "action": "created"}


@router.get("/list")
async def listar_bots() -> dict:
    """Lista todos los bots (activos, pausados y detenidos recientes)."""
    with _db() as conn:
        rows = conn.execute(
            "SELECT * FROM auto_bots ORDER BY created_at DESC"
        ).fetchall()
    return {"bots": [dict(r) for r in rows]}


@router.patch("/{bot_id}")
async def actualizar_bot(bot_id: str, body: BotUpdate) -> dict:
    with _db() as conn:
        row = conn.execute("SELECT id FROM auto_bots WHERE id = ?", (bot_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Bot no encontrado")
        updates: dict = {"updated_at": _now()}
        if body.status is not None:
            updates["status"] = body.status
        if body.risk_pct is not None:
            updates["risk_pct"] = body.risk_pct
        if body.lot_size is not None:
            updates["lot_size"] = body.lot_size
        if body.exec_mode is not None:
            if body.exec_mode not in EXEC_MODES:
                raise HTTPException(400, f"exec_mode debe ser uno de: {sorted(EXEC_MODES)}")
            updates["exec_mode"] = body.exec_mode
        set_clause = ", ".join(f"{k}=?" for k in updates)
        conn.execute(
            f"UPDATE auto_bots SET {set_clause} WHERE id=?",
            [*updates.values(), bot_id]
        )
    return {"ok": True, "bot_id": bot_id}


@router.delete("/{bot_id}")
async def detener_bot(bot_id: str) -> dict:
    with _db() as conn:
        conn.execute(
            "UPDATE auto_bots SET status='stopped', updated_at=? WHERE id=?",
            (_now(), bot_id)
        )
    return {"ok": True, "bot_id": bot_id, "status": "stopped"}


@router.get("/{bot_id}/logs")
async def logs_bot(bot_id: str, limit: int = 50) -> dict:
    with _db() as conn:
        rows = conn.execute(
            "SELECT * FROM bot_logs WHERE bot_id=? ORDER BY created_at DESC LIMIT ?",
            (bot_id, limit)
        ).fetchall()
    return {"logs": [dict(r) for r in rows]}


@router.post("/{bot_id}/force-run")
async def forzar_ciclo(bot_id: str) -> dict:
    """Fuerza un ciclo de análisis inmediato (útil para testing)."""
    with _db() as conn:
        row = conn.execute("SELECT * FROM auto_bots WHERE id=?", (bot_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Bot no encontrado")
        bot = dict(row)
    result = _run_bot_cycle(bot)
    return {"ok": True, "bot_id": bot_id, "result": result}


# ── Worker background ─────────────────────────────────────────────────────────
def _log(conn: sqlite3.Connection, bot_id: str, ticker: str, event: str,
         detail: str = "", score: float | None = None,
         accion: str | None = None, signal_id: str | None = None) -> None:
    conn.execute(
        """INSERT INTO bot_logs (id, bot_id, ticker, event, detail, score, accion, signal_id, created_at)
           VALUES (?,?,?,?,?,?,?,?,?)""",
        (str(uuid.uuid4()), bot_id, ticker, event, detail, score, accion, signal_id, _now())
    )


def _create_mt5_signal(ticker: str, accion: str, tecnico: dict,
                       risk_pct: float, lot_size: float | None,
                       magic: int, tipo: str, rationale: str) -> str | None:
    """Inserta una señal MT5 directamente en la BD (mismo esquema que routers/mt5.py)."""
    try:
        direction = "buy" if accion in ("BUY", "COMPRA") else "sell"
        entry_price = tecnico.get("entrada") or tecnico.get("precio")
        sl = tecnico.get("sl")
        tp = tecnico.get("tp1")
        lots = lot_size or tecnico.get("lot_size") or 0.01
        status = "pending" if tipo != "visual" else "visual_only"
        signal_id = str(uuid.uuid4())

        with _db() as conn:
            conn.execute(
                """INSERT INTO signals
                   (id, tipo, ticker, direction, entry_price, stop_loss, take_profit,
                    risk_pct, lot_size, timeframe, rationale, status, source, magic, created_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    signal_id, tipo, ticker, direction, entry_price, sl, tp,
                    risk_pct, lots, tecnico.get("timeframe", "4H"), rationale,
                    status, "bot_auto", magic, _now()
                )
            )
        return signal_id
    except Exception as exc:
        logger.error("[BotAuto] Error creando señal MT5: %s", exc)
        return None


def _notify_signal(ticker: str, accion: str, tecnico: dict, rationale: str) -> None:
    """
    Envía notificación de señal por Telegram y Email de forma no bloqueante.
    Se llama siempre que el bot genera una señal (auto o visual).
    """
    import threading, json, os
    from pathlib import Path

    DATA_DIR = Path(__file__).resolve().parent.parent / "data"

    def _send():
        entry = tecnico.get("entrada") or tecnico.get("precio") or 0.0
        tp    = tecnico.get("tp1")
        sl    = tecnico.get("sl")
        note  = rationale

        # ── Telegram ──────────────────────────────────────────────────────────
        try:
            tg_cfg_file = DATA_DIR / "telegram_config.json"
            tg = json.loads(tg_cfg_file.read_text()) if tg_cfg_file.exists() else {}
            token = tg.get("token", "")
            chat_id = tg.get("chat_id", "")
            if token and chat_id:
                import httpx, asyncio
                emoji = "🟢" if accion == "BUY" else "🔴"
                lines = [
                    f"<b>Ticker:</b>  {ticker.upper()}",
                    f"<b>{emoji} {accion}  (auto)</b>",
                    f"<b>Entry:</b>   {float(entry):,.4f}",
                ]
                if tp:  lines.append(f"<b>TP:</b>      {float(tp):,.4f}")
                if sl:  lines.append(f"<b>SL:</b>      {float(sl):,.4f}")
                lines += ["", note, "", "<i>AvizorChart.dev · Bot Auto</i>"]
                async def _tg():
                    async with httpx.AsyncClient(timeout=10) as c:
                        await c.post(
                            f"https://api.telegram.org/bot{token}/sendMessage",
                            json={"chat_id": chat_id, "text": "\n".join(lines), "parse_mode": "HTML"},
                        )
                try:
                    asyncio.run(_tg())
                except Exception:
                    pass
        except Exception as e:
            logger.warning("[BotAuto] Telegram notify error: %s", e)

        # ── Email ─────────────────────────────────────────────────────────────
        try:
            em_cfg_file = DATA_DIR / "email_config.json"
            subs_file   = DATA_DIR / "email_subscribers.json"
            em_cfg  = json.loads(em_cfg_file.read_text()) if em_cfg_file.exists() else {}
            subs    = json.loads(subs_file.read_text()) if subs_file.exists() else []
            recipients = [s["email"] for s in subs if s.get("active", True)]
            if em_cfg.get("host") and em_cfg.get("user") and em_cfg.get("password") and recipients:
                from routers.email_router import _send_smtp, _html_signal
                action = accion.upper()
                emoji2 = "🟢" if action == "BUY" else "🔴"
                subject = f"{emoji2} {action} {ticker.upper()} @ {float(entry):,.4f} — AvizorChart"
                html = _html_signal(action, ticker, float(entry), float(tp) if tp else None,
                                     float(sl) if sl else None, note)
                _send_smtp(em_cfg, recipients, subject, html)
                logger.info("[BotAuto] Email señal enviado a %d suscriptores", len(recipients))
        except Exception as e:
            logger.warning("[BotAuto] Email notify error: %s", e)

    threading.Thread(target=_send, daemon=True).start()


def _run_bot_cycle(bot: dict) -> dict:
    """Ejecuta un ciclo de análisis para un bot. Retorna resultado."""
    ticker    = bot["ticker"]
    bot_id    = bot["id"]
    timeframe = bot.get("timeframe", "4H")
    risk_pct  = bot.get("risk_pct", 1.0)
    lot_size  = bot.get("lot_size")
    magic     = bot.get("magic", 20250101)
    exec_mode = (bot.get("exec_mode") or "semi").strip().lower()
    if exec_mode not in EXEC_MODES:
        exec_mode = "semi"
    last_dir  = bot.get("last_direction")  # última dirección ejecutada (para detectar reversión)

    try:
        # Importar aquí para evitar circulares en el arranque
        from api.screener import procesar_analisis_ticker

        tecnico = procesar_analisis_ticker(ticker, timeframe=timeframe)
        if not tecnico:
            with _db() as conn:
                _log(conn, bot_id, ticker, "error", f"Sin datos técnicos para {ticker}/{timeframe}")
                conn.execute("UPDATE auto_bots SET cycles=cycles+1, updated_at=? WHERE id=?", (_now(), bot_id))
            return {"status": "no_data"}

        accion      = tecnico.get("accion", "BUY")     # BUY | SELL
        score       = float(tecnico.get("score", 0))
        s_bull      = int(tecnico.get("senales_bull", 0))
        s_bear      = int(tecnico.get("senales_bear", 0))
        concordantes = s_bull if accion == "BUY" else s_bear

        result_event = "analysis"
        signal_id    = None

        # ── Posición abierta: gestionarla antes que nada ──────────────────────
        # Si ya hay dinero en mercado, lo primero no es buscar otra entrada sino
        # decidir qué hacer con lo que hay: mantener, cerrar o proteger con el
        # stop. Lo valida la Mesa y lo filtran las reglas duras de riesgo.
        gestion = _gestionar_posicion_abierta(bot, tecnico)
        if gestion is not None:
            return gestion

        # ── Detectar reversión (si hay posición abierta en dirección opuesta) ──
        if last_dir and (
            (last_dir == "BUY"  and accion == "SELL" and (score >= SCORE_FUERTE or concordantes >= SENALES_FUERTES)) or
            (last_dir == "SELL" and accion == "BUY"  and (score >= SCORE_FUERTE or concordantes >= SENALES_FUERTES))
        ):
            rationale = f"[Bot Auto] Reversión detectada: {last_dir}→{accion} · score={score:.0f} · {concordantes}/4 señales"
            signal_id = _create_mt5_signal(ticker, "close", tecnico, risk_pct, lot_size, magic, "close", rationale)
            result_event = "signal_close"
            _notify_signal(ticker, "CLOSE", tecnico, rationale)
            with _db() as conn:
                _log(conn, bot_id, ticker, "signal_close", rationale, score, accion, signal_id)
                conn.execute(
                    "UPDATE auto_bots SET last_analysis=?, last_direction=NULL, signals_sent=signals_sent+1, cycles=cycles+1, last_signal_id=?, updated_at=? WHERE id=?",
                    (_now(), signal_id, _now(), bot_id)
                )
            return {"status": "signal_close", "signal_id": signal_id, "accion": accion, "score": score}

        # ── Señal fuerte → tamaño real por riesgo + visto bueno de la Mesa IA ──
        if score >= SCORE_FUERTE or concordantes >= SENALES_FUERTES:
            ejec = tecnico.get("ejecucion", {}) or {}
            with _db() as conn:
                balance = _account_balance(conn)
            tam = calcular_tamano_posicion(
                ticker,
                ejec.get("entrada", tecnico.get("precio")),
                ejec.get("sl", tecnico.get("precio")),
                risk_pct, balance, lot_size,
            )
            ia = _consultar_ia_mesa(ticker, tecnico, tam)
            veredicto = ia["veredicto"]

            # ── Modo AUTOMÁTICO: la IA solo informa/registra, nunca bloquea ni degrada ──
            if exec_mode == "auto":
                tipo = "market"
                etiqueta_ia = {
                    "aprobada":     "IA: APROBADA",
                    "condicionada": "IA: CONDICIONADA (modo automático la ignora y ejecuta igualmente)",
                    "rechazada":    "IA: RECHAZADA (modo automático la ignora y ejecuta igualmente)",
                    "error":        "IA no disponible (modo automático ejecuta igualmente)",
                }[veredicto]
                rationale = (
                    f"[Bot Auto · AUTOMÁTICO] Señal FUERTE {accion} · score={score:.0f} · {concordantes}/4 señales · "
                    f"{etiqueta_ia} · tamaño {tam['size']} {tam['unidad']} ({tam['nota']})"
                )

            # ── Modo MANUAL: la IA informa, pero JAMÁS ejecuta sola ──────────────────
            elif exec_mode == "manual":
                tipo = "visual"
                etiqueta_ia = {
                    "aprobada":     "IA: APROBADA",
                    "condicionada": "IA: CONDICIONADA",
                    "rechazada":    "IA: RECHAZADA",
                    "error":        "IA no disponible",
                }[veredicto]
                rationale = (
                    f"[Bot Auto · MANUAL] Señal FUERTE {accion} · score={score:.0f} · {concordantes}/4 señales · "
                    f"{etiqueta_ia} · requiere tu confirmación manual · tamaño propuesto {tam['size']} {tam['unidad']} ({tam['nota']})"
                )

            # ── Modo SEMI-AUTOMÁTICO (por defecto): la IA decide ────────────────────
            else:
                if veredicto == "rechazada":
                    rationale = (
                        f"[Bot Auto] Señal FUERTE {accion} RECHAZADA por la Mesa IA (Arthur) · "
                        f"score={score:.0f} · {concordantes}/4 señales · tamaño propuesto {tam['size']} {tam['unidad']}"
                    )
                    with _db() as conn:
                        _log(conn, bot_id, ticker, "ia_rechazo", (ia.get("texto_arthur") or "")[:500], score, accion)
                        _log(conn, bot_id, ticker, "analysis", rationale, score, accion)
                        conn.execute(
                            "UPDATE auto_bots SET last_analysis=?, cycles=cycles+1, updated_at=? WHERE id=?",
                            (_now(), _now(), bot_id)
                        )
                    return {"status": "ia_rechazada", "accion": accion, "score": score, "veredicto": veredicto}

                # aprobada → ejecuta a mercado · condicionada / error de IA → se degrada a alerta visual
                tipo = "market" if veredicto == "aprobada" else "visual"
                etiqueta_ia = {
                    "aprobada":     "APROBADA por la Mesa IA (Viktor/Arthur)",
                    "condicionada": "CONDICIONADA por la Mesa IA · degradada a alerta visual, requiere confirmación manual",
                    "error":        "Mesa IA no disponible · degradada a alerta visual por precaución",
                }[veredicto]
                rationale = (
                    f"[Bot Auto] Señal FUERTE {accion} · score={score:.0f} · {concordantes}/4 señales · "
                    f"{etiqueta_ia} · tamaño {tam['size']} {tam['unidad']} ({tam['nota']})"
                )
            signal_id = _create_mt5_signal(ticker, accion, tecnico, risk_pct, tam["size"], magic, tipo, rationale)
            result_event = "signal_auto" if tipo == "market" else "signal_visual"
            new_dir = accion if tipo == "market" else last_dir
            _notify_signal(ticker, accion, tecnico, rationale)
            with _db() as conn:
                _log(conn, bot_id, ticker, f"ia_{veredicto}", (ia.get("texto_arthur") or "")[:500], score, accion, signal_id)
                _log(conn, bot_id, ticker, result_event, rationale, score, accion, signal_id)
                conn.execute(
                    "UPDATE auto_bots SET last_analysis=?, last_direction=?, signals_sent=signals_sent+1, cycles=cycles+1, last_signal_id=?, updated_at=? WHERE id=?",
                    (_now(), new_dir, signal_id, _now(), bot_id)
                )
            return {"status": result_event, "signal_id": signal_id, "accion": accion, "score": score, "veredicto": veredicto, "tamano": tam}

        # ── Señal media → alerta visual (no ejecuta) ─────────────────────────
        if score >= SCORE_MEDIO:
            tipo      = "visual"
            rationale = f"[Bot Auto] Señal MEDIA {accion} · score={score:.0f} · {concordantes}/4 — confirmar manualmente"
            signal_id = _create_mt5_signal(ticker, accion, tecnico, risk_pct, lot_size, magic, tipo, rationale)
            result_event = "signal_visual"
            _notify_signal(ticker, accion, tecnico, rationale)
            with _db() as conn:
                _log(conn, bot_id, ticker, "signal_visual", rationale, score, accion, signal_id)
                conn.execute(
                    "UPDATE auto_bots SET last_analysis=?, cycles=cycles+1, last_signal_id=?, updated_at=? WHERE id=?",
                    (_now(), signal_id, _now(), bot_id)
                )
            return {"status": "signal_visual", "signal_id": signal_id, "accion": accion, "score": score}

        # ── Sin señal suficiente — solo log de ciclo ──────────────────────────
        with _db() as conn:
            _log(conn, bot_id, ticker, "analysis",
                 f"Sin señal suficiente · score={score:.0f} · bull={s_bull} bear={s_bear}",
                 score, accion)
            conn.execute(
                "UPDATE auto_bots SET last_analysis=?, cycles=cycles+1, updated_at=? WHERE id=?",
                (_now(), _now(), bot_id)
            )
        return {"status": "no_signal", "accion": accion, "score": score}

    except Exception as exc:
        logger.error("[BotAuto] Error en ciclo %s/%s: %s", ticker, bot_id, exc)
        with _db() as conn:
            _log(conn, bot_id, ticker, "error", str(exc))
        return {"status": "error", "error": str(exc)}


def _worker_loop() -> None:
    """Bucle background que revisa cada minuto qué bots deben ejecutar su ciclo."""
    logger.info("[BotAuto] Worker iniciado.")
    while True:
        try:
            now_ts = time.time()
            with _db() as conn:
                bots = conn.execute(
                    "SELECT * FROM auto_bots WHERE status='active'"
                ).fetchall()

            for row in bots:
                bot = dict(row)
                tf  = bot.get("timeframe", "4H")
                cycle_secs = TIMEFRAME_CYCLE.get(tf, 4 * 3600)
                last_analysis = bot.get("last_analysis")

                if last_analysis:
                    try:
                        last_ts = datetime.fromisoformat(last_analysis).timestamp()
                        if now_ts - last_ts < cycle_secs:
                            continue   # aún no toca
                    except Exception:
                        pass           # si falla el parse, ejecuta igualmente

                logger.info("[BotAuto] Ciclo para %s (%s)", bot["ticker"], tf)
                _run_bot_cycle(bot)

        except Exception as exc:
            logger.error("[BotAuto] Error en worker loop: %s", exc)

        time.sleep(WORKER_INTERVAL)


# ── Arrancar worker al importar el módulo ────────────────────────────────────
_worker_thread = threading.Thread(target=_worker_loop, daemon=True, name="BotAutoWorker")
# En despliegues con varios procesos worker (uvicorn/gunicorn -w N), pon
# BOT_AUTO_WORKER=0 en el entorno de todos los procesos menos uno, para evitar
# que el bot se ejecute N veces en paralelo (señales/operaciones duplicadas).
if os.getenv("BOT_AUTO_WORKER", "1").strip() != "0":
    _worker_thread.start()
else:
    logger.warning("[BotAuto] Worker NO iniciado en este proceso (BOT_AUTO_WORKER=0).")

# ── Endpoint: señales activas del screener para app móvil ───────────────────

@router.get("/signals")
def get_signals():
    """
    Devuelve tickers con estado_avizor >= 1 del timeframe diario.
    Usado por la app móvil en la sección Radar.
    """
    try:
        from jobs.screener_store import query_resultados
        rows = query_resultados("1D", top_n=100)
        signals = []
        for item in rows:
            estado = int(item.get("estado_avizor", 0) or 0)
            if estado >= 1:
                signals.append({
                    "ticker":       item.get("ticker", ""),
                    "nombre":       item.get("nombre", ""),
                    "estado_avizor": estado,
                    "sesgo":        item.get("sesgo", ""),
                    "precio":       item.get("precio"),
                    "cambio_pct":   item.get("cambio_pct"),
                    "score":        item.get("score", 0),
                    "rsi":          item.get("rsi"),
                    "supertrend":   item.get("supertrend"),
                    "tp1":          item.get("tp1"),
                    "sl":           item.get("sl"),
                    "sector":       item.get("sector", ""),
                    "updated_at":   item.get("updated_at", ""),
                })
        # Ordenar: señales confirmadas (2) primero, luego pre-señal (1)
        signals.sort(key=lambda x: x["estado_avizor"], reverse=True)
        return {"signals": signals, "total": len(signals)}
    except Exception as e:
        return {"signals": [], "total": 0, "error": str(e)}
