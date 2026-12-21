"""
backend/routers/email_router.py
Sistema de email para AvizorChart:
  - Emails de señales (igual que Telegram)
  - Emails transaccionales (confirmación de cuenta, reset de contraseña)
  - Gestión de suscriptores de señales
  - Configuración SMTP persistida en data/email_config.json
"""

from fastapi import APIRouter, HTTPException, BackgroundTasks, Depends, Request
from pydantic import BaseModel, EmailStr
from typing import Optional, List
import smtplib, ssl, json, os, logging, threading, secrets, hashlib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from pathlib import Path
from datetime import datetime, timezone, timedelta

# Antes estos endpoints estaban completamente abiertos a internet (cualquiera
# podía cambiar la configuración SMTP o mandar emails usando la cuenta de
# AvizorChart). Ahora los que de verdad pueden enviar/mandar/configurar están
# protegidos y solo el administrador puede usarlos. Suscribirse/desuscribirse
# del boletín de señales se queda público, que es lo esperado.
from routers.auth import require_admin as _require_admin
from security import check_rate, client_host

router = APIRouter(prefix="/api/email", tags=["Email"])
logger = logging.getLogger("avizor.email")
_guard = Depends(_require_admin)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(exist_ok=True)
EMAIL_CFG_FILE = DATA_DIR / "email_config.json"
SUBSCRIBERS_FILE = DATA_DIR / "email_subscribers.json"
PENDING_TOKENS_FILE = DATA_DIR / "email_tokens.json"
_LOCK = threading.RLock()


# ---------------------------------------------------------------------------
# Persistencia helpers
# ---------------------------------------------------------------------------

def _load_cfg() -> dict:
    try:
        return json.loads(EMAIL_CFG_FILE.read_text())
    except Exception:
        return {}


def _save_cfg(d: dict):
    with _LOCK:
        EMAIL_CFG_FILE.write_text(json.dumps(d, indent=2, ensure_ascii=False))


def _load_subs() -> list:
    try:
        return json.loads(SUBSCRIBERS_FILE.read_text())
    except Exception:
        return []


def _save_subs(subs: list):
    with _LOCK:
        SUBSCRIBERS_FILE.write_text(json.dumps(subs, indent=2, ensure_ascii=False))


def _load_tokens() -> dict:
    try:
        return json.loads(PENDING_TOKENS_FILE.read_text())
    except Exception:
        return {}


def _save_tokens(tokens: dict):
    with _LOCK:
        PENDING_TOKENS_FILE.write_text(json.dumps(tokens, indent=2, ensure_ascii=False))


# ---------------------------------------------------------------------------
# Motor SMTP — funciona con Gmail, Outlook, Hostinger, etc.
# ---------------------------------------------------------------------------

def _send_smtp(cfg: dict, to: str | list, subject: str, html: str, text: str = "") -> dict:
    """
    Envía un email usando la configuración SMTP del sistema.
    Soporta TLS (port 587) y SSL (port 465).
    """
    host = cfg.get("host", "")
    port = int(cfg.get("port", 587))
    user = cfg.get("user", "")
    password = cfg.get("password", "")
    from_name = cfg.get("from_name", "AvizorChart")
    from_addr = cfg.get("from_addr", user)

    if not all([host, user, password]):
        raise HTTPException(400, "SMTP no configurado. Configura host, user y password primero.")

    recipients = [to] if isinstance(to, str) else to
    if not recipients:
        raise HTTPException(400, "No hay destinatarios.")

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{from_name} <{from_addr}>"
    msg["To"] = ", ".join(recipients)

    if text:
        msg.attach(MIMEText(text, "plain", "utf-8"))
    msg.attach(MIMEText(html, "html", "utf-8"))

    context = ssl.create_default_context()
    sent = 0
    try:
        if port == 465:
            with smtplib.SMTP_SSL(host, port, context=context, timeout=15) as server:
                server.login(user, password)
                server.sendmail(from_addr, recipients, msg.as_string())
                sent = len(recipients)
        else:
            with smtplib.SMTP(host, port, timeout=15) as server:
                server.ehlo()
                server.starttls(context=context)
                server.ehlo()
                server.login(user, password)
                server.sendmail(from_addr, recipients, msg.as_string())
                sent = len(recipients)
    except smtplib.SMTPAuthenticationError:
        raise HTTPException(400, "Error de autenticación SMTP. Verifica usuario y contraseña (o App Password para Gmail).")
    except smtplib.SMTPConnectError:
        raise HTTPException(400, f"No se puede conectar a {host}:{port}. Verifica host y puerto.")
    except Exception as e:
        raise HTTPException(500, f"Error enviando email: {str(e)}")

    return {"sent": sent, "recipients": recipients}


