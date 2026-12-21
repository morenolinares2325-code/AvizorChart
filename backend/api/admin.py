"""
api/admin.py — Endpoints del Panel de Administrador
Acceso: solo usuarios con sesión iniciada y role == "admin" (igual que el
resto de la web). Antes usaba un guardia distinto (solo localhost o un
header X-Admin-Token que nunca se llegó a configurar en el frontend), lo
que dejaba el panel inaccesible en producción para el admin real.
"""
from fastapi import APIRouter, Request, HTTPException, Depends
import os, sys, platform, time, psutil
from pathlib import Path

router = APIRouter(prefix="/api/admin", tags=["admin"])

# ─── Seguridad básica ─────────────────────────────────────────────────────────
# Reutiliza el guardia real de sesión (cookie httpOnly + role == "admin"),
# el mismo que usan /api/suscripcion, etc.
from security import client_host as _client_host  # noqa: E402,F401
from routers.auth import require_admin as _require_admin  # noqa: E402

_guard = Depends(_require_admin)

# ─── Helpers lazy ─────────────────────────────────────────────────────────────
def _router_status():
    try:
        from ai_router import get_providers_status
        return get_providers_status()
    except Exception as e:
        return {"error": str(e)}

def _health_summary():
    try:
        from health_checker import get_summary_for_admin
        return get_summary_for_admin()
    except Exception as e:
        return {"error": str(e)}

def _visitor_summary(dias: int = 7):
    try:
        from visitor_tracker import get_visitor_summary
        return get_visitor_summary(dias)
    except Exception as e:
        return {"error": str(e)}

def _ai_totals():
    try:
        from ai_tracker import get_totals
        return get_totals()
    except Exception as e:
        return {"error": str(e)}

def _ai_alerts():
    try:
        from ai_tracker import get_alerts
        return get_alerts()
    except Exception as e:
        return []

def _call_stats():
    try:
        from call_tracker import get_stats
        return get_stats()
    except Exception as e:
        return {"error": str(e)}

def _system_info() -> dict:
    try:
        mem  = psutil.virtual_memory()
        disk = psutil.disk_usage("/")
        cpu  = psutil.cpu_percent(interval=0.1)
        boot = psutil.boot_time()
        uptime_h = round((time.time() - boot) / 3600, 1)
        return {
            "cpu_pct":      cpu,
            "ram_pct":      mem.percent,
            "ram_used_gb":  round(mem.used  / 1e9, 2),
            "ram_total_gb": round(mem.total / 1e9, 2),
            "disk_pct":     disk.percent,
            "disk_used_gb": round(disk.used  / 1e9, 2),
            "disk_total_gb":round(disk.total / 1e9, 2),
            "uptime_h":     uptime_h,
            "python":       sys.version.split()[0],
            "platform":     platform.platform(),
            "pid":          os.getpid(),
        }
    except Exception as e:
        return {"error": str(e)}

# ═══════════════════════════════════════════════════════════════════════════════
#  ENDPOINTS
# ═══════════════════════════════════════════════════════════════════════════════

@router.get("/ping", dependencies=[_guard])
async def admin_ping():
  return {"ok": True, "service": "avizor-backend"}


# ── Dashboard consolidado ──────────────────────────────────────────────────────
@router.get("/dashboard", dependencies=[_guard])
async def dashboard():
    return {
        "ia":        {"proveedores": _router_status(), "totales": _ai_totals(), "alertas": _ai_alerts()},
        "health":    _health_summary(),
        "datos":     _call_stats(),
        "visitantes":_visitor_summary(7),
        "sistema":   _system_info(),
    }

# ── IA: estado de proveedores (compatibilidad frontend) ───────────────────────
@router.get("/ai/estado", dependencies=[_guard])
async def ai_estado():
    """Lista de modelos con límites y uso del día."""
    return _router_status()

@router.get("/ai/resumen-hoy", dependencies=[_guard])
async def ai_resumen_hoy():
    return {"totales": _ai_totals()}

@router.get("/ai/alertas", dependencies=[_guard])
async def ai_alertas():
    return _ai_alerts()

