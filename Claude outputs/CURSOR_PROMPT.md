# Avizor Chart — Integración Telegram + IBKR + MT5

## REGLAS IMPORTANTES
- NO tocar la carpeta `frontend/` bajo ningún concepto
- Solo modificar `backend/` y `mobile/`
- El backend es FastAPI (Python), el mobile es Next.js 14 con `'use client'`

---

## TAREA 1 — Crear routers en el backend

### 1a. Crear archivo `backend/routers/telegram.py`

```python
"""
Router Telegram — Avizor Chart
Endpoints para configurar el bot, enviar señales y probar la conexión.
Instalar: pip install python-telegram-bot httpx
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import httpx
import json
import os

router = APIRouter(prefix="/api/telegram", tags=["telegram"])

CONFIG_FILE = os.path.join(os.path.dirname(__file__), "..", "data", "telegram_config.json")

def _load_config() -> dict:
    try:
        with open(CONFIG_FILE, "r") as f:
            return json.load(f)
    except Exception:
        return {"token": "", "chat_id": ""}

def _save_config(data: dict):
    os.makedirs(os.path.dirname(CONFIG_FILE), exist_ok=True)
    with open(CONFIG_FILE, "w") as f:
        json.dump(data, f)

class TelegramConfig(BaseModel):
    token: str
    chat_id: str

class SignalPayload(BaseModel):
    action: str
    symbol: str
    price: float
    tp: Optional[float] = None
    sl: Optional[float] = None
    note: Optional[str] = None

class MessagePayload(BaseModel):
    text: str

async def _send_message(token: str, chat_id: str, text: str) -> dict:
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = {"chat_id": chat_id, "text": text, "parse_mode": "HTML", "disable_web_page_preview": True}
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.post(url, json=payload)
        data = resp.json()
        if not data.get("ok"):
            raise HTTPException(status_code=400, detail=data.get("description", "Error Telegram"))
        return data

@router.get("/config")
async def get_config():
    cfg = _load_config()
    token = cfg.get("token", "")
    return {
        "token": token[:8] + "..." + token[-4:] if len(token) > 12 else ("" if not token else token),
        "chat_id": cfg.get("chat_id", ""),
        "configured": bool(token and cfg.get("chat_id")),
    }

@router.post("/config")
async def save_config(body: TelegramConfig):
    _save_config({"token": body.token, "chat_id": body.chat_id})
    return {"ok": True, "message": "Configuración guardada"}

@router.post("/test")
async def test_connection():
    cfg = _load_config()
    if not cfg.get("token") or not cfg.get("chat_id"):
        raise HTTPException(status_code=400, detail="Bot no configurado. Guarda token y chat_id primero.")
    text = "✅ <b>Avizor Chart — Bot conectado</b>\n\nEl bot está configurado correctamente y listo para enviar señales."
    result = await _send_message(cfg["token"], cfg["chat_id"], text)
    return {"ok": True, "message_id": result["result"]["message_id"]}

@router.post("/signal")
async def send_signal(body: SignalPayload):
    cfg = _load_config()
    if not cfg.get("token") or not cfg.get("chat_id"):
        raise HTTPException(status_code=400, detail="Bot no configurado.")
    emoji = "🟢" if body.action.upper() == "BUY" else ("🔴" if body.action.upper() == "SELL" else "⚪")
    lines = [f"{emoji} <b>{body.action.upper()} {body.symbol}</b>", f"💰 Precio: <b>${body.price:,.4f}</b>"]
    if body.tp: lines.append(f"🎯 TP: <b>${body.tp:,.4f}</b>")
    if body.sl: lines.append(f"🛡️ SL: <b>${body.sl:,.4f}</b>")
    if body.note: lines.append(f"📝 {body.note}")
    lines.append("\n<i>— Avizor Chart</i>")
    result = await _send_message(cfg["token"], cfg["chat_id"], "\n".join(lines))
    return {"ok": True, "message_id": result["result"]["message_id"]}

@router.post("/message")
async def send_custom_message(body: MessagePayload):
    cfg = _load_config()
    if not cfg.get("token") or not cfg.get("chat_id"):
        raise HTTPException(status_code=400, detail="Bot no configurado.")
    result = await _send_message(cfg["token"], cfg["chat_id"], body.text)
    return {"ok": True, "message_id": result["result"]["message_id"]}
```

