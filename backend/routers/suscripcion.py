"""
Suscripción con Stripe.
Precio normal: 29.99€/mes
Con código descuento: 19.99€/mes

Variables de entorno necesarias (.env):
  STRIPE_SECRET_KEY=sk_live_...   (o sk_test_... para pruebas)
  STRIPE_WEBHOOK_SECRET=whsec_...
  STRIPE_PRICE_ID_NORMAL=price_...     (crea en Stripe Dashboard: 29.99€/mes)
  STRIPE_PRICE_ID_DISCOUNT=price_...  (crea en Stripe Dashboard: 19.99€/mes)
  FRONTEND_URL=https://avizorchart.dev  (o http://localhost:3000 en dev)
"""
import os, json
from datetime import datetime
from fastapi import APIRouter, HTTPException, Request, Depends
from pydantic import BaseModel
from typing import Optional

from routers.db_users import (
    validate_discount_code, use_discount_code,
    update_subscription, get_subscription, get_user_by_id,
    update_user, create_discount_code, get_ambassador_codes,
    list_users, get_conn
)
from routers.auth import get_current_user, require_admin, require_ambassador
from routers.email_router import send_welcome_email, _html_welcome

router = APIRouter(prefix="/api/suscripcion", tags=["suscripcion"])

STRIPE_SECRET_KEY       = os.getenv("STRIPE_SECRET_KEY", "")
STRIPE_WEBHOOK_SECRET   = os.getenv("STRIPE_WEBHOOK_SECRET", "")
STRIPE_PRICE_NORMAL     = os.getenv("STRIPE_PRICE_ID_NORMAL", "")
STRIPE_PRICE_DISCOUNT   = os.getenv("STRIPE_PRICE_ID_DISCOUNT", "")
FRONTEND_URL            = os.getenv("FRONTEND_URL", "http://localhost:3000")

PRICE_NORMAL   = 29.99
PRICE_DISCOUNT = 19.99


def _stripe():
    if not STRIPE_SECRET_KEY:
        raise HTTPException(503, "Stripe no configurado. Añade STRIPE_SECRET_KEY al .env")
    import stripe
    stripe.api_key = STRIPE_SECRET_KEY
    return stripe


# ── Modelos ──────────────────────────────────────────────────────────────────
class CheckoutBody(BaseModel):
    discount_code: Optional[str] = None

class CodeBody(BaseModel):
    code: str
    max_uses: int = 100
    code_type: str = "descuento"   # descuento | embajador | afiliado | acceso_gratis
    discount_pct: int = 33          # % descuento (descuento y afiliado)
    expires_at: Optional[str] = None  # ISO date "2025-12-31" (descuento y acceso_gratis)
    affiliate_pct: float = 50.0     # % al embajador/afiliado


# ── Endpoints públicos ────────────────────────────────────────────────────────
@router.post("/validate-code")
def validate_code(body: CodeBody):
    """Valida un código de descuento sin usarlo."""
    code_info = validate_discount_code(body.code)
    if not code_info:
        raise HTTPException(400, "Código inválido o expirado")
    code_type = code_info.get("code_type", "descuento")
    return {
        "valid": True,
        "code_type": code_type,
        "precio_original": PRICE_NORMAL,
        "precio_con_descuento": PRICE_DISCOUNT if code_type != "acceso_gratis" else 0,
        "descuento_pct": code_info.get("discount_pct", 0),
        "expires_at": code_info.get("expires_at"),
    }


@router.get("/planes")
def get_planes():
    return {
        "normal": {
            "precio": PRICE_NORMAL,
            "moneda": "EUR",
            "descripcion": "Acceso completo AvizorChart",
            "periodo": "mes",
        },
        "descuento": {
            "precio": PRICE_DISCOUNT,
            "moneda": "EUR",
            "descripcion": "Acceso completo AvizorChart (con código)",
            "periodo": "mes",
        }
    }


