"""
[SIN USO] Este router ya no se registra en main.py: definía la misma ruta que
api/screener.py (POST /api/agentes/{ticker}/despacho/{slot}), que es la que siempre
respondía. Los datos extra que calculaba aquí (soporte, resistencia, cambio 20 velas,
industria, PER forward) se han llevado a api/screener.py. Se puede borrar.

Router — Mesa de Agentes / Despachos IA
Endpoint: POST /api/agentes/{ticker}/despacho/{slot}
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

from modulos.agentes import ejecutar_despacho

router = APIRouter(prefix="/api/agentes", tags=["agentes-mesa"])


# ── Modelos ───────────────────────────────────────────────────────────────

class DespachoBody(BaseModel):
    """Body para el despacho del director (diana): resúmenes del equipo."""
    marcus:  Optional[str] = None
    elena:   Optional[str] = None
    viktor:  Optional[str] = None


# ── Helper: recoge datos de mercado para los dictámenes ──────────────────

def _fetch_datos(ticker: str) -> dict:
    """Recopila datos OHLCV + fundamentales + sentimiento vía yfinance."""
    try:
        import yfinance as yf
        import numpy as np

        t = yf.Ticker(ticker)
        info = t.info or {}
        hist = t.history(period="6mo", interval="1d")

        if hist.empty:
            return {"precio": 0, "_sin_datos": True}

        close = hist["Close"].dropna()
        high  = hist["High"].dropna()
        low   = hist["Low"].dropna()
        vol   = hist["Volume"].dropna()

        precio = float(close.iloc[-1])

        # ── RSI 14 ──
        rsi_val: Optional[float] = None
        if len(close) >= 15:
            delta = close.diff().dropna()
            gain = delta.clip(lower=0).rolling(14).mean()
            loss = (-delta.clip(upper=0)).rolling(14).mean()
            rs   = gain / loss.replace(0, 1e-9)
            rsi_val = round(float(100 - 100 / (1 + rs.iloc[-1])), 1)

        # ── EMA ──
        ema19 = float(close.ewm(span=19, adjust=False).mean().iloc[-1]) if len(close) >= 10 else None
        ema50 = float(close.ewm(span=50, adjust=False).mean().iloc[-1]) if len(close) >= 20 else None

        # ── ATR 14 ──
        atr_val: Optional[float] = None
        if len(hist) >= 15:
            prev_close = close.shift(1)
            tr = np.maximum.reduce([
                (high - low).values,
                np.abs(high.values - prev_close.values),
                np.abs(low.values  - prev_close.values),
            ])
            atr_val = round(float(np.convolve(tr, np.ones(14)/14, mode="valid")[-1]), 2)

        # ── Cruces ──
        cruce_ema       = "alcista" if ema19 and precio > ema19 else "bajista"
        cruce_ema50     = "alcista" if ema50 and precio > ema50 else "bajista"
        cruce_supertrend = "alcista" if cruce_ema == "alcista" else "bajista"

        # ── MACD simple ──
        ema12 = float(close.ewm(span=12, adjust=False).mean().iloc[-1])
        ema26 = float(close.ewm(span=26, adjust=False).mean().iloc[-1])
        macd  = ema12 - ema26
        cruce_macd = "positivo" if macd > 0 else "negativo"

        # ── Volumen vs media ──
        vol_media = float(vol.tail(20).mean()) if len(vol) >= 20 else None
        vol_ratio = round(float(vol.iloc[-1]) / vol_media, 2) if vol_media else "N/D"

        # ── Soporte / resistencia aproximados ──
        soporte    = round(float(close.tail(20).min()), 2)
        resistencia= round(float(close.tail(20).max()), 2)

        # ── Cambio 20 velas ──
        cambio_pct = round((precio / float(close.iloc[-20]) - 1) * 100, 1) if len(close) >= 20 else 0.0

        # ── Ejecución ──
        sl  = round(precio - (atr_val or precio * 0.03) * 2.0, 2)
        tp1 = round(precio + (atr_val or precio * 0.03) * 3.0, 2)
        tp2 = round(precio + (atr_val or precio * 0.03) * 5.0, 2)
        riesgo_dinero = round(precio - sl, 2)
        ratio_rb = round((tp1 - precio) / max(precio - sl, 0.01), 2)

        return {
            # ── Precio y técnicos ──
            "precio":           round(precio, 2),
            "rsi":              rsi_val,
            "atr":              atr_val,
            "cruce_ema":        cruce_ema,
            "cruce_ema50":      cruce_ema50,
            "cruce_supertrend": cruce_supertrend,
            "cruce_macd":       cruce_macd,
            "vol_relativo":     vol_ratio,
            "patron":           "N/D",
            "fiabilidad":       "N/D",
            "nivel_clave":      soporte,
            "cambio_pct_20":    cambio_pct,
            "soporte":          soporte,
            "resistencia":      resistencia,
            # ── Fundamentales (yfinance info) ──
            "sector":           info.get("sector") or "N/D",
            "industria":        info.get("industry") or "N/D",
            "per":              round(float(info.get("trailingPE") or 0), 1) or "N/D",
            "per_fwd":          round(float(info.get("forwardPE") or 0), 1) or "N/D",
            "roe":              round((info.get("returnOnEquity") or 0) * 100, 1),
            "margen_neto":      round((info.get("profitMargins") or 0) * 100, 1),
            "deuda":            round(float(info.get("debtToEquity") or 0), 1) or "N/D",
            "crec_ventas":      round((info.get("revenueGrowth") or 0) * 100, 1),
            # ── Macro ──
            "pais":             info.get("country") or "EE.UU.",
            "beta":             round(float(info.get("beta") or 1.0), 2),
            "earnings_date":    _safe_date(info.get("earningsDate")),
            "dividend_date":    _safe_date(info.get("exDividendDate")),
            "score":            _calc_score(rsi_val, cruce_ema, cruce_macd, ratio_rb),
            # ── Sentimiento ──
            "held_institutions": f"{round((info.get('heldPercentInstitutions') or 0)*100, 1)}%",
            "held_insiders":     f"{round((info.get('heldPercentInsiders') or 0)*100, 1)}%",
            "short_pct_float":   f"{round((info.get('shortPercentOfFloat') or 0)*100, 1)}%",
            "short_ratio":       info.get("shortRatio") or "N/D",
            "recommendation_mean": info.get("recommendationKey") or "N/D",
            # ── Riesgo / ejecución ──
            "accion":            "BUY" if cruce_ema == "alcista" and (rsi_val or 50) < 70 else "WAIT",
            "modalidad":         "limit",
            "entrada":           round(precio, 2),
            "sl":                sl,
            "tp1":               tp1,
            "tp2":               tp2,
            "ratio_rb":          ratio_rb,
            "acciones":          1,
            "riesgo_max_dinero": riesgo_dinero,
            # ── Scout / screener ──
            "tipo_setup":        "breakout" if cambio_pct > 2 else "consolidación",
            "estado_visual":     "activo",
            "distancia_pct":     round(abs((precio - soporte) / soporte * 100), 1),
            "distancia_atr":     round(abs(precio - soporte) / max(atr_val or 1, 0.01), 1),
            # ── Seguimiento ──
            "nivel_entrada":     round(precio, 2),
            "distancia_entrada_pct": 0.0,
        }
    except Exception as exc:
        return {"precio": 0, "_error_datos": str(exc)}


def _safe_date(val) -> str:
    if not val:
        return "N/D"
    if isinstance(val, list):
        val = val[0] if val else None
    if not val:
        return "N/D"
    try:
        import datetime
        if isinstance(val, (int, float)):
            return datetime.datetime.fromtimestamp(val).strftime("%Y-%m-%d")
        return str(val)[:10]
    except Exception:
        return "N/D"


def _calc_score(rsi, cruce_ema, cruce_macd, ratio_rb) -> int:
    score = 50
    if cruce_ema == "alcista":  score += 15
    if cruce_macd == "positivo": score += 10
    if rsi and 40 <= rsi <= 65: score += 10
    if isinstance(ratio_rb, float) and ratio_rb >= 2: score += 15
    return min(score, 100)


# ── Ruta: despacho individual ─────────────────────────────────────────────

@router.post("/{ticker}/despacho/{slot}")
async def despacho_agente(
    ticker:    str,
    slot:      str,
    timeframe: str = "1D",
    body:      DespachoBody = DespachoBody(),
):
    """Genera el dictamen de un personaje de la Mesa para un ticker dado."""
    ticker = ticker.upper().strip()
    slot   = slot.lower().strip()

    datos = _fetch_datos(ticker)
    datos["timeframe"] = timeframe
    if datos.get("precio", 0) == 0:
        raise HTTPException(
            status_code=503,
            detail=f"No se pudieron obtener datos de mercado para '{ticker}'. "
                   f"Verifica que el símbolo es correcto. {datos.get('_error_datos','')}"
        )

    resumen_equipo = None
    if slot == "diana":
        resumen_equipo = {
            "marcus": body.marcus or "N/D",
            "elena":  body.elena  or "N/D",
            "viktor": body.viktor or "N/D",
        }

    try:
        resultado = ejecutar_despacho(slot, ticker, datos, resumen_equipo)
        return resultado
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
