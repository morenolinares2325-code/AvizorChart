"""
alertas_router.py — SUSTITUIDO por routers/user_alerts.py

Este era el sistema antiguo de alertas de precio. Tenía dos problemas graves:

  1. Las alertas se guardaban en un único archivo sin dueño: no había user_id
     en ninguna parte, así que la alerta de cualquier usuario acababa avisando
     al Telegram y al correo del administrador, no al suyo.
  2. Los endpoints no pedían sesión: cualquiera desde internet podía listar,
     crear, modificar o borrar las alertas de todos, y usar el envío de avisos
     como vía de spam con la cuenta de correo de AvizorChart.

Lo sustituye routers/user_alerts.py, donde cada alerta pertenece a una cuenta,
admite precio e indicadores, y avisa a quien la creó.

Se mantiene el módulo (no se borra) para no perder las alertas que hubiera
guardadas en data/alertas.json, pero:
  - el evaluador ya no se arranca, y
  - los endpoints exigen ser administrador.
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
import json, os, uuid, threading, time
from datetime import datetime
from pathlib import Path

from routers.auth import require_admin

router = APIRouter(
    prefix="/api/alertas",
    tags=["alertas"],
    dependencies=[Depends(require_admin)],
)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
ALERTAS_FILE = DATA_DIR / "alertas.json"

# ─── Persistencia ────────────────────────────────────────────────────────────

def _load() -> list:
    if ALERTAS_FILE.exists():
        try: return json.loads(ALERTAS_FILE.read_text())
        except: return []
    return []

def _save(alertas: list):
    DATA_DIR.mkdir(exist_ok=True)
    ALERTAS_FILE.write_text(json.dumps(alertas, indent=2, ensure_ascii=False))

# ─── Modelos ──────────────────────────────────────────────────────────────────

class AlertaCreate(BaseModel):
    ticker: str
    condicion: str          # above | below | cross_up | cross_down
    precio: float
    nota: Optional[str] = None
    notify_telegram: bool = True
    notify_email: bool = True

# ─── Endpoints ───────────────────────────────────────────────────────────────

@router.get("")
async def list_alertas():
    return _load()

@router.post("")
async def create_alerta(b: AlertaCreate):
    alertas = _load()
    alerta = {
        "id": str(uuid.uuid4())[:8],
        "ticker": b.ticker.upper().strip(),
        "condicion": b.condicion,
        "precio": b.precio,
        "nota": b.nota or "",
        "activa": True,
        "disparada": False,
        "notify_telegram": b.notify_telegram,
        "notify_email": b.notify_email,
        "created_at": datetime.utcnow().isoformat(),
        "disparada_at": None,
        "precio_disparado": None,
    }
    alertas.append(alerta)
    _save(alertas)
    return alerta

@router.delete("/{alerta_id}")
async def delete_alerta(alerta_id: str):
    alertas = _load()
    alertas = [a for a in alertas if a["id"] != alerta_id]
    _save(alertas)
    return {"ok": True}

@router.patch("/{alerta_id}/toggle")
async def toggle_alerta(alerta_id: str):
    alertas = _load()
    found = False
    for a in alertas:
        if a["id"] == alerta_id:
            a["activa"] = not a.get("activa", True)
            found = True
            break
    if not found:
        raise HTTPException(404, "Alerta no encontrada")
    _save(alertas)
    return {"ok": True}

@router.post("/{alerta_id}/reset")
async def reset_alerta(alerta_id: str):
    """Reactiva una alerta ya disparada"""
    alertas = _load()
    for a in alertas:
        if a["id"] == alerta_id:
            a["disparada"] = False
            a["disparada_at"] = None
            a["precio_disparado"] = None
            a["activa"] = True
            break
    _save(alertas)
    return {"ok": True}

# ─── Evaluador de condiciones ─────────────────────────────────────────────────

_last_prices: dict[str, float] = {}

def _get_price(ticker: str) -> Optional[float]:
    """Obtiene precio actual via yfinance"""
    try:
        import yfinance as yf
        t = yf.Ticker(ticker)
        info = t.fast_info
        p = getattr(info, "last_price", None)
        if p and p > 0:
            return float(p)
    except Exception:
        pass
    return None

def _eval_cond(condicion: str, precio_alerta: float, actual: float, anterior: Optional[float]) -> bool:
    if condicion == "above":
        return actual >= precio_alerta
    elif condicion == "below":
        return actual <= precio_alerta
    elif condicion == "cross_up":
        return anterior is not None and anterior < precio_alerta <= actual
    elif condicion == "cross_down":
        return anterior is not None and anterior > precio_alerta >= actual
    return False

def _notify_alerta(alerta: dict, precio_actual: float):
    """Envía notificaciones personal: Telegram personal + Email"""
    cond_labels = {
        "above":      "superó",
        "below":      "cayó por debajo de",
        "cross_up":   "cruzó al alza",
        "cross_down": "cruzó a la baja",
    }
    label  = cond_labels.get(alerta["condicion"], alerta["condicion"])
    is_bull = alerta["condicion"] in ("above", "cross_up")
    emoji  = "🟢" if is_bull else "🔴"
    ticker = alerta["ticker"]
    precio = alerta["precio"]

    # ── Telegram personal ──
    try:
        if alerta.get("notify_telegram", True):
            tg_path = DATA_DIR / "telegram_config.json"
            if tg_path.exists():
                tg_cfg = json.loads(tg_path.read_text())
                token  = tg_cfg.get("token", "")
                chat_p = tg_cfg.get("chat_id_personal", "")
                if token and chat_p:
                    import httpx, asyncio
                    nota_line = f"\n📝 {alerta['nota']}" if alerta.get("nota") else ""
                    text = (
                        f"{emoji} <b>Alerta: {ticker}</b>\n\n"
                        f"<b>{ticker}</b> {label} <b>${precio:,.2f}</b>\n"
                        f"Precio actual: <b>${precio_actual:,.4f}</b>"
                        f"{nota_line}\n\n"
                        f"<i>AvizorChart</i>"
                    )
                    async def _tg():
                        async with httpx.AsyncClient(timeout=10) as c:
                            await c.post(
                                f"https://api.telegram.org/bot{token}/sendMessage",
                                json={"chat_id": chat_p, "text": text, "parse_mode": "HTML"},
                            )
                    asyncio.run(_tg())
    except Exception:
        pass

    # ── Email ──
    try:
        if alerta.get("notify_email", True):
            em_path   = DATA_DIR / "email_config.json"
            subs_path = DATA_DIR / "email_subscribers.json"
            if em_path.exists():
                em_cfg = json.loads(em_path.read_text())
                subs   = json.loads(subs_path.read_text()) if subs_path.exists() else []
                recipients = [s["email"] for s in subs if s.get("active", True)]
                if em_cfg.get("host") and em_cfg.get("user") and em_cfg.get("password") and recipients:
                    from routers.email_router import _send_smtp
                    color  = "#00d87a" if is_bull else "#f06464"
                    subj   = f"{emoji} Alerta {ticker}: {label} ${precio:,.2f} — AvizorChart"
                    nota_html = f"<p style='color:#8888a0'>{alerta['nota']}</p>" if alerta.get("nota") else ""
                    html   = f"""<!DOCTYPE html>
