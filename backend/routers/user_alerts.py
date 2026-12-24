"""
Alertas por usuario: precio e indicadores, evaluadas en el servidor 24/7.

Por qué este módulo
-------------------
Antes había dos sistemas de alertas que no se hablaban entre sí:

  * routers/alertas_router.py — evaluaba precios cada 60 s y avisaba por
    Telegram y correo, pero las alertas se guardaban en un único archivo sin
    dueño. Cualquier alerta de cualquier usuario acababa avisando al Telegram
    del administrador, y los endpoints no pedían sesión: cualquiera podía
    listar o borrar las alertas de los demás.

  * chartAlertStore (navegador) — tenía las alertas por indicador y señal de
    la Mesa, pero se evaluaban en el propio navegador, así que solo saltaban
    mientras la página estuviera abierta. Cerrabas la pestaña y no avisaban.

Aquí se unifican: cada alerta tiene dueño, vive en la base de datos de
usuarios y se evalúa en el servidor, de modo que funciona con el navegador
cerrado y el aviso llega a quien la creó.

Canales de aviso
----------------
  * Correo: la dirección de la cuenta, ya la tenemos.
  * Telegram: cada usuario vincula su propio chat con un código (ver
    telegram_link.py). Si no lo ha vinculado, simplemente no se usa ese canal.
  * Portafolio: todo disparo queda registrado en user_alert_events, que es lo
    que lee el panel de seguimiento.

Indicadores
-----------
No se recalcula nada: se leen del payload que el screener ya guarda por
ticker y temporalidad (rsi, macd_hist, adx, supertrend_dir, estocástico,
Williams, CCI, Bollinger, cruces, score...). Así una alerta de indicador
cuesta una lectura de disco.
"""

from __future__ import annotations

import json
import logging
import sqlite3
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from routers.auth import get_current_user
from routers.db_users import get_conn

logger = logging.getLogger("avizor.alertas")

router = APIRouter(prefix="/api/mis-alertas", tags=["alertas-usuario"])

INTERVALO_EVALUACION = 60  # segundos

# Campos del screener que se pueden vigilar. El valor es (etiqueta, tipo).
# "num" admite >, <, cruza_arriba y cruza_abajo; "texto" admite igual/cambia_a.
INDICADORES: dict[str, tuple[str, str]] = {
    "precio":            ("Precio",                    "num"),
    "rsi":               ("RSI",                       "num"),
    "macd_hist":         ("MACD (histograma)",         "num"),
    "adx":               ("ADX (fuerza de tendencia)", "num"),
    "cci":               ("CCI",                       "num"),
    "stoch_k":           ("Estocástico %K",            "num"),
    "stoch_d":           ("Estocástico %D",            "num"),
    "williams_r":        ("Williams %R",               "num"),
    "bb_pct_b":          ("Bollinger %B",              "num"),
    "bb_width":          ("Anchura de Bollinger",      "num"),
    "atr_pct":           ("ATR (%)",                   "num"),
    "hvol_pct":          ("Volatilidad histórica (%)", "num"),
    "vol_relativo":      ("Volumen relativo",          "num"),
    "vwap_dist_pct":     ("Distancia al VWAP (%)",     "num"),
    "distancia_sop_pct": ("Distancia al soporte (%)",  "num"),
    "distancia_res_pct": ("Distancia a resistencia (%)", "num"),
    "score":             ("Puntuación Avizor",         "num"),
    "score_buy":         ("Puntuación de compra",      "num"),
    "score_sell":        ("Puntuación de venta",       "num"),
    "supertrend_dir":    ("Supertrend",                "texto"),
    "cruce_ema":         ("Cruce de medias",           "texto"),
    "cruce_macd":        ("Cruce de MACD",             "texto"),
    "cruce_supertrend":  ("Cruce de Supertrend",       "texto"),
    "ichimoku_cloud":    ("Nube de Ichimoku",          "texto"),
    "ichimoku_tk":       ("Ichimoku Tenkan/Kijun",     "texto"),
    "market_structure":  ("Estructura de mercado",     "texto"),
    "accion":            ("Señal de la Mesa",          "texto"),
    "tipo_setup":        ("Tipo de setup",             "texto"),
}

