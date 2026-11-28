"""
INSTRUCCIONES: Añade estas líneas a tu backend/main.py existente

1) Importaciones (junto a los otros routers que ya tengas):
"""

# ── AÑADIR AL INICIO DE main.py ──────────────────────────────────────────────
from routers.telegram import router as telegram_router
from routers.broker import router as broker_router
from routers.mt5 import router as mt5_router

# ── AÑADIR DESPUÉS DE app = FastAPI(...) ─────────────────────────────────────
app.include_router(telegram_router)
app.include_router(broker_router)
app.include_router(mt5_router)

"""
2) Dependencias nuevas para requirements.txt:

httpx>=0.27.0
python-telegram-bot>=21.0
ib_insync>=0.9.86

Instalar:
  pip install httpx python-telegram-bot ib_insync

Nota: ib_insync requiere Python 3.10+ y IB Gateway abierto en local.
Para MT5 no hay dependencias adicionales en el backend (el EA se conecta por HTTP).
"""
