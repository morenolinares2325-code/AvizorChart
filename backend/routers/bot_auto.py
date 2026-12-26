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
import re
import sqlite3
import threading
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Generator, List, Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from routers.mt5 import limpiar_rationale, mismo_simbolo, simbolo_mt5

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

# Minutos que una señal en espera sigue siendo confirmable a mano. Pasado ese
# rato el precio ya no es el que se analizó y confirmarla sería entrar a ciegas.
SENAL_CONFIRMABLE_MIN = int(os.getenv("BOT_SENAL_CONFIRMABLE_MIN", "45"))

# Timeframe → intervalo de ciclo en segundos
# Mínimo 4H: por debajo, el número de operaciones dispara los costes y además
# roza la prohibición de hiperactividad de las firmas de fondeo.
TIMEFRAME_CYCLE: dict[str, int] = {
    "4H":  4 * 3600,
    "6H":  6 * 3600,
    "8H":  8 * 3600,
    "12H": 12 * 3600,
    "1D":  24 * 3600,
    "1S":  7 * 24 * 3600,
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
    """
    Posición viva de ESTE bot en este instrumento, según lo último que reportó
    el EA.

    Dos cosas que antes no se miraban:
      · el magic. Una posición que abrió el usuario a mano, u otro bot, no es
        asunto de este bot: tocarle el stop o cerrarla sería meterse en una
        operación ajena.
      · el nombre del símbolo. La web guarda EURUSD=X y el terminal reporta
        EURUSD (o EURUSD.m); comparando el texto tal cual, el bot creía que no
        había posición abierta y seguía abriendo más.
    """
    try:
        with _db() as conn:
            filas = conn.execute(
                "SELECT * FROM positions ORDER BY open_time DESC"
            ).fetchall()
        for fila in filas:
            pos = dict(fila)
            if not mismo_simbolo(pos.get("symbol", ""), ticker):
                continue
            pos_magic = pos.get("magic")
            if magic and pos_magic is not None and int(pos_magic) != int(magic):
                continue      # es de otro bot o de una operación manual
            return pos
        return None
    except Exception:
        return None


def _hay_posicion_ajena(ticker: str, magic: int) -> bool:
    """¿Hay posición en este instrumento abierta por otro (manual u otro bot)?"""
    try:
        with _db() as conn:
            filas = conn.execute("SELECT symbol, magic FROM positions").fetchall()
        for fila in filas:
            if not mismo_simbolo(fila["symbol"] or "", ticker):
                continue
            pos_magic = fila["magic"]
            if pos_magic is None or int(pos_magic) != int(magic):
                return True
        return False
    except Exception:
        return False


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

    decision, nuevo_sl = _leer_decision(texto)
    return {"decision": decision, "nuevo_sl": nuevo_sl, "texto": texto}


def _normalizar(linea: str) -> str:
    """Mayúsculas, sin tildes y sin markdown, para poder comparar de verdad."""
    import unicodedata
    sin_tildes = "".join(
        c for c in unicodedata.normalize("NFD", linea)
        if unicodedata.category(c) != "Mn"
    )
    return sin_tildes.upper().replace("*", "").replace("_", " ").replace("`", "").strip()


def _leer_decision(texto: str) -> tuple[str, float | None]:
    """
    Extrae el veredicto de la última línea con formato fijo.

    El lector anterior solo reconocía la palabra exacta "DECISION" en mayúsculas
    y sin tilde, al principio de la línea: con "**DECISIÓN:**" o "Decisión final"
    devolvía "error" y la posición se quedaba sin gestionar. Y al leer el precio
    se comía los separadores de miles, de modo que "1.234,50" se convertía en
    1234.50 unas veces y en 1.23450 otras.
    """
    for linea in reversed([l.strip() for l in (texto or "").splitlines() if l.strip()]):
        arriba = _normalizar(linea)
        if "DECISION" not in arriba:
            continue
        if "MANTENER" in arriba:
            return "mantener", None
        if "CERRAR" in arriba:
            return "cerrar", None
        if "MOVER SL" in arriba or "MOVER-SL" in arriba or "MOVERSL" in arriba:
            cola = re.split(r"MOVER[ \-]?SL", arriba, maxsplit=1)[1]
            precio = _leer_precio(cola)
            return ("mover_sl", precio) if precio is not None else ("error", None)
        return "error", None
    return "error", None


def _leer_precio(texto: str) -> float | None:
    """
    Primer número del texto, interpretando bien el formato español (1.234,56) y
    el inglés (1,234.56). Un stop mal leído es un stop en el sitio equivocado.
    """
    m = re.search(r"-?\d[\d.,]*", texto or "")
    if not m:
        return None
    crudo = m.group(0).rstrip(".,")
    if "," in crudo and "." in crudo:
        # El separador decimal es el que aparece más a la derecha.
        if crudo.rfind(",") > crudo.rfind("."):
            crudo = crudo.replace(".", "").replace(",", ".")
        else:
            crudo = crudo.replace(",", "")
    elif "," in crudo:
        partes = crudo.split(",")
        crudo = crudo.replace(",", "") if len(partes[-1]) == 3 else crudo.replace(",", ".")
    elif crudo.count(".") > 1:
        crudo = crudo.replace(".", "")      # 1.234.567 → miles
    try:
        valor = float(crudo)
    except ValueError:
        return None
    return valor if valor > 0 else None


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
    exec_mode = (bot.get("exec_mode") or "semi").strip().lower()

    pos = _posicion_abierta(ticker, magic)
    if not pos or not pos.get("open_price"):
        return None

    precio = float(tecnico.get("precio") or 0)
    if precio <= 0:
        # Sin precio fiable no se puede ni valorar la posición ni validar un
        # stop nuevo, pero SÍ hay dinero en mercado: se corta el ciclo aquí
        # para que no se cuele una entrada nueva encima de la que ya existe.
        return {"status": "gestion_sin_precio", "ticket": pos.get("ticket")}

    ia = _consultar_ia_gestion(ticker, tecnico, pos, precio)
    r_actual = _resultado_en_r(pos, precio)
    etiqueta_r = f"{r_actual:+.2f}R" if r_actual is not None else "R N/D"

    # ── Cerrar ────────────────────────────────────────────────────────────
    if ia["decision"] == "cerrar":
        if exec_mode == "manual":
            # En modo manual el bot NO toca el mercado, ni para cerrar. Antes
            # mandaba la orden de cierre igualmente: el usuario había pedido
            # "solo avísame" y se le cerraba la posición sola.
            rationale = (f"Bot Auto · MANUAL: la Mesa recomienda CERRAR {ticker} · "
                         f"{etiqueta_r} · requiere tu confirmación")
            signal_id = _create_mt5_signal(ticker, "close", tecnico, bot.get("risk_pct", 1.0),
                                           bot.get("lot_size"), magic, "visual", rationale)
            _notify_signal(bot, ticker, "CIERRE SUGERIDO", tecnico, rationale)
            with _db() as conn:
                _log(conn, bot_id, ticker, "gestion_cierre_sugerido", rationale,
                     float(tecnico.get("score", 0)), tecnico.get("accion"), signal_id)
                conn.execute(
                    "UPDATE auto_bots SET last_analysis=?, cycles=cycles+1, last_signal_id=?, "
                    "updated_at=? WHERE id=?",
                    (_now(), signal_id, _now(), bot_id),
                )
            return {"status": "gestion_cierre_sugerido", "signal_id": signal_id}

        rationale = f"Bot Auto: cierre validado por la Mesa · {etiqueta_r} · tesis agotada"
        signal_id = _create_mt5_signal(ticker, "close", tecnico, bot.get("risk_pct", 1.0),
                                       bot.get("lot_size"), magic, "close", rationale)
        _notify_signal(bot, ticker, "CLOSE", tecnico, rationale)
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
            # Importante marcar last_analysis igualmente: si no, el worker vuelve
            # a entrar dentro de un minuto y se consulta a la IA sin parar.
            with _db() as conn:
                _log(conn, bot_id, ticker, "gestion_sl_rechazada",
                     f"Bot Auto: propuesta de stop a {ia['nuevo_sl']} descartada: {motivo}",
                     float(tecnico.get("score", 0)), tecnico.get("accion"), None)
                conn.execute(
                    "UPDATE auto_bots SET cycles=cycles+1, last_analysis=?, updated_at=? WHERE id=?",
                    (_now(), _now(), bot_id))
            return {"status": "gestion_sl_rechazada", "motivo": motivo}

        if exec_mode == "manual":
            rationale = (f"Bot Auto · MANUAL: la Mesa propone mover el stop a {ia['nuevo_sl']} · "
                         f"{etiqueta_r} · requiere tu confirmación")
            _notify_signal(bot, ticker, "AJUSTE SL SUGERIDO", tecnico, rationale)
            with _db() as conn:
                _log(conn, bot_id, ticker, "gestion_sl_sugerida", rationale,
                     float(tecnico.get("score", 0)), tecnico.get("accion"), None)
                conn.execute(
                    "UPDATE auto_bots SET cycles=cycles+1, last_analysis=?, updated_at=? WHERE id=?",
                    (_now(), _now(), bot_id))
            return {"status": "gestion_sl_sugerida", "nuevo_sl": ia["nuevo_sl"]}

        rationale = (f"Bot Auto: stop movido a {ia['nuevo_sl']} por la Mesa · "
                     f"{etiqueta_r} · protegiendo beneficio")
        signal_id = _crear_senal_modify(ticker, pos, float(ia["nuevo_sl"]), magic, rationale)
        _notify_signal(bot, ticker, "AJUSTE SL", tecnico, rationale)
        with _db() as conn:
            _log(conn, bot_id, ticker, "gestion_sl", rationale,
                 float(tecnico.get("score", 0)), tecnico.get("accion"), signal_id)
            conn.execute("UPDATE auto_bots SET cycles=cycles+1, last_analysis=?, updated_at=? WHERE id=?",
                         (_now(), _now(), bot_id))
        return {"status": "gestion_sl", "signal_id": signal_id, "nuevo_sl": ia["nuevo_sl"]}

    # ── Mantener (o la IA falló: ante la duda, no se toca nada) ───────────
    #
    # OJO: esto devolvía None, y quien llama interpretaba None como "no había
    # nada que gestionar" y seguía adelante buscando entrada nueva. Con una
    # posición abierta y la IA diciendo MANTENER, el bot abría otra operación
    # cada ciclo: tres ciclos, tres entradas, el triple de riesgo del que el
    # usuario había configurado. Mientras haya posición viva de este bot, el
    # ciclo termina aquí.
    if ia["decision"] == "error":
        logger.info("[BotAuto] Gestión IA sin veredicto claro para %s: se mantiene la posición", ticker)
    with _db() as conn:
        _log(conn, bot_id, ticker, "gestion_mantener",
             f"Posición abierta ({etiqueta_r}): se mantiene, no se buscan entradas nuevas",
             float(tecnico.get("score", 0)), tecnico.get("accion"), None)
        conn.execute(
            "UPDATE auto_bots SET cycles=cycles+1, last_analysis=?, updated_at=? WHERE id=?",
            (_now(), _now(), bot_id))
    return {"status": "gestion_mantener", "resultado_r": r_actual,
            "ticket": pos.get("ticket")}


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
            user_id         INTEGER,                          -- dueño del bot (avisos y permisos)
            canales         TEXT NOT NULL DEFAULT 'ambos',    -- telegram | email | ambos | ninguno
            cycles          INTEGER NOT NULL DEFAULT 0,
            signals_sent    INTEGER NOT NULL DEFAULT 0,
            created_at      TEXT NOT NULL,
            updated_at      TEXT NOT NULL
        );

        -- Configuración global del AvizorBot por usuario: lo que se ajusta en
        -- el editor de la web (scanner, modo, reglas de la firma). El experto
        -- del terminal la lee para APRETAR sus límites, nunca para aflojarlos.
        CREATE TABLE IF NOT EXISTS bot_config (
            user_id     INTEGER PRIMARY KEY,
            datos       TEXT NOT NULL,
            updated_at  TEXT NOT NULL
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
        # Migraciones idempotentes para tablas creadas por versiones anteriores.
        for ddl in (
            "ALTER TABLE auto_bots ADD COLUMN exec_mode TEXT NOT NULL DEFAULT 'semi'",
            "ALTER TABLE auto_bots ADD COLUMN user_id INTEGER",
            "ALTER TABLE auto_bots ADD COLUMN canales TEXT NOT NULL DEFAULT 'ambos'",
        ):
            try:
                conn.execute(ddl)
            except sqlite3.OperationalError:
                pass  # la columna ya existe


_init_db()


# ── Schemas ───────────────────────────────────────────────────────────────────
EXEC_MODES = {"auto", "semi", "manual"}
# auto   → ejecuta sin pedirte confirmación, pero la Mesa IA sigue teniendo
#          derecho de veto: RECHAZADA bloquea la entrada igual que en semi.
# semi   → además de aprobar, la IA puede pedir confirmación: CONDICIONADA o
#          fallo de la IA degradan la señal a alerta visual.
# manual → nunca se ejecuta solo: toda señal queda como alerta a confirmar.
#
# REGLA DEL USUARIO: sin aprobación de la IA no se abre NADA. El modo automático
# se refiere a no tener que confirmar tú cada orden, no a saltarse el filtro.

CANALES = {"telegram", "email", "ambos", "ninguno"}


class BotCreate(BaseModel):
    ticker:     str
    timeframe:  str = Field("4H", description="4H | 6H | 8H | 12H | 1D | 1S")
    risk_pct:   float = Field(1.0, description="% de balance a arriesgar por operación")
    lot_size:   Optional[float] = Field(None, description="Lotes fijos (None = calculado por riesgo)")
    exec_mode:  str = Field("semi", description="auto | semi | manual")
    canales:    str = Field("ambos", description="telegram | email | ambos | ninguno")
    magic:      int = 20250101


class BotUpdate(BaseModel):
    status:     Optional[str] = None   # active | paused | stopped
    risk_pct:   Optional[float] = None
    lot_size:   Optional[float] = None
    exec_mode:  Optional[str] = None   # auto | semi | manual
    canales:    Optional[str] = None   # telegram | email | ambos | ninguno


# ── Permisos ──────────────────────────────────────────────────────────────────
# Estos endpoints mandan órdenes reales a un terminal con dinero dentro. Estaban
# TODOS abiertos: cualquiera que conociese la URL podía activar un bot, cambiarle
# el riesgo o forzar un ciclo. Ahora hay que estar identificado, y cada bot
# pertenece a quien lo creó.
def _usuario(request: Request) -> dict:
    from routers.auth import get_current_user
    return get_current_user(request)


def _bot_del_usuario(conn: sqlite3.Connection, bot_id: str, user: dict) -> dict:
    fila = conn.execute("SELECT * FROM auto_bots WHERE id = ?", (bot_id,)).fetchone()
    if not fila:
        raise HTTPException(404, "Bot no encontrado")
    bot = dict(fila)
    if user.get("role") != "admin" and bot.get("user_id") not in (None, user["id"]):
        raise HTTPException(403, "Este bot no es tuyo")
    return bot


# ── Endpoints ─────────────────────────────────────────────────────────────────
@router.post("/activate")
async def activar_bot(body: BotCreate, request: Request) -> dict:
    """Activa el bot autónomo para un ticker."""
    user = _usuario(request)
    ticker = body.ticker.upper().strip()
    if not ticker:
        raise HTTPException(400, "ticker requerido")
    timeframe = body.timeframe.upper().strip()
    if timeframe not in TIMEFRAME_CYCLE:
        raise HTTPException(400, f"timeframe debe ser uno de: {list(TIMEFRAME_CYCLE.keys())}")
    exec_mode = (body.exec_mode or "semi").strip().lower()
    if exec_mode not in EXEC_MODES:
        raise HTTPException(400, f"exec_mode debe ser uno de: {sorted(EXEC_MODES)}")
    canales = (body.canales or "ambos").strip().lower()
    if canales not in CANALES:
        raise HTTPException(400, f"canales debe ser uno de: {sorted(CANALES)}")
    if not (0 < float(body.risk_pct) <= 5):
        raise HTTPException(400, "risk_pct debe estar entre 0 y 5 (% del balance por operación)")

    bot_id = str(uuid.uuid4())
    now    = _now()
    with _db() as conn:
        # Verificar si ya existe un bot de ESTE usuario para ese ticker
        existing = conn.execute(
            "SELECT id, status, user_id FROM auto_bots "
            "WHERE ticker = ? AND status != 'stopped' AND (user_id IS NULL OR user_id = ?)",
            (ticker, user["id"])
        ).fetchone()
        if existing:
            # Reactivar si estaba pausado
            conn.execute(
                "UPDATE auto_bots SET status='active', timeframe=?, risk_pct=?, lot_size=?, "
                "exec_mode=?, canales=?, user_id=?, updated_at=? WHERE id=?",
                (timeframe, body.risk_pct, body.lot_size, exec_mode, canales,
                 user["id"], now, existing["id"])
            )
            return {"ok": True, "bot_id": existing["id"], "action": "reactivated"}

        conn.execute(
            """INSERT INTO auto_bots
               (id, ticker, timeframe, status, risk_pct, lot_size, exec_mode, canales,
                user_id, magic, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (bot_id, ticker, timeframe, "active", body.risk_pct, body.lot_size, exec_mode,
             canales, user["id"], body.magic, now, now)
        )
        _log(conn, bot_id, ticker, "analysis", f"Bot activado para {ticker} · {timeframe}")

    return {"ok": True, "bot_id": bot_id, "action": "created"}


@router.get("/list")
async def listar_bots(request: Request) -> dict:
    """Lista los bots del usuario (activos, pausados y detenidos recientes)."""
    user = _usuario(request)
    with _db() as conn:
        if user.get("role") == "admin":
            rows = conn.execute("SELECT * FROM auto_bots ORDER BY created_at DESC").fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM auto_bots WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC",
                (user["id"],)
            ).fetchall()
    return {"bots": [dict(r) for r in rows]}


@router.patch("/{bot_id}")
async def actualizar_bot(bot_id: str, body: BotUpdate, request: Request) -> dict:
    user = _usuario(request)
    with _db() as conn:
        _bot_del_usuario(conn, bot_id, user)
        updates: dict = {"updated_at": _now()}
        if body.status is not None:
            if body.status not in ("active", "paused", "stopped"):
                raise HTTPException(400, "status debe ser active, paused o stopped")
            updates["status"] = body.status
        if body.risk_pct is not None:
            if not (0 < float(body.risk_pct) <= 5):
                raise HTTPException(400, "risk_pct debe estar entre 0 y 5")
            updates["risk_pct"] = body.risk_pct
        if body.lot_size is not None:
            updates["lot_size"] = body.lot_size
        if body.canales is not None:
            if body.canales not in CANALES:
                raise HTTPException(400, f"canales debe ser uno de: {sorted(CANALES)}")
            updates["canales"] = body.canales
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
async def detener_bot(bot_id: str, request: Request) -> dict:
    user = _usuario(request)
    with _db() as conn:
        _bot_del_usuario(conn, bot_id, user)
        conn.execute(
            "UPDATE auto_bots SET status='stopped', updated_at=? WHERE id=?",
            (_now(), bot_id)
        )
    return {"ok": True, "bot_id": bot_id, "status": "stopped"}


# ══════════════════════════════════════════════════════════════════════════════
#  Configuración global del AvizorBot (editor de la web)
# ══════════════════════════════════════════════════════════════════════════════
CONFIG_POR_DEFECTO: dict = {
    # Scanner
    "timeframe": "4H",
    "max_senales_dia": 5,
    # Ejecución y avisos
    "exec_mode": "semi",
    "canales": "ambos",
    "riesgo_pct": 0.5,
    # Reglas de la firma de fondeo (las duras)
    "plantilla_firma": "custom",
    "max_perdida_diaria_pct": 3.0,
    "max_ganancia_diaria_pct": 3.0,
    "max_drawdown_total_pct": 6.0,
    "drawdown_trailing": True,
    "max_posiciones": 1,
    "max_operaciones_dia": 5,
    "min_segundos_en_mercado": 150,
    "margen_seguridad_pct": 20.0,
    "hora_reset_utc": 0,
    # Filtros de mercado
    "operar_fin_de_semana": False,
    "ventana_noticias_min": 30,
}

# Topes que el usuario no puede superar desde la web, por mucho que escriba.
# Son los que impiden convertir una cuenta de fondeo en un billete de lotería.
LIMITES_MAXIMOS: dict = {
    "riesgo_pct": 2.0,
    "max_perdida_diaria_pct": 10.0,
    "max_drawdown_total_pct": 20.0,
    "max_posiciones": 10,
    "max_operaciones_dia": 50,
    "max_senales_dia": 20,
    "ventana_noticias_min": 120,
}
LIMITES_MINIMOS: dict = {
    "min_segundos_en_mercado": 120,   # regla antiscalping de las firmas
}


def _leer_config(conn: sqlite3.Connection, user_id: int) -> dict:
    fila = conn.execute("SELECT datos FROM bot_config WHERE user_id = ?", (user_id,)).fetchone()
    cfg = dict(CONFIG_POR_DEFECTO)
    if fila:
        try:
            import json
            cfg.update(json.loads(fila["datos"]) or {})
        except Exception:
            pass
    return cfg


def _sanear_config(cfg: dict) -> dict:
    """
    Recorta la configuración a lo que es razonable. El editor de la web no puede
    aflojar las protecciones por debajo de lo que exige una firma de fondeo:
    si el usuario escribe 50% de riesgo, se queda en el tope.
    """
    limpia = dict(CONFIG_POR_DEFECTO)
    for clave, valor in (cfg or {}).items():
        if clave not in CONFIG_POR_DEFECTO:
            continue
        por_defecto = CONFIG_POR_DEFECTO[clave]
        try:
            if isinstance(por_defecto, bool):
                valor = bool(valor)
            elif isinstance(por_defecto, int) and not isinstance(por_defecto, bool):
                valor = int(float(valor))
            elif isinstance(por_defecto, float):
                valor = float(valor)
            else:
                valor = str(valor)
        except (TypeError, ValueError):
            continue
        if clave in LIMITES_MAXIMOS:
            valor = min(valor, LIMITES_MAXIMOS[clave])
        if clave in LIMITES_MINIMOS:
            valor = max(valor, LIMITES_MINIMOS[clave])
        if isinstance(valor, (int, float)) and not isinstance(valor, bool) and valor < 0:
            valor = por_defecto
        limpia[clave] = valor

    if limpia["exec_mode"] not in EXEC_MODES:
        limpia["exec_mode"] = "semi"
    if limpia["canales"] not in CANALES:
        limpia["canales"] = "ambos"
    if limpia["timeframe"] not in TIMEFRAME_CYCLE:
        limpia["timeframe"] = "4H"
    if limpia["riesgo_pct"] <= 0:
        limpia["riesgo_pct"] = CONFIG_POR_DEFECTO["riesgo_pct"]
    limpia["hora_reset_utc"] = max(0, min(23, limpia["hora_reset_utc"]))
    return limpia


@router.get("/config")
async def obtener_config(request: Request) -> dict:
    user = _usuario(request)
    with _db() as conn:
        return {"config": _leer_config(conn, user["id"]),
                "limites": {"maximos": LIMITES_MAXIMOS, "minimos": LIMITES_MINIMOS}}


@router.put("/config")
async def guardar_config(payload: dict, request: Request) -> dict:
    """
    Guarda la configuración del editor y la aplica a los bots activos del
    usuario. Lo que no cumpla los topes se recorta y se avisa de qué se cambió.
    """
    import json
    user = _usuario(request)
    pedido = dict(payload or {})
    cfg = _sanear_config(pedido)

    recortes = [c for c in pedido
                if c in cfg and str(pedido[c]) != str(cfg[c])]

    with _db() as conn:
        conn.execute(
            "INSERT INTO bot_config (user_id, datos, updated_at) VALUES (?,?,?) "
            "ON CONFLICT(user_id) DO UPDATE SET datos=excluded.datos, updated_at=excluded.updated_at",
            (user["id"], json.dumps(cfg), _now()),
        )
        # La configuración global manda sobre los bots ya creados: si no, el
        # usuario cambia el modo en el editor y los bots siguen con el anterior.
        cur = conn.execute(
            "UPDATE auto_bots SET exec_mode=?, canales=?, risk_pct=?, timeframe=?, updated_at=? "
            "WHERE user_id=? AND status!='stopped'",
            (cfg["exec_mode"], cfg["canales"], cfg["riesgo_pct"], cfg["timeframe"],
             _now(), user["id"]),
        )
        afectados = cur.rowcount

    return {"ok": True, "config": cfg, "recortes": recortes, "bots_actualizados": afectados}


# ══════════════════════════════════════════════════════════════════════════════
#  Panel: todo lo que la pantalla necesita, en una sola llamada
# ══════════════════════════════════════════════════════════════════════════════
@router.get("/panel")
async def panel(request: Request) -> dict:
    """
    Estado completo del AvizorBot para la pantalla: bots, cuenta del terminal,
    posiciones abiertas, señales pendientes de confirmar y actividad reciente.
    Una sola llamada en vez de cinco, porque la pantalla se refresca cada 15 s.
    """
    user = _usuario(request)
    es_admin = user.get("role") == "admin"

    with _db() as conn:
        if es_admin:
            bots = [dict(r) for r in conn.execute(
                "SELECT * FROM auto_bots WHERE status != 'stopped' ORDER BY created_at DESC").fetchall()]
        else:
            bots = [dict(r) for r in conn.execute(
                "SELECT * FROM auto_bots WHERE status != 'stopped' AND (user_id = ? OR user_id IS NULL) "
                "ORDER BY created_at DESC", (user["id"],)).fetchall()]

        ids = [b["id"] for b in bots]
        tickers = [b["ticker"] for b in bots]

        # Última nota de cada bot, para la tarjeta.
        for b in bots:
            fila = conn.execute(
                "SELECT event, detail, score, accion, created_at FROM bot_logs "
                "WHERE bot_id = ? ORDER BY created_at DESC LIMIT 1", (b["id"],)).fetchone()
            b["ultimo_evento"] = dict(fila) if fila else None

        # Cuenta y posiciones que reportó el experto.
        acct = conn.execute("SELECT * FROM account WHERE id = 1").fetchone()
        posiciones = [dict(p) for p in conn.execute(
            "SELECT * FROM positions ORDER BY open_time DESC").fetchall()]

        # Actividad reciente de los bots del usuario.
        if ids:
            marcas = ",".join("?" * len(ids))
            actividad = [dict(r) for r in conn.execute(
                f"SELECT * FROM bot_logs WHERE bot_id IN ({marcas}) "
                f"ORDER BY created_at DESC LIMIT 20", ids).fetchall()]
        else:
            actividad = []

        # Señales que esperan tu confirmación (modo manual o degradadas por la IA).
        if tickers:
            marcas = ",".join("?" * len(tickers))
            pendientes = [dict(r) for r in conn.execute(
                f"SELECT * FROM signals WHERE status = 'visual_only' AND source = 'bot_auto' "
                f"AND direction IS NOT NULL AND ticker IN ({marcas}) "
                f"ORDER BY created_at DESC LIMIT 10", tickers).fetchall()]
        else:
            pendientes = []

        cfg = _leer_config(conn, user["id"])

    conectado = False
    segundos = None
    if acct and acct["last_hb"]:
        try:
            dt = datetime.fromisoformat(acct["last_hb"])
            segundos = int((datetime.now(timezone.utc) - dt).total_seconds())
            conectado = segundos < 60
        except Exception:
            pass

    # Solo las posiciones de los instrumentos que este usuario sigue.
    propias = [p for p in posiciones
               if any(mismo_simbolo(p.get("symbol", ""), t) for t in tickers)] if tickers else []

    return {
        "bots": bots,
        "config": cfg,
        "terminal": {
            "conectado": conectado,
            "segundos_desde_pulso": segundos,
            "balance": acct["balance"] if acct else None,
            "equity": acct["equity"] if acct else None,
            "cuenta": acct["account_no"] if acct else None,
        },
        "posiciones": propias,
        "pendientes_confirmacion": pendientes,
        "actividad": actividad,
    }


# ══════════════════════════════════════════════════════════════════════════════
#  Confirmar a mano una señal que el bot dejó en espera
# ══════════════════════════════════════════════════════════════════════════════
@router.post("/senal/{signal_id}/confirmar")
async def confirmar_senal(signal_id: str, request: Request) -> dict:
    """
    Convierte en orden real una señal que quedó esperando tu visto bueno (modo
    manual, o degradada por la Mesa IA). Vuelve a validar el stop antes de
    enviarla: la señal pudo calcularse hace rato y el precio es otro.
    """
    user = _usuario(request)

    with _db() as conn:
        fila = conn.execute("SELECT * FROM signals WHERE id = ?", (signal_id,)).fetchone()
        if not fila:
            raise HTTPException(404, "Señal no encontrada")
        senal = dict(fila)
        if senal["status"] != "visual_only":
            raise HTTPException(409, f"Esta señal ya no está en espera (estado: {senal['status']})")
        if not senal.get("direction"):
            raise HTTPException(400, "Esta señal no es de entrada, no se puede confirmar")

        # El bot de ese ticker tiene que ser del usuario.
        bot = conn.execute(
            "SELECT * FROM auto_bots WHERE ticker = ? AND status != 'stopped' "
            "AND (user_id = ? OR user_id IS NULL)",
            (senal["ticker"], user["id"])).fetchone()
        if not bot and user.get("role") != "admin":
            raise HTTPException(403, "Esta señal no es de un bot tuyo")
        bot = dict(bot) if bot else {"magic": senal.get("magic") or 20250101, "ticker": senal["ticker"]}

        # La señal caduca según su tipo y su temporalidad, igual que las
        # automáticas: una entrada en espera en gráfico diario sigue valiendo
        # mañana; una a mercado no vale ni dentro de media hora.
        try:
            creada = datetime.fromisoformat(senal["created_at"])
            minutos = (datetime.now(timezone.utc) - creada).total_seconds() / 60
        except Exception:
            minutos = 0
        from routers.mt5 import ttl_minutos
        tipo_real = _tipo_de_orden(senal.get("modalidad"))
        limite_min = max(SENAL_CONFIRMABLE_MIN,
                         ttl_minutos(tipo_real, senal.get("timeframe")))
        if minutos > limite_min:
            conn.execute("UPDATE signals SET status='expired', cancelled_at=? WHERE id=?",
                         (_now(), signal_id))
            raise HTTPException(
                409, f"La señal tiene {minutos:.0f} minutos (el límite para {senal.get('timeframe') or '4H'} "
                     f"es {limite_min}) y ya no sirve: la estructura ha cambiado. Espera a la siguiente.")

    # Validación dura: nada de enviar una entrada sin stop coherente.
    ok, motivo = _entrada_protegida(senal["direction"], senal["entry_price"],
                                    senal["stop_loss"], senal["take_profit"])
    if not ok:
        raise HTTPException(400, f"No se puede confirmar: {motivo}")

    # Si ya hay posición en ese instrumento, confirmar duplicaría el riesgo.
    magic = int(bot.get("magic") or 20250101)
    if _posicion_abierta(senal["ticker"], magic) or _hay_posicion_ajena(senal["ticker"], magic):
        raise HTTPException(409, "Ya hay una posición abierta en este instrumento")

    nueva_id = str(uuid.uuid4())
    rationale = limpiar_rationale(
        f"{senal.get('rationale') or ''} · CONFIRMADA A MANO por {user.get('email', 'el usuario')}")

    with _db() as conn:
        conn.execute(
            """INSERT INTO signals
               (id, tipo, ticker, direction, entry_price, stop_loss, take_profit,
                risk_pct, lot_size, timeframe, rationale, status, source, magic,
                modalidad, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (nueva_id, tipo_real, senal["ticker"], senal["direction"],
             senal["entry_price"], senal["stop_loss"], senal["take_profit"],
             senal["risk_pct"], senal["lot_size"], senal["timeframe"],
             rationale, "pending", "bot_auto", magic, senal.get("modalidad"), _now()),
        )
        conn.execute("UPDATE signals SET status='confirmed', executed_at=? WHERE id=?",
                     (_now(), signal_id))
        if bot.get("id"):
            _log(conn, bot["id"], senal["ticker"], "confirmada_a_mano", rationale,
                 None, senal["direction"].upper(), nueva_id)

    logger.info("[BotAuto] Señal %s confirmada a mano → orden %s", signal_id, nueva_id)
    return {"ok": True, "signal_id": nueva_id, "mensaje": "Orden enviada al terminal"}


@router.post("/senal/{signal_id}/descartar")
async def descartar_senal(signal_id: str, request: Request) -> dict:
    """Descarta una señal en espera: no se envía nada al terminal."""
    user = _usuario(request)
    with _db() as conn:
        fila = conn.execute("SELECT ticker, status FROM signals WHERE id = ?", (signal_id,)).fetchone()
        if not fila:
            raise HTTPException(404, "Señal no encontrada")
        if fila["status"] != "visual_only":
            raise HTTPException(409, "Esta señal ya no está en espera")
        bot = conn.execute(
            "SELECT id FROM auto_bots WHERE ticker = ? AND (user_id = ? OR user_id IS NULL)",
            (fila["ticker"], user["id"])).fetchone()
        if not bot and user.get("role") != "admin":
            raise HTTPException(403, "Esta señal no es de un bot tuyo")
        conn.execute("UPDATE signals SET status='cancelled', cancelled_at=? WHERE id=?",
                     (_now(), signal_id))
    return {"ok": True}


@router.post("/todos/{accion}")
async def accion_masiva(accion: str, request: Request) -> dict:
    """Pausa o reanuda de golpe todos los bots del usuario (interruptor general)."""
    if accion not in ("pausar", "reanudar"):
        raise HTTPException(400, "acción debe ser pausar o reanudar")
    user = _usuario(request)
    nuevo = "paused" if accion == "pausar" else "active"
    anterior = "active" if accion == "pausar" else "paused"
    with _db() as conn:
        cur = conn.execute(
            "UPDATE auto_bots SET status=?, updated_at=? WHERE user_id=? AND status=?",
            (nuevo, _now(), user["id"], anterior))
        n = cur.rowcount
    return {"ok": True, "bots_afectados": n, "estado": nuevo}


@router.get("/{bot_id}/logs")
async def logs_bot(bot_id: str, request: Request, limit: int = 50) -> dict:
    user = _usuario(request)
    with _db() as conn:
        _bot_del_usuario(conn, bot_id, user)
        rows = conn.execute(
            "SELECT * FROM bot_logs WHERE bot_id=? ORDER BY created_at DESC LIMIT ?",
            (bot_id, limit)
        ).fetchall()
    return {"logs": [dict(r) for r in rows]}


@router.post("/{bot_id}/force-run")
async def forzar_ciclo(bot_id: str, request: Request) -> dict:
    """Fuerza un ciclo de análisis inmediato (útil para testing)."""
    user = _usuario(request)
    with _db() as conn:
        bot = _bot_del_usuario(conn, bot_id, user)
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


# Modalidad del plan → tipo de orden del bridge.
#   MERCADO → market  (entrar ahora, el precio es el bueno)
#   LIMIT   → limit   (esperar el retroceso hasta el nivel)
#   STOP    → stop    (esperar a que rompe de verdad)
_MODALIDAD_A_ORDEN = {"MERCADO": "market", "LIMIT": "limit", "STOP": "stop"}


def _tipo_de_orden(modalidad: str | None) -> str:
    return _MODALIDAD_A_ORDEN.get((modalidad or "").upper(), "market")


def _entrada_protegida(direction: str, entrada, sl, tp) -> tuple[bool, str]:
    """
    Una orden de entrada solo sale si lleva stop y el stop está donde debe.
    Es la última barrera antes del terminal: aunque fallase el análisis, la IA
    y la base de datos, de aquí no pasa una posición sin red.
    """
    try:
        e = float(entrada)
    except (TypeError, ValueError):
        return False, "sin precio de entrada"
    if e <= 0:
        return False, "precio de entrada inválido"
    if sl is None:
        return False, "sin stop-loss (nunca se envía una entrada sin stop)"
    try:
        s = float(sl)
    except (TypeError, ValueError):
        return False, "stop-loss ilegible"
    if s <= 0:
        return False, "stop-loss inválido"
    if direction == "buy" and s >= e:
        return False, f"compra con el stop ({s}) por encima de la entrada ({e})"
    if direction == "sell" and s <= e:
        return False, f"venta con el stop ({s}) por debajo de la entrada ({e})"
    if abs(e - s) / e < 0.0002:
        return False, "el stop está pegado al precio (riesgo mal calculado)"
    if tp is not None:
        try:
            t = float(tp)
            if direction == "buy" and t <= e:
                return False, f"compra con el objetivo ({t}) por debajo de la entrada ({e})"
            if direction == "sell" and t >= e:
                return False, f"venta con el objetivo ({t}) por encima de la entrada ({e})"
        except (TypeError, ValueError):
            pass
    return True, ""


def _create_mt5_signal(ticker: str, accion: str, tecnico: dict,
                       risk_pct: float, lot_size: float | None,
                       magic: int, tipo: str, rationale: str) -> str | None:
    """
    Inserta una señal MT5 directamente en la BD (mismo esquema que routers/mt5.py).

    Dos cosas que estaban mal y mandaban órdenes desprotegidas al terminal:

    1. El stop y el objetivo se leían de tecnico["sl"] / tecnico["tp1"], pero el
       análisis los devuelve dentro de tecnico["ejecucion"]. Siempre llegaban
       vacíos: cada orden salía al mercado con SL y TP a cero, es decir, una
       posición abierta sin ninguna red debajo.
    2. Nadie comprobaba que el stop fuese coherente. Una orden de compra con el
       stop por encima del precio, o sin stop, no se puede enviar jamás.
    """
    try:
        direction = "buy" if accion in ("BUY", "COMPRA") else "sell"
        ejec = (tecnico.get("ejecucion") or {}) if isinstance(tecnico, dict) else {}
        entry_price = ejec.get("entrada") or tecnico.get("entrada") or tecnico.get("precio")
        sl = ejec.get("sl") if ejec.get("sl") is not None else tecnico.get("sl")
        tp = ejec.get("tp1") if ejec.get("tp1") is not None else tecnico.get("tp1")
        lots = lot_size or tecnico.get("lot_size") or 0.01
        status = "pending" if tipo != "visual" else "visual_only"
        signal_id = str(uuid.uuid4())
        rationale = limpiar_rationale(rationale)

        # Una entrada nueva sin stop válido no sale de aquí.
        if tipo in ("market", "limit", "stop"):
            ok, motivo = _entrada_protegida(direction, entry_price, sl, tp)
            if not ok:
                logger.error("[BotAuto] Entrada %s %s BLOQUEADA: %s", accion, ticker, motivo)
                return None

        with _db() as conn:
            conn.execute(
                """INSERT INTO signals
                   (id, tipo, ticker, direction, entry_price, stop_loss, take_profit,
                    risk_pct, lot_size, timeframe, rationale, status, source, magic,
                    modalidad, created_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    signal_id, tipo, ticker, direction, entry_price, sl, tp,
                    risk_pct, lots, tecnico.get("timeframe", "4H"), rationale,
                    status, "bot_auto", magic,
                    (ejec.get("modalidad") or "").upper() or None, _now()
                )
            )
        return signal_id
    except Exception as exc:
        logger.error("[BotAuto] Error creando señal MT5: %s", exc)
        return None


def _destinos_bot(bot: dict) -> dict:
    """
    A quién hay que avisar de las señales de ESTE bot y por dónde.

    Antes toda señal se mandaba al chat de Telegram global del sitio y, además,
    por correo a TODOS los suscriptores de la lista: las operaciones privadas
    del dueño del bot acababan en el buzón de gente que no tenía nada que ver.
    Ahora se avisa solo al dueño, y solo por los canales que él haya elegido
    (telegram, email o ambos).
    """
    canales = (bot.get("canales") or "ambos").strip().lower()
    destino = {"telegram_chat_id": None, "email": None, "nombre": ""}
    user_id = bot.get("user_id")
    if user_id:
        try:
            from routers.db_users import get_user_by_id
            u = get_user_by_id(int(user_id)) or {}
            destino["telegram_chat_id"] = u.get("telegram_chat_id")
            destino["email"] = u.get("email")
            destino["nombre"] = u.get("nombre") or ""
        except Exception as exc:
            logger.warning("[BotAuto] No se pudo leer el dueño del bot: %s", exc)
    destino["usar_telegram"] = canales in ("telegram", "ambos") and bool(destino["telegram_chat_id"])
    destino["usar_email"] = canales in ("email", "ambos") and bool(destino["email"])
    return destino


def _notify_signal(bot: dict, ticker: str, accion: str, tecnico: dict, rationale: str) -> None:
    """
    Envía notificación de señal por Telegram y Email de forma no bloqueante,
    SOLO al dueño del bot y por los canales que tenga configurados.
    """
    import threading, json, os
    from pathlib import Path

    DATA_DIR = Path(__file__).resolve().parent.parent / "data"
    destino = _destinos_bot(bot)

    def _send():
        ejec  = (tecnico.get("ejecucion") or {}) if isinstance(tecnico, dict) else {}
        # La entrada del plan, no el precio del momento: puede ser una orden en
        # espera a varios ATR de aquí. Decir "Entry: <precio actual>" hacía que
        # el aviso contradijese al propio plan.
        entry = ejec.get("entrada")
        precio_ahora = ejec.get("precio_actual") or tecnico.get("precio") or 0.0
        if entry is None:
            entry = precio_ahora
        modalidad = (ejec.get("modalidad") or "").upper()
        es_mercado = modalidad in ("", "MERCADO")
        tp    = ejec.get("tp1")
        sl    = ejec.get("sl")
        dec   = int(tecnico.get("decimales") or 4)
        note  = rationale

        # ── Telegram ──────────────────────────────────────────────────────────
        try:
            tg_cfg_file = DATA_DIR / "telegram_config.json"
            tg = json.loads(tg_cfg_file.read_text()) if tg_cfg_file.exists() else {}
            token = (os.getenv("TELEGRAM_BOT_TOKEN") or tg.get("token", "")).strip()
            chat_id = destino["telegram_chat_id"] if destino["usar_telegram"] else ""
            if token and chat_id:
                import httpx, asyncio
                emoji = "🟢" if accion == "BUY" else "🔴"
                lines = [
                    f"<b>Ticker:</b>  {ticker.upper()}",
                    f"<b>{emoji} {accion}  (auto)</b>",
                    f"<b>Precio ahora:</b> {float(precio_ahora):,.{dec}f}",
                    f"<b>Entrada{'' if es_mercado else ' (' + modalidad + ')'}:</b> {float(entry):,.{dec}f}",
                ]
                if tp:  lines.append(f"<b>TP:</b>      {float(tp):,.{dec}f}")
                if sl:  lines.append(f"<b>SL:</b>      {float(sl):,.{dec}f}")
                if not es_mercado:
                    lines.append("<i>No es para entrar ahora: la orden queda esperando a ese precio.</i>")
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
            em_cfg  = json.loads(em_cfg_file.read_text()) if em_cfg_file.exists() else {}
            # Solo el dueño del bot. La lista general de suscriptores es para los
            # avisos del sitio, no para las operaciones privadas de una cuenta.
            recipients = [destino["email"]] if destino["usar_email"] else []
            if em_cfg.get("host") and em_cfg.get("user") and em_cfg.get("password") and recipients:
                from routers.email_router import _send_smtp, _html_signal
                action = accion.upper()
                emoji2 = "🟢" if action == "BUY" else "🔴"
                subject = f"{emoji2} {action} {ticker.upper()} @ {float(entry):,.{dec}f} — AvizorChart"
                html = _html_signal(action, ticker, float(entry), float(tp) if tp else None,
                                     float(sl) if sl else None, note)
                _send_smtp(em_cfg, recipients, subject, html)
                logger.info("[BotAuto] Email de señal enviado al dueño del bot")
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
            rationale = limpiar_rationale(
                f"Bot Auto: reversión detectada {last_dir} a {accion} · score={score:.0f} · {concordantes}/4 señales")
            # En modo manual el bot no cierra solo: solo avisa.
            tipo_cierre = "visual" if exec_mode == "manual" else "close"
            signal_id = _create_mt5_signal(ticker, "close", tecnico, risk_pct, lot_size, magic, tipo_cierre, rationale)
            result_event = "signal_close"
            _notify_signal(bot, ticker, "CLOSE" if tipo_cierre == "close" else "CIERRE SUGERIDO",
                           tecnico, rationale)
            with _db() as conn:
                _log(conn, bot_id, ticker, "signal_close", rationale, score, accion, signal_id)
                conn.execute(
                    "UPDATE auto_bots SET last_analysis=?, last_direction=NULL, signals_sent=signals_sent+1, cycles=cycles+1, last_signal_id=?, updated_at=? WHERE id=?",
                    (_now(), signal_id, _now(), bot_id)
                )
            return {"status": "signal_close", "signal_id": signal_id, "accion": accion, "score": score}

        # ── Nunca abrir encima de una posición ajena ──────────────────────────
        # Si hay algo abierto en este instrumento que no es de este bot (una
        # operación manual del usuario, u otro bot), abrir otra duplica el
        # riesgo real de la cuenta sin que nadie lo haya pedido.
        if _hay_posicion_ajena(ticker, magic):
            with _db() as conn:
                _log(conn, bot_id, ticker, "bloqueado_posicion_ajena",
                     "Ya hay una posición abierta en este instrumento que no es de este bot",
                     score, accion)
                conn.execute(
                    "UPDATE auto_bots SET last_analysis=?, cycles=cycles+1, updated_at=? WHERE id=?",
                    (_now(), _now(), bot_id))
            return {"status": "bloqueado_posicion_ajena", "accion": accion, "score": score}

        # ── Señal fuerte → tamaño real por riesgo + visto bueno de la Mesa IA ──
        if score >= SCORE_FUERTE or concordantes >= SENALES_FUERTES:
            ejec = tecnico.get("ejecucion", {}) or {}

            # El análisis puede decir "la señal es buena, pero AHORA no hay dónde
            # entrar": la ruptura ya se fue muy lejos, el stop estructural queda
            # a demasiada distancia, o el ratio no compensa. Antes esto no
            # existía (la entrada era siempre el precio de ese momento), así que
            # el bot entraba igual. Ahora se respeta: sin punto de entrada no se
            # abre nada, y queda escrito por qué.
            if ejec.get("operable") is False or ejec.get("entrada") is None:
                detalle = ejec.get("motivo") or "el análisis no propone un punto de entrada"
                with _db() as conn:
                    _log(conn, bot_id, ticker, "sin_punto_de_entrada",
                         f"Señal {accion} válida pero sin entrada: {detalle}", score, accion)
                    conn.execute(
                        "UPDATE auto_bots SET last_analysis=?, cycles=cycles+1, updated_at=? WHERE id=?",
                        (_now(), _now(), bot_id))
                return {"status": "sin_punto_de_entrada", "accion": accion,
                        "score": score, "motivo": detalle}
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

            # ── El veto de la IA manda en TODOS los modos ────────────────────────
            # Antes, el modo automático ignoraba una señal RECHAZADA y la ejecutaba
            # igualmente: justo lo contrario de la regla acordada.
            if veredicto == "rechazada":
                rationale = limpiar_rationale(
                    f"Bot Auto: señal FUERTE {accion} RECHAZADA por la Mesa IA · "
                    f"score={score:.0f} · {concordantes}/4 señales · "
                    f"tamaño propuesto {tam['size']} {tam['unidad']} · no se abre nada"
                )
                with _db() as conn:
                    _log(conn, bot_id, ticker, "ia_rechazo", (ia.get("texto_arthur") or "")[:500], score, accion)
                    _log(conn, bot_id, ticker, "analysis", rationale, score, accion)
                    conn.execute(
                        "UPDATE auto_bots SET last_analysis=?, cycles=cycles+1, updated_at=? WHERE id=?",
                        (_now(), _now(), bot_id)
                    )
                return {"status": "ia_rechazada", "accion": accion, "score": score,
                        "veredicto": veredicto}

            # La modalidad del plan decide QUÉ ORDEN se manda al terminal.
            # Esto faltaba: el plan podía decir "LIMIT en 1.13173" y la señal
            # salía igualmente como orden a mercado, así que el experto entraba
            # al precio de ese momento y se perdía todo el sentido de haber
            # calculado la entrada sobre la estructura.
            tipo_entrada = _tipo_de_orden(ejec.get("modalidad"))

            # ── Modo AUTOMÁTICO: ejecuta sin pedirte confirmación ────────────────
            if exec_mode == "auto":
                tipo = tipo_entrada
                etiqueta_ia = {
                    "aprobada":     "IA: APROBADA",
                    "condicionada": "IA: CONDICIONADA (modo automático ejecuta, con el stop de la Mesa)",
                    "error":        "IA no disponible: no se ejecuta sin su visto bueno",
                }[veredicto]
                if veredicto == "error":
                    # Sin IA no hay aprobación, y sin aprobación no se abre nada.
                    tipo = "visual"
                rationale = limpiar_rationale(
                    f"Bot Auto · AUTOMATICO: señal FUERTE {accion} · score={score:.0f} · {concordantes}/4 señales · "
                    f"{etiqueta_ia} · tamaño {tam['size']} {tam['unidad']} ({tam['nota']})"
                )

            # ── Modo MANUAL: la IA informa, pero JAMÁS ejecuta sola ──────────────────
            elif exec_mode == "manual":
                tipo = "visual"
                etiqueta_ia = {
                    "aprobada":     "IA: APROBADA",
                    "condicionada": "IA: CONDICIONADA",
                    "error":        "IA no disponible",
                }[veredicto]
                rationale = limpiar_rationale(
                    f"Bot Auto · MANUAL: señal FUERTE {accion} · score={score:.0f} · {concordantes}/4 señales · "
                    f"{etiqueta_ia} · requiere tu confirmación · tamaño propuesto {tam['size']} {tam['unidad']} ({tam['nota']})"
                )

            # ── Modo SEMI-AUTOMÁTICO (por defecto): la IA decide ────────────────────
            else:
                # aprobada → ejecuta a mercado · condicionada / error de IA → se degrada a alerta visual
                tipo = tipo_entrada if veredicto == "aprobada" else "visual"
                etiqueta_ia = {
                    "aprobada":     "APROBADA por la Mesa IA (Viktor/Arthur)",
                    "condicionada": "CONDICIONADA por la Mesa IA · degradada a alerta, requiere confirmación manual",
                    "error":        "Mesa IA no disponible · degradada a alerta por precaución",
                }[veredicto]
                rationale = limpiar_rationale(
                    f"Bot Auto: señal FUERTE {accion} · score={score:.0f} · {concordantes}/4 señales · "
                    f"{etiqueta_ia} · tamaño {tam['size']} {tam['unidad']} ({tam['nota']})"
                )
            signal_id = _create_mt5_signal(ticker, accion, tecnico, risk_pct, tam["size"], magic, tipo, rationale)
            if signal_id is None:
                # _create_mt5_signal bloquea entradas sin stop válido. Si ha
                # devuelto None, NO hay orden: no se puede decir que se envió.
                with _db() as conn:
                    _log(conn, bot_id, ticker, "entrada_bloqueada",
                         f"Entrada {accion} descartada: stop/objetivo inválidos (ver log del servidor)",
                         score, accion, None)
                    conn.execute(
                        "UPDATE auto_bots SET last_analysis=?, cycles=cycles+1, updated_at=? WHERE id=?",
                        (_now(), _now(), bot_id))
                return {"status": "entrada_bloqueada", "accion": accion, "score": score}
            result_event = "signal_auto" if tipo == "market" else "signal_visual"
            new_dir = accion if tipo == "market" else last_dir
            _notify_signal(bot, ticker, accion, tecnico, rationale)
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
            rationale = limpiar_rationale(
                f"Bot Auto: señal MEDIA {accion} · score={score:.0f} · {concordantes}/4 — confirmar manualmente")
            signal_id = _create_mt5_signal(ticker, accion, tecnico, risk_pct, lot_size, magic, tipo, rationale)
            result_event = "signal_visual"
            _notify_signal(bot, ticker, accion, tecnico, rationale)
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