# ---------------------------------------------------------------------------
# Plantillas HTML
# ---------------------------------------------------------------------------

def _html_signal(action: str, symbol: str, price: float, tp: Optional[float],
                 sl: Optional[float], note: Optional[str]) -> str:
    emoji = "🟢" if action.upper() == "BUY" else "🔴"
    color = "#22c55e" if action.upper() == "BUY" else "#ef4444"
    tp_row = f'<tr><td style="color:#94a3b8;padding:4px 0">Take Profit</td><td style="color:#22c55e;font-weight:bold;text-align:right">{tp:,.4f}</td></tr>' if tp else ""
    sl_row = f'<tr><td style="color:#94a3b8;padding:4px 0">Stop Loss</td><td style="color:#ef4444;font-weight:bold;text-align:right">{sl:,.4f}</td></tr>' if sl else ""
    note_block = f'<p style="color:#94a3b8;font-size:13px;margin-top:16px;padding:12px;background:#1e293b;border-radius:8px;border-left:3px solid #3b82f6">{note}</p>' if note else ""

    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:40px auto">
    <tr><td style="background:#1e293b;border-radius:12px;padding:32px;border:1px solid #334155">

      <!-- Header -->
      <div style="text-align:center;margin-bottom:28px">
        <span style="font-size:12px;color:#64748b;letter-spacing:2px;text-transform:uppercase">AvizorChart · Señal de Trading</span>
      </div>

      <!-- Ticker + acción -->
      <div style="text-align:center;margin-bottom:24px">
        <span style="font-size:36px;font-weight:800;color:#f1f5f9;letter-spacing:-1px">{symbol.upper()}</span>
        <br>
        <span style="display:inline-block;margin-top:8px;padding:6px 20px;background:{color}22;border:1px solid {color};border-radius:20px;color:{color};font-weight:700;font-size:14px;letter-spacing:1px">{emoji} {action.upper()}</span>
      </div>

      <!-- Tabla de precios -->
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px">
        <tr><td style="color:#94a3b8;padding:4px 0">Entrada</td><td style="color:#f1f5f9;font-weight:bold;text-align:right;font-size:18px">{price:,.4f}</td></tr>
        {tp_row}
        {sl_row}
      </table>

      {note_block}

      <!-- Footer -->
      <div style="margin-top:28px;padding-top:20px;border-top:1px solid #334155;text-align:center">
        <a href="https://avizorchart.dev" style="color:#3b82f6;font-size:12px;text-decoration:none">avizorchart.dev</a>
        <span style="color:#334155;margin:0 8px">·</span>
        <a href="{{unsub_url}}" style="color:#475569;font-size:12px;text-decoration:none">Cancelar suscripción</a>
      </div>
    </td></tr>
  </table>
</body></html>"""


def _html_confirm(confirm_url: str, name: str = "") -> str:
    greeting = f"Hola{' ' + name if name else ''},"
    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:40px auto">
    <tr><td style="background:#1e293b;border-radius:12px;padding:32px;border:1px solid #334155">
      <div style="text-align:center;margin-bottom:28px">
        <span style="font-size:28px;font-weight:800;color:#f1f5f9">AvizorChart</span>
        <br><span style="font-size:12px;color:#64748b;letter-spacing:2px;text-transform:uppercase">Confirma tu cuenta</span>
      </div>
      <p style="color:#cbd5e1;font-size:15px;line-height:1.6">{greeting}</p>
      <p style="color:#cbd5e1;font-size:15px;line-height:1.6">
        Haz clic en el botón para confirmar tu dirección de email y activar tu cuenta.
        El enlace expira en <strong style="color:#f1f5f9">24 horas</strong>.
      </p>
      <div style="text-align:center;margin:32px 0">
        <a href="{confirm_url}" style="display:inline-block;padding:14px 32px;background:#3b82f6;color:#fff;font-weight:700;font-size:15px;border-radius:8px;text-decoration:none">Confirmar cuenta</a>
      </div>
      <p style="color:#475569;font-size:12px;text-align:center">Si no creaste esta cuenta, ignora este email.</p>
      <div style="margin-top:24px;padding-top:16px;border-top:1px solid #334155;text-align:center">
        <a href="https://avizorchart.dev" style="color:#3b82f6;font-size:12px;text-decoration:none">avizorchart.dev</a>
      </div>
    </td></tr>
  </table>
</body></html>"""


