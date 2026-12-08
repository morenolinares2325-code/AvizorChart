"""
Calendario económico — consume ForexFactory JSON (fuente gratuita)
y devuelve eventos de alto y medio impacto ordenados por fecha/hora.

Endpoint:  GET /api/calendario?semana=0  (0 = esta semana, 1 = próxima)
"""

import json
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional
import urllib.request

from fastapi import APIRouter, Query
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/calendario", tags=["Calendario Económico"])

# Fuente: ForexFactory publica JSON gratuito de eventos semanales
_FF_URLS = {
    0: "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
    1: "https://nfs.faireconomy.media/ff_calendar_nextweek.json",
}

# Divisas de seguimiento por defecto
_DEFAULT_CURRENCIES = {"USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"}

# Caché simple en memoria: (semana, timestamp_descarga, datos)
_CACHE: dict[int, tuple[float, list]] = {}
_CACHE_TTL = 3600  # 1 hora


def _fetch_ff(semana: int) -> list[dict]:
    """Descarga y parsea el JSON de ForexFactory para la semana indicada."""
    url = _FF_URLS.get(semana, _FF_URLS[0])
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 AvizorChart/1.0",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        raw = resp.read()
    return json.loads(raw)


def _get_events(semana: int) -> list[dict]:
    """Devuelve eventos con caché de 1h."""
    now = datetime.now(timezone.utc).timestamp()
    if semana in _CACHE:
        ts, data = _CACHE[semana]
        if now - ts < _CACHE_TTL:
            return data
    try:
        raw = _fetch_ff(semana)
        _CACHE[semana] = (now, raw)
        return raw
    except Exception as exc:
        logger.warning(f"ForexFactory fetch error (semana={semana}): {exc}")
        # Si hay caché expirada, mejor devolverla que error
        if semana in _CACHE:
            return _CACHE[semana][1]
        return []


def _normalize(event: dict) -> dict | None:
    """Convierte evento FF al formato estándar. Devuelve None si se debe ignorar."""
    impact = (event.get("impact") or "").lower()
    currency = (event.get("country") or event.get("currency") or "").upper()

    # Filtrar: solo alto / medio impacto
    if impact not in ("high", "medium"):
        return None

    # Normalizar fecha/hora
    date_str = event.get("date") or ""
    time_str = event.get("time") or "Tentative"

    # FF usa formato "MM-dd-YYYY" o ISO "YYYY-MM-DD"
    dt_iso: str | None = None
    try:
        if "-" in date_str and len(date_str) == 10:
            # Intentar parsear como MM-DD-YYYY o YYYY-MM-DD
            parts = date_str.split("-")
            if len(parts[0]) == 4:  # YYYY-MM-DD
                dt_iso = date_str
            else:  # MM-DD-YYYY
                dt_iso = f"{parts[2]}-{parts[0]}-{parts[1]}"
        elif "/" in date_str:
            parts = date_str.split("/")
            # M/D/YYYY
            dt_iso = f"{parts[2]}-{parts[0].zfill(2)}-{parts[1].zfill(2)}"
    except Exception:
        pass

    return {
        "id": event.get("id") or f"{currency}_{date_str}_{event.get('title','')}",
        "titulo": event.get("title") or "",
        "pais": currency,
        "impacto": "alto" if impact == "high" else "medio",
        "fecha": dt_iso or date_str,
        "hora": time_str,
        "anterior": event.get("previous") or None,
        "prevision": event.get("forecast") or None,
        "actual": event.get("actual") or None,
    }


@router.get("")
def get_calendario(
    semana: int = Query(0, ge=0, le=1, description="0=esta semana, 1=próxima"),
    impacto: str = Query("alto,medio", description="Filtrar por impacto: alto, medio"),
    divisas: Optional[str] = Query(
        None,
        description="Divisas separadas por coma: USD,EUR,GBP (vacío = todas las principales)",
    ),
):
    """
    Retorna eventos del calendario económico de la semana indicada.
    Fuente: ForexFactory (nfs.faireconomy.media).
    """
    raw_events = _get_events(semana)

    # Filtros
    impacto_set = {i.strip().lower() for i in impacto.split(",") if i.strip()}
    divisa_set = (
        {d.strip().upper() for d in divisas.split(",") if d.strip()}
        if divisas
        else _DEFAULT_CURRENCIES
    )

    eventos: list[dict] = []
    for ev in raw_events:
        normalized = _normalize(ev)
        if not normalized:
            continue
        if normalized["impacto"] not in impacto_set:
            continue
        if normalized["pais"] not in divisa_set:
            continue
        eventos.append(normalized)

    # Ordenar por fecha y hora
    def sort_key(e: dict):
        f = e["fecha"] or "9999-99-99"
        t = e["hora"] if e["hora"] not in ("Tentative", "All Day", "") else "23:59"
        return f + " " + t

    eventos.sort(key=sort_key)

    return {
        "semana": semana,
        "total": len(eventos),
        "eventos": eventos,
        "source": "ForexFactory",
        "cache_ttl": _CACHE_TTL,
    }
