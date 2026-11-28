# backend/visitor_tracker.py
"""
Registra visitas de página, sesiones únicas y geo aproximada (sin cookies).
Usa la misma DB SQLite del tracker de IA para no añadir dependencias.
"""
import sqlite3, hashlib, re
from datetime import datetime, date, timedelta
from pathlib import Path

DB_PATH = Path(__file__).parent / "ai_usage.db"

# ─── Inicialización ────────────────────────────────────────────────────────
def init_visitor_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS web_visits (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp   TEXT NOT NULL,
            fecha       TEXT NOT NULL,
            hora        TEXT NOT NULL,
            ip_hash     TEXT NOT NULL,
            pagina      TEXT NOT NULL,
            metodo      TEXT DEFAULT 'GET',
            status_code INTEGER DEFAULT 200,
            duracion_ms INTEGER DEFAULT 0,
            user_agent  TEXT,
            referer     TEXT,
            es_bot      INTEGER DEFAULT 0
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS sesiones_unicas (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            fecha       TEXT NOT NULL,
            ip_hash     TEXT NOT NULL,
            primera_vez TEXT NOT NULL,
            ultima_vez  TEXT NOT NULL,
            paginas     INTEGER DEFAULT 1,
            UNIQUE(fecha, ip_hash)
        )
    """)
    conn.commit()
    conn.close()

# ─── Detección de bots ─────────────────────────────────────────────────────
_BOT_PATTERNS = re.compile(
    r"bot|crawler|spider|slurp|scan|curl|wget|python|httpx|aiohttp|go-http|"
    r"headless|phantom|selenium|playwright|puppeteer|lighthouse",
    re.IGNORECASE,
)

def _is_bot(ua: str) -> bool:
    if not ua:
        return True
    return bool(_BOT_PATTERNS.search(ua))

# ─── Hash de IP (privacidad) ───────────────────────────────────────────────
def _hash_ip(ip: str) -> str:
    return hashlib.sha256(ip.encode()).hexdigest()[:16]

# ─── Log de visita ─────────────────────────────────────────────────────────
def log_visit(ip: str, pagina: str, metodo: str = "GET",
              status_code: int = 200, duracion_ms: int = 0,
              user_agent: str = "", referer: str = ""):
    es_bot = _is_bot(user_agent)
    ip_hash = _hash_ip(ip)
    ahora = datetime.now()
    fecha = str(ahora.date())
    hora  = ahora.strftime("%H:%M")

    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        INSERT INTO web_visits
            (timestamp, fecha, hora, ip_hash, pagina, metodo, status_code,
             duracion_ms, user_agent, referer, es_bot)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
    """, (ahora.isoformat(), fecha, hora, ip_hash, pagina, metodo,
          status_code, duracion_ms, user_agent[:200], referer[:200], int(es_bot)))

    # Sesión única diaria
    c.execute("""
        INSERT INTO sesiones_unicas (fecha, ip_hash, primera_vez, ultima_vez, paginas)
        VALUES (?,?,?,?,1)
        ON CONFLICT(fecha, ip_hash) DO UPDATE SET
            ultima_vez = excluded.ultima_vez,
            paginas    = paginas + 1
    """, (fecha, ip_hash, ahora.isoformat(), ahora.isoformat()))

    conn.commit()
    conn.close()

# ─── Queries para el panel admin ──────────────────────────────────────────
def get_visitor_summary(dias: int = 7) -> dict:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    desde = str((date.today() - timedelta(days=dias)).isoformat())

    # Visitas totales (sin bots)
    total = c.execute(
        "SELECT COUNT(*) n FROM web_visits WHERE fecha>=? AND es_bot=0", (desde,)
    ).fetchone()["n"]

    # Sesiones únicas
    sesiones = c.execute(
        "SELECT COUNT(*) n FROM sesiones_unicas WHERE fecha>=?", (desde,)
    ).fetchone()["n"]

    # Hoy
    hoy = str(date.today())
    hoy_visitas  = c.execute(
        "SELECT COUNT(*) n FROM web_visits WHERE fecha=? AND es_bot=0", (hoy,)
    ).fetchone()["n"]
    hoy_sesiones = c.execute(
        "SELECT COUNT(*) n FROM sesiones_unicas WHERE fecha=?", (hoy,)
    ).fetchone()["n"]

    # Activos últimos 10 min
    hace10 = (datetime.now() - timedelta(minutes=10)).isoformat()
    activos = c.execute(
        "SELECT COUNT(DISTINCT ip_hash) n FROM web_visits WHERE timestamp>=? AND es_bot=0",
        (hace10,)
    ).fetchone()["n"]

    # Páginas más visitadas hoy
    top_pages = c.execute("""
        SELECT pagina, COUNT(*) n FROM web_visits
        WHERE fecha=? AND es_bot=0
        GROUP BY pagina ORDER BY n DESC LIMIT 10
    """, (hoy,)).fetchall()

    # Visitas por hora hoy
    por_hora = c.execute("""
        SELECT hora, COUNT(*) n FROM web_visits
        WHERE fecha=? AND es_bot=0
        GROUP BY hora ORDER BY hora
    """, (hoy,)).fetchall()

    # Histórico diario
    historico = c.execute("""
        SELECT v.fecha,
               COUNT(*) visitas,
               COUNT(DISTINCT v.ip_hash) unicas
        FROM web_visits v
        WHERE v.fecha>=? AND v.es_bot=0
        GROUP BY v.fecha ORDER BY v.fecha
    """, (desde,)).fetchall()

    conn.close()
    return {
        "total_visitas":    total,
        "sesiones_unicas":  sesiones,
        "hoy_visitas":      hoy_visitas,
        "hoy_sesiones":     hoy_sesiones,
        "activos_ahora":    activos,
        "top_pages":        [dict(r) for r in top_pages],
        "por_hora":         [dict(r) for r in por_hora],
        "historico":        [dict(r) for r in historico],
    }
