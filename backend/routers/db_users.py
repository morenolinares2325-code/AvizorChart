"""
Base de datos de usuarios: SQLite con tablas users, subscriptions, discount_codes.
"""
import sqlite3, os, hashlib, secrets
from pathlib import Path
from datetime import datetime

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "users.db"


def get_conn():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    return conn


def init_db():
    _migrate_db()


def _migrate_db():
    """
    Crea las tablas si no existen y añade columnas nuevas si la BD ya existía
    de una versión anterior.

    OJO: antes había DOS funciones con este mismo nombre en este archivo; en
    Python la segunda "tapaba" a la primera, así que esta parte (CREATE TABLE,
    incluida user_portfolios) nunca llegaba a ejecutarse — se quedaba como
    código muerto. Se unificaron en una sola función para que de verdad corra.
    """
    with get_conn() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            email       TEXT UNIQUE NOT NULL,
            password    TEXT NOT NULL,
            nombre      TEXT NOT NULL DEFAULT '',
            role        TEXT NOT NULL DEFAULT 'usuario',   -- admin | embajador | usuario
            foto_url    TEXT DEFAULT NULL,
            active      INTEGER DEFAULT 1,
            created_at          TEXT DEFAULT (datetime('now')),
            email_verified      INTEGER DEFAULT 0,
            verification_token  TEXT DEFAULT NULL
        );

        CREATE TABLE IF NOT EXISTS subscriptions (
            id                      INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id                 INTEGER NOT NULL,
            stripe_customer_id      TEXT DEFAULT NULL,
            stripe_subscription_id  TEXT DEFAULT NULL,
            status                  TEXT DEFAULT 'inactive',  -- active | inactive | canceled | trialing
            current_period_end      TEXT DEFAULT NULL,
            discount_code_used      TEXT DEFAULT NULL,
            price_paid              REAL DEFAULT 29.99,
            created_at              TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS discount_codes (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            code            TEXT UNIQUE NOT NULL,
            ambassador_id   INTEGER DEFAULT NULL,
            discount_pct    INTEGER DEFAULT 33,  -- 33% descuento: 29.99 -> 19.99
            max_uses        INTEGER DEFAULT 100,
            used_count      INTEGER DEFAULT 0,
            active          INTEGER DEFAULT 1,
            created_at      TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (ambassador_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS user_portfolios (
            user_id     INTEGER PRIMARY KEY,
            data_json   TEXT NOT NULL DEFAULT '[]',
            updated_at  TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS user_data (
            user_id     INTEGER NOT NULL,
            data_key    TEXT NOT NULL,
            data_json   TEXT NOT NULL DEFAULT '[]',
            updated_at  TEXT DEFAULT (datetime('now')),
            PRIMARY KEY (user_id, data_key),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
        """)
        for col, defval in [
            ("email_verified",     "INTEGER DEFAULT 0"),
            ("verification_token", "TEXT    DEFAULT NULL"),
            ("refunded_at",        "TEXT    DEFAULT NULL"),
        ]:
            try:
                conn.execute(f"ALTER TABLE users ADD COLUMN {col} {defval}")
            except Exception:
                pass  # columna ya existe


# ── Reembolsos (política: 1 por cuenta de por vida) ─────────────────────────
def mark_user_refunded(user_id: int) -> None:
    """Marca la cuenta como ya reembolsada (se registra a mano, tras hacer
    el reembolso real en Stripe). Una cuenta ya marcada no debería volver a
    recibir otro reembolso según la política publicada."""
    with get_conn() as conn:
        conn.execute(
            "UPDATE users SET refunded_at = datetime('now') WHERE id=?",
            (user_id,),
        )


def unmark_user_refunded(user_id: int) -> None:
    """Deshace una marca de reembolso puesta por error."""
    with get_conn() as conn:
        conn.execute("UPDATE users SET refunded_at = NULL WHERE id=?", (user_id,))


# ── Datos de usuario genéricos (indicadores, alertas, etc.) ─────────────────
# Tabla genérica usuario+clave -> JSON, para no tener que crear una tabla
# nueva cada vez que algo más se tiene que guardar ligado a la cuenta.
def get_user_data_json(user_id: int, data_key: str):
    with get_conn() as conn:
        row = conn.execute(
            "SELECT data_json FROM user_data WHERE user_id=? AND data_key=?",
            (user_id, data_key),
        ).fetchone()
        return row["data_json"] if row else None


def save_user_data_json(user_id: int, data_key: str, data_json: str) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO user_data (user_id, data_key, data_json, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(user_id, data_key) DO UPDATE SET
                data_json = excluded.data_json,
                updated_at = excluded.updated_at
            """,
            (user_id, data_key, data_json),
        )


# ── Portafolios de usuario (Cartera / listas de seguimiento) ────────────────
def get_user_portfolios_json(user_id: int):
    """Devuelve el JSON guardado de listas del usuario, o None si nunca guardó."""
    with get_conn() as conn:
        row = conn.execute(
            "SELECT data_json FROM user_portfolios WHERE user_id=?", (user_id,)
        ).fetchone()
        return row["data_json"] if row else None


def save_user_portfolios_json(user_id: int, data_json: str) -> None:
    """Guarda (crea o sobrescribe) el JSON de listas del usuario."""
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO user_portfolios (user_id, data_json, updated_at)
            VALUES (?, ?, datetime('now'))
            ON CONFLICT(user_id) DO UPDATE SET
                data_json = excluded.data_json,
                updated_at = excluded.updated_at
            """,
            (user_id, data_json),
        )


def hash_password(password: str) -> str:
    from passlib.context import CryptContext
    ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")
    return ctx.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    from passlib.context import CryptContext
    ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")
    return ctx.verify(plain, hashed)


def create_user(email: str, password: str, nombre: str, role: str = "usuario") -> dict:
    hashed = hash_password(password)
    with get_conn() as conn:
        try:
            token = secrets.token_urlsafe(32)
            cur = conn.execute(
                "INSERT INTO users (email, password, nombre, role, verification_token) VALUES (?,?,?,?,?) RETURNING *",
                (email.lower().strip(), hashed, nombre, role, token)
            )
            row = dict(cur.fetchone())
            # Crear fila de suscripción vacía
            conn.execute(
                "INSERT INTO subscriptions (user_id) VALUES (?)",
                (row["id"],)
            )
            return row
        except sqlite3.IntegrityError:
            raise ValueError("Email ya registrado")


def get_user_by_email(email: str) -> dict | None:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE email=? AND active=1",
            (email.lower().strip(),)
        ).fetchone()
        return dict(row) if row else None


def get_user_by_id(user_id: int) -> dict | None:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
        return dict(row) if row else None


def get_subscription(user_id: int) -> dict | None:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM subscriptions WHERE user_id=? ORDER BY id DESC LIMIT 1",
            (user_id,)
        ).fetchone()
        return dict(row) if row else None


def is_subscribed(user_id: int) -> bool:
    """Devuelve True si el usuario tiene suscripción activa o es admin/embajador."""
    user = get_user_by_id(user_id)
    if not user:
        return False
    if user["role"] in ("admin", "embajador"):
        return True
    sub = get_subscription(user_id)
    if not sub or sub["status"] != "active":
        return False
    # Verificar que no haya expirado
    if sub["current_period_end"]:
        from datetime import datetime
        end = datetime.fromisoformat(sub["current_period_end"])
        if end < datetime.utcnow():
            return False
    return True


def validate_discount_code(code: str) -> dict | None:
    """Valida y devuelve info del código. None si no es válido o caducado."""
    from datetime import datetime
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM discount_codes WHERE code=? AND active=1",
            (code.upper().strip(),)
        ).fetchone()
        if not row:
            return None
        d = dict(row)
        # Comprobar usos máximos
        if d["max_uses"] > 0 and d["used_count"] >= d["max_uses"]:
            return None
        # Comprobar fecha de caducidad
        if d.get("expires_at"):
            try:
                exp = datetime.fromisoformat(d["expires_at"])
                if datetime.utcnow() > exp:
                    return None
            except Exception:
                pass
        return d


def use_discount_code(code: str):
    with get_conn() as conn:
        conn.execute(
            "UPDATE discount_codes SET used_count = used_count + 1 WHERE code=?",
            (code.upper().strip(),)
        )


def update_subscription(user_id: int, **kwargs):
    if not kwargs:
        return
    sets = ", ".join(f"{k}=?" for k in kwargs)
    vals = list(kwargs.values()) + [user_id]
    with get_conn() as conn:
        conn.execute(f"UPDATE subscriptions SET {sets} WHERE user_id=?", vals)


def update_user(user_id: int, **kwargs):
    if not kwargs:
        return
    sets = ", ".join(f"{k}=?" for k in kwargs)
    vals = list(kwargs.values()) + [user_id]
    with get_conn() as conn:
        conn.execute(f"UPDATE users SET {sets} WHERE id=?", vals)


def create_discount_code(
    code: str,
    ambassador_id: int | None,
    max_uses: int = 100,
    code_type: str = "descuento",
    discount_pct: int = 33,
    expires_at: str | None = None,
    affiliate_pct: float = 50.0,
) -> dict:
    """
    Tipos de código:
      descuento    — % de descuento sobre precio normal, opcional caducidad
      embajador    — precio 19.99€, split 50/50 con la plataforma
      afiliado     — como embajador pero con affiliate_pct configurable
      acceso_gratis — acceso gratuito hasta expires_at, sin cargo Stripe
    """
    with get_conn() as conn:
        cur = conn.execute(
            """INSERT INTO discount_codes
               (code, ambassador_id, max_uses, type, discount_pct, expires_at, affiliate_pct)
               VALUES (?,?,?,?,?,?,?) RETURNING *""",
            (code.upper().strip(), ambassador_id, max_uses,
             code_type, discount_pct, expires_at, affiliate_pct)
        )
        return dict(cur.fetchone())


def get_ambassador_codes(ambassador_id: int) -> list:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM discount_codes WHERE ambassador_id=? ORDER BY created_at DESC",
            (ambassador_id,)
        ).fetchall()
        return [dict(r) for r in rows]


def list_users(role: str | None = None) -> list:
    with get_conn() as conn:
        if role:
            rows = conn.execute("SELECT * FROM users WHERE role=? ORDER BY id", (role,)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM users ORDER BY id").fetchall()
        return [dict(r) for r in rows]


# Inicializar al importar

def get_user_by_verification_token(token: str) -> dict | None:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE verification_token=? AND active=1",
            (token,)
        ).fetchone()
        return dict(row) if row else None


def verify_email_token(token: str) -> dict | None:
    """Marca email como verificado y borra el token. Devuelve el usuario o None."""
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE verification_token=? AND active=1",
            (token,)
        ).fetchone()
        if not row:
            return None
        conn.execute(
            "UPDATE users SET email_verified=1, verification_token=NULL WHERE id=?",
            (row["id"],)
        )
        updated = conn.execute("SELECT * FROM users WHERE id=?", (row["id"],)).fetchone()
        return dict(updated)


def set_verification_token(user_id: int, token: str):
    with get_conn() as conn:
        conn.execute(
            "UPDATE users SET verification_token=? WHERE id=?",
            (token, user_id)
        )

init_db()

# Crear admin por defecto si no existe
def _ensure_admin():
    with get_conn() as conn:
        exists = conn.execute("SELECT id FROM users WHERE role='admin' LIMIT 1").fetchone()
        if not exists:
            create_user(
                email=os.getenv("ADMIN_EMAIL", "admin@avizorchart.dev"),
                password=os.getenv("ADMIN_PASSWORD", "AvizorAdmin2025!"),
                nombre="Admin",
                role="admin"
            )
        # El admin siempre tiene email verificado (no necesita confirmación)
        try:
            conn.execute(
                "UPDATE users SET email_verified=1, verification_token=NULL WHERE role='admin'"
            )
        except Exception:
            pass

_ensure_admin()
