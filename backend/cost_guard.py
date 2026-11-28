# backend/cost_guard.py
import os
from pathlib import Path
import sqlite3

DB_PATH = Path(__file__).parent / "ai_usage.db"

COSTES = {
    "gpt-4o-mini": {"input": 0.15,  "output": 0.60},
    "gpt-4o":      {"input": 5.00,  "output": 15.00},
}
LIMITE_TOTAL_USD   = float(os.getenv("LIMITE_PAGO_TOTAL_USD",  "2.00"))
LIMITE_USUARIO_USD = float(os.getenv("LIMITE_PAGO_USUARIO_USD", "0.10"))

def calcular_coste(modelo, tokens_in, tokens_out):
    c = COSTES.get(modelo, {"input": 0.15, "output": 0.60})
    return (tokens_in * c["input"] + tokens_out * c["output"]) / 1_000_000

def get_gasto_hoy_usd(usuario=None):
    if not DB_PATH.exists():
        return 0.0
    conn = sqlite3.connect(DB_PATH)
    sql = "SELECT COALESCE(SUM(coste_usd),0) FROM call_log WHERE es_pago=1 AND DATE(timestamp)=DATE('now', 'localtime')"
    params: tuple = ()
    if usuario:
        sql += " AND usuario=?"
        params = (usuario,)
    result = conn.execute(sql, params).fetchone()[0]
    conn.close()
    return float(result)

def can_use_paid(usuario):
    gasto_total   = get_gasto_hoy_usd()
    gasto_usuario = get_gasto_hoy_usd(usuario)
    if gasto_total   >= LIMITE_TOTAL_USD:   return False, f"Límite total ${gasto_total:.3f}/${LIMITE_TOTAL_USD}"
    if gasto_usuario >= LIMITE_USUARIO_USD: return False, f"Usuario al límite ${gasto_usuario:.3f}"
    return True, "ok"