---

### 1b. Crear archivo `backend/routers/broker.py`

```python
"""
Router Interactive Brokers — Avizor Chart
Conexión via ib_insync (requiere IB Gateway o TWS abierto).
Instalar: pip install ib_insync
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import json, os

router = APIRouter(prefix="/api/broker", tags=["broker"])
CONFIG_FILE = os.path.join(os.path.dirname(__file__), "..", "data", "broker_config.json")
_ib = None

def _load_config() -> dict:
    try:
        with open(CONFIG_FILE) as f: return json.load(f)
    except Exception:
        return {"host": "127.0.0.1", "port": 7497, "client_id": 1, "paper": True}

def _save_config(data: dict):
    os.makedirs(os.path.dirname(CONFIG_FILE), exist_ok=True)
    with open(CONFIG_FILE, "w") as f: json.dump(data, f)

class BrokerConfig(BaseModel):
    host: str = "127.0.0.1"
    port: int = 7497
    client_id: int = 1
    paper: bool = True

class OrderRequest(BaseModel):
    symbol: str
    action: str
    quantity: float
    order_type: str = "MKT"
    limit_price: Optional[float] = None
    exchange: str = "SMART"
    currency: str = "USD"

@router.get("/config")
async def get_config():
    cfg = _load_config()
    return {**cfg, "connected": _ib is not None and _ib.isConnected() if _ib else False}

@router.post("/config")
async def save_config(body: BrokerConfig):
    _save_config(body.model_dump()); return {"ok": True}

@router.post("/connect")
async def connect():
    global _ib
    try:
        from ib_insync import IB
        cfg = _load_config()
        _ib = IB()
        _ib.connect(cfg["host"], cfg["port"], clientId=cfg["client_id"], timeout=10)
        return {"ok": True, "account": _ib.managedAccounts()[0] if _ib.managedAccounts() else "unknown", "paper": cfg["paper"]}
    except ImportError:
        raise HTTPException(status_code=500, detail="ib_insync no instalado. Ejecuta: pip install ib_insync")
    except Exception as e:
        _ib = None
        raise HTTPException(status_code=503, detail=f"No se pudo conectar con IBKR: {str(e)}")

@router.post("/disconnect")
async def disconnect():
    global _ib
    if _ib: _ib.disconnect(); _ib = None
    return {"ok": True}

@router.get("/status")
async def status():
    connected = bool(_ib and _ib.isConnected())
    return {"connected": connected, "account": (_ib.managedAccounts()[0] if _ib.managedAccounts() else "") if connected else ""}

@router.get("/positions")
async def get_positions():
    if not _ib or not _ib.isConnected():
        raise HTTPException(status_code=503, detail="No conectado a IBKR")
    return [{"symbol": p.contract.symbol, "secType": p.contract.secType, "position": p.position, "avgCost": p.avgCost} for p in _ib.positions()]

@router.get("/account")
async def get_account():
    if not _ib or not _ib.isConnected():
        raise HTTPException(status_code=503, detail="No conectado a IBKR")
    summary = {v.tag: v.value for v in _ib.accountSummary()}
    return {"NetLiquidation": summary.get("NetLiquidation"), "AvailableFunds": summary.get("AvailableFunds"), "BuyingPower": summary.get("BuyingPower"), "Currency": summary.get("Currency", "USD")}

@router.post("/order")
async def place_order(body: OrderRequest):
    if not _ib or not _ib.isConnected():
        raise HTTPException(status_code=503, detail="No conectado a IBKR")
    try:
        from ib_insync import Stock, MarketOrder, LimitOrder, Forex
        contract = Forex(body.symbol) if body.symbol in ("EURUSD","GBPUSD","USDJPY","AUDUSD") else Stock(body.symbol, body.exchange, body.currency)
        _ib.qualifyContracts(contract)
        if body.order_type == "MKT": order = MarketOrder(body.action.upper(), body.quantity)
        elif body.order_type == "LMT":
            if not body.limit_price: raise HTTPException(status_code=400, detail="limit_price requerido para LMT")
            order = LimitOrder(body.action.upper(), body.quantity, body.limit_price)
        else: raise HTTPException(status_code=400, detail="order_type debe ser MKT o LMT")
        trade = _ib.placeOrder(contract, order)
        _ib.sleep(1)
        return {"ok": True, "orderId": trade.order.orderId, "status": trade.orderStatus.status, "symbol": body.symbol, "action": body.action, "quantity": body.quantity}
    except HTTPException: raise
    except Exception as e: raise HTTPException(status_code=500, detail=str(e))

@router.delete("/order/{order_id}")
async def cancel_order(order_id: int):
    if not _ib or not _ib.isConnected():
        raise HTTPException(status_code=503, detail="No conectado a IBKR")
    from ib_insync import Order
    _ib.cancelOrder(Order(orderId=order_id))
    return {"ok": True, "cancelled": order_id}
```