@router.get("/ai/llamadas-recientes", dependencies=[_guard])
async def ai_llamadas_recientes(limit: int = 30):
    try:
        from ai_tracker import get_recent_calls
        return get_recent_calls(limit)
    except Exception as e:
        raise HTTPException(500, str(e))

# ── Cascada / Health ───────────────────────────────────────────────────────────
@router.get("/ia/status", dependencies=[_guard])
async def ia_status():
    return {"proveedores": _router_status(), "tracker": _ai_totals(), "alertas": _ai_alerts()}

@router.get("/ia/health", dependencies=[_guard])
async def ia_health():
    return _health_summary()

@router.post("/ia/health/check-now", dependencies=[_guard])
async def trigger_health_check():
    try:
        from health_checker import run_health_checks
        import asyncio
        await run_health_checks()
        return {"ok": True, "msg": "Health checks completados"}
    except Exception as e:
        raise HTTPException(500, str(e))

# ── Datos externos (yFinance / Screener / RSS / Caché) ────────────────────────
@router.get("/datos", dependencies=[_guard])
async def datos_externos():
    return _call_stats()

@router.get("/datos/yfinance", dependencies=[_guard])
async def datos_yfinance():
    stats = _call_stats()
    return stats.get("yfinance", {})

# ── Visitantes ─────────────────────────────────────────────────────────────────
@router.get("/visitantes", dependencies=[_guard])
async def visitantes(dias: int = 7):
    return _visitor_summary(dias)

# ── Sistema ────────────────────────────────────────────────────────────────────
@router.get("/sistema", dependencies=[_guard])
async def sistema():
    return _system_info()

# ── Errores (registro centralizado de fallos 500) ──────────────────────────────
@router.get("/errores", dependencies=[_guard])
async def errores(limite: int = 50):
    from error_tracker import get_recent_errors
    return {"errores": get_recent_errors(limite)}

# ═══════════════════════════════════════════════════════════════════════════════
#  HEALTH CHECKS — Noticias, Mercado, IA Test
# ═══════════════════════════════════════════════════════════════════════════════

RSS_HEALTH_FEEDS = {
    "CNBC Markets":    "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
    "Yahoo Finance":   "https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5EGSPC,%5EIXIC,SPY,QQQ&region=US&lang=en-US",
    "Yahoo MegaCaps":  "https://feeds.finance.yahoo.com/rss/2.0/headline?s=AAPL,MSFT,NVDA,AMZN,GOOGL&region=US&lang=en-US",
    "MarketWatch":     "https://feeds.content.dowjones.io/public/rss/mw_topstories",
    "Investing.com":   "https://www.investing.com/rss/news_301.rss",
    "Investing Macro": "https://www.investing.com/rss/news_285.rss",
}

@router.get("/health/noticias", dependencies=[_guard])
async def health_noticias():
    """Testea cada feed RSS de noticias — devuelve ok/false por fuente."""
    import urllib.request, asyncio, concurrent.futures
    _HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}

    def _check(name: str, url: str) -> dict:
        try:
            req = urllib.request.Request(url, headers=_HEADERS)
            with urllib.request.urlopen(req, timeout=8) as r:
                data = r.read(4096)
            ok = len(data) > 200 and (b"<item" in data or b"<entry" in data or b"<rss" in data)
            return {"name": name, "url": url, "ok": ok}
        except Exception as e:
            return {"name": name, "url": url, "ok": False, "error": str(e)[:100]}

    loop = asyncio.get_event_loop()
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        tasks = [loop.run_in_executor(pool, _check, n, u) for n, u in RSS_HEALTH_FEEDS.items()]
        results = await asyncio.gather(*tasks)
    return list(results)


