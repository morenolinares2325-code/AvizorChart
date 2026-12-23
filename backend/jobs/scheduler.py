"""
Actualizacion horaria del cache del screener en horario de mercado USA.

Por que cada hora y no cada 15 minutos (como antes):
las temporalidades que ofrece el screener son 4H, 1D y 1S, y el 4H se
construye re-muestreando la serie de 1 hora. Hasta que
no cierra una vela horaria nueva no hay literalmente ningun dato nuevo que
calcular, asi que refrescar cada 15 min gastaba 4 llamadas a yfinance para
obtener el mismo resultado. Con el ciclo horario se puede escanear un universo
3 veces mayor gastando menos que antes.

Ademas, cada ciclo avanza la siembra del almacen historico (ohlcv_store) hasta
completar el universo, tambien con el mercado cerrado: el historico no depende
de que la bolsa este abierta.
"""

from __future__ import annotations

import logging
import threading
from datetime import datetime, timezone

from jobs.ingestor import ejecutar_ingesta

logger = logging.getLogger("avizor.ingestor.scheduler")
_stop = threading.Event()
_thread: threading.Thread | None = None

INTERVALO_SEGUNDOS = 60 * 60  # 1 hora (igual que la vela base del screener)
_ultima_reingesta_fundamentales: datetime | None = None
_ultimo_refresco_universo: datetime | None = None


def refrescar_universo(forzar: bool = False) -> int:
    """
    Descarga la lista maestra de tickers NASDAQ + NYSE desde NASDAQ Trader y la
    guarda en backend/data/ticker_universe.json (lo que lee universe_builder).

    Sin esto, el screener se queda con la lista estática de ~1.531 tickers en
    vez del universo real (~5.000). Devuelve cuántos tickers quedaron guardados
    (0 si no se pudo).
    """
    from jobs.ticker_loader import UNIVERSE_FILE, download_universe, save_universe

    if not forzar and UNIVERSE_FILE.exists():
        try:
            import json
            actuales = json.loads(UNIVERSE_FILE.read_text(encoding="utf-8"))
            if isinstance(actuales, list) and len(actuales) >= 100:
                return len(actuales)
        except Exception:
            pass  # Archivo corrupto: se vuelve a descargar

    try:
        universo = download_universe(verbose=False)
        save_universe(universo)
        logger.info("[scheduler] Universo de tickers actualizado: %d símbolos", len(universo))
        return len(universo)
    except Exception as exc:
        logger.warning("[scheduler] No se pudo actualizar el universo de tickers: %s", exc)
        return 0


def _refrescar_universo_bg() -> None:
    """Refresco del universo en segundo plano (no bloquea el arranque)."""
    refrescar_universo(forzar=True)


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
    global _ultima_reingesta_fundamentales, _ultimo_refresco_universo
    while not _stop.is_set():
        _stop.wait(INTERVALO_SEGUNDOS)
        if _stop.is_set():
            break

        ahora = datetime.now(timezone.utc)

        # Refresco semanal del universo de tickers: domingos 19:00-20:00 UTC.
        # Va una hora antes que los fundamentales para que la re-ingesta ya
        # trabaje sobre la lista nueva de símbolos.
        if (
            ahora.weekday() == 6  # domingo
            and ahora.hour == 19
            and (_ultimo_refresco_universo is None
                 or (ahora - _ultimo_refresco_universo).days >= 6)
        ):
            _ultimo_refresco_universo = ahora
            threading.Thread(
                target=_refrescar_universo_bg,
                name="refresco-universo",
                daemon=True,
            ).start()

        # Re-ingesta semanal de fundamentales: domingos entre 20:00-21:00 UTC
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

        # Siembra del almacén histórico: se avanza con el mercado abierto o
        # cerrado, porque descargar velas pasadas no depende de la sesión. Al
        # completarse el universo deja de hacer nada por sí sola.
        try:
            from jobs.ingestor import sembrar_historico
            resultado = sembrar_historico()
            if resultado.get("sembrados"):
                logger.info(
                    "[scheduler] Siembra histórica: %d tickers, %d pendientes",
                    resultado["sembrados"], resultado["pendientes"],
                )
        except Exception as exc:
            logger.warning("[scheduler] Fallo sembrando histórico: %s", exc)

        if not _mercado_usa_aprox_abierto():
            # La bolsa americana está cerrada, pero la cripto cotiza 24/7:
            # se refresca solo ese grupo, que es lo único que puede moverse.
            try:
                logger.debug("[scheduler] Mercado cerrado - ciclo solo cripto")
                ejecutar_ingesta(solo_24_7=True)
            except Exception as exc:
                logger.exception("[scheduler] Fallo en ciclo 24/7: %s", exc)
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
