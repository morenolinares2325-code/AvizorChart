from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import httpx, json, os

router = APIRouter(prefix="/api/telegram", tags=["telegram"])
_CFG = os.path.join(os.path.dirname(__file__), "..", "data", "telegram_config.json")

def _load():
    try:
        with open(_CFG) as f: return json.load(f)
    except: return {"token": "", "chat_id": "", "chat_id_personal": ""}

def _save(d):
    os.makedirs(os.path.dirname(_CFG), exist_ok=True)
    with open(_CFG, "w") as f: json.dump(d, f)

async def _send(token, chat_id, text):
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.post(f"https://api.telegram.org/bot{token}/sendMessage",
                         json={"chat_id": chat_id, "text": text, "parse_mode": "HTML"})
        d = r.json()
        if not d.get("ok"): raise HTTPException(400, d.get("description", "Error Telegram"))
        return d

class TgConfig(BaseModel):
    token: str
    chat_id: str
    chat_id_personal: Optional[str] = ""

class SignalBody(BaseModel):
    action: str
    symbol: str
    price: float
    tp: Optional[float] = None
    sl: Optional[float] = None
    note: Optional[str] = None
    order_type: Optional[str] = "market"

class MsgBody(BaseModel):
    text: str

@router.get("/config")
async def get_config():
    cfg = _load()
    t = cfg.get("token","")
    return {
        "token": t[:8]+"..."+t[-4:] if len(t)>12 else t,
        "chat_id": cfg.get("chat_id",""),
        "chat_id_personal": cfg.get("chat_id_personal",""),
        "channel_invite": cfg.get("channel_invite",""),
        "configured": bool(t and cfg.get("chat_id")),
        "personal_configured": bool(t and cfg.get("chat_id_personal")),
    }

@router.post("/config")
async def save_config(b: TgConfig):
    existing = _load()
    existing["token"] = b.token
    existing["chat_id"] = b.chat_id
    existing["chat_id_personal"] = b.chat_id_personal or ""
    _save(existing)
    return {"ok": True}

@router.post("/test")
async def test():
    cfg = _load()
    if not cfg.get("token") or not cfg.get("chat_id"):
        raise HTTPException(400, "Bot no configurado (grupo)")
    r = await _send(cfg["token"], cfg["chat_id"],
                    "✅ <b>Avizor Chart</b> — Bot de grupo conectado.")
    return {"ok": True, "message_id": r["result"]["message_id"]}

@router.post("/test-personal")
async def test_personal():
    cfg = _load()
    if not cfg.get("token") or not cfg.get("chat_id_personal"):
        raise HTTPException(400, "Telegram personal no configurado")
    r = await _send(cfg["token"], cfg["chat_id_personal"],
                    "✅ <b>Avizor Chart</b> — Alertas personales activadas.\n\nRecibirás aquí tus alertas de precio.")
    return {"ok": True, "message_id": r["result"]["message_id"]}

@router.post("/signal")
async def signal(b: SignalBody):
    cfg = _load()
    if not cfg.get("token") or not cfg.get("chat_id"):
        raise HTTPException(400, "Bot no configurado")
    action = b.action.upper()
    ot = (b.order_type or "market").lower()
    order_label = "pending order" if ot == "pending" else "market order"
    emoji = "🟢" if action == "BUY" else "🔴"
    lines = [
        f"<b>Ticket:</b>  {b.symbol.upper()}",
        f"<b>{emoji} {action}  ({order_label})</b>",
        f"<b>Entry:</b>   {b.price:,.4f}",
    ]
    if b.tp: lines.append(f"<b>TP:</b>      {b.tp:,.4f}")
    if b.sl: lines.append(f"<b>SL:</b>      {b.sl:,.4f}")
    if b.note:
        lines.append("")
        lines.append(b.note)
    lines.append("")
    lines.append("<i>AvizorChart.dev</i>")
    r = await _send(cfg["token"], cfg["chat_id"], "\n".join(lines))

    import threading, json as _json
    from pathlib import Path
    def _email_copy():
        try:
            data_dir = Path(__file__).resolve().parent.parent / "data"
            em_cfg  = _json.loads((data_dir / "email_config.json").read_text()) if (data_dir / "email_config.json").exists() else {}
            subs    = _json.loads((data_dir / "email_subscribers.json").read_text()) if (data_dir / "email_subscribers.json").exists() else []
            recipients = [s["email"] for s in subs if s.get("active", True)]
            if em_cfg.get("host") and em_cfg.get("user") and em_cfg.get("password") and recipients:
                from routers.email_router import _send_smtp, _html_signal
                action2 = b.action.upper()
                emoji_e = "🟢" if action2 == "BUY" else "🔴"
                subj = f"{emoji_e} {action2} {b.symbol.upper()} @ {b.price:,.4f} — AvizorChart"
                html = _html_signal(action2, b.symbol, b.price, b.tp, b.sl, b.note)
                _send_smtp(em_cfg, recipients, subj, html)
        except Exception:
            pass
    threading.Thread(target=_email_copy, daemon=True).start()

    return {"ok": True, "message_id": r["result"]["message_id"]}

@router.post("/message")
async def message(b: MsgBody):
    cfg = _load()
    if not cfg.get("token") or not cfg.get("chat_id"):
        raise HTTPException(400, "Bot no configurado")
    r = await _send(cfg["token"], cfg["chat_id"], b.text)
    return {"ok": True, "message_id": r["result"]["message_id"]}
