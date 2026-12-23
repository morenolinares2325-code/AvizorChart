"""
Almacén histórico propio de velas OHLCV (SQLite).

Por qué existe
--------------
Hasta ahora cada ciclo del ingestor volvía a descargar de yfinance todo el
histórico (1 año diario + 59 días horario + 5 años semanal) de cada ticker que
se movía. Eso tenía dos problemas:

  1. Gastaba muchísimo ancho de banda y llamadas a yfinance para traer, una y
     otra vez, datos que no cambian (una vela de hace tres meses es la misma
     hoy que ayer).
  2. yfinance solo sirve 730 días de datos horarios, y esa ventana se desplaza
     hacia adelante cada día: todo lo anterior se pierde para siempre si no lo
     guardamos nosotros.

Con este almacén, el histórico se descarga una vez, se guarda, y a partir de
ahí solo se piden las velas nuevas desde la última guardada. El histórico crece
solo y con el tiempo supera lo que yfinance es capaz de dar.

Qué se guarda
-------------
Solo dos series base, de las que sale todo lo demás por re-muestreo:

    ohlcv_1h  →  1H directo, 2H/3H/4H (resample)
    ohlcv_1d  →  1D directo, 1S (semanal) por resample

OJO con las copias de seguridad
-------------------------------
Esta base NO debe añadirse a backend/scripts/backup_db.sh. Son datos públicos
de mercado, recuperables volviendo a descargarlos, y pesa varios GB: subirla al
repo privado de GitHub rompería las copias (GitHub rechaza archivos >100 MB).
Las copias son para los datos de usuarios, que sí son irrecuperables.
"""

from __future__ import annotations

import logging
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterable, Iterator

import pandas as pd

logger = logging.getLogger("avizor.ohlcv")

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "ohlcv.db"

# Zona horaria del mercado USA. Las velas se guardan en UTC (epoch), pero se
# devuelven en hora de Nueva York para que el re-muestreo a 2H/3H/4H caiga
# en los mismos cortes que hacía el código anterior y los gráficos no cambien.
TZ_MERCADO = "America/New_York"

INTERVALOS = ("1h", "1d")

_COLUMNAS = ("Open", "High", "Low", "Close", "Volume")


# ---------------------------------------------------------------------------
# Conexión
# ---------------------------------------------------------------------------

@contextmanager
def _conn() -> Iterator[sqlite3.Connection]:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB_PATH, timeout=30)
    try:
        con.execute("PRAGMA journal_mode=WAL")
        con.execute("PRAGMA synchronous=NORMAL")
        yield con
        con.commit()
    finally:
        con.close()


def _tabla(intervalo: str) -> str:
    iv = intervalo.lower()
    if iv not in INTERVALOS:
        raise ValueError(f"Intervalo no soportado: {intervalo}")
    return f"ohlcv_{iv}"


def init_ohlcv_db() -> None:
    """Crea las tablas si no existen. Idempotente."""
    with _conn() as con:
        for iv in INTERVALOS:
            con.execute(f"""
                CREATE TABLE IF NOT EXISTS ohlcv_{iv} (
                    ticker TEXT    NOT NULL,
                    ts     INTEGER NOT NULL,       -- epoch segundos UTC
                    open   REAL,
                    high   REAL,
                    low    REAL,
                    close  REAL,
                    volume REAL,
                    PRIMARY KEY (ticker, ts)
                )
            """)
            con.execute(
                f"CREATE INDEX IF NOT EXISTS idx_ohlcv_{iv}_ticker_ts "
                f"ON ohlcv_{iv}(ticker, ts DESC)"
            )


# ---------------------------------------------------------------------------
# Escritura
# ---------------------------------------------------------------------------

