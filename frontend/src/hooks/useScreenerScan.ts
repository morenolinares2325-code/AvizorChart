"use client";

import { useEffect, useMemo, useState } from "react";
import type { FilterVariant, UniverseAsset } from "@/lib/mockScreenerData";
import {
  mapTimeframeForApi,
  postScreenerBarrido,
  type AgentesResponse,
  type ScreenerBarridoResponse,
} from "@/lib/screenerApi";
import {
  postScreenerEjecutar,
  type ScreenerMvpResult,
} from "@/lib/screenerMvpApi";
import { hydrateScreenerScanFromSession, saveScreenerResultsSession } from "@/lib/screenerResultsSession";
import { MULTI_CATALOG_STATS } from "@/lib/multiScreenerUniverse";
import {
  DEFAULT_SCREENER_FILTERS,
  filterUniverse,
  type CupoSize,
  type ScreenerDeliveryCount,
  type ScreenerFilters,
  takeTopCandidates,
} from "@/lib/screenerEngine";

const SCAN_MS = 600;

// ─── Helpers: mapear valores UI string → rangos numéricos para el backend ────

function rsiRange(val: string): { rsi_min?: number | null; rsi_max?: number | null } {
  switch (val) {
    case "os":         return { rsi_min: 0,   rsi_max: 30  };
    case "near-os":    return { rsi_min: 30,  rsi_max: 40  };
    case "neutral":    return { rsi_min: 40,  rsi_max: 60  };
    case "near-ob":    return { rsi_min: 60,  rsi_max: 70  };
    case "ob":         return { rsi_min: 70,  rsi_max: 100 };
    case "rising-os":  return { rsi_min: 25,  rsi_max: 50  };
    case "falling-ob": return { rsi_min: 50,  rsi_max: 80  };
    default:           return { rsi_min: null, rsi_max: null };
  }
}

function stochRange(val: string): { stoch_min?: number | null; stoch_max?: number | null } {
  switch (val) {
    case "os":        return { stoch_min: null, stoch_max: 20  };
    case "near-os":   return { stoch_min: 20,   stoch_max: 30  };
    case "neutral":   return { stoch_min: 30,   stoch_max: 70  };
    case "near-ob":   return { stoch_min: 70,   stoch_max: 80  };
    case "ob":        return { stoch_min: 80,   stoch_max: null };
    case "cross-up":  return { stoch_min: null, stoch_max: 30  };
    case "cross-down":return { stoch_min: 70,   stoch_max: null };
    default:          return { stoch_min: null, stoch_max: null };
  }
}

function williamsRange(val: string): { williams_min?: number | null; williams_max?: number | null } {
  switch (val) {
    case "os":      return { williams_min: null, williams_max: -80 };
    case "near-os": return { williams_min: -80,  williams_max: -60 };
    case "neutral": return { williams_min: -60,  williams_max: -40 };
    case "near-ob": return { williams_min: -40,  williams_max: -20 };
    case "ob":      return { williams_min: -20,  williams_max: null };
    default:        return { williams_min: null,  williams_max: null };
  }
}

function cciRange(val: string): { cci_min?: number | null; cci_max?: number | null } {
  switch (val) {
    case "os":          return { cci_min: null, cci_max: -100 };
    case "neutral":     return { cci_min: -100, cci_max: 100  };
    case "ob":          return { cci_min: 100,  cci_max: null };
    case "extreme-high":return { cci_min: 200,  cci_max: null };
    case "extreme-low": return { cci_min: null, cci_max: -200 };
    default:            return { cci_min: null,  cci_max: null };
  }
}

function adxRange(val: string): { adx_min?: number | null; adx_max?: number | null } {
  switch (val) {
    case "weak":       return { adx_min: null, adx_max: 20  };
    case "building":   return { adx_min: 20,   adx_max: 25  };
    case "strong":     return { adx_min: 25,   adx_max: null };
    case "very-strong":return { adx_min: 40,   adx_max: null };
    default:           return { adx_min: null,  adx_max: null };
  }
}

// ─── Helpers: filtros fundamentales UI → parámetros backend ──────────────────

