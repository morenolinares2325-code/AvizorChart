"""
Actualizacion cada 15 minutos del cache del screener en horario de mercado USA.
Con delta-filter activo, cada ciclo solo analiza los tickers que han movido
(50-150 de media), tardando 2-3 min en vez de 5-6 min.
Garantiza datos con maximo 15 min de antiguedad.
"""

from __future__ import annotations

import logging
import threading
from datetime import datetime, timezone

from jobs.ingestor import ejecutar_ingesta

logger = logging.getLogger("avizor.ingestor.scheduler")
_stop = threading.Event()
_thread: threading.Thread | None = None

INTERVALO_SEGUNDOS = 15 * 60  # 15 minutos
_ultima_reingesta_fundamentales: datetime | None = None


def _ejecutar_reingesta_fundamentales_bg() -> None:
    """Ejecuta la re-ingesta de fundamentales en segundo plano (hilo separado)."""
    try:
        from jobs.reingesta_fundamentales import run as run_fundamentales
        logger.info("[scheduler] Iniciando re-ingesta semanal de fundamentales...")
        run_fundamentales(batch_size=25, delay=2.0)
        logger.info("[scheduler] Re-ingesta de fundamentales completada.")
    except Exception as exc:
        logger.exception("[scheduler] Fallo en re-ingesta de fundamentales: %s", exc)


def _mercado_usa_aprox_abierto() -> bool:
    """Lunes-viernes 9:30-16:00 hora de Nueva York (sin festivos).

    Se calcula en la zona America/New_York para respetar el cambio de hora: con el
    horario fijo en UTC, en verano se perdía la primera hora de sesión.
    """
    try:
        from zoneinfo import ZoneInfo

        now = datetime.now(ZoneInfo("America/New_York"))
        apertura, cierre = 9 * 60 + 30, 16 * 60
    except Exception:
        # Sin base de zonas horarias (falta el paquete tzdata en Windows): horario de invierno en UTC.
        now = datetime.now(timezone.utc)
        apertura, cierre = 14 * 60 + 30, 21 * 60
    if now.weekday() >= 5:
        return False
    minutes = now.hour * 60 + now.minute
    return apertura <= minutes <= cierre


def _loop() -> None:
    global _ultima_reingesta_fundamentales
    while not _stop.is_set():
        _stop.wait(INTERVALO_SEGUNDOS)
        if _stop.is_set():
            break

        # Re-ingesta semanal de fundamentales: domingos entre 20:00-21:00 UTC
        ahora = datetime.now(timezone.utc)
        if (
            ahora.weekday() == 6  # domingo
            and ahora.hour == 20
            and (_ultima_reingesta_fundamentales is None
                 or (ahora - _ultima_reingesta_fundamentales).days >= 6)
        ):
            _ultima_reingesta_fundamentales = ahora
            hilo = threading.Thread(
                target=_ejecutar_reingesta_fundamentales_bg,
                name="reingesta-fundamentales",
                daemon=True,
            )
            hilo.start()

        if not _mercado_usa_aprox_abierto():
            logger.debug("[scheduler] Mercado cerrado - omitiendo ciclo")
            continue
        try:
            logger.info("[scheduler] Ciclo delta cada 15 min (mercado abierto)")
            ejecutar_ingesta(forzar_completa=False)
        except Exception as exc:
            logger.exception("[scheduler] Fallo en ciclo: %s", exc)


def start_screener_scheduler() -> None:
    global _thread
    if _thread and _thread.is_alive():
        return
    _stop.clear()
    _thread = threading.Thread(target=_loop, name="screener-ingestor", daemon=True)
    _thread.start()
    logger.info("[scheduler] Activo - ciclo delta cada %d min en horario de mercado", INTERVALO_SEGUNDOS // 60)


def stop_screener_scheduler() -> None:
    _stop.set()