# ── Checkout Stripe ───────────────────────────────────────────────────────────
@router.post("/checkout")
def create_checkout(body: CheckoutBody, request: Request):
    user = get_current_user(request)
    stripe = _stripe()

    # Validar código de descuento
    use_discount = False
    code_info    = None
    if body.discount_code:
        code_info = validate_discount_code(body.discount_code)
        if not code_info:
            raise HTTPException(400, "Código de descuento inválido o agotado")
        # Seguridad: el embajador no puede usar su propio código de afiliado/referido
        if code_info.get("code_type") in ("afiliado", "embajador") and code_info.get("ambassador_id") == user["id"]:
            raise HTTPException(400, "No puedes usar tu propio código de referido")
        use_discount = True

    price_id = STRIPE_PRICE_DISCOUNT if use_discount else STRIPE_PRICE_NORMAL
    if not price_id:
        # Modo desarrollo sin Stripe configurado — simular
        raise HTTPException(503,
            "Stripe no configurado. Crea los productos en Stripe Dashboard y añade "
            "STRIPE_PRICE_ID_NORMAL y STRIPE_PRICE_ID_DISCOUNT al .env"
        )

    # Crear o recuperar customer de Stripe
    sub_row = get_subscription(user["id"])
    customer_id = sub_row.get("stripe_customer_id") if sub_row else None

    if not customer_id:
        customer = stripe.Customer.create(
            email=user["email"],
            name=user["nombre"],
            metadata={"avizor_user_id": str(user["id"])}
        )
        customer_id = customer.id
        update_subscription(user["id"], stripe_customer_id=customer_id)

    # Crear sesión de checkout
    session = stripe.checkout.Session.create(
        customer=customer_id,
        mode="subscription",
        line_items=[{"price": price_id, "quantity": 1}],
        success_url=f"{FRONTEND_URL}/suscripcion/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{FRONTEND_URL}/suscripcion",
        metadata={
            "avizor_user_id": str(user["id"]),
            "discount_code": body.discount_code or "",
        },
        subscription_data={
            "metadata": {"avizor_user_id": str(user["id"])}
        }
    )

    return {"checkout_url": session.url, "session_id": session.id}


@router.get("/success")
def checkout_success(session_id: str, request: Request):
    """Verificar sesión completada (llamada desde el frontend tras redireccion)."""
    user   = get_current_user(request)
    stripe = _stripe()

    try:
        session = stripe.checkout.Session.retrieve(session_id, expand=["subscription"])
    except Exception as e:
        raise HTTPException(502, f"Error al contactar Stripe: {e}")

    # Acceder como atributos (StripeObject, no dict)
    payment_status = session.payment_status
    print(f"[SUCCESS] session_id={session_id} payment_status={payment_status}")

    valid_statuses = {"paid", "no_payment_required"}
    if payment_status not in valid_statuses:
        sub_obj = session.subscription
        sub_status = sub_obj.status if sub_obj else None
        if sub_status not in {"active", "trialing"}:
            raise HTTPException(400, f"Pago no completado (payment_status={payment_status}, sub_status={sub_status})")

    sub = session.subscription
    if not sub:
        raise HTTPException(400, "No se encontró suscripción en la sesión de Stripe")

    # Metadatos como atributos
    metadata = session.metadata or {}
    # metadata en StripeObject se accede como dict solo para metadata
    try:
        code = metadata["discount_code"] if hasattr(metadata, "__getitem__") else getattr(metadata, "discount_code", "") or ""
    except (KeyError, AttributeError):
        code = ""

    if code:
        use_discount_code(code)

    try:
        period_end = datetime.utcfromtimestamp(sub.current_period_end).isoformat()
    except Exception:
        period_end = None

    price_paid = PRICE_DISCOUNT if code else PRICE_NORMAL
    update_subscription(
        user["id"],
        stripe_subscription_id=sub.id,
        status="active",
        current_period_end=period_end,
        discount_code_used=code or None,
        price_paid=price_paid,
    )
    # Enviar email de bienvenida + confirmación de pago
    send_welcome_email(
        user_email=user["email"],
        nombre=user.get("nombre") or user["email"].split("@")[0],
        precio=price_paid,
        codigo=code or None,
        periodo_fin=period_end,
        es_gratis=False,
    )
    return {"ok": True, "message": "Suscripción activada"}


@router.post("/cancel")
def cancel_subscription(request: Request):
    user   = get_current_user(request)
    stripe = _stripe()
    sub_row = get_subscription(user["id"])
    if not sub_row or not sub_row.get("stripe_subscription_id"):
        raise HTTPException(400, "No tienes suscripción activa")
    stripe.Subscription.modify(
        sub_row["stripe_subscription_id"],
        cancel_at_period_end=True
    )
    update_subscription(user["id"], status="canceled")
    return {"ok": True, "message": "Suscripción cancelada al final del periodo"}


@router.get("/estado")
def subscription_status(request: Request):
    user = get_current_user(request)
    sub  = get_subscription(user["id"])
    from routers.db_users import is_subscribed
    return {
        "subscribed": is_subscribed(user["id"]),
        "role": user["role"],
        "subscription": sub,
    }