function peParams(val: string): { pe_min?: number | null; pe_max?: number | null } {
  switch (val) {
    case "profitable": return { pe_min: 0.01, pe_max: null };
    case "low":        return { pe_min: 0.01, pe_max: 15   };
    case "mid":        return { pe_min: 15,   pe_max: 30   };
    case "high":       return { pe_min: 30,   pe_max: null };
    case "negative":   return { pe_min: null, pe_max: 0    };
    default:           return { pe_min: null, pe_max: null  };
  }
}

function capBandParam(val: string): string | null {
  const map: Record<string, string> = {
    mega: "mega", large: "large", mid: "mid", small: "small", micro: "micro",
  };
  return map[val] ?? null;
}


// ─── Helpers: mapear filtros avanzados UI → parámetros backend ───────────────

function bollingerParams(val: string): {
  bb_pct_b_min?: number | null; bb_pct_b_max?: number | null;
} {
  switch (val) {
    case "upper":      return { bb_pct_b_min: 75,   bb_pct_b_max: null };
    case "lower":      return { bb_pct_b_min: null,  bb_pct_b_max: 25   };
    case "mid":        return { bb_pct_b_min: 40,   bb_pct_b_max: 60   };
    default:           return { bb_pct_b_min: null,  bb_pct_b_max: null  };
  }
}

function vwapParams(val: string): {
  vwap_dist_min?: number | null; vwap_dist_max?: number | null;
} {
  switch (val) {
    case "above":       return { vwap_dist_min: 0.2,  vwap_dist_max: null };
    case "below":       return { vwap_dist_min: null,  vwap_dist_max: -0.2 };
    case "near-above":  return { vwap_dist_min: 0,    vwap_dist_max: 0.5  };
    case "near-below":  return { vwap_dist_min: -0.5, vwap_dist_max: 0    };
    case "vwap-reclaim":return { vwap_dist_min: -0.1, vwap_dist_max: 0.3  };
    default:            return { vwap_dist_min: null,  vwap_dist_max: null  };
  }
}

function ichimokuParam(val: string): {
  ichimoku_cloud?: string | null; ichimoku_tk?: string | null;
} {
  switch (val) {
    case "above-cloud":    return { ichimoku_cloud: "above" };
    case "below-cloud":    return { ichimoku_cloud: "below" };
    case "inside-cloud":   return { ichimoku_cloud: "inside" };
    case "cloud-breakout": return { ichimoku_cloud: "above" };
    case "tk-cross-bull":  return { ichimoku_tk: "alcista" };
    case "tk-cross-bear":  return { ichimoku_tk: "bajista" };
    default:               return {};
  }
}

function marketStructureParam(val: string): string | null {
  switch (val) {
    case "uptrend":   return "alcista";
    case "downtrend": return "bajista";
    case "ranging":   return "lateral";
    default:          return null;
  }
}

function volatilityParams(val: string): {
  hvol_min?: number | null; hvol_max?: number | null;
} {
  switch (val) {
    case "w-low":  return { hvol_min: null, hvol_max: 20 };
    case "w-mid":  return { hvol_min: 20,  hvol_max: 50 };
    case "w-high": return { hvol_min: 50,  hvol_max: null };
    case "m-low":  return { hvol_min: null, hvol_max: 25 };
    case "m-high": return { hvol_min: 60,  hvol_max: null };
    default:       return { hvol_min: null, hvol_max: null };
  }
}

// ─── Mapeo de sectores yfinance (inglés) → SectorName (español) ─────────────
const SECTOR_MAP: Record<string, string> = {
  "Technology":             "Tecnología",
  "Information Technology": "Tecnología",
  "Healthcare":             "Salud",
  "Health Care":            "Salud",
  "Financial Services":     "Financiero",
  "Financials":             "Financiero",
  "Consumer Defensive":     "Consumo",
  "Consumer Cyclical":      "Consumo",
  "Consumer Discretionary": "Consumo",
  "Consumer Staples":       "Consumo",
  "Industrials":            "Industrial",
  "Energy":                 "Energía",
};

// ─── Conversión ScreenerMvpResult → UniverseAsset ────────────────────────────
// Rellena con valores del backend y datos técnicos determinísticos mock para
// los campos que el backend SQLite no devuelve (pattern, squeeze, emaCross, etc.)
// Los datos determinísticos son estables por ticker (misma semilla → mismo resultado).
function tickerHash(ticker: string): number {
  return ticker.split("").reduce((acc, c, i) => acc + c.charCodeAt(0) * (i + 1), 0);
}

