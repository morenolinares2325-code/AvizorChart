"""
Auth router: registro, login, logout, /me, subida de foto de perfil.
JWT con python-jose. Tokens en cookies httpOnly.
"""
import os, shutil, secrets, logging
from pathlib import Path
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, HTTPException, Depends, Response, Request, UploadFile, File
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel
import jwt as pyjwt
from jwt.exceptions import InvalidTokenError as JWTError

from security import check_rate, client_host

from routers.db_users import (
    create_user, get_user_by_email, get_user_by_id,
    verify_password, get_subscription, is_subscribed, update_user,
    verify_email_token, set_verification_token,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

# ── Configuración JWT ────────────────────────────────────────────────────────
SECRET_KEY = os.getenv("JWT_SECRET")
if not SECRET_KEY:
    logging.getLogger(__name__).critical(
        "[Seguridad] JWT_SECRET no definido en backend/.env: usando una clave "
        "temporal generada al vuelo (las sesiones se invalidarán en cada reinicio). "
        "Define JWT_SECRET en backend/.env con un valor aleatorio largo antes de "
        "pasar a producción."
    )
    SECRET_KEY = secrets.token_hex(32)
ALGORITHM   = "HS256"
TOKEN_HOURS = 24 * 7   # 7 días
# En producción (dominio con HTTPS) define COOKIE_SECURE=true en backend/.env
_COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").strip().lower() == "true"

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "data" / "avatars"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


# ── Modelos ──────────────────────────────────────────────────────────────────
class RegisterBody(BaseModel):
    email: str
    password: str
    nombre: str

class LoginBody(BaseModel):
    email: str
    password: str


# ── JWT helpers ──────────────────────────────────────────────────────────────
def _make_token(user_id: int) -> str:
    exp = datetime.utcnow() + timedelta(hours=TOKEN_HOURS)
    return pyjwt.encode({"sub": str(user_id), "exp": exp}, SECRET_KEY, algorithm=ALGORITHM)


def _decode_token(token: str) -> int:
    try:
        payload = pyjwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return int(payload["sub"])
    except JWTError:
        raise HTTPException(401, "Token inválido o expirado")


def _get_token(request: Request) -> str:
    # 1. Cookie httpOnly
    token = request.cookies.get("avizor_token")
    if token:
        return token
    # 2. Header Authorization: Bearer <token>
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        return auth[7:]
    raise HTTPException(401, "No autenticado")


def get_current_user(request: Request) -> dict:
    token = _get_token(request)
    uid   = _decode_token(token)
    user  = get_user_by_id(uid)
    if not user:
        raise HTTPException(401, "Usuario no encontrado")
    return user


def require_subscribed(request: Request) -> dict:
    user = get_current_user(request)
    if not is_subscribed(user["id"]):
        raise HTTPException(403, "Suscripción requerida")
    return user


def require_admin(request: Request) -> dict:
    user = get_current_user(request)
    if user["role"] != "admin":
        raise HTTPException(403, "Solo administradores")
    return user


def require_ambassador(request: Request) -> dict:
    user = get_current_user(request)
    if user["role"] not in ("admin", "embajador"):
        raise HTTPException(403, "Solo embajadores o admin")
    return user


# ── Endpoints ────────────────────────────────────────────────────────────────
@router.post("/register")
def register(body: RegisterBody):
    if len(body.password) < 8:
        raise HTTPException(400, "La contraseña debe tener al menos 8 caracteres")
    try:
        user = create_user(body.email, body.password, body.nombre)
    except ValueError as e:
        raise HTTPException(400, str(e))
    # Enviar email de verificación (falla silenciosamente si SMTP no configurado)
    try:
        from routers.email_router import send_verification_email
        base_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
        send_verification_email(user["email"], user["nombre"], user["verification_token"], base_url)
    except Exception:
        pass
    return {
        "ok": True,
        "email_sent": True,
        "email": user["email"],
    }


@router.post("/resend-verification")
def resend_verification(body: dict):
    import secrets as sec
    email = body.get("email", "").lower().strip()
    user = get_user_by_email(email)
    if not user:
        # No revelar si el email existe o no
        return {"ok": True}
    if user.get("email_verified"):
        return {"ok": True, "already_verified": True}
    # Generar nuevo token
    new_token = sec.token_urlsafe(32)
    set_verification_token(user["id"], new_token)
    try:
        from routers.email_router import send_verification_email
        base_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
        send_verification_email(user["email"], user["nombre"], new_token, base_url)
    except Exception:
        pass
    return {"ok": True}


@router.get("/verify-email")
def verify_email(token: str, response: Response):
    user = verify_email_token(token)
    if not user:
        raise HTTPException(400, "Enlace de verificación inválido o ya utilizado")
    jwt_token = _make_token(user["id"])
    response.set_cookie(
        "avizor_token", jwt_token,
        httponly=True, samesite="lax", secure=_COOKIE_SECURE,
        max_age=TOKEN_HOURS * 3600
    )
    return {
        "ok": True,
        "user": _safe_user(user),
        "token": jwt_token,
        "subscribed": False,
    }


@router.post("/login")
def login(body: LoginBody, response: Response, request: Request):
    # Protección contra fuerza bruta: límite de intentos por IP y por email.
    # No bloquea cuentas (eso permitiría bloquear a otra persona a propósito
    # fallando su contraseña aposta), solo frena ráfagas de intentos.
    ip = client_host(request)
    email_norm = body.email.lower().strip()
    if not check_rate(f"login_ip|{ip}", 8, 300):
        raise HTTPException(429, "Demasiados intentos de inicio de sesión. Espera unos minutos e inténtalo de nuevo.")
    if not check_rate(f"login_email|{email_norm}", 6, 600):
        raise HTTPException(429, "Demasiados intentos con este email. Espera unos minutos e inténtalo de nuevo.")

    user = get_user_by_email(body.email)
    if not user or not verify_password(body.password, user["password"]):
        raise HTTPException(401, "Email o contraseña incorrectos")
    if not user.get("email_verified"):
        raise HTTPException(403, "EMAIL_NOT_VERIFIED")
    token = _make_token(user["id"])
    response.set_cookie(
        "avizor_token", token,
        httponly=True, samesite="lax", secure=_COOKIE_SECURE,
        max_age=TOKEN_HOURS * 3600
    )
    sub = get_subscription(user["id"])
    return {
        "ok": True,
        "user": _safe_user(user),
        "token": token,
        "subscribed": is_subscribed(user["id"]),
        "subscription": sub,
    }


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie("avizor_token")
    return {"ok": True}


@router.get("/me")
def me(request: Request):
    # Modo desarrollo: auto-login como admin si DEV_AUTOLOGIN=1
    if os.getenv("DEV_AUTOLOGIN", "0") == "1":
        admin = get_user_by_email(os.getenv("ADMIN_EMAIL", "admin@avizorchart.dev"))
        if admin:
            sub = get_subscription(admin["id"])
            return {
                "authenticated": True,
                "user": _safe_user(admin),
                "subscribed": True,
                "subscription": sub,
                "role": "admin",
            }
    try:
        user = get_current_user(request)
    except HTTPException:
        return {"authenticated": False}
    sub = get_subscription(user["id"])
    return {
        "authenticated": True,
        "user": _safe_user(user),
        "subscribed": is_subscribed(user["id"]),
        "subscription": sub,
        "role": user["role"],
    }


@router.post("/upload-avatar")
async def upload_avatar(
    request: Request,
    file: UploadFile = File(...)
):
    user = get_current_user(request)
    # Validar tipo
    if not file.content_type.startswith("image/"):
        raise HTTPException(400, "Solo se permiten imágenes")
    # Guardar con nombre basado en user_id
    ext = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "jpg"
    filename = f"avatar_{user['id']}.{ext}"
    dest = UPLOAD_DIR / filename
    with open(dest, "wb") as f:
        shutil.copyfileobj(file.file, f)
    # Actualizar en BD
    foto_url = f"/api/auth/avatar/{filename}"
    update_user(user["id"], foto_url=foto_url)
    return {"ok": True, "foto_url": foto_url}


@router.get("/avatar/{filename}")
def get_avatar(filename: str):
    from fastapi.responses import FileResponse
    path = UPLOAD_DIR / filename
    if not path.exists():
        raise HTTPException(404, "Avatar no encontrado")
    return FileResponse(str(path))


@router.patch("/perfil")
def update_perfil(request: Request, body: dict):
    user = get_current_user(request)
    allowed = {"nombre"}
    updates = {k: v for k, v in body.items() if k in allowed}
    if updates:
        update_user(user["id"], **updates)
    return {"ok": True}



@router.post("/dev-autologin")
def dev_autologin(response: Response):
    """Solo disponible en modo desarrollo (DEV_AUTOLOGIN=1). Auto-loguea como admin."""
    import os
    if os.getenv("DEV_AUTOLOGIN", "0") != "1":
        raise HTTPException(403, "Solo disponible en modo desarrollo")
    user = get_user_by_email("admin@avizorchart.dev")
    if not user:
        raise HTTPException(404, "No hay usuario admin. Reinicia el backend.")
    token = _make_token(user["id"])
    response.set_cookie(
        "avizor_token", token,
        httponly=True, samesite="lax", secure=_COOKIE_SECURE,
        max_age=TOKEN_HOURS * 3600
    )
    sub = get_subscription(user["id"])
    return {
        "ok": True,
        "user": _safe_user(user),
        "token": token,
        "subscribed": True,
        "subscription": sub,
    }


# ── Helpers ──────────────────────────────────────────────────────────────────
def _safe_user(user: dict) -> dict:
    """Elimina el hash de contraseña antes de enviar al cliente."""
    return {k: v for k, v in user.items() if k != "password"}


class ChangePasswordBody(BaseModel):
    new_password: str
    current_password: str = ""

@router.post("/change-password")
def change_password_endpoint(body: ChangePasswordBody, request: Request):
    import bcrypt
    from routers.db_users import update_user, get_user_by_email as _get_user
    user = get_current_user(request)
    if len(body.new_password) < 8:
        raise HTTPException(400, "Minimo 8 caracteres")
    if body.current_password:
        db_user = _get_user(user["email"])
        try:
            ok = bcrypt.checkpw(body.current_password.encode(), db_user["password"].encode())
        except Exception:
            ok = False
        if not ok:
            raise HTTPException(400, "Contrasena actual incorrecta")
    hashed = bcrypt.hashpw(body.new_password.encode(), bcrypt.gensalt()).decode()
    update_user(user["id"], password=hashed)
    return {"ok": True}


import secrets as _sec
import time as _time

def _ensure_reset_cols():
    from routers.db_users import get_conn
    with get_conn() as conn:
        for col in ["reset_token TEXT", "reset_token_expires INTEGER"]:
            try:
                conn.execute(f"ALTER TABLE users ADD COLUMN {col}")
            except Exception:
                pass

_ensure_reset_cols()


class ForgotPasswordBody(BaseModel):
    email: str

@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordBody):
    from routers.db_users import get_user_by_email, update_user
    db_user = get_user_by_email(body.email)
    if not db_user:
        return {"ok": True}
    token = _sec.token_urlsafe(32)
    expires = int(_time.time()) + 3600
    update_user(db_user["id"], reset_token=token, reset_token_expires=expires)
    try:
        from routers.email_router import send_password_reset_email
        base_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
        send_password_reset_email(db_user["email"], token, base_url)
    except Exception:
        pass
    return {"ok": True}