OPERADORES_NUM = ("mayor_que", "menor_que", "cruza_arriba", "cruza_abajo")
OPERADORES_TEXTO = ("igual_a", "cambia_a")


# ---------------------------------------------------------------------------
# Esquema
# ---------------------------------------------------------------------------

def init_alertas_db() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS user_alerts (
                id            TEXT PRIMARY KEY,
                user_id       INTEGER NOT NULL,
                ticker        TEXT NOT NULL,
                timeframe     TEXT NOT NULL DEFAULT '1D',
                campo         TEXT NOT NULL,            -- precio | rsi | macd_hist | ...
                operador      TEXT NOT NULL,            -- mayor_que | menor_que | cruza_arriba | cruza_abajo | igual_a | cambia_a
                valor         REAL,                     -- para campos numéricos
                valor_texto   TEXT,                     -- para campos de texto
                nota          TEXT,
                notify_email    INTEGER NOT NULL DEFAULT 1,
                notify_telegram INTEGER NOT NULL DEFAULT 1,
                repetir       INTEGER NOT NULL DEFAULT 0,  -- 0 = avisa una vez; 1 = se rearma
                activa        INTEGER NOT NULL DEFAULT 1,
                disparada     INTEGER NOT NULL DEFAULT 0,
                disparada_at  TEXT,
                valor_disparo REAL,
                ultimo_valor  REAL,                     -- para detectar cruces
                ultimo_texto  TEXT,
                created_at    TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id)
            );
            CREATE INDEX IF NOT EXISTS idx_user_alerts_user ON user_alerts(user_id);
            CREATE INDEX IF NOT EXISTS idx_user_alerts_activas ON user_alerts(activa, disparada);

            CREATE TABLE IF NOT EXISTS user_alert_events (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                alert_id  TEXT NOT NULL,
                user_id   INTEGER NOT NULL,
                ticker    TEXT NOT NULL,
                mensaje   TEXT NOT NULL,
                valor     REAL,
                creado_at TEXT NOT NULL,
                leido     INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_alert_events_user ON user_alert_events(user_id, creado_at DESC);
            """
        )


# ---------------------------------------------------------------------------
# Modelos
# ---------------------------------------------------------------------------

class AlertaIn(BaseModel):
    ticker: str = Field(..., max_length=20)
    timeframe: str = Field("1D", max_length=5)
    campo: str = Field(..., max_length=32)
    operador: str = Field(..., max_length=16)
    valor: Optional[float] = None
    valor_texto: Optional[str] = Field(None, max_length=32)
    nota: Optional[str] = Field(None, max_length=280)
    notify_email: bool = True
    notify_telegram: bool = True
    repetir: bool = False


def _validar(body: AlertaIn) -> None:
    if body.campo not in INDICADORES:
        raise HTTPException(400, f"Indicador no soportado: {body.campo}")
    _, tipo = INDICADORES[body.campo]
    if tipo == "num":
        if body.operador not in OPERADORES_NUM:
            raise HTTPException(400, "Operador no válido para un indicador numérico")
        if body.valor is None:
            raise HTTPException(400, "Falta el valor a vigilar")
    else:
        if body.operador not in OPERADORES_TEXTO:
            raise HTTPException(400, "Operador no válido para este indicador")
        if not body.valor_texto:
            raise HTTPException(400, "Falta el estado a vigilar")


def _fila_a_dict(row: sqlite3.Row) -> dict[str, Any]:
    etiqueta, _tipo = INDICADORES.get(row["campo"], (row["campo"], "num"))
    return {
        "id": row["id"],
        "ticker": row["ticker"],
        "timeframe": row["timeframe"],
        "campo": row["campo"],
        "campo_label": etiqueta,
        "operador": row["operador"],
        "valor": row["valor"],
        "valor_texto": row["valor_texto"],
        "nota": row["nota"],
        "notify_email": bool(row["notify_email"]),
        "notify_telegram": bool(row["notify_telegram"]),
        "repetir": bool(row["repetir"]),
        "activa": bool(row["activa"]),
        "disparada": bool(row["disparada"]),
        "disparada_at": row["disparada_at"],
        "valor_disparo": row["valor_disparo"],
        "created_at": row["created_at"],
        "descripcion": _descripcion(row),
    }


def _descripcion(row: sqlite3.Row | dict) -> str:
    etiqueta, tipo = INDICADORES.get(row["campo"], (row["campo"], "num"))
    op = {
        "mayor_que": "por encima de",
        "menor_que": "por debajo de",
        "cruza_arriba": "cruza al alza",
        "cruza_abajo": "cruza a la baja",
        "igual_a": "es",
        "cambia_a": "cambia a",
    }.get(row["operador"], row["operador"])
    objetivo = row["valor_texto"] if tipo == "texto" else _fmt(row["valor"])
    return f"{etiqueta} {op} {objetivo}"


def _fmt(v) -> str:
    if v is None:
        return "—"
    f = float(v)
    return f"{f:,.2f}".rstrip("0").rstrip(".") if abs(f) < 1000 else f"{f:,.0f}"


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/indicadores")
def listar_indicadores():
    """Catálogo de indicadores vigilables, para montar el desplegable."""
    return {
        "indicadores": [
            {"campo": campo, "label": etiqueta, "tipo": tipo}
            for campo, (etiqueta, tipo) in INDICADORES.items()
        ],
        "operadores_num": list(OPERADORES_NUM),
        "operadores_texto": list(OPERADORES_TEXTO),
    }


@router.get("")
def listar_alertas(request: Request):
    user = get_current_user(request)
    init_alertas_db()
    with get_conn() as conn:
        filas = conn.execute(
            "SELECT * FROM user_alerts WHERE user_id=? ORDER BY created_at DESC",
            (user["id"],),
        ).fetchall()
    return {"alertas": [_fila_a_dict(f) for f in filas]}


@router.post("")
def crear_alerta(body: AlertaIn, request: Request):
    user = get_current_user(request)
    _validar(body)
    init_alertas_db()

    with get_conn() as conn:
        total = conn.execute(
            "SELECT COUNT(*) FROM user_alerts WHERE user_id=?", (user["id"],)
        ).fetchone()[0]
        if total >= 200:
            raise HTTPException(400, "Has alcanzado el máximo de 200 alertas guardadas")

        alerta_id = uuid.uuid4().hex[:16]
        conn.execute(
            """
            INSERT INTO user_alerts
                (id, user_id, ticker, timeframe, campo, operador, valor, valor_texto,
                 nota, notify_email, notify_telegram, repetir, created_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            (
                alerta_id, user["id"], body.ticker.upper().strip(), body.timeframe.upper(),
                body.campo, body.operador, body.valor, body.valor_texto, body.nota,
                int(body.notify_email), int(body.notify_telegram), int(body.repetir),
                datetime.now(timezone.utc).isoformat(timespec="seconds"),
            ),
        )
        fila = conn.execute("SELECT * FROM user_alerts WHERE id=?", (alerta_id,)).fetchone()
    return _fila_a_dict(fila)


@router.delete("/{alerta_id}")
def borrar_alerta(alerta_id: str, request: Request):
    user = get_current_user(request)
    with get_conn() as conn:
        cur = conn.execute(
            "DELETE FROM user_alerts WHERE id=? AND user_id=?", (alerta_id, user["id"])
        )
    if not cur.rowcount:
        raise HTTPException(404, "Alerta no encontrada")
    return {"ok": True}


@router.patch("/{alerta_id}/activar")
def alternar_alerta(alerta_id: str, request: Request):
    user = get_current_user(request)
    with get_conn() as conn:
        fila = conn.execute(
            "SELECT activa FROM user_alerts WHERE id=? AND user_id=?", (alerta_id, user["id"])
        ).fetchone()
        if not fila:
            raise HTTPException(404, "Alerta no encontrada")
        nueva = 0 if fila["activa"] else 1
        conn.execute(
            "UPDATE user_alerts SET activa=?, disparada=0, disparada_at=NULL WHERE id=?",
            (nueva, alerta_id),
        )
    return {"ok": True, "activa": bool(nueva)}


@router.post("/{alerta_id}/rearmar")
def rearmar_alerta(alerta_id: str, request: Request):
    """Vuelve a dejar una alerta ya disparada a la espera."""
    user = get_current_user(request)
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE user_alerts SET disparada=0, disparada_at=NULL, valor_disparo=NULL, "
            "ultimo_valor=NULL, ultimo_texto=NULL, activa=1 WHERE id=? AND user_id=?",
            (alerta_id, user["id"]),
        )
    if not cur.rowcount:
        raise HTTPException(404, "Alerta no encontrada")
    return {"ok": True}


