"""
Router MT5 Bridge — Avizor Chart
El bot MQL5 (.ex5) instalado en MetaTrader hace polling a estos endpoints.
Flujo: Mobile → POST /api/mt5/order → cola → MT5 bot hace GET /api/mt5/pending → ejecuta → POST /api/mt5/confirm
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import uuid

router = APIRouter(prefix="/api/mt5", tags=["mt5"])

# ─── Estado en memoria (en producción usar Redis o SQLite) ────────────────────
_pending_orders: List[dict] = []
_executed_orders: List[dict] = []
_last_heartbeat: Optional[datetime] = None

# ─── Modelos ──────────────────────────────────────────────────────────────────
class MT5Order(BaseModel):
    symbol: str               # EURUSD, XAUUSD, US500...
    action: str               # BUY | SELL | CLOSE
    volume: float = 0.01      # lotes
    price: Optional[float] = None   # 0 = precio de mercado
    sl: Optional[float] = None
    tp: Optional[float] = None
    comment: Optional[str] = "Avizor"
    magic: int = 20250101     # número mágico del EA

class MT5Confirm(BaseModel):
    order_id: str
    ticket: int               # ticket real de MT5
    executed_price: float
    executed_at: Optional[str] = None
    error: Optional[str] = None

class MT5Heartbeat(BaseModel):
    account: str
    balance: float
    equity: float
    platform: str = "MT5"

# ─── Endpoints para el FRONTEND/MOBILE ───────────────────────────────────────
@router.get("/status")
async def get_status():
    """Estado del bridge: si el EA está conectado y cuándo fue el último ping."""
    connected = False
    seconds_ago = None
    if _last_heartbeat:
        delta = (datetime.utcnow() - _last_heartbeat).total_seconds()
        seconds_ago = int(delta)
        connected = delta < 60  # desconectado si no hay ping en 60 seg

    return {
        "connected": connected,
        "last_heartbeat": _last_heartbeat.isoformat() if _last_heartbeat else None,
        "seconds_ago": seconds_ago,
        "pending_orders": len(_pending_orders),
        "executed_orders": len(_executed_orders),
    }

@router.post("/order")
async def create_order(body: MT5Order):
    """Crea una orden pendiente para que MT5 la ejecute."""
    order = {
        "id": str(uuid.uuid4()),
        "created_at": datetime.utcnow().isoformat(),
        "status": "pending",
        **body.model_dump(),
    }
    _pending_orders.append(order)
    return {"ok": True, "order_id": order["id"]}

@router.get("/orders")
async def get_orders():
    """Lista órdenes pendientes y ejecutadas."""
    return {
        "pending": _pending_orders,
        "executed": _executed_orders[-50:],  # últimas 50
    }

@router.delete("/order/{order_id}")
async def cancel_order(order_id: str):
    """Cancela una orden pendiente antes de que MT5 la recoja."""
    global _pending_orders
    before = len(_pending_orders)
    _pending_orders = [o for o in _pending_orders if o["id"] != order_id]
    if len(_pending_orders) == before:
        raise HTTPException(status_code=404, detail="Orden no encontrada o ya ejecutada")
    return {"ok": True}

# ─── Endpoints para el EA de MT5 (el bot MQL5 llama a estos) ─────────────────
@router.post("/heartbeat")
async def heartbeat(body: MT5Heartbeat):
    """El EA envía un ping periódico para indicar que está vivo."""
    global _last_heartbeat
    _last_heartbeat = datetime.utcnow()
    return {
        "ok": True,
        "server_time": _last_heartbeat.isoformat(),
        "pending_count": len(_pending_orders),
    }

@router.get("/pending")
async def get_pending():
    """El EA hace polling aquí para recoger órdenes nuevas."""
    global _last_heartbeat
    _last_heartbeat = datetime.utcnow()  # polling cuenta como heartbeat

    if not _pending_orders:
        return {"orders": []}

    # Devuelve todas las pendientes y las marca como "sent"
    orders = [o for o in _pending_orders if o.get("status") == "pending"]
    for o in orders:
        o["status"] = "sent"

    return {"orders": orders}

@router.post("/confirm")
async def confirm_execution(body: MT5Confirm):
    """El EA confirma que ejecutó la orden (con ticket real de MT5)."""
    global _pending_orders, _executed_orders

    order = next((o for o in _pending_orders if o["id"] == body.order_id), None)
    if not order:
        raise HTTPException(status_code=404, detail="Orden no encontrada")

    _pending_orders = [o for o in _pending_orders if o["id"] != body.order_id]

    executed = {
        **order,
        "status": "executed" if not body.error else "error",
        "ticket": body.ticket,
        "executed_price": body.executed_price,
        "executed_at": body.executed_at or datetime.utcnow().isoformat(),
        "error": body.error,
    }
    _executed_orders.append(executed)

    return {"ok": True}