// Mapeo de patron_geo (backend español) → ChartPattern (frontend)
function mapPatron(patron: string | null | undefined): UniverseAsset["pattern"] {
  if (!patron) return "none";
  if (patron.includes("Doble Techo"))       return "double-top";
  if (patron.includes("Doble Suelo"))       return "double-bottom";
  if (patron.includes("Triángulo Simétrico")) return "triangle-sym";
  if (patron.includes("Cuña Ascendente"))   return "wedge-up";
  if (patron.includes("Cuña Descendente"))  return "wedge-down";
  if (patron.includes("Canal Alcista"))     return "channel";
  if (patron.includes("Canal Bajista"))     return "channel";
  if (patron.includes("Bandera Alcista"))   return "bull-flag";
  if (patron.includes("Bandera Bajista"))   return "bear-flag";
  if (patron.includes("Triángulo Asc"))     return "triangle-asc";
  if (patron.includes("Copa"))              return "cup-handle";
  if (patron.includes("HCH"))              return "hns";
  if (patron.includes("Pennant"))           return "pennant";
  return "none";
}

function mvpToAsset(r: ScreenerMvpResult): UniverseAsset {
  // Supertrend: usar cruce_supertrend para detectar flip, accion_setup para dirección
  const cruceSuper = r.cruce_supertrend ?? "neutro";
  const st: UniverseAsset["supertrend"] =
    cruceSuper === "alcista" ? "flip"
    : cruceSuper === "bajista" ? "flip"
    : r.accion_setup === "BUY" ? "bull"
    : r.accion_setup === "SELL" ? "bear"
    : "bull";

  // Derivar timing desde tipo_setup
  const timing: UniverseAsset["timing"] =
    r.tipo_setup === "ruptura_fresca"
      ? "exact-break"
      : r.tipo_setup === "inminente"
        ? "pre-break"
        : "idle";

  // EMA cross: derivar de cruce_ema del backend (precio vs EMA19)
  // "alcista" = precio cruzó EMA hacia arriba → emaCross "9/21"
  const cruceEma = r.cruce_ema ?? "neutro";
  const realEmaCross: UniverseAsset["emaCross"] =
    cruceEma === "alcista" ? "9/21"
    : "none";
  const realEma19Near = cruceEma === "alcista" || r.accion_setup === "BUY";

  // MACD: usar macd_hist real del backend
  const realMacdHist = r.macd_hist ?? 0;

  // changePct: usar cambio_pct real del backend
  const realChangePct = r.cambio_pct ?? 0;

  // Patrón: mapear desde patron_geo del backend
  const realPattern = mapPatron(r.patron);

  // keyLevelDistancePct: usar distancia_pct real del backend
  const realKeyLevel = r.distancia_pct != null ? Math.abs(r.distancia_pct) : 2.0;

  // Datos mock solo para campos sin equivalente en backend
  const h = tickerHash(r.ticker);
  const SQUEEZE = ["none", "none", "none", "ready", "expanding"] as const;
  const mockSqueeze    = SQUEEZE[h % SQUEEZE.length];
  const mockVwapDist   = ((h % 60) - 30) / 10;
  const mockBarsMA     = cruceEma !== "neutro" ? 1 : (h % 10) + 3; // si hay cruce reciente, barsSince=1
  const mockMaProx     = (h % 30) / 10;
  const mockObvAcc     = realMacdHist > 0;
  // regime basado en posición respecto a EMA200/SMA200 real
  const realRegime: UniverseAsset["regime"] =
    r.sobre_ema200 === true ? "risk-on"
    : r.sobre_ema200 === false ? "risk-off"
    : r.accion_setup === "BUY" ? "risk-on" : "risk-off";

  const mockAtrPct = (h % 50) / 10 + 0.5;

  return {
    ticker: r.ticker,
    name: r.ticker,
    assetClass: "equity",
    last: r.precio,
    changePct: realChangePct,
    volume: r.volumen ?? 0,
    rvol: r.vol_relativo ?? 1,
    score: r.score,
    squeeze: mockSqueeze,
    emaCross: realEmaCross,
    vertexDistancePct: (h % 20) / 10,
    regime: realRegime,
    volatilityPct: r.hvol_pct ?? mockAtrPct * 2,
    adrPct: mockAtrPct * 1.5,
    atrPct: mockAtrPct,
    keyLevelDistancePct: realKeyLevel,
    supertrend: st,
    supertrendPreset: "14/2",
    ema19Near: r.sobre_ema50 ?? realEma19Near,
    rsi: r.rsi ?? 50,
    macdHist: realMacdHist,
    volumePressure: realMacdHist > 0 ? "buy" : realMacdHist < 0 ? "sell" : "balanced",
    epsAccelerating: h % 3 === 0,
    daysToEarnings: (h % 60) + 1,
    pattern: realPattern,
    timing,
    setupRR: 2,
    hoursToHighImpactNews: null,
    compatibleRiskPct: 1,
    maxDrawdownOk: 0,
    profitTargetLoadPct: 0,
    btcCorrelation: ((h % 20) - 10) / 10,
    pe: r.pe_ratio ?? 0,
    forwardPe: 0,
    peg: r.peg ?? 0,
    epsGrowthYoy: r.eps_growth ?? 0,
    salesGrowthYoy: r.sales_growth ?? 0,
    debtEquity: r.debt_equity ?? 0,
    fcfPositive: r.fcf_positive ?? false,
    operatingMargin: r.operating_margin ?? 0,
    stochK: r.stoch_k ?? 50,
    williamsR: r.williams_r ?? -50,
    cci: r.cci ?? 0,
    adx: r.adx ?? 20,
    vwapDistancePct: r.vwap_dist_pct ?? mockVwapDist,
    obvAccumulating: realMacdHist > 0,
    barsSinceMaCross: mockBarsMA,
    maProximityPct: mockMaProx,
    setupTimeframe: "1D",
    capBand: (r.cap_band as UniverseAsset["capBand"]) ?? undefined,
    sector: (SECTOR_MAP[r.sector ?? ""] ?? r.sector) as UniverseAsset["sector"],
    // Indicadores extendidos
    bbPctB: r.bb_pct_b ?? 50,
    hvolPct: r.hvol_pct ?? mockAtrPct * 16,
    ichimokuSignal: r.ichimoku_signal ?? "neutro",
    ichimokuCloud: r.ichimoku_cloud ?? "inside",
    ichimokuTk: r.ichimoku_tk ?? "neutro",
    marketStructure: r.market_structure ?? "lateral",
  };
}