---

### 1c. Crear archivo `backend/routers/mt5.py`

```python
"""
Router MT5 Bridge — Avizor Chart
El EA MQL5 instalado en MetaTrader hace polling a estos endpoints.
Flujo: Mobile → POST /api/mt5/order → cola → MT5 GET /api/mt5/pending → ejecuta → POST /api/mt5/confirm
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import uuid

router = APIRouter(prefix="/api/mt5", tags=["mt5"])
_pending_orders: List[dict] = []
_executed_orders: List[dict] = []
_last_heartbeat: Optional[datetime] = None

class MT5Order(BaseModel):
    symbol: str
    action: str
    volume: float = 0.01
    price: Optional[float] = None
    sl: Optional[float] = None
    tp: Optional[float] = None
    comment: Optional[str] = "Avizor"
    magic: int = 20250101

class MT5Confirm(BaseModel):
    order_id: str
    ticket: int
    executed_price: float
    executed_at: Optional[str] = None
    error: Optional[str] = None

class MT5Heartbeat(BaseModel):
    account: str
    balance: float
    equity: float
    platform: str = "MT5"

@router.get("/status")
async def get_status():
    connected = False
    seconds_ago = None
    if _last_heartbeat:
        delta = (datetime.utcnow() - _last_heartbeat).total_seconds()
        seconds_ago = int(delta)
        connected = delta < 60
    return {"connected": connected, "last_heartbeat": _last_heartbeat.isoformat() if _last_heartbeat else None, "seconds_ago": seconds_ago, "pending_orders": len(_pending_orders), "executed_orders": len(_executed_orders)}

@router.post("/order")
async def create_order(body: MT5Order):
    order = {"id": str(uuid.uuid4()), "created_at": datetime.utcnow().isoformat(), "status": "pending", **body.model_dump()}
    _pending_orders.append(order)
    return {"ok": True, "order_id": order["id"]}

@router.get("/orders")
async def get_orders():
    return {"pending": _pending_orders, "executed": _executed_orders[-50:]}

@router.delete("/order/{order_id}")
async def cancel_order(order_id: str):
    global _pending_orders
    before = len(_pending_orders)
    _pending_orders = [o for o in _pending_orders if o["id"] != order_id]
    if len(_pending_orders) == before:
        raise HTTPException(status_code=404, detail="Orden no encontrada o ya ejecutada")
    return {"ok": True}

@router.post("/heartbeat")
async def heartbeat(body: MT5Heartbeat):
    global _last_heartbeat
    _last_heartbeat = datetime.utcnow()
    return {"ok": True, "server_time": _last_heartbeat.isoformat(), "pending_count": len(_pending_orders)}

@router.get("/pending")
async def get_pending():
    global _last_heartbeat
    _last_heartbeat = datetime.utcnow()
    if not _pending_orders: return {"orders": []}
    orders = [o for o in _pending_orders if o.get("status") == "pending"]
    for o in orders: o["status"] = "sent"
    return {"orders": orders}

@router.post("/confirm")
async def confirm_execution(body: MT5Confirm):
    global _pending_orders, _executed_orders
    order = next((o for o in _pending_orders if o["id"] == body.order_id), None)
    if not order: raise HTTPException(status_code=404, detail="Orden no encontrada")
    _pending_orders = [o for o in _pending_orders if o["id"] != body.order_id]
    executed = {**order, "status": "executed" if not body.error else "error", "ticket": body.ticket, "executed_price": body.executed_price, "executed_at": body.executed_at or datetime.utcnow().isoformat(), "error": body.error}
    _executed_orders.append(executed)
    return {"ok": True}
```