def _html_reset(reset_url: str) -> str:
    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:40px auto">
    <tr><td style="background:#1e293b;border-radius:12px;padding:32px;border:1px solid #334155">
      <div style="text-align:center;margin-bottom:28px">
        <span style="font-size:28px;font-weight:800;color:#f1f5f9">AvizorChart</span>
        <br><span style="font-size:12px;color:#64748b;letter-spacing:2px;text-transform:uppercase">Restablecer contraseña</span>
      </div>
      <p style="color:#cbd5e1;font-size:15px;line-height:1.6">
        Recibimos una solicitud para restablecer tu contraseña.
        Haz clic en el botón — el enlace expira en <strong style="color:#f1f5f9">1 hora</strong>.
      </p>
      <div style="text-align:center;margin:32px 0">
        <a href="{reset_url}" style="display:inline-block;padding:14px 32px;background:#f97316;color:#fff;font-weight:700;font-size:15px;border-radius:8px;text-decoration:none">Restablecer contraseña</a>
      </div>
      <p style="color:#475569;font-size:12px;text-align:center">Si no solicitaste esto, ignora este email. Tu contraseña no cambiará.</p>
      <div style="margin-top:24px;padding-top:16px;border-top:1px solid #334155;text-align:center">
        <a href="https://avizorchart.dev" style="color:#3b82f6;font-size:12px;text-decoration:none">avizorchart.dev</a>
      </div>
    </td></tr>
  </table>