def _normalizar_frame(df: pd.DataFrame) -> pd.DataFrame | None:
    """Deja el DataFrame con índice datetime en UTC y las 5 columnas OHLCV."""
    if df is None or len(df) == 0:
        return None

    frame = df.copy()
    if isinstance(frame.columns, pd.MultiIndex):
        frame.columns = frame.columns.get_level_values(0)

    faltan = [c for c in _COLUMNAS if c not in frame.columns]
    if faltan:
        return None

    frame = frame[list(_COLUMNAS)].dropna(how="all")
    if len(frame) == 0:
        return None

    if not isinstance(frame.index, pd.DatetimeIndex):
        try:
            frame.index = pd.to_datetime(frame.index)
        except Exception:
            return None

    # Todo a UTC. Si viene sin zona horaria (típico del diario), se asume UTC.
    if frame.index.tz is None:
        frame.index = frame.index.tz_localize("UTC")
    else:
        frame.index = frame.index.tz_convert("UTC")

    return frame


def guardar_barras(intervalo: str, ticker: str, df: pd.DataFrame) -> int:
    """
    Guarda (o actualiza) las velas de un ticker. Devuelve cuántas filas se
    escribieron. Repetir una llamada con los mismos datos no duplica nada:
    la clave primaria es (ticker, ts).
    """
    frame = _normalizar_frame(df)
    if frame is None:
        return 0

    tabla = _tabla(intervalo)
    filas = [
        (
            ticker,
            int(idx.timestamp()),
            _num(row.Open), _num(row.High), _num(row.Low),
            _num(row.Close), _num(row.Volume),
        )
        for idx, row in zip(frame.index, frame.itertuples(index=False))
    ]
    if not filas:
        return 0

    with _conn() as con:
        con.executemany(
            f"INSERT OR REPLACE INTO {tabla} "
            f"(ticker, ts, open, high, low, close, volume) VALUES (?,?,?,?,?,?,?)",
            filas,
        )
    return len(filas)


def guardar_lote(intervalo: str, data_ancho: pd.DataFrame, tickers: Iterable[str]) -> int:
    """
    Guarda de golpe un DataFrame ancho de yf.download(group_by="ticker").
    Devuelve el total de filas escritas.
    """
    if data_ancho is None or len(data_ancho) == 0:
        return 0

    tabla = _tabla(intervalo)
    todas: list[tuple] = []

    for ticker in tickers:
        sub = _extraer(data_ancho, ticker)
        frame = _normalizar_frame(sub)
        if frame is None:
            continue
        todas.extend(
            (
                ticker,
                int(idx.timestamp()),
                _num(row.Open), _num(row.High), _num(row.Low),
                _num(row.Close), _num(row.Volume),
            )
            for idx, row in zip(frame.index, frame.itertuples(index=False))
        )

    if not todas:
        return 0

    with _conn() as con:
        con.executemany(
            f"INSERT OR REPLACE INTO {tabla} "
            f"(ticker, ts, open, high, low, close, volume) VALUES (?,?,?,?,?,?,?)",
            todas,
        )
    return len(todas)


def _num(v) -> float | None:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if pd.isna(f) else f


def _extraer(data_ancho: pd.DataFrame, ticker: str) -> pd.DataFrame | None:
    """Saca el sub-DataFrame de un ticker de un descargue en lote."""
    if data_ancho is None or len(data_ancho) == 0:
        return None
    if isinstance(data_ancho.columns, pd.MultiIndex):
        if ticker not in data_ancho.columns.get_level_values(0):
            return None
        return data_ancho[ticker].copy()
    return data_ancho.copy()


# ---------------------------------------------------------------------------
# Lectura
# ---------------------------------------------------------------------------

def ultima_barra(intervalo: str, ticker: str) -> pd.Timestamp | None:
    """Fecha/hora (UTC) de la vela más reciente guardada, o None si no hay."""
    with _conn() as con:
        fila = con.execute(
            f"SELECT MAX(ts) FROM {_tabla(intervalo)} WHERE ticker = ?", (ticker,)
        ).fetchone()
    if not fila or fila[0] is None:
        return None
    return pd.Timestamp(fila[0], unit="s", tz="UTC")