---

### 1d. Modificar `backend/main.py`

Busca donde están los otros `include_router` (o al final del archivo si no hay ninguno) y añade:

```python
# ── Integrations: Telegram, IBKR, MT5 ────────────────────────────────────────
from routers.telegram import router as telegram_router
from routers.broker   import router as broker_router
from routers.mt5      import router as mt5_router

app.include_router(telegram_router)
app.include_router(broker_router)
app.include_router(mt5_router)
```

---

### 1e. Instalar dependencias

Añadir a `backend/requirements.txt` (si existe) o instalar directamente:

```
httpx>=0.27.0
python-telegram-bot>=21.0
ib_insync>=0.9.86
```

---

## TAREA 2 — Crear páginas en mobile (Next.js 14)

### 2a. Crear `mobile/app/signals/page.tsx` (nueva página `/signals`)

```tsx
'use client'
import { useState, useEffect } from 'react'

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'
type Action = 'BUY' | 'SELL' | 'CLOSE'

interface Signal { action: Action; symbol: string; price: string; tp: string; sl: string; note: string }

export default function SignalsPage() {
  const [form, setForm] = useState<Signal>({ action: 'BUY', symbol: '', price: '', tp: '', sl: '', note: '' })
  const [tgOk, setTgOk] = useState<boolean | null>(null)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  useEffect(() => {
    fetch(`${API}/api/telegram/config`).then(r => r.json()).then(d => setTgOk(d.configured)).catch(() => setTgOk(false))
  }, [])

  const set = (k: keyof Signal, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSend = async (target: 'telegram' | 'ibkr' | 'mt5') => {
    setSending(true); setResult(null)
    try {
      let res, data
      if (target === 'telegram') {
        res = await fetch(`${API}/api/telegram/signal`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: form.action, symbol: form.symbol.toUpperCase(), price: parseFloat(form.price), tp: form.tp ? parseFloat(form.tp) : undefined, sl: form.sl ? parseFloat(form.sl) : undefined, note: form.note || undefined }) })
        data = await res.json()
        setResult(res.ok ? '✅ Señal enviada a Telegram' : `❌ ${data.detail}`)
      } else if (target === 'ibkr') {
        res = await fetch(`${API}/api/broker/order`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ symbol: form.symbol.toUpperCase(), action: form.action === 'CLOSE' ? 'SELL' : form.action, quantity: 1, order_type: 'MKT' }) })
        data = await res.json()
        setResult(res.ok ? `✅ Orden IBKR — Ticket #${data.orderId}` : `❌ ${data.detail}`)
      } else {
        res = await fetch(`${API}/api/mt5/order`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ symbol: form.symbol.toUpperCase(), action: form.action, volume: 0.01, sl: form.sl ? parseFloat(form.sl) : undefined, tp: form.tp ? parseFloat(form.tp) : undefined, comment: form.note || 'Avizor' }) })
        data = await res.json()
        setResult(res.ok ? `✅ Orden MT5 — ${data.order_id?.slice(0,8)}...` : `❌ ${data.detail}`)
      }
    } catch { setResult('❌ Error de conexión') } finally { setSending(false) }
  }

  const colAction: Record<Action, string> = { BUY: '#22c55e', SELL: '#ef4444', CLOSE: '#94a3b8' }

  return (
    <div style={{ minHeight: '100dvh', background: '#0f172a', color: '#e2e8f0', fontFamily: 'system-ui, sans-serif', padding: '1rem' }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>📡 Señales</h1>
      <p style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>Envía señales a Telegram, IBKR o MT5</p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {(['BUY', 'SELL', 'CLOSE'] as Action[]).map(a => (
          <button key={a} onClick={() => set('action', a)} style={{ flex: 1, padding: '10px 0', borderRadius: 8, border: '2px solid', borderColor: form.action === a ? colAction[a] : '#1e293b', background: form.action === a ? colAction[a] + '22' : '#1e293b', color: form.action === a ? colAction[a] : '#64748b', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>{a}</button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
        <Field label="Símbolo" value={form.symbol} onChange={v => set('symbol', v)} placeholder="AAPL" />
        <Field label="Precio" value={form.price} onChange={v => set('price', v)} placeholder="185.00" type="number" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
        <Field label="Take Profit" value={form.tp} onChange={v => set('tp', v)} placeholder="opcional" type="number" />
        <Field label="Stop Loss" value={form.sl} onChange={v => set('sl', v)} placeholder="opcional" type="number" />
      </div>
      <Field label="Nota" value={form.note} onChange={v => set('note', v)} placeholder="Comentario opcional" />

      <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button onClick={() => handleSend('telegram')} disabled={sending || !form.symbol || !form.price} style={{ padding: 14, borderRadius: 10, border: 'none', background: tgOk === false ? '#1e293b' : '#0ea5e9', color: tgOk === false ? '#475569' : '#fff', fontWeight: 700, fontSize: 15, cursor: 'pointer', opacity: !form.symbol || !form.price ? 0.5 : 1 }}>
          {tgOk === false ? '📵 Telegram no configurado' : sending ? 'Enviando...' : '📲 Enviar a Telegram'}
        </button>
        <button onClick={() => handleSend('ibkr')} disabled={sending || !form.symbol} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#6366f1', color: '#fff', fontWeight: 700, fontSize: 15, cursor: 'pointer', opacity: !form.symbol ? 0.5 : 1 }}>
          {sending ? 'Enviando...' : '🏛️ Ejecutar en IBKR'}
        </button>
        <button onClick={() => handleSend('mt5')} disabled={sending || !form.symbol} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#8b5cf6', color: '#fff', fontWeight: 700, fontSize: 15, cursor: 'pointer', opacity: !form.symbol ? 0.5 : 1 }}>
          {sending ? 'Enviando...' : '🤖 Ejecutar en MT5'}
        </button>
      </div>

      {result && <div style={{ marginTop: 16, padding: 14, borderRadius: 10, background: result.startsWith('✅') ? '#16a34a22' : '#dc262622', border: `1px solid ${result.startsWith('✅') ? '#16a34a' : '#dc2626'}`, fontSize: 14, color: result.startsWith('✅') ? '#4ade80' : '#f87171' }}>{result}</div>}
      {tgOk === false && <a href="/settings" style={{ display: 'block', marginTop: 16, textAlign: 'center', color: '#0ea5e9', fontSize: 13, textDecoration: 'underline' }}>→ Configura Telegram en Ajustes</a>}
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={{ fontSize: 11, color: '#64748b', display: 'block', marginBottom: 4 }}>{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, background: '#1e293b', border: '1px solid #334155', color: '#e2e8f0', fontSize: 14, boxSizing: 'border-box' }} />
    </div>
  )
}
```

---

### 2b. Crear `mobile/app/settings/page.tsx` (configuración de conexiones)

Contiene la UI para configurar Telegram (token + chat_id), IBKR (host/puerto/clientId/paper) y ver el estado del bridge MT5. Ver archivo `settings/page.tsx` adjunto en este mismo contexto.

---

## RESUMEN de archivos a crear/modificar

| Acción | Archivo |
|--------|---------|
| CREAR | `backend/routers/telegram.py` |
| CREAR | `backend/routers/broker.py` |
| CREAR | `backend/routers/mt5.py` |
| MODIFICAR | `backend/main.py` — añadir 6 líneas (import + include_router x3) |
| CREAR | `mobile/app/signals/page.tsx` |
| CREAR | `mobile/app/settings/page.tsx` |

Tras los cambios, reiniciar el backend y verificar que los endpoints aparecen en `http://localhost:8000/docs`