</body></html>"""



# ---------------------------------------------------------------------------
# Email de bienvenida + confirmación de suscripción
# ---------------------------------------------------------------------------

def _html_welcome(nombre: str, email: str, precio: float, codigo: str | None,
                  periodo_fin: str | None, es_gratis: bool) -> str:
    """Email de bienvenida enviado tras activar la suscripción (pago o código gratis)."""
    plan_badge = (
        '<span style="background:#10b981;color:#fff;border-radius:4px;padding:2px 10px;font-size:12px;font-weight:700">ACCESO GRATIS</span>'
        if es_gratis else
        '<span style="background:#d4af5a;color:#0a0a18;border-radius:4px;padding:2px 10px;font-size:12px;font-weight:700">PRO ACTIVO</span>'
    )
    precio_str = "Gratuito" if es_gratis else f"{precio:.2f} €/mes"
    codigo_row = (
        f'<tr><td style="color:#94a3b8;padding:6px 0;border-bottom:1px solid #1e293b">Código usado</td>'
        f'<td style="color:#d4af5a;font-weight:700;text-align:right;font-family:monospace">{codigo}</td></tr>'
    ) if codigo else ""
    periodo_row = (
        f'<tr><td style="color:#94a3b8;padding:6px 0">Acceso hasta</td>'
        f'<td style="color:#f1f5f9;font-weight:700;text-align:right">{periodo_fin[:10] if periodo_fin else "—"}</td></tr>'
    ) if periodo_fin else ""
    renovacion_row = (
        f'<tr><td style="color:#94a3b8;padding:6px 0">Próxima renovación</td>'
        f'<td style="color:#f1f5f9;font-weight:700;text-align:right">{periodo_fin[:10] if periodo_fin else "—"}</td></tr>'
    ) if not es_gratis and periodo_fin else ""

    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a18;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;margin:40px auto">
    <tr><td style="background:linear-gradient(145deg,#161628,#1a1a30);border-radius:16px;padding:0;border:1px solid rgba(212,175,90,0.25);overflow:hidden">

      <!-- Barra superior -->
      <div style="height:3px;background:linear-gradient(90deg,transparent,#d4af5a 40%,#10b981 70%,transparent)"></div>

      <div style="padding:36px 36px 28px">
        <!-- Logo + título -->
        <div style="text-align:center;margin-bottom:28px">
          <p style="margin:0 0 4px;font-size:26px;font-weight:800;color:#f1f5f9;letter-spacing:-0.5px">AvizorChart</p>
          <p style="margin:0;font-size:11px;color:#64748b;letter-spacing:3px;text-transform:uppercase">Bienvenido a tu cuenta Pro</p>
        </div>

        <!-- Saludo -->
        <p style="color:#cbd5e1;font-size:16px;line-height:1.6;margin:0 0 8px">
          Hola <strong style="color:#f1f5f9">{nombre}</strong>, 👋
        </p>
        <p style="color:#94a3b8;font-size:14px;line-height:1.6;margin:0 0 24px">
          {'Tu acceso gratuito ha sido activado correctamente.' if es_gratis else 'Tu suscripción ha sido procesada con éxito. Ya tienes acceso completo a todas las funcionalidades de AvizorChart.'}
        </p>

        <!-- Resumen de suscripción -->
        <div style="background:#0d1117;border-radius:10px;border:1px solid #1e293b;padding:16px 20px;margin-bottom:28px">
          <div style="margin-bottom:12px;display:flex;align-items:center;justify-content:space-between">
            <span style="color:#94a3b8;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px">Resumen</span>
            {plan_badge}
          </div>
          <table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px">
            <tr><td style="color:#94a3b8;padding:6px 0;border-bottom:1px solid #1e293b">Plan</td>
                <td style="color:#f1f5f9;font-weight:700;text-align:right">Acceso completo Pro</td></tr>
            <tr><td style="color:#94a3b8;padding:6px 0;border-bottom:1px solid #1e293b">Precio</td>
                <td style="color:{'#6ee7b7' if es_gratis else '#d4af5a'};font-weight:700;text-align:right">{precio_str}</td></tr>
            {codigo_row}
            {periodo_row}
            {renovacion_row}
            <tr><td style="color:#94a3b8;padding:6px 0">Email</td>
                <td style="color:#f1f5f9;text-align:right;font-size:12px">{email}</td></tr>
          </table>
        </div>

        <!-- CTA -->
        <div style="text-align:center;margin-bottom:28px">
          <a href="https://avizorchart.dev" style="display:inline-block;padding:14px 36px;background:linear-gradient(135deg,#d4af5a,#f0d070);color:#0a0a18;font-weight:800;font-size:14px;border-radius:10px;text-decoration:none;letter-spacing:0.5px">
            Acceder a AvizorChart →
          </a>
        </div>

        <!-- Funcionalidades -->
        <div style="background:#0d1117;border-radius:10px;border:1px solid #1e293b;padding:16px 20px;margin-bottom:24px">
          <p style="margin:0 0 12px;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:1px;font-weight:600">Tienes acceso a</p>
          <table width="100%" cellpadding="0" cellspacing="0">
            {''.join(f'<tr><td style="color:#94a3b8;font-size:13px;padding:3px 0"><span style="color:#d4af5a">✦</span> {f}</td></tr>' for f in [
              'Buscador de activos en tiempo real',
              'Screener cuantitativo completo',
              'Señales automáticas AvizorBot',
              'Gráficos con miles de indicadores',
              'Alertas de precio a Telegram',
              'App móvil PWA incluida',
            ])}
          </table>
        </div>

        <!-- Nota Stripe (solo si no es gratis) -->
        {'<p style="color:#475569;font-size:12px;line-height:1.5;text-align:center;margin:0 0 20px">Stripe también te habrá enviado un recibo de pago por separado.</p>' if not es_gratis else ''}

        <!-- Footer -->
        <div style="border-top:1px solid #1e293b;padding-top:20px;text-align:center">
          <a href="https://avizorchart.dev" style="color:#d4af5a;font-size:12px;text-decoration:none;font-weight:600">avizorchart.dev</a>
          <span style="color:#1e293b;margin:0 8px">·</span>
          <a href="mailto:info@avizorchart.dev" style="color:#475569;font-size:12px;text-decoration:none">Soporte</a>
        </div>
      </div>

      <!-- Barra inferior -->
      <div style="height:2px;background:linear-gradient(90deg,transparent,#10b981 40%,#d4af5a 70%,transparent)"></div>
    </td></tr>
  </table>
</body></html>"""