@router.get("/eventos")
def listar_eventos(request: Request, limite: int = 50):
    """Historial de disparos, para el panel de seguimiento del portafolio."""
    user = get_current_user(request)
    init_alertas_db()
    with get_conn() as conn:
        filas = conn.execute(
            "SELECT * FROM user_alert_events WHERE user_id=? ORDER BY id DESC LIMIT ?",
            (user["id"], min(max(limite, 1), 200)),
        ).fetchall()
        sin_leer = conn.execute(
            "SELECT COUNT(*) FROM user_alert_events WHERE user_id=? AND leido=0", (user["id"],)
        ).fetchone()[0]
    return {
        "eventos": [
            {
                "id": f["id"], "alert_id": f["alert_id"], "ticker": f["ticker"],
                "mensaje": f["mensaje"], "valor": f["valor"],
                "creado_at": f["creado_at"], "leido": bool(f["leido"]),
            }
            for f in filas
        ],
        "sin_leer": sin_leer,
    }


@router.post("/eventos/leidos")
def marcar_leidos(request: Request):
    user = get_current_user(request)
    with get_conn() as conn:
        conn.execute("UPDATE user_alert_events SET leido=1 WHERE user_id=?", (user["id"],))
    return {"ok": True}


# ---------------------------------------------------------------------------
# Evaluador: corre en el servidor, así que funciona con el navegador cerrado
# ---------------------------------------------------------------------------