<html><body style="font-family:-apple-system,sans-serif;background:#0f0f14;color:#e8e8f2;padding:32px;max-width:480px;margin:0 auto">
<div style="border-left:4px solid {color};padding-left:16px;margin-bottom:24px">
  <h2 style="margin:0 0 8px;color:{color}">{emoji} Alerta disparada</h2>
  <p style="margin:0;font-size:18px;font-weight:700;color:#e8e8f2">{ticker}</p>
  <p style="margin:4px 0 0;color:#8888a0">{label} ${precio:,.2f}</p>
</div>
<p style="font-size:20px;font-weight:800;color:{color}">Precio actual: ${precio_actual:,.4f}</p>
{nota_html}
<hr style="border:none;border-top:1px solid #2a2a38;margin:24px 0">
<p style="color:#555566;font-size:12px">AvizorChart · Alerta creada el {alerta.get('created_at','')[:10]}</p>
</body></html>"""
                    _send_smtp(em_cfg, recipients, subj, html)
    except Exception:
        pass

def _evaluator_loop():
    """Hilo daemon: evalúa alertas activas cada 60 segundos"""
    while True:
        try:
            alertas = _load()
            activas = [a for a in alertas if a.get("activa") and not a.get("disparada")]
            if activas:
                tickers = list(set(a["ticker"] for a in activas))
                for ticker in tickers:
                    precio_actual = _get_price(ticker)
                    if precio_actual is None:
                        continue
                    precio_anterior = _last_prices.get(ticker)
                    _last_prices[ticker] = precio_actual
                    disparadas = False
                    for alerta in activas:
                        if alerta["ticker"] != ticker:
                            continue
                        if _eval_cond(alerta["condicion"], alerta["precio"], precio_actual, precio_anterior):
                            # Marcar como disparada
                            for a in alertas:
                                if a["id"] == alerta["id"]:
                                    a["disparada"]       = True
                                    a["disparada_at"]    = datetime.utcnow().isoformat()
                                    a["precio_disparado"] = precio_actual
                                    disparadas = True
                                    break
                            # Notificar en hilo separado
                            threading.Thread(
                                target=_notify_alerta,
                                args=(alerta, precio_actual),
                                daemon=True,
                            ).start()
                    if disparadas:
                        _save(alertas)
        except Exception:
            pass
        time.sleep(60)

# El evaluador ya NO se arranca: su trabajo lo hace ahora el de user_alerts.py,
# que sí sabe a quién pertenece cada alerta. Dejarlo corriendo haría que las
# alertas antiguas siguieran avisando al chat del administrador.
# _eval_thread = threading.Thread(target=_evaluator_loop, daemon=True, name="alertas-evaluator")
# _eval_thread.start()