def send_welcome_email(user_email: str, nombre: str, precio: float,
                       codigo: str | None, periodo_fin: str | None,
                       es_gratis: bool = False):
    """Envía el email de bienvenida en background (no bloquea). Falla silenciosamente."""
    import threading
    from routers.email_router import _load_cfg, _send_smtp
    def _run():
        try:
            cfg = _load_cfg()
            if not cfg.get("host"):
                return  # SMTP no configurado, omitir
            asunto = "🎁 Acceso gratuito activado — AvizorChart" if es_gratis else "✅ Suscripción activada — AvizorChart"
            html = _html_welcome(nombre, user_email, precio, codigo, periodo_fin, es_gratis)
            _send_smtp(cfg, user_email, asunto, html)
        except Exception as e:
            import logging
            logging.getLogger("avizor.email").warning(f"Welcome email failed: {e}")
    threading.Thread(target=_run, daemon=True).start()


# ---------------------------------------------------------------------------
# Endpoints: Configuración SMTP
# ---------------------------------------------------------------------------

class SmtpConfig(BaseModel):
    host: str              # smtp.gmail.com | smtp.hostinger.com | smtp.office365.com
    port: int = 587
    user: str
    password: str
    from_name: str = "AvizorChart"
    from_addr: Optional[str] = None  # si None usa user


class SmtpConfigPartial(BaseModel):
    host: Optional[str] = None
    port: Optional[int] = None
    user: Optional[str] = None
    password: Optional[str] = None
    from_name: Optional[str] = None
    from_addr: Optional[str] = None



def _html_verification(nombre: str, verify_url: str) -> str:
    """Email HTML para verificar dirección de correo."""
    return f"""<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Verifica tu email — AvizorChart</title></head>
<body style="margin:0;padding:0;background:#1a1a2e;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a2e;padding:40px 20px;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:linear-gradient(145deg,#2a2a4a,#1e1e38);border-radius:16px;border:1px solid rgba(212,175,90,0.3);overflow:hidden;">
      <!-- Franja dorada superior -->
      <tr><td style="height:3px;background:linear-gradient(90deg,transparent,#d4af5a,transparent);"></td></tr>
      <!-- Cabecera -->
      <tr><td style="padding:36px 40px 24px;text-align:center;">
        <div style="font-size:28px;font-weight:900;letter-spacing:-0.5px;background:linear-gradient(135deg,#c8972a,#e8b84b,#f5cc6a);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">AvizorChart.dev</div>
        <div style="color:#9090b8;font-size:13px;margin-top:4px;">Terminal cuantitativo de trading</div>
      </td></tr>
      <!-- Contenido -->
      <tr><td style="padding:0 40px 36px;">
        <h1 style="color:#e8e8ff;font-size:22px;font-weight:700;margin:0 0 12px;">Hola, {nombre} 👋</h1>
        <p style="color:#b0b0d8;font-size:15px;line-height:1.6;margin:0 0 24px;">
          Gracias por registrarte en <strong style="color:#d4af5a;">AvizorChart</strong>. Para activar tu cuenta y acceder a la suscripción, confirma tu dirección de email haciendo clic en el botón:
        </p>
        <!-- Botón principal -->
        <table cellpadding="0" cellspacing="0" style="margin:0 auto 28px;">
          <tr><td style="border-radius:12px;background:linear-gradient(135deg,#c8972a,#e8b84b,#f5cc6a,#d4a030);padding:1px;">
            <a href="{verify_url}" style="display:block;padding:14px 36px;border-radius:11px;background:linear-gradient(135deg,#c8972a,#e8b84b,#f5cc6a,#d4a030);color:#1a0e00;font-weight:800;font-size:15px;text-decoration:none;letter-spacing:0.03em;">
              ✅ Verificar mi email
            </a>
          </td></tr>
        </table>
        <p style="color:#7070a0;font-size:13px;line-height:1.5;margin:0 0 8px;">
          Si no puedes hacer clic en el botón, copia y pega este enlace en tu navegador:
        </p>
        <p style="color:#9090b8;font-size:12px;word-break:break-all;background:rgba(255,255,255,0.05);padding:10px 14px;border-radius:8px;margin:0 0 24px;">
          {verify_url}
        </p>
        <div style="border-top:1px solid rgba(110,110,168,0.2);padding-top:20px;">
          <p style="color:#6060a0;font-size:12px;line-height:1.5;margin:0;">
            Este enlace es válido durante <strong>24 horas</strong>. Si no te registraste en AvizorChart, puedes ignorar este mensaje.
          </p>
        </div>
      </td></tr>
      <!-- Pie -->
      <tr><td style="padding:20px 40px;background:rgba(0,0,0,0.3);text-align:center;">
        <p style="color:#4a4a7a;font-size:11px;margin:0;">© 2025 AvizorChart.dev · Terminal cuantitativo de trading</p>
      </td></tr>
      <!-- Franja esmeralda inferior -->
      <tr><td style="height:2px;background:linear-gradient(90deg,transparent,rgba(16,185,129,0.5),transparent);"></td></tr>
    </table>
  </td></tr>
</table>
</body></html>"""


