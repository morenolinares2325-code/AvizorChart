"""Persistencia SQLite del screener MVP.

Cambios respecto a la versión anterior:
- max_antiguedad depende del timeframe (1D = 3 días, 1S = 7 días, etc.)
- query_resultados acepta todos los filtros técnicos del UI
- volumen se guarda correctamente desde el payload
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "screener_cache.db"

# Temporalidades que ofrece el screener para acciones USA.
#
# El 6H y el 12H se retiraron: la sesión americana dura 6,5 h, así que al
# re-muestrear por reloj de pared caían en los mismos cortes que el 4H y
# producían velas idénticas (de hecho el frontend ya las redirigía al 4H a
# escondidas). Un "12H" en una sesión de 6,5 h es, además, la vela diaria.
# Unión de todas las temporalidades que puede haber en la tabla.
#
# Acciones USA: 4H, 1D, 1S. El mínimo es 4H por decisión de producto, y el 6H
# y el 12H no existen porque la sesión dura 6,5 h y daban velas idénticas al 4H.
#
# Multiactivo (divisas, cripto, índices, materias primas): además 6H y 12H, que
# en mercados de 24 horas sí son velas reales y distintas entre sí.
SCREENER_TIMEFRAMES = ("4H", "6H", "12H", "1D", "1S")

# Tiempo máximo (minutos) que consideramos un registro válido por timeframe.
# Pasado ese tiempo, el dato se omite del resultado (hasta que el ingestor lo refresque).
_ANTIGUEDAD_MAX: dict[str, int] = {
    "4H":  480,       # 8 horas (2 barras de margen)
    "6H":  720,       # 12 horas (solo multiactivo)
    "12H": 1440,      # 24 horas (solo multiactivo)
    "1D":  4320,      # 3 días (cubre fines de semana + feriados)
    "1S":  10080,     # 7 días
}


# ---------------------------------------------------------------------------
# Notificaciones de señal: Telegram + Email cuando estado_avizor sube a ≥ 2
# ---------------------------------------------------------------------------
_last_signal_state: dict[str, int] = {}  # {ticker|timeframe: estado_avizor}


def _fire_signal_notifications(timeframe: str, rows: list[dict]) -> None:
    """
    Compara estado_avizor nuevo vs último conocido.
    Si un ticker SUBE a ≥ 2 (señal activa), dispara Telegram + Email en background.
    Solo dispara en timeframe diario (1D) para evitar spam en timeframes cortos.
    """
    if timeframe != "1D":
        return

    import threading

    def _send_all(signals: list[dict]) -> None:
        import json
        from pathlib import Path

        data_dir = Path(__file__).resolve().parent.parent / "data"

        tg_cfg_file  = data_dir / "telegram_config.json"
        em_cfg_file  = data_dir / "email_config.json"
        subs_file    = data_dir / "email_subscribers.json"

        try:
            tg = json.loads(tg_cfg_file.read_text()) if tg_cfg_file.exists() else {}
        except Exception:
            tg = {}
        try:
            em_cfg = json.loads(em_cfg_file.read_text()) if em_cfg_file.exists() else {}
        except Exception:
            em_cfg = {}
        try:
            subs = json.loads(subs_file.read_text()) if subs_file.exists() else []
        except Exception:
            subs = []

        recipients = [s["email"] for s in subs if s.get("active", True)]

        for row in signals:
            ticker     = row.get("ticker", "?")
            accion     = "BUY" if int(row.get("score_buy", 0)) >= int(row.get("score_sell", 0)) else "SELL"
            precio     = float(row.get("precio", 0) or 0)
            tp         = row.get("tp1") or row.get("objetivo1")
            sl         = row.get("sl") or row.get("stop_loss")
            score      = int(row.get("score", row.get("score_buy", 0)))
            estado     = int(row.get("estado_avizor", 2))
            nivel_txt  = "🔴 SEÑAL ACTIVA" if estado >= 2 else "⚡ PRE-SEÑAL"
            emoji      = "🟢" if accion == "BUY" else "🔴"
            note       = f"Screener {timeframe} · Score {score} · {nivel_txt}"

            # ── Telegram ────────────────────────────────────────────────────
            token   = tg.get("token", "")
            chat_id = tg.get("chat_id", "")
            if token and chat_id:
                try:
                    import httpx, asyncio
                    lines = [
                        f"<b>Ticker:</b>  {ticker}",
                        f"<b>{emoji} {accion}  (screener {timeframe})</b>",
                        f"<b>Entry:</b>   {precio:,.4f}",
                    ]
                    if tp:  lines.append(f"<b>TP:</b>      {float(tp):,.4f}")
                    if sl:  lines.append(f"<b>SL:</b>      {float(sl):,.4f}")
                    lines += ["", note, "", "<i>AvizorChart.dev · Screener</i>"]
                    async def _tg(tok=token, cid=chat_id, txt="\n".join(lines)):
                        async with httpx.AsyncClient(timeout=10) as c:
                            await c.post(
                                f"https://api.telegram.org/bot{tok}/sendMessage",
                                json={"chat_id": cid, "text": txt, "parse_mode": "HTML"},
                            )
                    asyncio.run(_tg())
                except Exception as e:
                    import logging
                    logging.getLogger("avizor.screener_store").warning("Telegram notify: %s", e)

            # ── Email ───────────────────────────────────────────────────────
            if em_cfg.get("host") and em_cfg.get("user") and em_cfg.get("password") and recipients:
                try:
                    import sys, os
                    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
                    from routers.email_router import _send_smtp, _html_signal
                    action  = accion.upper()
                    emoji2  = "🟢" if action == "BUY" else "🔴"
                    subject = f"{emoji2} {action} {ticker} @ {precio:,.4f} — AvizorChart"
                    html    = _html_signal(action, ticker, precio,
                                           float(tp) if tp else None,
                                           float(sl) if sl else None, note)
                    _send_smtp(em_cfg, recipients, subject, html)
                except Exception as e:
                    import logging
                    logging.getLogger("avizor.screener_store").warning("Email notify: %s", e)

    # Detectar cuáles tickers tienen señal nueva
    new_signals = []
    for row in rows:
        ticker  = row.get("ticker", "")
        estado  = int(row.get("estado_avizor", 0) or 0)
        key     = f"{ticker}|{timeframe}"
        prev    = _last_signal_state.get(key, 0)
        if estado >= 2 and prev < 2:
            new_signals.append(row)
        _last_signal_state[key] = estado

    if new_signals:
        import logging
        logging.getLogger("avizor.screener_store").info(
            "[screener] Señales nuevas detectadas: %s",
            [r.get("ticker") for r in new_signals]
        )
        threading.Thread(target=_send_all, args=(new_signals,), daemon=True).start()


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS screener_meta (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                tickers INTEGER NOT NULL DEFAULT 0,
                ultima_actualizacion TEXT,
                estado TEXT NOT NULL DEFAULT 'vacio'
            );
            INSERT OR IGNORE INTO screener_meta (id, tickers, estado) VALUES (1, 0, 'vacio');

            CREATE TABLE IF NOT EXISTS screener_rows (
                ticker TEXT NOT NULL,
                timeframe TEXT NOT NULL,
                payload TEXT NOT NULL,
                score INTEGER NOT NULL,
                precio REAL NOT NULL,
                volumen REAL NOT NULL DEFAULT 0,
                sector TEXT,
                updated_at TEXT NOT NULL,
                PRIMARY KEY (ticker, timeframe)
            );
            CREATE INDEX IF NOT EXISTS idx_screener_tf_score ON screener_rows(timeframe, score DESC);

            CREATE TABLE IF NOT EXISTS price_snapshot (
                ticker TEXT PRIMARY KEY,
                precio REAL NOT NULL,
                volumen REAL NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )
        # Migración: añadir columna volumen si no existe (bases de datos antiguas)
        try:
            conn.execute("ALTER TABLE screener_rows ADD COLUMN volumen REAL NOT NULL DEFAULT 0")
        except sqlite3.OperationalError:
            pass  # Ya existe

        # Migración: borrar filas de temporalidades retiradas (6H y 12H), que si
        # no se quedarían para siempre ocupando sitio y saliendo en consultas
        # antiguas. Se hace por diferencia contra la lista oficial, así que vale
        # también para cualquier cambio futuro de temporalidades.
        try:
            marcas = ",".join("?" * len(SCREENER_TIMEFRAMES))
            cur = conn.execute(
                f"DELETE FROM screener_rows WHERE timeframe NOT IN ({marcas})",
                SCREENER_TIMEFRAMES,
            )
            if cur.rowcount:
                print(f"[screener_store] Limpiadas {cur.rowcount} filas de temporalidades retiradas")

            # El 6H y el 12H solo son válidos en multiactivo. Las filas que
            # quedaran de acciones son los duplicados del 4H de la época en que
            # el re-muestreo por reloj las hacía idénticas.
            from data.multiactivo import get_multiactivo
            multi = get_multiactivo()
            marcas_m = ",".join("?" * len(multi))
            cur = conn.execute(
                f"DELETE FROM screener_rows WHERE timeframe IN ('6H','12H') "
                f"AND ticker NOT IN ({marcas_m})",
                multi,
            )
            if cur.rowcount:
                print(f"[screener_store] Limpiadas {cur.rowcount} filas 6H/12H de acciones")
        except (sqlite3.OperationalError, ImportError):
            pass


def cache_vacia() -> bool:
    init_db()
    with _connect() as conn:
        row   = conn.execute("SELECT tickers, estado FROM screener_meta WHERE id = 1").fetchone()
        count = conn.execute("SELECT COUNT(DISTINCT ticker) AS c FROM screener_rows").fetchone()["c"]
    if count <= 0:
        return True
    return (row["estado"] or "vacio") != "listo" or int(row["tickers"] or 0) <= 0


def set_meta(tickers: int, estado: str) -> None:
    """La fecha de última actualización solo avanza cuando un ciclo TERMINA ("listo").

    query_resultados mide la antigüedad de las filas respecto a esa fecha, así que no
    debe moverse al empezar un ciclo ("actualizando").
    """
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        if estado == "listo":
            conn.execute(
                "UPDATE screener_meta SET tickers = ?, ultima_actualizacion = ?, estado = ? WHERE id = 1",
                (tickers, now, estado),
            )
        else:
            conn.execute(
                "UPDATE screener_meta SET tickers = ?, estado = ? WHERE id = 1",
                (tickers, estado),
            )


def _referencia_antiguedad(conn: sqlite3.Connection) -> datetime:
    """Momento contra el que se mide si una fila está caducada.

    Es la última ingesta terminada (no "ahora"): con el mercado cerrado no hay ingestas,
    y medir contra el reloj vaciaba los timeframes intradía por la noche y el fin de semana.
    """
    ahora = datetime.now(timezone.utc)
    try:
        row = conn.execute("SELECT ultima_actualizacion FROM screener_meta WHERE id = 1").fetchone()
        if row and row["ultima_actualizacion"]:
            ultima = datetime.fromisoformat(row["ultima_actualizacion"])
            if ultima.tzinfo is None:
                ultima = ultima.replace(tzinfo=timezone.utc)
            if ultima < ahora:
                return ultima
    except Exception:
        pass
    return ahora


def touch_rows(tickers: list[str]) -> None:
    """Marca como vigentes las filas de tickers revisados que no han cambiado lo bastante
    como para re-analizarlos (ciclo delta). Sin esto desaparecían del screener."""
    if not tickers:
        return
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        for i in range(0, len(tickers), 500):
            lote = tickers[i:i + 500]
            marks = ",".join("?" * len(lote))
            conn.execute(
                f"UPDATE screener_rows SET updated_at = ? WHERE ticker IN ({marks})",
                [now, *lote],
            )


# Campos que rellenan trabajos distintos (ingestor del servidor, CLI, reingesta de fundamentales).
# Si la fila nueva llega sin ellos, se conservan los que ya había en la caché.
_CAMPOS_FUNDAMENTALES = (
    "cap_band", "market_cap", "pe_ratio", "peg", "eps_growth", "sales_growth",
    "debt_equity", "fcf_positive", "operating_margin", "short_float",
)


def _vacio(valor: Any) -> bool:
    return valor is None or valor == "" or valor == "N/D"


def _conservar_campos(conn: sqlite3.Connection, timeframe: str, rows: list[dict[str, Any]]) -> None:
    """Completa en `rows` (in situ) sector y fundamentales desde el payload ya guardado."""
    por_ticker = {r["ticker"]: r for r in rows if r.get("ticker")}
    if not por_ticker:
        return
    tickers = list(por_ticker)
    for i in range(0, len(tickers), 500):
        lote = tickers[i:i + 500]
        marks = ",".join("?" * len(lote))
        previos = conn.execute(
            f"SELECT ticker, payload, sector FROM screener_rows WHERE timeframe = ? AND ticker IN ({marks})",
            [timeframe, *lote],
        ).fetchall()
        for prev in previos:
            try:
                viejo = json.loads(prev["payload"])
            except Exception:
                continue
            nuevo = por_ticker[prev["ticker"]]
            if _vacio(nuevo.get("sector")):
                sector_prev = viejo.get("sector") if not _vacio(viejo.get("sector")) else prev["sector"]
                if not _vacio(sector_prev):
                    nuevo["sector"] = sector_prev
            sin_fundamentales = _vacio(nuevo.get("cap_band")) and nuevo.get("market_cap") is None
            if sin_fundamentales and not _vacio(viejo.get("cap_band")):
                for campo in _CAMPOS_FUNDAMENTALES:
                    if campo in viejo:
                        nuevo[campo] = viejo[campo]
    for r in rows:
        r.setdefault("cap_band", "N/D")
        r.setdefault("fcf_positive", False)


def get_cache_status() -> dict[str, Any]:
    init_db()
    with _connect() as conn:
        meta     = conn.execute("SELECT tickers, ultima_actualizacion, estado FROM screener_meta WHERE id = 1").fetchone()
        distinct = conn.execute("SELECT COUNT(DISTINCT ticker) AS c FROM screener_rows").fetchone()["c"]
    return {
        "tickers":             int(meta["tickers"] or distinct or 0),
        "ultima_actualizacion": meta["ultima_actualizacion"],
        "estado":              meta["estado"] or "vacio",
    }


def get_precios_guardados() -> dict[str, tuple[float, float]]:
    init_db()
    with _connect() as conn:
        rows = conn.execute("SELECT ticker, precio, volumen FROM price_snapshot").fetchall()
    return {r["ticker"]: (float(r["precio"]), float(r["volumen"])) for r in rows}


def save_price_snapshot(snapshots: dict[str, tuple[float, float]]) -> None:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.executemany(
            """
            INSERT INTO price_snapshot (ticker, precio, volumen, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(ticker) DO UPDATE SET
                precio     = excluded.precio,
                volumen    = excluded.volumen,
                updated_at = excluded.updated_at
            """,
            [(t, pv[0], pv[1], now) for t, pv in snapshots.items()],
        )


def replace_timeframe_rows(timeframe: str, rows: list[dict[str, Any]]) -> None:
    """Reemplaza TODAS las filas de un timeframe (ingesta completa inicial)."""
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        _conservar_campos(conn, timeframe, rows)
        conn.execute("DELETE FROM screener_rows WHERE timeframe = ?", (timeframe,))
        conn.executemany(
            """
            INSERT INTO screener_rows (ticker, timeframe, payload, score, precio, volumen, sector, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    r["ticker"],
                    timeframe,
                    json.dumps(r, ensure_ascii=False),
                    int(r.get("score", 0)),
                    float(r.get("precio", 0)),
                    float(r.get("volumen", 0)),
                    r.get("sector"),
                    now,
                )
                for r in rows
            ],
        )