_stop = threading.Event()
_hilo: threading.Thread | None = None


def _valor_actual(ticker: str, timeframe: str, campo: str) -> tuple[float | None, str | None]:
    """
    Lee el valor vigente del indicador desde la caché del screener. Devuelve
    (numérico, texto): solo uno de los dos tendrá contenido.
    """
    try:
        from jobs.screener_store import DB_PATH as SCREENER_DB
        con = sqlite3.connect(SCREENER_DB, timeout=10)
        con.row_factory = sqlite3.Row
        fila = con.execute(
            "SELECT payload, precio FROM screener_rows WHERE ticker=? AND timeframe=?",
            (ticker, timeframe),
        ).fetchone()
        con.close()
    except Exception:
        return None, None

    if not fila:
        return None, None

    if campo == "precio":
        try:
            return float(fila["precio"]), None
        except (TypeError, ValueError):
            return None, None

    try:
        datos = json.loads(fila["payload"])
    except Exception:
        return None, None

    bruto = datos.get(campo)
    if bruto is None:
        return None, None
    if isinstance(bruto, (int, float)) and not isinstance(bruto, bool):
        return float(bruto), None
    return None, str(bruto)


def _se_cumple(
    operador: str,
    objetivo_num: float | None,
    objetivo_txt: str | None,
    actual_num: float | None,
    actual_txt: str | None,
    previo_num: float | None,
    previo_txt: str | None,
) -> bool:
    if operador == "mayor_que":
        return actual_num is not None and objetivo_num is not None and actual_num > objetivo_num
    if operador == "menor_que":
        return actual_num is not None and objetivo_num is not None and actual_num < objetivo_num
    if operador == "cruza_arriba":
        # Hace falta el valor anterior: un cruce es pasar de un lado al otro.
        return (
            actual_num is not None and objetivo_num is not None and previo_num is not None
            and previo_num < objetivo_num <= actual_num
        )
    if operador == "cruza_abajo":
        return (
            actual_num is not None and objetivo_num is not None and previo_num is not None
            and previo_num > objetivo_num >= actual_num
        )
    if operador == "igual_a":
        return bool(actual_txt) and bool(objetivo_txt) and actual_txt.lower() == objetivo_txt.lower()
    if operador == "cambia_a":
        # Solo si viene de otro estado distinto (evita avisar en cada ciclo).
        return (
            bool(actual_txt) and bool(objetivo_txt)
            and actual_txt.lower() == objetivo_txt.lower()
            and previo_txt is not None
            and previo_txt.lower() != actual_txt.lower()
        )
    return False