def send_verification_email(user_email: str, nombre: str, verification_token: str, base_url: str = "http://localhost:3000"):
    """Envía email de verificación. Falla silenciosamente si SMTP no está configurado."""
    import threading
    def _run():
        try:
            cfg = _load_cfg()
            if not cfg.get("host"):
                return
            verify_url = f"{base_url}/verificar-email?token={verification_token}"
            asunto = "✅ Verifica tu email — AvizorChart"
            html = _html_verification(nombre, verify_url)
            _send_smtp(cfg, user_email, asunto, html)
        except Exception as e:
            logging.getLogger("avizor.email").warning(f"Verification email failed: {e}")
    threading.Thread(target=_run, daemon=True).start()


def send_password_reset_email(user_email: str, reset_token: str, base_url: str = "http://localhost:3000"):
    """
    Envía el email de 'restablecer contraseña'. Llamada interna desde
    routers/auth.py (forgot-password) — no es un endpoint HTTP, para no
    repetir el agujero de seguridad de poder mandar este email a cualquiera
    con cualquier enlace. Falla silenciosamente si SMTP no está configurado
    (igual que send_verification_email).
    """
    import threading
    def _run():
        try:
            cfg = _load_cfg()
            if not cfg.get("host"):
                return
            reset_url = f"{base_url}/reset-password?token={reset_token}"
            asunto = "Restablecer contraseña — AvizorChart"
            html = _html_reset(reset_url)
            _send_smtp(cfg, user_email, asunto, html)
        except Exception as e:
            logging.getLogger("avizor.email").warning(f"Password reset email failed: {e}")
    threading.Thread(target=_run, daemon=True).start()


@router.get("/status")
async def get_email_status():
    """
    Versión pública y mínima de /config: solo dice si el email está activo
    y cuántos suscriptores hay, sin revelar host/usuario. Para el indicador
    'SMTP activo' que ve cualquier usuario en su panel.
    """
    cfg = _load_cfg()
    return {
        "configured": bool(cfg.get("host") and cfg.get("user") and cfg.get("password")),
        "subscribers_count": len(_load_subs()),
    }


@router.get("/config", dependencies=[_guard])
async def get_email_config():
    cfg = _load_cfg()
    pwd = cfg.get("password", "")
    return {
        "host": cfg.get("host", ""),
        "port": cfg.get("port", 587),
        "user": cfg.get("user", ""),
        "password": "●●●●●●●●" if pwd else "",
        "from_name": cfg.get("from_name", "AvizorChart"),
        "from_addr": cfg.get("from_addr", cfg.get("user", "")),
        "configured": bool(cfg.get("host") and cfg.get("user") and cfg.get("password")),
        "subscribers_count": len(_load_subs()),
    }


