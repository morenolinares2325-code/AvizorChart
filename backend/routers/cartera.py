"""
Cartera — persistencia de las listas de seguimiento (portfolios) por usuario.
Antes solo se guardaban en localStorage del navegador; ahora viajan con la
cuenta del usuario, igual en cualquier dispositivo donde inicie sesión.
"""
import json
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Any, List

from routers.auth import get_current_user
from routers.db_users import get_user_portfolios_json, save_user_portfolios_json

router = APIRouter(prefix="/api/cartera", tags=["Cartera"])


class PortfoliosBody(BaseModel):
    portfolios: List[Any]


@router.get("/portfolios")
def obtener_portfolios(request: Request):
    user = get_current_user(request)
    raw = get_user_portfolios_json(user["id"])
    if raw is None:
        # El usuario nunca ha guardado listas en el servidor todavía.
        return {"portfolios": None}
    try:
        data = json.loads(raw)
        if not isinstance(data, list):
            data = []
    except Exception:
        data = []
    return {"portfolios": data}


@router.put("/portfolios")
def guardar_portfolios(body: PortfoliosBody, request: Request):
    user = get_current_user(request)
    if len(body.portfolios) > 200:
        raise HTTPException(400, "Demasiadas listas")
    save_user_portfolios_json(user["id"], json.dumps(body.portfolios))
    return {"ok": True}