def _registrar_y_avisar(alerta: sqlite3.Row, valor_num: float | None, valor_txt: str | None) -> None:
    """Guarda el disparo (para el panel del portafolio) y manda los avisos."""
    descripcion = _descripcion(alerta)
    leido = valor_txt if valor_txt is not None else _fmt(valor_num)
    mensaje = f"{alerta['ticker']} ({alerta['timeframe']}): {descripcion}. Valor actual: {leido}"

    with get_conn() as conn:
        conn.execute(
            "INSERT INTO user_alert_events (alert_id, user_id, ticker, mensaje, valor, creado_at) "
            "VALUES (?,?,?,?,?,?)",
            (
                alerta["id"], alerta["user_id"], alerta["ticker"], mensaje, valor_num,
                datetime.now(timezone.utc).isoformat(timespec="seconds"),
            ),
        )
        usuario = conn.execute(
            "SELECT nombre, email, telegram_chat_id FROM users WHERE id=?", (alerta["user_id"],)
        ).fetchone()

    if not usuario:
        return

    if alerta["notify_telegram"] and usuario["telegram_chat_id"]:
        threading.Thread(
            target=_avisar_telegram,
            args=(usuario["telegram_chat_id"], alerta["ticker"], descripcion, leido, alerta["nota"]),
            daemon=True,
        ).start()

    if alerta["notify_email"] and usuario["email"]:
        threading.Thread(
            target=_avisar_email,
            args=(usuario["email"], usuario["nombre"] or "", alerta["ticker"], descripcion, leido, alerta["nota"]),
            daemon=True,
        ).start()


def _avisar_telegram(chat_id: str, ticker: str, descripcion: str, valor: str, nota: str | None) -> None:
    try:
        import os
        import urllib.parse
        import urllib.request

        token = (os.getenv("TELEGRAM_BOT_TOKEN") or "").strip()
        if not token:
            return
        extra = f"\n\n📝 {nota}" if nota else ""
        texto = (
            f"🔔 Alerta de {ticker}\n\n"
            f"{descripcion}\n"
            f"Valor actual: {valor}{extra}\n\n"
            f"AvizorChart"
        )
        datos = urllib.parse.urlencode({"chat_id": chat_id, "text": texto}).encode()
        req = urllib.request.Request(
            f"https://api.telegram.org/bot{token}/sendMessage", data=datos, method="POST"
        )
        urllib.request.urlopen(req, timeout=10).read()
    except Exception as exc:
        logger.warning("[alertas] Telegram falló: %s", exc)