@router.post("/config", dependencies=[_guard])
async def save_email_config(b: SmtpConfig):
    d = b.model_dump()
    if not d.get("from_addr"):
        d["from_addr"] = d["user"]
    _save_cfg(d)
    return {"ok": True}


# ---------------------------------------------------------------------------
# Test de conexión SMTP
# ---------------------------------------------------------------------------

class TestEmailBody(BaseModel):
    to: str


@router.post("/test", dependencies=[_guard])
async def test_email(b: TestEmailBody):
    cfg = _load_cfg()
    html = """<!DOCTYPE html><html><body style="background:#0f172a;font-family:sans-serif;padding:32px">
    <div style="max-width:480px;margin:auto;background:#1e293b;border-radius:12px;padding:32px;border:1px solid #334155;color:#f1f5f9">
      <h2 style="color:#22c55e;margin:0 0 12px">✅ Email configurado correctamente</h2>
      <p style="color:#94a3b8">Este es un email de prueba de <strong style="color:#f1f5f9">AvizorChart</strong>.<br>
      El sistema SMTP está funcionando y listo para enviar señales.</p>
      <p style="color:#475569;font-size:12px;margin-top:24px">avizorchart.dev</p>
    </div></body></html>"""
    result = _send_smtp(cfg, b.to, "✅ AvizorChart — Email de prueba", html)
    return {"ok": True, **result}


# ---------------------------------------------------------------------------
# Endpoints: Suscriptores de señales
# ---------------------------------------------------------------------------

class SubscribeBody(BaseModel):
    email: str
    name: Optional[str] = ""


@router.get("/subscribers", dependencies=[_guard])
async def list_subscribers():
    subs = _load_subs()
    # Ocultar email completo por privacidad en la respuesta
    masked = []
    for s in subs:
        e = s.get("email", "")
        parts = e.split("@")
        if len(parts) == 2:
            user_part = parts[0][:2] + "●" * max(1, len(parts[0]) - 2)
            masked.append({**s, "email": f"{user_part}@{parts[1]}"})
        else:
            masked.append(s)
    return {"subscribers": masked, "total": len(subs)}


@router.post("/subscribers")
async def add_subscriber(b: SubscribeBody, request: Request):
    if not check_rate(f"email_sub|{client_host(request)}", 5, 600):
        raise HTTPException(429, "Demasiadas solicitudes. Inténtalo de nuevo en unos minutos.")
    email = b.email.strip().lower()
    if "@" not in email or "." not in email:
        raise HTTPException(400, "Email inválido.")
    with _LOCK:
        subs = _load_subs()
        if any(s.get("email") == email for s in subs):
            return {"ok": True, "already_subscribed": True, "total": len(subs)}
        subs.append({
            "email": email,
            "name": (b.name or "").strip(),
            "subscribed_at": datetime.now(timezone.utc).isoformat(),
            "active": True
        })
        _save_subs(subs)
    return {"ok": True, "already_subscribed": False, "total": len(subs)}


@router.delete("/subscribers/{email}", dependencies=[_guard])
async def remove_subscriber(email: str):
    email = email.strip().lower()
    with _LOCK:
        subs = _load_subs()
        subs = [s for s in subs if s.get("email") != email]
        _save_subs(subs)
    return {"ok": True}


# ---------------------------------------------------------------------------
# Envío de señal por email (igual que /api/telegram/signal)
# ---------------------------------------------------------------------------

class SignalEmailBody(BaseModel):
    action: str            # BUY | SELL
    symbol: str
    price: float
    tp: Optional[float] = None
    sl: Optional[float] = None
    note: Optional[str] = None
    to: Optional[List[str]] = None  # None = todos los suscriptores