def upsert_timeframe_rows(timeframe: str, rows: list[dict[str, Any]]) -> None:
    """Actualiza SOLO los tickers re-analizados (delta update)."""
    if not rows:
        return
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        _conservar_campos(conn, timeframe, rows)
        conn.executemany(
            """
            INSERT INTO screener_rows (ticker, timeframe, payload, score, precio, volumen, sector, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(ticker, timeframe) DO UPDATE SET
                payload    = excluded.payload,
                score      = excluded.score,
                precio     = excluded.precio,
                volumen    = excluded.volumen,
                sector     = excluded.sector,
                updated_at = excluded.updated_at
            """,
            [
                (
                    r["ticker"],
                    timeframe,
                    json.dumps(r, ensure_ascii=False),
                    int(r.get("score", 0)),
                    float(r.get("precio", 0)),
                    float(r.get("volumen", 0)),
                    r.get("sector"),
                    now,
                )
                for r in rows
            ],
        )
    # Disparar notificaciones si aparecen señales nuevas
    _fire_signal_notifications(timeframe, rows)


def _effective_score(item: dict[str, Any], sesgo: str) -> int:
    if sesgo == "buy":
        return int(item.get("score_buy",  item.get("score", 0)))
    if sesgo == "sell":
        return int(item.get("score_sell", item.get("score", 0)))
    return int(item.get("score", 0))