def _avisar_email(email: str, nombre: str, ticker: str, descripcion: str, valor: str, nota: str | None) -> None:
    try:
        from routers.email_router import _load_cfg, _send_smtp

        cfg = _load_cfg()
        if not cfg.get("host"):
            return
        extra = f'<p style="color:#94a3b8;font-size:13px">📝 {nota}</p>' if nota else ""
        html = f"""<!DOCTYPE html><html><body style="margin:0;background:#0f172a;font-family:system-ui,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:40px auto">
    <tr><td style="background:#1e293b;border-radius:12px;padding:32px;border:1px solid #334155">
      <p style="margin:0 0 20px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#64748b">
        AvizorChart · Alerta</p>
      <p style="margin:0 0 8px;font-size:32px;font-weight:800;color:#f1f5f9">{ticker}</p>
      <p style="margin:0 0 4px;font-size:16px;color:#cbd5e1">{descripcion}</p>
      <p style="margin:0 0 16px;font-size:15px;color:#94a3b8">Valor actual: <strong style="color:#f1f5f9">{valor}</strong></p>
      {extra}
      <div style="margin-top:28px;padding-top:20px;border-top:1px solid #334155;text-align:center">
        <a href="https://avizorchart.dev/cartera" style="color:#3b82f6;font-size:13px;text-decoration:none">Ver en tu portafolio</a>
      </div>
    </td></tr>
  </table>
</body></html>"""
        _send_smtp(cfg, email, f"🔔 {ticker}: {descripcion} — AvizorChart", html)
    except Exception as exc:
        logger.warning("[alertas] Email falló: %s", exc)


def evaluar_una_vez() -> int:
    """Revisa todas las alertas activas. Devuelve cuántas se dispararon."""
    init_alertas_db()
    with get_conn() as conn:
        pendientes = conn.execute(
            "SELECT * FROM user_alerts WHERE activa=1 AND (disparada=0 OR repetir=1)"
        ).fetchall()

    if not pendientes:
        return 0

    disparadas = 0
    for alerta in pendientes:
        try:
            actual_num, actual_txt = _valor_actual(
                alerta["ticker"], alerta["timeframe"], alerta["campo"]
            )
            if actual_num is None and actual_txt is None:
                continue  # sin dato todavía (el screener aún no cubre ese activo)

            cumple = _se_cumple(
                alerta["operador"], alerta["valor"], alerta["valor_texto"],
                actual_num, actual_txt, alerta["ultimo_valor"], alerta["ultimo_texto"],
            )

            # El último valor se guarda siempre: es lo que permite detectar
            # cruces y cambios de estado en la siguiente vuelta.
            with get_conn() as conn:
                conn.execute(
                    "UPDATE user_alerts SET ultimo_valor=?, ultimo_texto=? WHERE id=?",
                    (actual_num, actual_txt, alerta["id"]),
                )
                if cumple:
                    conn.execute(
                        "UPDATE user_alerts SET disparada=1, disparada_at=?, valor_disparo=? WHERE id=?",
                        (
                            datetime.now(timezone.utc).isoformat(timespec="seconds"),
                            actual_num,
                            alerta["id"],
                        ),
                    )

            if cumple:
                _registrar_y_avisar(alerta, actual_num, actual_txt)
                disparadas += 1

        except Exception as exc:
            logger.warning("[alertas] Fallo evaluando %s: %s", alerta["id"], exc)

    if disparadas:
        logger.info("[alertas] %d alertas disparadas", disparadas)
    return disparadas


def _bucle() -> None:
    while not _stop.is_set():
        try:
            evaluar_una_vez()
        except Exception as exc:
            logger.exception("[alertas] Fallo en el ciclo: %s", exc)
        _stop.wait(INTERVALO_EVALUACION)


def iniciar_evaluador() -> None:
    global _hilo
    if _hilo and _hilo.is_alive():
        return
    init_alertas_db()
    _stop.clear()
    _hilo = threading.Thread(target=_bucle, name="alertas-usuario", daemon=True)
    _hilo.start()
    logger.info("[alertas] Evaluador activo (cada %ds)", INTERVALO_EVALUACION)


def detener_evaluador() -> None:
    _stop.set()