# ── Webhook Stripe ────────────────────────────────────────────────────────────
@router.post("/webhook")
async def stripe_webhook(request: Request):
    """Recibe eventos de Stripe y actualiza la BD."""
    payload = await request.body()
    sig     = request.headers.get("stripe-signature", "")

    if not STRIPE_WEBHOOK_SECRET:
        raise HTTPException(503, "Webhook secret no configurado")

    import stripe as _stripe_mod
    _stripe_mod.api_key = STRIPE_SECRET_KEY
    try:
        event = _stripe_mod.Webhook.construct_event(payload, sig, STRIPE_WEBHOOK_SECRET)
    except Exception as e:
        raise HTTPException(400, str(e))

    etype = event["type"]
    obj   = event["data"]["object"]

    if etype == "customer.subscription.updated":
        _handle_sub_updated(obj)
    elif etype == "customer.subscription.deleted":
        _handle_sub_deleted(obj)
    elif etype == "invoice.payment_failed":
        _handle_payment_failed(obj)

    return {"received": True}


def _handle_sub_updated(sub):
    user_id = int(sub["metadata"].get("avizor_user_id", 0))
    if not user_id:
        return
    update_subscription(
        user_id,
        status=sub["status"],
        current_period_end=datetime.utcfromtimestamp(sub["current_period_end"]).isoformat(),
    )


def _handle_sub_deleted(sub):
    user_id = int(sub["metadata"].get("avizor_user_id", 0))
    if user_id:
        update_subscription(user_id, status="canceled")


def _handle_payment_failed(invoice):
    customer_id = invoice.get("customer")
    if not customer_id:
        return
    with get_conn() as conn:
        row = conn.execute(
            "SELECT user_id FROM subscriptions WHERE stripe_customer_id=?",
            (customer_id,)
        ).fetchone()
        if row:
            update_subscription(row["user_id"], status="inactive")


# ── Gestión de códigos (admin + embajadores) ──────────────────────────────────
@router.post("/codes")
def create_code(body: CodeBody, request: Request):
    user = require_ambassador(request)
    try:
        code = create_discount_code(
            code=body.code,
            ambassador_id=user["id"],
            max_uses=body.max_uses,
            code_type=body.code_type,
            discount_pct=body.discount_pct,
            expires_at=body.expires_at,
            affiliate_pct=body.affiliate_pct,
        )
        return {"ok": True, "code": code}
    except Exception as e:
        raise HTTPException(400, str(e))


@router.get("/codes/mis-codigos")
def my_codes(request: Request):
    user = require_ambassador(request)
    return {"codes": get_ambassador_codes(user["id"])}


@router.get("/codes/all")
def all_codes(request: Request):
    require_admin(request)
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT dc.*, u.nombre as ambassador_nombre, u.email as ambassador_email "
            "FROM discount_codes dc "
            "LEFT JOIN users u ON u.id = dc.ambassador_id "
            "ORDER BY dc.created_at DESC"
        ).fetchall()
        return {"codes": [dict(r) for r in rows]}


# ── Admin: gestión de usuarios ────────────────────────────────────────────────
@router.get("/admin/usuarios")
def admin_list_users(request: Request):
    require_admin(request)
    users = list_users()
    result = []
    for u in users:
        sub = get_subscription(u["id"])
        result.append({
            **{k: v for k, v in u.items() if k != "password"},
            "subscription": sub
        })
    return {"users": result}


@router.patch("/admin/usuarios/{user_id}/rol")
def admin_set_role(user_id: int, request: Request, body: dict):
    require_admin(request)
    new_role = body.get("role")
    if new_role not in ("admin", "embajador", "usuario"):
        raise HTTPException(400, "Rol inválido")
    update_user(user_id, role=new_role)
    return {"ok": True}


@router.patch("/admin/usuarios/{user_id}/suscripcion")
def admin_set_subscription(user_id: int, request: Request, body: dict):
    """El admin puede activar/desactivar manualmente una suscripción."""
    require_admin(request)
    status = body.get("status", "active")
    update_subscription(user_id, status=status)
    return {"ok": True}