def query_resultados(
    timeframe: str,
    *,
    top_n: int = 30,
    score_minimo: int = 0,
    sesgo: str = "any",
    # Precio / volumen
    precio_min: float | None = None,
    precio_max: float | None = None,
    volumen_min: float | None = None,
    sobre_sma200: bool = False,
    # RSI
    rsi_min: float | None = None,
    rsi_max: float | None = None,
    # ADX
    adx_min: float | None = None,
    adx_max: float | None = None,
    # Estocástico
    stoch_min: float | None = None,
    stoch_max: float | None = None,
    # Williams %R
    williams_min: float | None = None,
    williams_max: float | None = None,
    # CCI
    cci_min: float | None = None,
    cci_max: float | None = None,
    # Setup
    tipos_setup: list[str] | None = None,
    distancia_min_pct: float | None = None,
    distancia_max_pct: float | None = None,
    # Cruces
    cruce_ema: str | None = None,
    cruce_supertrend: str | None = None,
    cruce_macd: str | None = None,
    # Universo
    sp500_only: bool = False,
    # "acciones" (excluye multiactivo) | "multi" (solo multiactivo) | None (todo)
    clase_activo: str | None = None,
    # Fundamentales
    cap_band: str | None = None,          # "mega" | "large" | "mid" | "small" | "micro"
    pe_min: float | None = None,
    pe_max: float | None = None,
    peg_max: float | None = None,
    eps_creciendo: bool = False,          # eps_growth > 0
    sales_creciendo: bool = False,        # sales_growth > 0
    deuda_max: float | None = None,       # debt_equity máximo (porcentaje)
    fcf_positivo: bool = False,
    # Filtros avanzados (se aplican en Python sobre el payload)
    bb_pct_b_min: float | None = None,       # Bollinger %B mínimo (0-100)
    bb_pct_b_max: float | None = None,       # Bollinger %B máximo (0-100)
    vwap_dist_min: float | None = None,      # Distancia VWAP % mínima
    vwap_dist_max: float | None = None,      # Distancia VWAP % máxima
    ichimoku_cloud: str | None = None,       # "above" | "below" | "inside"
    ichimoku_tk: str | None = None,          # "alcista" | "bajista" | "neutro"
    market_structure: str | None = None,     # "alcista" | "bajista" | "lateral"
    hvol_min: float | None = None,           # Volatilidad histórica anualizada % mínima
    hvol_max: float | None = None,           # Volatilidad histórica anualizada % máxima
    patron: str | None = None,               # Nombre exacto o substring del patrón
    # Antigüedad máxima en minutos (None = usar valor por TF)
    max_antiguedad_min: int | None = None,
) -> list[dict[str, Any]]:
    init_db()
    tf = timeframe.upper().replace("1W", "1S")

    # Ventana de antigüedad adaptada al timeframe
    antiguedad = max_antiguedad_min if max_antiguedad_min is not None else _ANTIGUEDAD_MAX.get(tf, 1440)

    with _connect() as conn:
        umbral = (_referencia_antiguedad(conn) - timedelta(minutes=antiguedad)).isoformat()
        rows = conn.execute(
            """
            SELECT payload, score, precio, volumen, sector, updated_at
            FROM screener_rows
            WHERE timeframe = ? AND updated_at >= ?
            """,
            (tf, umbral),
        ).fetchall()

    sesgo_n = (sesgo or "any").lower()
    candidates: list[dict[str, Any]] = []

    if clase_activo:
        from data.multiactivo import es_multiactivo
    else:
        es_multiactivo = None  # type: ignore[assignment]

    for row in rows:
        item = json.loads(row["payload"])
        eff = _effective_score(item, sesgo_n)

        # ----- Filtros -----
        # Acciones y multiactivo comparten tabla: no deben mezclarse en la misma
        # pestaña del screener.
        if es_multiactivo is not None:
            _es_multi = es_multiactivo(str(item.get("ticker", "")))
            if clase_activo == "multi" and not _es_multi:
                continue
            if clase_activo == "acciones" and _es_multi:
                continue

        if eff < score_minimo:
            continue

        precio = float(row["precio"])
        if precio_min  is not None and precio < precio_min:
            continue
        if precio_max  is not None and precio > precio_max:
            continue

        volumen = float(row["volumen"])
        if volumen_min is not None and volumen < volumen_min:
            continue

        if sobre_sma200 and not item.get("sobre_sma200", False):
            continue

        # RSI
        rsi = float(item.get("rsi", 50))
        if rsi_min is not None and rsi < rsi_min:
            continue
        if rsi_max is not None and rsi > rsi_max:
            continue

        # ADX
        adx = float(item.get("adx", 0))
        if adx_min is not None and adx < adx_min:
            continue
        if adx_max is not None and adx > adx_max:
            continue

        # Estocástico (K)
        stoch_k = float(item.get("stoch_k", 50))
        if stoch_min is not None and stoch_k < stoch_min:
            continue
        if stoch_max is not None and stoch_k > stoch_max:
            continue

        # Williams %R
        wr = float(item.get("williams_r", -50))
        if williams_min is not None and wr < williams_min:
            continue
        if williams_max is not None and wr > williams_max:
            continue

        # CCI
        cci = float(item.get("cci", 0))
        if cci_min is not None and cci < cci_min:
            continue
        if cci_max is not None and cci > cci_max:
            continue

        # Tipo setup
        if tipos_setup and item.get("tipo_setup") not in tipos_setup:
            continue

        # Distancia al nivel clave
        dist = float(item.get("distancia_pct", 0))
        if distancia_min_pct is not None and dist < distancia_min_pct:
            continue
        if distancia_max_pct is not None and dist > distancia_max_pct:
            continue

        # Cruces
        if cruce_ema and item.get("cruce_ema", "neutro") != cruce_ema:
            continue
        if cruce_supertrend and item.get("cruce_supertrend", "neutro") != cruce_supertrend:
            continue
        if cruce_macd and item.get("cruce_macd", "neutro") != cruce_macd:
            continue

        # S&P 500
        if sp500_only and not item.get("sp500", False):
            continue

        # ── Fundamentales ──────────────────────────────────────────────────
        if cap_band and item.get("cap_band", "N/D") != cap_band:
            continue

        item_pe = item.get("pe_ratio")
        if pe_min is not None and (item_pe is None or item_pe < pe_min):
            continue
        if pe_max is not None and (item_pe is None or item_pe > pe_max):
            continue

        item_peg = item.get("peg")
        if peg_max is not None and (item_peg is None or item_peg > peg_max):
            continue

        if eps_creciendo:
            eps_g = item.get("eps_growth")
            if eps_g is None or eps_g <= 0:
                continue

        if sales_creciendo:
            sales_g = item.get("sales_growth")
            if sales_g is None or sales_g <= 0:
                continue

        if deuda_max is not None:
            de = item.get("debt_equity")
            if de is None or de > deuda_max:
                continue

        if fcf_positivo and not item.get("fcf_positive", False):
            continue

        # ── Bollinger %B ──────────────────────────────────────────────────
        bb = item.get("bb_pct_b")
        if bb_pct_b_min is not None and (bb is None or float(bb) < bb_pct_b_min):
            continue
        if bb_pct_b_max is not None and (bb is None or float(bb) > bb_pct_b_max):
            continue

        # ── VWAP distancia % ──────────────────────────────────────────────
        vd = item.get("vwap_dist_pct")
        if vwap_dist_min is not None and (vd is None or float(vd) < vwap_dist_min):
            continue
        if vwap_dist_max is not None and (vd is None or float(vd) > vwap_dist_max):
            continue

        # ── Ichimoku ──────────────────────────────────────────────────────
        if ichimoku_cloud and item.get("ichimoku_cloud", "inside") != ichimoku_cloud:
            continue
        if ichimoku_tk and item.get("ichimoku_tk", "neutro") != ichimoku_tk:
            continue

        # ── Estructura de mercado ─────────────────────────────────────────
        if market_structure and item.get("market_structure", "lateral") != market_structure:
            continue

        # ── Volatilidad histórica ─────────────────────────────────────────
        hv = item.get("hvol_pct")
        if hvol_min is not None and (hv is None or float(hv) < hvol_min):
            continue
        if hvol_max is not None and (hv is None or float(hv) > hvol_max):
            continue

        # ── Patrón chartista ─────────────────────────────────────────────
        if patron:
            p_val = item.get("patron") or ""
            if patron.lower() not in p_val.lower():
                continue

        # Enriquecer con metadatos de la tabla
        item["score"]      = eff
        item["sector"]     = item.get("sector") or row["sector"] or "N/D"
        item["volumen"]    = volumen
        item["updated_at"] = row["updated_at"]
        candidates.append(item)

    candidates.sort(key=lambda x: x.get("score", 0), reverse=True)
    return candidates[:top_n]
