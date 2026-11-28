"""
Router Interactive Brokers — Avizor Chart
Conexión via ib_insync (requiere IB Gateway o TWS abierto).
Instalar: pip install ib_insync
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import json, os

router = APIRouter(prefix="/api/broker", tags=["broker"])

CONFIG_FILE = os.path.join(os.path.dirname(__file__), "..", "data", "broker_config.json")

# ─── Estado de conexión en memoria ───────────────────────────────────────────
_ib = None  # instancia ib_insync.IB

def _load_config() -> dict:
    try:
        with open(CONFIG_FILE) as f:
            return json.load(f)
    except Exception:
        return {"host": "127.0.0.1", "port": 7497, "client_id": 1, "paper": True}

def _save_config(data: dict):
    os.makedirs(os.path.dirname(CONFIG_FILE), exist_ok=True)
    with open(CONFIG_FILE, "w") as f:
        json.dump(data, f)

# ─── Modelos ──────────────────────────────────────────────────────────────────
class BrokerConfig(BaseModel):
    host: str = "127.0.0.1"
    port: int = 7497          # 7497 paper | 7496 live
    client_id: int = 1
    paper: bool = True

class OrderRequest(BaseModel):
    symbol: str               # AAPL
    action: str               # BUY | SELL
    quantity: float
    order_type: str = "MKT"   # MKT | LMT
    limit_price: Optional[float] = None
    exchange: str = "SMART"
    currency: str = "USD"

# ─── Endpoints ────────────────────────────────────────────────────────────────
@router.get("/config")
async def get_config():
    cfg = _load_config()
    return {**cfg, "connected": _ib is not None and _ib.isConnected() if _ib else False}

@router.post("/config")
async def save_config(body: BrokerConfig):
    _save_config(body.model_dump())
    return {"ok": True}

@router.post("/connect")
async def connect():
    """Conecta con IB Gateway / TWS."""
    global _ib
    try:
        from ib_insync import IB
        cfg = _load_config()
        _ib = IB()
        _ib.connect(cfg["host"], cfg["port"], clientId=cfg["client_id"], timeout=10)
        return {
            "ok": True,
            "account": _ib.managedAccounts()[0] if _ib.managedAccounts() else "unknown",
            "paper": cfg["paper"],
        }
    except ImportError:
        raise HTTPException(status_code=500, detail="ib_insync no instalado. Ejecuta: pip install ib_insync")
    except Exception as e:
        _ib = None
        raise HTTPException(status_code=503, detail=f"No se pudo conectar con IBKR: {str(e)}")

@router.post("/disconnect")
async def disconnect():
    global _ib
    if _ib:
        _ib.disconnect()
        _ib = None
    return {"ok": True}

@router.get("/status")
async def status():
    connected = bool(_ib and _ib.isConnected())
    return {
        "connected": connected,
        "account": (_ib.managedAccounts()[0] if _ib.managedAccounts() else "") if connected else "",
    }

@router.get("/positions")
async def get_positions():
    if not _ib or not _ib.isConnected():
        raise HTTPException(status_code=503, detail="No conectado a IBKR")
    positions = _ib.positions()
    return [
        {
            "symbol": p.contract.symbol,
            "secType": p.contract.secType,
            "position": p.position,
            "avgCost": p.avgCost,
        }
        for p in positions
    ]

@router.get("/account")
async def get_account():
    if not _ib or not _ib.isConnected():
        raise HTTPException(status_code=503, detail="No conectado a IBKR")
    summary = {v.tag: v.value for v in _ib.accountSummary()}
    return {
        "NetLiquidation": summary.get("NetLiquidation"),
        "AvailableFunds": summary.get("AvailableFunds"),
        "BuyingPower": summary.get("BuyingPower"),
        "Currency": summary.get("Currency", "USD"),
    }

@router.post("/order")
async def place_order(body: OrderRequest):
    """Coloca una orden en IBKR."""
    if not _ib or not _ib.isConnected():
        raise HTTPException(status_code=503, detail="No conectado a IBKR")
    try:
        from ib_insync import Stock, MarketOrder, LimitOrder, Forex

        # Crear contrato
        if body.symbol in ("EURUSD", "GBPUSD", "USDJPY", "AUDUSD"):
            contract = Forex(body.symbol)
        else:
            contract = Stock(body.symbol, body.exchange, body.currency)

        # Calificar contrato
        _ib.qualifyContracts(contract)

        # Crear orden
        if body.order_type == "MKT":
            order = MarketOrder(body.action.upper(), body.quantity)
        elif body.order_type == "LMT":
            if not body.limit_price:
                raise HTTPException(status_code=400, detail="limit_price requerido para LMT")
            order = LimitOrder(body.action.upper(), body.quantity, body.limit_price)
        else:
            raise HTTPException(status_code=400, detail="order_type debe ser MKT o LMT")

        trade = _ib.placeOrder(contract, order)
        _ib.sleep(1)  # esperar confirmación

        return {
            "ok": True,
            "orderId": trade.order.orderId,
            "status": trade.orderStatus.status,
            "symbol": body.symbol,
            "action": body.action,
            "quantity": body.quantity,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/order/{order_id}")
async def cancel_order(order_id: int):
    if not _ib or not _ib.isConnected():
        raise HTTPException(status_code=503, detail="No conectado a IBKR")
    from ib_insync import Order
    order = Order(orderId=order_id)
    _ib.cancelOrder(order)
    return {"ok": True, "cancelled": order_id}