class ResetPasswordBody(BaseModel):
    token: str
    new_password: str

@router.post("/reset-password")
def reset_password_endpoint(body: ResetPasswordBody):
    import bcrypt
    from routers.db_users import get_conn, update_user
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, reset_token_expires FROM users WHERE reset_token=?",
            (body.token,)
        ).fetchone()
    if not row:
        raise HTTPException(400, "Token invalido o expirado")
    if int(_time.time()) > (row["reset_token_expires"] or 0):
        raise HTTPException(400, "Token invalido o expirado")
    if len(body.new_password) < 8:
        raise HTTPException(400, "Minimo 8 caracteres")
    hashed = bcrypt.hashpw(body.new_password.encode(), bcrypt.gensalt()).decode()
    update_user(row["id"], password=hashed, reset_token=None, reset_token_expires=None)
    return {"ok": True}

# ── Perfil de Trading ──────────────────────────────────────────────────────────

def _ensure_trader_profile_cols():
    from routers.db_users import get_conn
    cols = [
        "risk_pct REAL",
        "rr_min REAL",
        "max_positions INTEGER",
        "trade_sesgo TEXT",
        "max_leverage REAL",
        "max_trades_day INTEGER",
        "daily_profit_target REAL",
        "max_daily_loss REAL",
        "trailing_drawdown REAL",
        "account_type TEXT",
        "funded_rules TEXT",
    ]
    with get_conn() as conn:
        for col in cols:
            try:
                conn.execute(f"ALTER TABLE users ADD COLUMN {col}")
            except Exception:
                pass