def ultimas_barras(intervalo: str, tickers: Iterable[str]) -> dict[str, pd.Timestamp]:
    """
    Versión en lote de ultima_barra(): una sola consulta para muchos tickers.
    Los tickers sin datos simplemente no aparecen en el diccionario.
    """
    lista = list(tickers)
    if not lista:
        return {}

    out: dict[str, pd.Timestamp] = {}
    tabla = _tabla(intervalo)
    with _conn() as con:
        # Se trocea para no pasarse del límite de variables de SQLite (999).
        for i in range(0, len(lista), 900):
            grupo = lista[i:i + 900]
            marcas = ",".join("?" * len(grupo))
            for ticker, ts in con.execute(
                f"SELECT ticker, MAX(ts) FROM {tabla} "
                f"WHERE ticker IN ({marcas}) GROUP BY ticker",
                grupo,
            ):
                if ts is not None:
                    out[ticker] = pd.Timestamp(ts, unit="s", tz="UTC")
    return out


def leer_barras(
    intervalo: str,
    ticker: str,
    limite: int | None = None,
    en_hora_mercado: bool = True,
) -> pd.DataFrame | None:
    """
    Devuelve las velas guardadas como DataFrame OHLCV listo para los
    indicadores (índice datetime ascendente).

    limite: número máximo de velas, contando desde la más reciente.
    en_hora_mercado: si True devuelve el índice en hora de Nueva York, que es
        lo que espera el re-muestreo a 2H/3H/4H.
    """
    tabla = _tabla(intervalo)
    sql = f"SELECT ts, open, high, low, close, volume FROM {tabla} WHERE ticker = ? ORDER BY ts DESC"
    params: list = [ticker]
    if limite:
        sql += " LIMIT ?"
        params.append(int(limite))

    with _conn() as con:
        filas = con.execute(sql, params).fetchall()

    if not filas:
        return None

    filas.reverse()  # a orden ascendente
    idx = pd.to_datetime([f[0] for f in filas], unit="s", utc=True)
    frame = pd.DataFrame(
        {
            "Open":   [f[1] for f in filas],
            "High":   [f[2] for f in filas],
            "Low":    [f[3] for f in filas],
            "Close":  [f[4] for f in filas],
            "Volume": [f[5] for f in filas],
        },
        index=idx,
    ).dropna(subset=["Close"])

    if len(frame) == 0:
        return None

    if en_hora_mercado:
        frame.index = frame.index.tz_convert(TZ_MERCADO)
    return frame


def tickers_guardados(intervalo: str) -> set[str]:
    """Conjunto de tickers que ya tienen alguna vela guardada."""
    with _conn() as con:
        return {r[0] for r in con.execute(f"SELECT DISTINCT ticker FROM {_tabla(intervalo)}")}


# ---------------------------------------------------------------------------
# Estado / mantenimiento
# ---------------------------------------------------------------------------

def estadisticas() -> dict:
    """Resumen para el Panel de Administrador."""
    out: dict = {"db_mb": 0.0, "intervalos": {}}
    try:
        if DB_PATH.exists():
            out["db_mb"] = round(DB_PATH.stat().st_size / 1024 / 1024, 1)
    except Exception:
        pass

    with _conn() as con:
        for iv in INTERVALOS:
            try:
                filas, tickers, desde, hasta = con.execute(
                    f"SELECT COUNT(*), COUNT(DISTINCT ticker), MIN(ts), MAX(ts) FROM ohlcv_{iv}"
                ).fetchone()
            except sqlite3.OperationalError:
                continue
            out["intervalos"][iv] = {
                "filas": filas or 0,
                "tickers": tickers or 0,
                "desde": pd.Timestamp(desde, unit="s", tz="UTC").isoformat() if desde else None,
                "hasta": pd.Timestamp(hasta, unit="s", tz="UTC").isoformat() if hasta else None,
            }
    return out


def podar(intervalo: str, dias: int) -> int:
    """
    Borra velas más antiguas que N días. No se usa por defecto (el disco da de
    sobra), pero queda disponible por si algún día hace falta recortar.
    """
    corte = int((pd.Timestamp.utcnow() - pd.Timedelta(days=dias)).timestamp())
    with _conn() as con:
        cur = con.execute(f"DELETE FROM {_tabla(intervalo)} WHERE ts < ?", (corte,))
        return cur.rowcount or 0