@router.post("/signal", dependencies=[_guard])
async def send_signal_email(b: SignalEmailBody, background_tasks: BackgroundTasks):
    cfg = _load_cfg()
    subs = _load_subs()

    # Destinatarios: lista explícita o todos los activos
    if b.to:
        recipients = b.to
    else:
        recipients = [s["email"] for s in subs if s.get("active", True)]

    if not recipients:
        return {"ok": False, "reason": "No hay suscriptores de email.", "sent": 0}

    action = b.action.upper()
    emoji = "🟢" if action == "BUY" else "🔴"
    subject = f"{emoji} {action} {b.symbol.upper()} @ {b.price:,.4f} — AvizorChart"
    html = _html_signal(action, b.symbol, b.price, b.tp, b.sl, b.note)

    # Envío en background para no bloquear la respuesta
    def _send_all():
        try:
            # Envío individual para que el unsub link sea personalizable en el futuro
            # Por ahora se hace en un solo batch
            _send_smtp(cfg, recipients, subject, html)
            logger.info(f"Señal email enviada a {len(recipients)} suscriptores: {b.symbol} {action}")
        except Exception as e:
            logger.error(f"Error enviando señal email: {e}")

    background_tasks.add_task(_send_all)
    return {"ok": True, "queued": True, "recipients": len(recipients)}


# ---------------------------------------------------------------------------
# Emails transaccionales (para cuando se implemente auth completo)
# ---------------------------------------------------------------------------

class ConfirmEmailBody(BaseModel):
    to: str
    name: Optional[str] = ""
    confirm_url: str


class ResetEmailBody(BaseModel):
    to: str
    reset_url: str


@router.post("/transactional/confirm", dependencies=[_guard])
async def send_confirm_email(b: ConfirmEmailBody):
    """
    Envía email de confirmación de cuenta.
    confirm_url debe ser el enlace completo con token, e.g.:
    https://avizorchart.dev/confirmar?token=abc123
    """
    cfg = _load_cfg()
    subject = "Confirma tu cuenta en AvizorChart"
    html = _html_confirm(b.confirm_url, b.name)
    result = _send_smtp(cfg, b.to, subject, html)
    return {"ok": True, **result}


@router.post("/transactional/reset", dependencies=[_guard])
async def send_reset_email(b: ResetEmailBody):
    """
    Envía email de restablecimiento de contraseña.
    reset_url debe ser el enlace completo con token, e.g.:
    https://avizorchart.dev/reset?token=abc123
    """
    cfg = _load_cfg()
    subject = "Restablecer contraseña — AvizorChart"
    html = _html_reset(b.reset_url)
    result = _send_smtp(cfg, b.to, subject, html)
    return {"ok": True, **result}


# ---------------------------------------------------------------------------
# Generación de tokens (helper para usar cuando se implemente auth)
# ---------------------------------------------------------------------------

class GenerateTokenBody(BaseModel):
    email: str
    type: str           # "confirm" | "reset"
    expires_minutes: int = 60


@router.post("/tokens/generate", dependencies=[_guard])
async def generate_token(b: GenerateTokenBody):
    """
    Genera un token seguro y lo guarda con expiración.
    Devuelve el token para que el caller construya la URL.
    """
    token = secrets.token_urlsafe(32)
    tokens = _load_tokens()
    # Limpiar tokens expirados
    now = datetime.now(timezone.utc)
    tokens = {
        k: v for k, v in tokens.items()
        if datetime.fromisoformat(v["expires_at"]) > now
    }
    tokens[token] = {
        "email": b.email.lower().strip(),
        "type": b.type,
        "expires_at": (now + timedelta(minutes=b.expires_minutes)).isoformat(),
        "created_at": now.isoformat(),
        "used": False
    }
    _save_tokens(tokens)
    return {"token": token, "expires_minutes": b.expires_minutes}


@router.post("/tokens/verify", dependencies=[_guard])
async def verify_token(token: str, expected_type: Optional[str] = None):
    """
    Verifica y consume un token. Solo se puede usar una vez.
    """
    tokens = _load_tokens()
    entry = tokens.get(token)
    if not entry:
        raise HTTPException(400, "Token inválido o expirado.")
    now = datetime.now(timezone.utc)
    if datetime.fromisoformat(entry["expires_at"]) < now:
        raise HTTPException(400, "Token expirado.")
    if entry.get("used"):
        raise HTTPException(400, "Token ya utilizado.")
    if expected_type and entry.get("type") != expected_type:
        raise HTTPException(400, "Tipo de token incorrecto.")
    # Marcar como usado
    entry["used"] = True
    entry["used_at"] = now.isoformat()
    tokens[token] = entry
    _save_tokens(tokens)
    return {"ok": True, "email": entry["email"], "type": entry["type"]}