_ensure_trader_profile_cols()


@router.get("/trader-profile")
def get_trader_profile(request: Request):
    user = get_current_user(request)
    from routers.db_users import get_conn
    with get_conn() as conn:
        row = conn.execute(
            """SELECT risk_pct, rr_min, max_positions, trade_sesgo, max_leverage,
                      max_trades_day, daily_profit_target, max_daily_loss,
                      trailing_drawdown, account_type, funded_rules
               FROM users WHERE id=?""",
            (user["id"],)
        ).fetchone()
    if not row:
        return {}
    return dict(row)


class TraderProfileBody(BaseModel):
    risk_pct: float | None = None
    rr_min: float | None = None
    max_positions: int | None = None
    trade_sesgo: str | None = None
    max_leverage: float | None = None
    max_trades_day: int | None = None
    daily_profit_target: float | None = None
    max_daily_loss: float | None = None
    trailing_drawdown: float | None = None
    account_type: str | None = None
    funded_rules: str | None = None


@router.put("/trader-profile")
def put_trader_profile(body: TraderProfileBody, request: Request):
    user = get_current_user(request)
    from routers.db_users import update_user
    data = {k: v for k, v in body.model_dump().items() if v is not None}
    if data:
        update_user(user["id"], **data)
    return {"ok": True}