// Mapeo de uiQuickVolume a volumen mínimo numérico
const VOLUME_MAP: Record<string, number> = {
  "500k": 500_000,
  "1m": 1_000_000,
  "5m": 5_000_000,
  "10m": 10_000_000,
};

export type ScreenerScanPhase = "idle" | "cribado" | "ia" | "done" | "error";

export interface ScreenerScanMeta {
  phase: ScreenerScanPhase;
  barrido: ScreenerBarridoResponse | null;
  agentes: AgentesResponse | null;
  message: string | null;
}

export interface ScreenerScanSummary {
  hasScanned: boolean;
  /** Acciones del universo barridas antes del filtro (SQLite). */
  universeScanned?: number;
  reviewedCount: number;
  elegidasCount: number;
  leadTicker: string | null;
  /** Semilla estable por ejecución para frases del ojeador. */
  narrativeSeed?: number;
}

export interface UseScreenerScanOptions {
  restoreFromSession?: boolean;
}

export function useScreenerScan(
  universe: UniverseAsset[],
  variant: FilterVariant,
  options?: UseScreenerScanOptions,
) {
  const hydrated =
    options?.restoreFromSession === true ? hydrateScreenerScanFromSession(variant) : null;

  const [draft, setDraft] = useState<ScreenerFilters>(() =>
    hydrated
      ? {
          ...DEFAULT_SCREENER_FILTERS,
          scanDeliveryCount: Math.min(
            10,
            Math.max(1, hydrated.scanSummary.elegidasCount),
          ) as ScreenerDeliveryCount,
        }
      : DEFAULT_SCREENER_FILTERS,
  );
  const [applied, setApplied] = useState<ScreenerFilters>(() =>
    hydrated
      ? {
          ...DEFAULT_SCREENER_FILTERS,
          scanDeliveryCount: Math.min(
            10,
            Math.max(1, hydrated.scanSummary.elegidasCount),
          ) as ScreenerDeliveryCount,
        }
      : DEFAULT_SCREENER_FILTERS,
  );
  const [scanning, setScanning] = useState(false);
  const [hasScanned, setHasScanned] = useState(() => hydrated?.hasScanned ?? false);
  const [selected, setSelected] = useState<string[]>(() => hydrated?.selected ?? []);
  // Resultados reales del backend SQLite (vacío hasta primer cribado)
  const [backendRanked, setBackendRanked] = useState<UniverseAsset[]>(() => hydrated?.backendRanked ?? []);
  const [meta, setMeta] = useState<ScreenerScanMeta>(() =>
    hydrated
      ? { phase: "done", barrido: null, agentes: null, message: null }
      : { phase: "idle", barrido: null, agentes: null, message: null },
  );
  const [scanSummary, setScanSummary] = useState<ScreenerScanSummary>(
    () =>
      hydrated?.scanSummary ?? {
        hasScanned: false,
        reviewedCount: 0,
        elegidasCount: 0,
        leadTicker: null,
      },
  );

  // rankedAll: multi siempre sobre catálogo local; equity sobre SQLite + refinado UI.
  const rankedAll = useMemo(() => {
    if (variant === "multi") {
      return filterUniverse(universe, draft, variant);
    }
    if (backendRanked.length > 0) {
      const universeMap = new Map(universe.map((a) => [a.ticker, a]));
      const enriched = backendRanked.map((backendAsset) => {
        const local = universeMap.get(backendAsset.ticker);
        if (!local) return backendAsset;
        return {
          ...backendAsset,
          name: local.name !== backendAsset.ticker ? local.name : backendAsset.name,
        };
      });
      return filterUniverse(enriched, draft, variant);
    }
    return filterUniverse(universe, draft, variant);
  }, [universe, draft, variant, backendRanked]);

  const previewCount = useMemo(() => rankedAll.length, [rankedAll]);

  // Antes de escanear no mostramos nada (evitar confusión con datos mock)
  const ranked = useMemo(() => {
    if (!hasScanned) return [];
    return takeTopCandidates(rankedAll, draft.scanDeliveryCount);
  }, [rankedAll, draft.scanDeliveryCount, hasScanned]);

  useEffect(() => {
    const live = new Set(ranked.map((asset) => asset.ticker));
    setSelected((current) => current.filter((ticker) => live.has(ticker)));
  }, [ranked]);

  async function runScan() {
    if (scanning) {
      return;
    }
    setScanning(true);
    setMeta({ phase: "cribado", barrido: null, agentes: null, message: null });

    await new Promise((resolve) => window.setTimeout(resolve, SCAN_MS));

    const next = draft;
    setApplied(next);

    // ── Preparar parámetros para el backend SQLite ──────────────────────────
    const apiTf = mapTimeframeForApi(next.timeframe);
    const sesgo: "any" | "buy" | "sell" =
      next.uiQuickSide === "buy" ? "buy"
      : next.uiQuickSide === "sell" ? "sell"
      : "any";
    const minPrice = next.minPrice.trim() === "" ? null : Number(next.minPrice);
    const maxPrice = next.maxPrice.trim() === "" ? null : Number(next.maxPrice);
    const volFloor = VOLUME_MAP[next.uiQuickVolume] ?? null;
    // SMA 200: activar si el filtro de quick-sma pide precio encima de SMA200
    const sobreSma200 =
      next.uiQuickSma === "price-above-sma200" ||
      next.uiEma50200 === "price-above-sma200";

    // ── Mapear filtros técnicos del UI a rangos numéricos ──────────────────
    // Prioridad RSI: si hay módulo técnico RSI en technicals, usa su rango para el backend.
    // Así se evita el conflicto uiRsi=os (RSI<30 en backend) vs módulo 30-70 (local) → 0 resultados.
    const rsiTechnicalModule = next.technicals.find(m => m.kind === "rsi");
    let rsiParams: { rsi_min?: number | null; rsi_max?: number | null };
    if (rsiTechnicalModule && rsiTechnicalModule.kind === "rsi") {
      const mod = rsiTechnicalModule;
      if (mod.divergence === "none") {
        rsiParams = { rsi_min: mod.oversold, rsi_max: mod.overbought };
      } else {
        // Con divergencia necesitamos todos los activos; el filtro local lo afina
        rsiParams = { rsi_min: null, rsi_max: null };
      }
    } else {
      rsiParams = rsiRange(next.uiRsi ?? "any");
    }
    const stochParams    = stochRange(next.uiStoch ?? "any");
    const williamsParams = williamsRange(next.uiWilliams ?? "any");
    const cciParams      = cciRange(next.uiCci ?? "any");
    const adxParams      = adxRange(next.uiAdx ?? "any");
    const sp500Only      = next.uiUniverse === "sp500";

    // ── Mapear filtros fundamentales del UI a parámetros backend ───────────
    const peP          = peParams(next.uiPe ?? "any");
    const capBandP     = capBandParam(next.uiCapBand ?? "any");
    const pegMax       = (next.uiPeg === "low" || next.uiPeg === "value") ? 1.5 : null;
    const epsCrec      = next.uiEpsGrowth === "growing" || next.uiEpsGrowth === "accelerating";
    const salesCrec    = next.uiSalesGrowth === "growing" || next.uiSalesGrowth === "positive";
    const fcfPos       = next.uiDividend === "pays";
    const deudaMax     = next.uiDebtEquity === "low" ? 50
                       : next.uiDebtEquity === "mid" ? 100
                       : next.uiDebtEquity === "high" ? 200
                       : null;


    // ── Mapear filtros avanzados UI → parámetros backend ──────────────────
    const bbP         = bollingerParams(next.uiBollinger ?? "any");
    const vwapP       = vwapParams(next.uiVwap ?? "any");
    const ichimokuP   = ichimokuParam(next.uiIchimoku ?? "any");
    const mktStr      = marketStructureParam(next.uiMarketStructure ?? "any");
    const hvolP       = volatilityParams(next.uiVolatility ?? "any");

    let message: string | null = null;

    const persistScan = (
      payload: {
        reviewedCount: number;
        delivered: UniverseAsset[];
        leadTicker: string | null;
        universeScanned?: number;
      },
      sessionMessage: string | null,
    ) => {
      setScanSummary({
        hasScanned: true,
        universeScanned: payload.universeScanned,
        reviewedCount: payload.reviewedCount,
        elegidasCount: payload.delivered.length,
        leadTicker: payload.leadTicker,
        narrativeSeed: Date.now(),
      });
      saveScreenerResultsSession({
        variant,
        timeframe: next.timeframe,
        scannedAt: Date.now(),
        reviewedCount: payload.reviewedCount,
        elegidasCount: payload.delivered.length,
        elegidas: payload.delivered,
        selectedTickers: payload.delivered.map((a) => a.ticker),
        leadTicker: payload.leadTicker,
        message: sessionMessage,
      });
    };

    try {
      // ── Multiactivo: catálogo local (sin SQLite de acciones USA) ───────────
      if (variant === "multi") {
        setBackendRanked([]);
        const rankedLocal = filterUniverse(universe, next, variant);
        const delivered = takeTopCandidates(rankedLocal, next.scanDeliveryCount);
        setSelected(delivered.map((asset) => asset.ticker));
        setHasScanned(true);
        const leadTicker = delivered[0]?.ticker ?? null;
        message = `Cribado multiactivo · ${MULTI_CATALOG_STATS.forex} FX, ${MULTI_CATALOG_STATS.crypto} cripto, índices y metales (${MULTI_CATALOG_STATS.total} instrumentos).`;
        persistScan(
          {
            reviewedCount: rankedLocal.length,
            delivered,
            leadTicker,
            universeScanned: universe.length,
          },
          message,
        );
        setMeta({ phase: delivered.length > 0 ? "done" : "error", barrido: null, agentes: null, message });
        setScanning(false);
        return;
      }

      // ── Fase 1: cribado SQLite (rápido, caché local) ──────────────────────
      const sqliteRes = await postScreenerEjecutar({
        timeframe: next.timeframe,
        top_n: Math.min(500, Math.max(next.scanDeliveryCount * 40, 100)), // más candidatos para filtrado local de patrones/técnicos
        score_minimo: 0,
        sesgo,
        precio_min: Number.isFinite(minPrice) ? minPrice : null,
        precio_max: Number.isFinite(maxPrice) ? maxPrice : null,
        volumen_min: Number.isFinite(volFloor) ? volFloor : null,
        sobre_sma200: sobreSma200,
        ...rsiParams,
        ...stochParams,
        ...williamsParams,
        ...cciParams,
        ...adxParams,
        sp500_only: sp500Only,
        // Fundamentales
        cap_band:       capBandP ?? undefined,
        ...peP,
        peg_max:        pegMax,
        eps_creciendo:  epsCrec || undefined,
        sales_creciendo:salesCrec || undefined,
        fcf_positivo:   fcfPos || undefined,
        deuda_max:      deudaMax,
        // Filtros avanzados → backend SQLite (cubren todo el universo, no solo top 500)
        ...bbP,
        ...vwapP,
        ...ichimokuP,
        market_structure: mktStr ?? undefined,
        ...hvolP,
      });

      if (typeof console !== "undefined") {
        console.info("[Ojeador] Cribado SQLite", {
          universo: sqliteRes.total_universo,
          tras_filtros: sqliteRes.total,
          tf: sqliteRes.timeframe,
        });
      }

      const converted = sqliteRes.resultados.map(mvpToAsset);
      setBackendRanked(converted);

      const filtered = filterUniverse(converted, next, variant);
      const delivered = takeTopCandidates(filtered, next.scanDeliveryCount);
      setSelected(delivered.map((asset) => asset.ticker));
      setHasScanned(true);

      const leadTicker = delivered[0]?.ticker ?? null;
      persistScan(
        {
          reviewedCount: filtered.length,
          delivered,
          leadTicker,
          universeScanned: sqliteRes.total_universo,
        },
        null,
      );
      setMeta({ phase: "done", barrido: null, agentes: null, message: null });
    } catch (err) {
      // ── Fallback: filtro local sobre universo mock ─────────────────────────
      console.warn("[Ojeador] Backend SQLite no disponible, usando filtro local:", err);
      const rankedLocal = filterUniverse(universe, next, variant);
      const delivered = takeTopCandidates(rankedLocal, next.scanDeliveryCount);
      setBackendRanked([]); // volver al universo local
      setSelected(delivered.map((asset) => asset.ticker));
      setHasScanned(true);

      const leadTicker = delivered[0]?.ticker ?? null;
      message = `Caché SQLite no disponible. Cribado local: ${delivered.length} acciones (top ${next.scanDeliveryCount}).`;
      persistScan({ reviewedCount: rankedLocal.length, delivered, leadTicker }, message);
      setMeta({
        phase: delivered.length > 0 ? "done" : "error",
        barrido: null,
        agentes: null,
        message,
      });

      // Intentar barrido legacy como último recurso
      try {
        const barrido = await postScreenerBarrido({
          timeframe: apiTf,
          limite_universo: Math.min(500, Math.max(next.scanDeliveryCount * 40, 120)),
          limite_entrega: next.scanDeliveryCount,
          score_minimo: 28,
          sesgo,
          solo_alcistas: false,
          precio_min: Number.isFinite(minPrice ? Number(minPrice) : null) ? Number(minPrice) : null,
          precio_max: Number.isFinite(maxPrice ? Number(maxPrice) : null) ? Number(maxPrice) : null,
          volumen_min: volFloor ?? null,
        });
        message = `Cribado legacy: ${delivered.length} locales + ${barrido.total_candidatas} API candidatas.`;
        setMeta({ phase: "done", barrido, agentes: null, message });
      } catch {
        // ya se manejó arriba
      }
    }

    setScanning(false);
  }

  function toggle(ticker: string) {
    setSelected((current) =>
      current.includes(ticker) ? current.filter((item) => item !== ticker) : [...current, ticker],
    );
  }

  function toggleAll() {
    if (selected.length === ranked.length && ranked.length > 0) {
      setSelected([]);
      return;
    }
    setSelected(ranked.map((asset) => asset.ticker));
  }

  function markTop(size: CupoSize) {
    const capped = Math.min(10, size) as ScreenerDeliveryCount;
    setDraft((current) => ({ ...current, scanDeliveryCount: capped }));
    setSelected(takeTopCandidates(rankedAll, capped).map((asset) => asset.ticker));
  }

  const cupo = applied.scanDeliveryCount as CupoSize;

  return {
    draft,
    setDraft,
    applied,
    ranked,
    rankedAll,
    scanning,
    hasScanned,
    runScan,
    selected,
    toggle,
    toggleAll,
    cupo,
    markTop,
    meta,
    scanSummary,
    previewCount,
    setCupo: (size: CupoSize) =>
      setDraft((current) => ({
        ...current,
        scanDeliveryCount: Math.min(10, size) as ScreenerDeliveryCount,
      })),
  };
}