@router.get("/health/mercado", dependencies=[_guard])
async def health_mercado():
    """Testea proveedores de datos bursátiles (yFinance, Stooq, Finnhub)."""
    import asyncio, concurrent.futures, requests as _req

    def _yfinance() -> dict:
        try:
            import yfinance as yf
            t = yf.Ticker("AAPL")
            fi = t.fast_info
            price = fi.last_price
            ok = price is not None and price > 0
            return {"name": "yFinance (Yahoo)", "ok": ok,
                    "detail": f"AAPL ${price:.2f}" if ok else "Sin precio"}
        except Exception as e:
            return {"name": "yFinance (Yahoo)", "ok": False, "error": str(e)[:80]}

    def _stooq() -> dict:
        try:
            from datetime import date, timedelta
            d2 = date.today().strftime("%Y%m%d")
            d1 = (date.today() - timedelta(days=10)).strftime("%Y%m%d")
            r = _req.get(f"https://stooq.com/q/d/l/?s=AAPL.US&d1={d1}&d2={d2}&i=d",
                         headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
            ok = r.status_code == 200 and "Close" in r.text
            return {"name": "Stooq (fallback)", "ok": ok,
                    "detail": "CSV OK" if ok else f"HTTP {r.status_code}"}
        except Exception as e:
            return {"name": "Stooq (fallback)", "ok": False, "error": str(e)[:80]}

    def _finnhub() -> dict:
        key = os.environ.get("FINNHUB_API_KEY", "").strip()
        if not key:
            return {"name": "Finnhub", "ok": False, "error": "API key no configurada en .env"}
        try:
            r = _req.get(f"https://finnhub.io/api/v1/quote?symbol=AAPL&token={key}", timeout=8)
            data = r.json()
            ok = "c" in data and float(data.get("c", 0)) > 0
            return {"name": "Finnhub", "ok": ok,
                    "detail": f"AAPL ${data.get('c', 0):.2f}" if ok else "Sin datos"}
        except Exception as e:
            return {"name": "Finnhub", "ok": False, "error": str(e)[:80]}

    loop = asyncio.get_event_loop()
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        tasks = [
            loop.run_in_executor(pool, _yfinance),
            loop.run_in_executor(pool, _stooq),
            loop.run_in_executor(pool, _finnhub),
        ]
        results = await asyncio.gather(*tasks)
    return list(results)


@router.post("/health/reload-env", dependencies=[_guard])
async def reload_env():
    """Recarga backend/.env sin reiniciar el proceso (útil tras editar claves)."""
    from env_loader import ensure_env_loaded

    ensure_env_loaded()
    import os

    keys = (
        "GROQ_API_KEY",
        "GEMINI_API_KEY",
        "OPENROUTER_API_KEY",
        "COHERE_API_KEY",
    )
    return {"ok": True, "keys": {k: bool((os.getenv(k) or "").strip()) for k in keys}}


@router.get("/health/ia-test", dependencies=[_guard])
async def health_ia_test():
    """Prueba rápida del motor IA — comprueba que al menos un proveedor responde."""
    try:
        from ai_router import ask_ai
        result = await ask_ai("Di ONLINE en 2 palabras.", agente="health_check")
        ok = bool(result.get("response"))
        return {
            "ok": ok,
            "provider": result.get("provider", "desconocido"),
            "response": str(result.get("response", ""))[:60],
        }
    except Exception as e:
        return {"ok": False, "error": str(e)[:120]}


@router.get("/health/ia-test/{proveedor}", dependencies=[_guard])
async def health_ia_test_proveedor(proveedor: str):
    """Prueba un proveedor concreto — intenta cada modelo en cascada hasta que uno responde."""
    import os, time

    from env_loader import ensure_env_loaded

    ensure_env_loaded()
    try:
        from ai_router import PROVIDER_TREE, _CALLERS
        prov = next((p for p in PROVIDER_TREE if p["name"] == proveedor.lower()), None)
        if prov is None:
            return {"ok": False, "provider": proveedor, "error": "Proveedor no encontrado en PROVIDER_TREE"}
        api_key = os.getenv(prov["api_key_env"])
        if not api_key:
            return {"ok": False, "provider": proveedor, "error": f"Sin API key ({prov['api_key_env']})"}
        caller = _CALLERS.get(prov["name"])
        if caller is None:
            return {"ok": False, "provider": proveedor, "error": "Caller no encontrado"}
        last_error = "Sin modelos disponibles"
        for model in prov["models"]:
            t0 = time.time()
            try:
                import asyncio

                # Gemini: muchos modelos en cascada pero con tope corto por intento
                probe_timeout = 28.0 if proveedor.lower() == "gemini" else 22.0
                result = await asyncio.wait_for(
                    caller(api_key, model["id"], "Di ONLINE en 2 palabras."),
                    timeout=probe_timeout,
                )
                ms = int((time.time() - t0) * 1000)
                if result.get("text"):
                    return {
                        "ok":       True,
                        "provider": proveedor,
                        "model":    model["id"],
                        "response": str(result["text"])[:80],
                        "ms":       ms,
                    }
            except asyncio.TimeoutError:
                cap = "28s" if proveedor.lower() == "gemini" else "22s"
                last_error = f"Tiempo de espera agotado ({cap})"
                continue
            except Exception as e:
                err = str(e)
                resp = getattr(e, "response", None)
                status = getattr(resp, "status_code", None)
                name = proveedor.lower()
                if name == "gemini" and (
                    status in (503, 429)
                    or "503" in err
                    or "429" in err
                    or "Service Unavailable" in err
                    or "Too Many Requests" in err
                ):
                    last_error = "Gemini con límite o saturación — reintenta en unos minutos"
                elif name == "gemini" and (
                    "ReadTimeout" in err or "timeout" in err.lower()
                ):
                    last_error = "Gemini lento o sin respuesta — reintenta"
                elif isinstance(e, asyncio.TimeoutError):
                    last_error = "Tiempo de espera agotado (22s)"
                else:
                    last_error = err[:150] if err else type(e).__name__
                continue
        return {"ok": False, "provider": proveedor, "error": last_error}
    except Exception as e:
        return {"ok": False, "provider": proveedor, "error": str(e)[:150]}


@router.get("/health/todo", dependencies=[_guard])
async def health_completo():
    """Health check de todos los servicios en paralelo."""
    import asyncio
    noticias_task = asyncio.create_task(health_noticias())
    mercado_task  = asyncio.create_task(health_mercado())
    ia_task       = asyncio.create_task(health_ia_test())
    noticias, mercado, ia = await asyncio.gather(noticias_task, mercado_task, ia_task)
    return {
        "ia":       ia,
        "mercado":  mercado,
        "noticias": noticias,
        "sistema":  _system_info(),
        "visitantes": _visitor_summary(7),
    }


# ── Clientes y Finanzas ────────────────────────────────────────────────────────
@router.get("/clientes", dependencies=[_guard])
async def clientes_stats():
    """
    Métricas de clientes y suscripciones para el panel de administración.
    Devuelve usuarios, suscripciones activas, ingresos y datos de embajadores.
    """
    from routers.db_users import get_conn
    from datetime import date, timedelta

    with get_conn() as conn:
        # Total usuarios
        total_usuarios = conn.execute("SELECT COUNT(*) n FROM users").fetchone()["n"]

        # Por rol
        roles = conn.execute(
            "SELECT role, COUNT(*) n FROM users GROUP BY role"
        ).fetchall()
        roles_map = {r["role"]: r["n"] for r in roles}

        # Suscripciones por estado
        subs_status = conn.execute(
            "SELECT status, COUNT(*) n FROM subscriptions GROUP BY status"
        ).fetchall()
        subs_map = {s["status"]: s["n"] for s in subs_status}

        # Ingresos mensuales (suscripciones activas × precio_paid)
        ingresos_row = conn.execute(
            "SELECT SUM(price_paid) total FROM subscriptions WHERE status IN ('active','trialing')"
        ).fetchone()
        ingresos_mes = round(ingresos_row["total"] or 0, 2)

        # Ingresos acumulados totales
        ingresos_total_row = conn.execute(
            "SELECT SUM(price_paid) total FROM subscriptions"
        ).fetchone()
        ingresos_total = round(ingresos_total_row["total"] or 0, 2)

        # Nuevos usuarios últimos 7 días
        hace7 = (date.today() - timedelta(days=7)).isoformat()
        nuevos_7d = conn.execute(
            "SELECT COUNT(*) n FROM users WHERE created_at >= ?", (hace7,)
        ).fetchone()["n"]

        # Nuevos este mes
        inicio_mes = date.today().replace(day=1).isoformat()
        nuevos_mes = conn.execute(
            "SELECT COUNT(*) n FROM users WHERE created_at >= ?", (inicio_mes,)
        ).fetchone()["n"]

        # Embajadores y sus referidos
        embajadores = conn.execute(
            "SELECT u.id, u.nombre, u.email, "
            "  (SELECT COUNT(*) FROM discount_codes dc WHERE dc.ambassador_id=u.id) as n_codigos,"
            "  (SELECT COALESCE(SUM(dc.used_count),0) FROM discount_codes dc WHERE dc.ambassador_id=u.id) as total_referidos,"
            "  (SELECT COUNT(*) FROM subscriptions s "
            "   JOIN discount_codes dc ON s.discount_code_used=dc.code "
            "   WHERE dc.ambassador_id=u.id AND s.status IN ('active','trialing')) as referidos_activos "
            "FROM users u WHERE u.role='embajador' ORDER BY total_referidos DESC"
        ).fetchall()

        # Suscripciones que usan código de embajador
        con_codigo = conn.execute(
            "SELECT COUNT(*) n FROM subscriptions WHERE discount_code_used IS NOT NULL AND discount_code_used != ''"
        ).fetchone()["n"]

        # Suscripciones recientes (últimas 10)
        recientes = conn.execute(
            "SELECT s.status, s.price_paid, s.discount_code_used, s.created_at, "
            "  u.id as user_id, u.nombre, u.email, u.refunded_at "
            "FROM subscriptions s JOIN users u ON u.id=s.user_id "
            "ORDER BY s.created_at DESC LIMIT 10"
        ).fetchall()

        # Cuentas que ya recibieron un reembolso (política: 1 por cuenta)
        reembolsados = conn.execute(
            "SELECT id as user_id, nombre, email, refunded_at FROM users "
            "WHERE refunded_at IS NOT NULL ORDER BY refunded_at DESC"
        ).fetchall()

    # Comisiones totales embajadores (50% del precio_paid por referidos activos)
    total_comisiones = round(ingresos_mes * 0.5 * (con_codigo / max(subs_map.get("active", 1) + subs_map.get("trialing", 1), 1)), 2) if con_codigo else 0

    return {
        "usuarios": {
            "total": total_usuarios,
            "admin": roles_map.get("admin", 0),
            "embajador": roles_map.get("embajador", 0),
            "usuario": roles_map.get("usuario", 0),
            "nuevos_7d": nuevos_7d,
            "nuevos_mes": nuevos_mes,
        },
        "suscripciones": {
            "activas": subs_map.get("active", 0) + subs_map.get("trialing", 0),
            "canceladas": subs_map.get("canceled", 0),
            "inactivas": subs_map.get("inactive", 0),
            "con_codigo": con_codigo,
        },
        "finanzas": {
            "ingresos_mes": ingresos_mes,
            "ingresos_total": ingresos_total,
            "ingresos_netos_mes": round(ingresos_mes - total_comisiones, 2),
            "comisiones_embajadores": total_comisiones,
        },
        "embajadores": [dict(e) for e in embajadores],
        "suscripciones_recientes": [dict(s) for s in recientes],
        "reembolsados": [dict(r) for r in reembolsados],
    }


# ── Marcar/desmarcar reembolso (política: 1 por cuenta de por vida) ───────────
# El reembolso en sí (mover el dinero) se hace a mano en el dashboard de
# Stripe; esto solo deja constancia en AvizorChart para no perder la cuenta
# de quién ya recibió uno.
@router.post("/clientes/{user_id}/reembolso", dependencies=[_guard])
async def marcar_reembolso(user_id: int):
    from routers.db_users import mark_user_refunded, get_user_by_id
    if not get_user_by_id(user_id):
        raise HTTPException(404, "Usuario no encontrado")
    mark_user_refunded(user_id)
    return {"ok": True}


@router.delete("/clientes/{user_id}/reembolso", dependencies=[_guard])
async def desmarcar_reembolso(user_id: int):
    from routers.db_users import unmark_user_refunded, get_user_by_id
    if not get_user_by_id(user_id):
        raise HTTPException(404, "Usuario no encontrado")
    unmark_user_refunded(user_id)
    return {"ok": True}
