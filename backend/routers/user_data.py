"""
Datos de usuario genéricos: indicadores guardados, alertas de gráfico,
alertas de activos en Cartera, etc. — guardados ligados a la cuenta
(antes solo vivían en localStorage del navegador, se perdían al cambiar
de dispositivo o borrar datos del navegador).

Una sola tabla clave->JSON reutilizable (ver user_data en db_users.py),
con una lista fija de claves permitidas para que nadie pueda inventarse
claves nuevas ni guardar basura arbitraria en la cuenta de otro.
"""
import json
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Any

from routers.auth import get_current_user
from routers.db_users import get_user_data_json, save_user_data_json

router = APIRouter(prefix="/api/user-data", tags=["user-data"])

# Claves permitidas -> tamaño máximo razonable (nº de elementos del array)
ALLOWED_KEYS = {
    "scripts": 200,        # indicadores guardados (constructor)
    "chart_alerts": 300,   # alertas de gráfico
    "asset_alerts": 300,   # alertas de activos (Cartera)
}

MAX_JSON_CHARS = 2_000_000  # ~2MB, margen de sobra para estas listas


class DataBody(BaseModel):
    data: Any


def _check_key(data_key: str) -> None:
    if data_key not in ALLOWED_KEYS:
        raise HTTPException(404, "Clave no soportada")


@router.get("/{data_key}")
def obtener_dato(data_key: str, request: Request):
    _check_key(data_key)
    user = get_current_user(request)
    raw = get_user_data_json(user["id"], data_key)
    if raw is None:
        return {"data": None}
    try:
        data = json.loads(raw)
    except Exception:
        data = None
    return {"data": data}


@router.put("/{data_key}")
def guardar_dato(data_key: str, body: DataBody, request: Request):
    _check_key(data_key)
    user = get_current_user(request)

    if isinstance(body.data, list) and len(body.data) > ALLOWED_KEYS[data_key]:
        raise HTTPException(400, "Demasiados elementos")

    payload = json.dumps(body.data)
    if len(payload) > MAX_JSON_CHARS:
        raise HTTPException(400, "Datos demasiado grandes")

    save_user_data_json(user["id"], data_key, payload)
    return {"ok": True}
