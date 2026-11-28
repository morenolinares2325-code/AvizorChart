from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import json, os

router = APIRouter(prefix="/api/broker", tags=["broker"])
_CFG = os.path.join(os.path.dirname(__file__), "..", "data", "broker_config.json")
_ib = None

def _load():
    try:
        with open(_CFG) as f: return json.load(f)
    except: return {"host":"127.0.0.1","port":7497,"client_id":1,"paper":True}

def _save(d):
    os.makedirs(os.path.dirname(_CFG), exist_ok=True)
    with open(_CFG,"w") as f: json.dump(d, f)

class BrokerConfig(BaseModel):
    host: str = "127.0.0.1"
    port: int = 7497
    client_id: int = 1
    paper: bool = True

class OrderReq(BaseModel):
    symbol: str
    action: str
    quantity: float
    order_type: str = "MKT"
    limit_price: Optional[float] = None
    exchange: str = "SMART"
    currency: str = "USD"

@router.get("/config")
async def get_config():
    cfg = _load()
    return {**cfg, "connected": bool(_ib and _ib.isConnected())}

@router.post("/config")
async def save_config(b: BrokerConfig):
    _save(b.model_dump()); return {"ok": True}

@router.post("/connect")
async def connect():
    global _ib
    try:
        from ib_insync import IB
        cfg = _load()
        _ib = IB()
        _ib.connect(cfg["host"], cfg["port"], clientId=cfg["client_id"], timeout=10)
        return {"ok": True,
                "account": _ib.managedAccounts()[0] if _ib.managedAccounts() else "unknown",
                "paper": cfg["paper"]}
    except ImportError:
        raise HTTPException(500, "ib_insync no instalado: pip install ib_insync")
    except Exception as e:
        _ib = None
        raise HTTPException(503, f"No se pudo conectar con IBKR: {e}")

@router.post("/disconnect")
async def disconnect():
    global _ib
    if _ib: _ib.disconnect(); _ib = None
    return {"ok": True}

@router.get("/status")
async def status():
    ok = bool(_ib and _ib.isConnected())
    return {"connected": ok,
            "account": (_ib.managedAccounts()[0] if _ib.managedAccounts() else "") if ok else ""}

@router.get("/positions")
async def positions():
    if not _ib or not _ib.isConnected(): raise HTTPException(503,"No conectado a IBKR")
    return [{"symbol":p.contract.symbol,"secType":p.contract.secType,
             "position":p.position,"avgCost":p.avgCost} for p in _ib.positions()]

@router.get("/account")
async def account():
    if not _ib or not _ib.isConnected(): raise HTTPException(503,"No conectado a IBKR")
    s = {v.tag:v.value for v in _ib.accountSummary()}
    return {"NetLiquidation":s.get("NetLiquidation"),"AvailableFunds":s.get("AvailableFunds"),
            "BuyingPower":s.get("BuyingPower"),"Currency":s.get("Currency","USD")}

@router.post("/order")
async def place_order(b: OrderReq):
    if not _ib or not _ib.isConnected(): raise HTTPException(503,"No conectado a IBKR")
    try:
        from ib_insync import Stock, MarketOrder, LimitOrder, Forex
        contract = Forex(b.symbol) if b.symbol in ("EURUSD","GBPUSD","USDJPY","AUDUSD") \
                   else Stock(b.symbol, b.exchange, b.currency)
        _ib.qualifyContracts(contract)
        if b.order_type == "MKT": order = MarketOrder(b.action.upper(), b.quantity)
        elif b.order_type == "LMT":
            if not b.limit_price: raise HTTPException(400,"limit_price requerido para LMT")
            order = LimitOrder(b.action.upper(), b.quantity, b.limit_price)
        else: raise HTTPException(400,"order_type debe ser MKT o LMT")
        trade = _ib.placeOrder(contract, order)
        _ib.sleep(1)
        return {"ok":True,"orderId":trade.order.orderId,"status":trade.orderStatus.status,
                "symbol":b.symbol,"action":b.action,"quantity":b.quantity}
    except HTTPException: raise
    except Exception as e: raise HTTPException(500, str(e))

@router.delete("/order/{order_id}")
async def cancel_order(order_id: int):
    if not _ib or not _ib.isConnected(): raise HTTPException(503,"No conectado a IBKR")
    from ib_insync import Order
    _ib.cancelOrder(Order(orderId=order_id))
    return {"ok":True,"cancelled":order_id}
