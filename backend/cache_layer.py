"""Caché en memoria con TTL y stale-while-revalidate para Finnhub y yfinance."""

from __future__ import annotations

import inspect
import json
import logging
import threading
import time
from contextvars import ContextVar
from functools import wraps
from typing import Any, Callable

from cachetools import TTLCache
from fastapi import HTTPException
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger("avizor.cache")

TTL_FINNHUB_QUOTE = 30
TTL_FINNHUB_NEWS = 15 * 60
TTL_YF_CANDLES = 60 * 60
TTL_YF_FUNDAMENTALS = 24 * 60 * 60
TTL_STOOQ_CANDLES   = 60 * 60
TTL_FINNHUB_EARNINGS = 6 * 60 * 60
TTL_FINNHUB_RECO     = 6 * 60 * 60

BUCKET_TTL = {
    "finnhub_quote": TTL_FINNHUB_QUOTE,
    "finnhub_news": TTL_FINNHUB_NEWS,
    "yfinance_candles": TTL_YF_CANDLES,
    "yfinance_fundamentals": TTL_YF_FUNDAMENTALS,
    "stooq_candles":        TTL_STOOQ_CANDLES,
    "finnhub_earnings":     TTL_FINNHUB_EARNINGS,
    "finnhub_reco":         TTL_FINNHUB_RECO,
}

_lock = threading.Lock()
_fresh: dict[str, TTLCache] = {}
# Último valor bueno de cada clave, para servirlo si el origen falla. Acotado: antes era un
# dict sin límite que retenía para siempre cada DataFrame de cada ticker/periodo consultado.
_LAST_GOOD_MAX = 512
_LAST_GOOD_TTL = 48 * 60 * 60
_last_good: TTLCache = TTLCache(maxsize=_LAST_GOOD_MAX, ttl=_LAST_GOOD_TTL)


def _track(hit: bool = False, miss: bool = False, save: bool = False) -> None:
    try:
        from call_tracker import track_cache
        track_cache(hit=hit, miss=miss, save=save)
    except Exception:
        pass
_hits = 0
_misses = 0
_stale_hits = 0
_cache_status: ContextVar[str | None] = ContextVar("avizor_x_cache", default=None)


def set_cache_status(value: str | None) -> None:
    _cache_status.set(value)


def peek_cache_status() -> str | None:
    return _cache_status.get()


def _bucket_cache(bucket: str, ttl: int) -> TTLCache:
    cache = _fresh.get(bucket)
    if cache is None:
        cache = TTLCache(maxsize=512, ttl=ttl)
        _fresh[bucket] = cache
    return cache


def _key(namespace: str, raw: Any) -> str:
    try:
        payload = json.dumps(raw, sort_keys=True, default=str, ensure_ascii=False)
    except TypeError:
        payload = str(raw)
    return f"{namespace}|{payload}"


def remember(bucket: str, ttl: int, key: str, loader: Callable[[], Any]) -> tuple[Any, str]:
    """Devuelve (valor, HIT|MISS). Si el origen falla, reutiliza el último valor aunque haya caducado."""
    global _hits, _misses, _stale_hits
    cache_key = _key(bucket, key)
    now = time.time()
    with _lock:
        cache = _bucket_cache(bucket, ttl)
        if cache_key in cache:
            _hits += 1
            logger.info("cache HIT bucket=%s key=%s", bucket, key)
            _track(hit=True)
            return cache[cache_key], "HIT"
        if cache_key in _last_good:
            logger.info("cache EXPIRE bucket=%s key=%s", bucket, key)

    try:
        value = loader()
    except HTTPException as exc:
        stale = _take_stale(cache_key, bucket, key, exc.status_code >= 500 or exc.status_code == 404)
        if stale is not None:
            return stale, "HIT"
        raise
    except Exception:
        stale = _take_stale(cache_key, bucket, key, True)
        if stale is not None:
            return stale, "HIT"
        raise

    with _lock:
        _misses += 1
        cache = _bucket_cache(bucket, ttl)
        cache[cache_key] = value
        _last_good[cache_key] = (value, bucket, now + ttl)
    _track(miss=True, save=True)
    logger.info("cache MISS bucket=%s key=%s ttl=%ss", bucket, key, ttl)
    return value, "MISS"


def _take_stale(cache_key: str, bucket: str, key: str, allowed: bool) -> Any | None:
    global _hits, _stale_hits
    if not allowed:
        return None
    with _lock:
        saved = _last_good.get(cache_key)
        if saved is None:
            return None
        _stale_hits += 1
        _hits += 1
    logger.info("cache STALE bucket=%s key=%s (origen no disponible, sirvo el último valor)", bucket, key)
    return saved[0]


def cached_response(ttl: int, bucket: str = "default"):
    """Envuelve un endpoint síncrono. La firma pública no cambia. Marca HIT o MISS para el header X-Cache."""

    def decorator(fn: Callable) -> Callable:
        signature = inspect.signature(fn)

        @wraps(fn)
        async def wrapper(*args, **kwargs):
            key = {"args": args, "kwargs": kwargs}
            value, origin = await run_in_threadpool(
                lambda: remember(bucket, ttl, _key(fn.__qualname__, key), lambda: fn(*args, **kwargs)),
            )
            set_cache_status(origin)
            return value

        wrapper.__signature__ = signature
        return wrapper

    return decorator


def cache_stats() -> dict[str, Any]:
    now = time.time()
    with _lock:
        total = _hits + _misses
        buckets: dict[str, Any] = {}
        for name, ttl in BUCKET_TTL.items():
            soonest: float | None = None
            entries = 0
            for _cache_key, (_value, slot_bucket, expires_at) in list(_last_good.items()):
                if slot_bucket != name:
                    continue
                entries += 1
                remaining = expires_at - now
                if remaining > 0 and (soonest is None or remaining < soonest):
                    soonest = remaining
            buckets[name] = {
                "ttl_seconds": ttl,
                "entries": entries,
                "next_expiry_seconds": round(soonest, 1) if soonest is not None else None,
            }
        return {
            "entries": len(_last_good),
            "hits": _hits,
            "misses": _misses,
            "stale_hits": _stale_hits,
            "hit_rate": round(_hits / total, 4) if total else 0.0,
            "buckets": buckets,
        }