# ── Dashboard de Embajador ────────────────────────────────────────────────────
@router.get("/ambassador/stats")
def ambassador_stats(request: Request):
    """
    Devuelve estadísticas para el embajador autenticado:
    - sus códigos con used_count
    - lista de referidos (anonimizados) con sus subscripciones activas
    - ganancias mensuales estimadas (50% × 19.99€ × referidos activos)
    - ganancias acumuladas totales
    """
    user = require_ambassador(request)
    amb_id = user["id"]

    with get_conn() as conn:
        # 1. Códigos del embajador
        codes = conn.execute(
            "SELECT id, code, used_count, max_uses, active, created_at "
            "FROM discount_codes WHERE ambassador_id=? ORDER BY created_at DESC",
            (amb_id,)
        ).fetchall()

        if not codes:
            return {
                "codes": [],
                "referrals": [],
                "monthly_earnings": 0.0,
                "total_earnings": 0.0,
                "active_referrals": 0,
            }

        code_names = [row["code"] for row in codes]
        # 2. Subscripciones que usaron alguno de sus códigos
        placeholders = ",".join("?" * len(code_names))
        subs = conn.execute(
            f"""
            SELECT
                s.user_id,
                s.discount_code_used,
                s.status,
                s.price_paid,
                s.created_at,
                s.current_period_end,
                u.nombre,
                u.email
            FROM subscriptions s
            JOIN users u ON u.id = s.user_id
            WHERE s.discount_code_used IN ({placeholders})
            ORDER BY s.created_at DESC
            """,
            code_names
        ).fetchall()

    # 3. Calcular ganancias
    AMBASSADOR_CUT = 0.50          # 50%
    PRICE_PER_REFERRAL = 19.99     # € al mes

    active_statuses = {"active", "trialing"}
    active_referrals = [s for s in subs if s["status"] in active_statuses]
    inactive_referrals = [s for s in subs if s["status"] not in active_statuses]

    monthly_earnings = round(len(active_referrals) * PRICE_PER_REFERRAL * AMBASSADOR_CUT, 2)
    # Ganancias acumuladas: todas las cuotas pagadas × 50%
    total_earnings = round(sum(
        (s["price_paid"] or PRICE_PER_REFERRAL) * AMBASSADOR_CUT
        for s in subs
        if s["status"] in {"active", "trialing", "canceled", "inactive"}
    ), 2)

    def anonymize(nombre: str, email: str) -> dict:
        """Devuelve nombre parcial y email parcial para privacidad."""
        parts = (nombre or "").strip().split()
        anon_name = parts[0] if parts else "Usuario"
        # email: mostrar primeras 2 letras + *** + dominio
        at = email.find("@") if email else -1
        if at > 2:
            anon_email = email[:2] + "***" + email[at:]
        elif at >= 0:
            anon_email = "***" + email[at:]
        else:
            anon_email = "***"
        return {"nombre": anon_name, "email": anon_email}

    referrals_out = []
    for s in subs:
        referrals_out.append({
            **anonymize(s["nombre"], s["email"]),
            "code": s["discount_code_used"],
            "status": s["status"],
            "joined": s["created_at"][:10] if s["created_at"] else None,
            "period_end": s["current_period_end"][:10] if s["current_period_end"] else None,
        })

    return {
        "codes": [dict(c) for c in codes],
        "referrals": referrals_out,
        "active_referrals": len(active_referrals),
        "monthly_earnings": monthly_earnings,
        "total_earnings": total_earnings,
    }


@router.post("/ambassador/create-code")
def ambassador_create_code(body: CodeBody, request: Request):
    """
    Embajador / admin crea un código de cualquier tipo.
    Tipos disponibles: descuento | embajador | afiliado | acceso_gratis
    """
    user = require_ambassador(request)
    allowed = {"descuento", "embajador", "afiliado", "acceso_gratis"}
    if body.code_type not in allowed:
        raise HTTPException(400, f"Tipo de código inválido. Usa: {', '.join(allowed)}")
    # acceso_gratis requiere fecha de caducidad
    if body.code_type == "acceso_gratis" and not body.expires_at:
        raise HTTPException(400, "El código de acceso gratis requiere fecha de caducidad (expires_at)")
    try:
        code = create_discount_code(
            code=body.code,
            ambassador_id=user["id"],
            max_uses=body.max_uses,
            code_type=body.code_type,
            discount_pct=body.discount_pct,
            expires_at=body.expires_at,
            affiliate_pct=body.affiliate_pct,
        )
        return {"ok": True, "code": code}
    except Exception as e:
        raise HTTPException(400, str(e))


@router.post("/redeem-free-access")
def redeem_free_access(body: CodeBody, request: Request):
    """
    Activa acceso gratis usando un código acceso_gratis.
    No pasa por Stripe — concede suscripción directa hasta expires_at del código.
    """
    user = get_current_user(request)
    code_info = validate_discount_code(body.code)
    if not code_info:
        raise HTTPException(400, "Código inválido, caducado o agotado")
    if code_info.get("type") != "acceso_gratis":
        raise HTTPException(400, "Este código no es de acceso gratis")
    expires_at = code_info.get("expires_at")
    if not expires_at:
        raise HTTPException(400, "El código no tiene fecha de caducidad definida")
    use_discount_code(body.code)
    update_subscription(
        user["id"],
        status="active",
        current_period_end=expires_at,
        discount_code_used=body.code.upper(),
        price_paid=0.0,
    )
    # Enviar email de bienvenida acceso gratis
    send_welcome_email(
        user_email=user["email"],
        nombre=user.get("nombre") or user["email"].split("@")[0],
        precio=0.0,
        codigo=body.code.upper(),
        periodo_fin=expires_at,
        es_gratis=True,
    )
    return {"ok": True, "message": f"Acceso gratuito activado hasta {expires_at}"}
