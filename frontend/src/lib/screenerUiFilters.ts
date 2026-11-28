import { resolveUsEquityListing } from "@/lib/chartUniverse";
import { ANY } from "@/lib/screenerFilterOptions";
import type { ChartPattern, UniverseAsset } from "@/lib/mockScreenerData";
import {
  DEFAULT_FUNDED_RISK,
  DEFAULT_SCREENER_FILTERS,
  getActiveAccountRisk,
  type ScreenerFilters,
} from "@/lib/screenerEngine";

export function countActiveSidebarFilters(filters: ScreenerFilters): number {
  let n = 0;
  const def = defaultUiSnapshot();
  const keys = Object.keys(def) as (keyof typeof def)[];
  for (const key of keys) {
    if (filters[key] !== def[key]) {
      n += 1;
    }
  }
  if (filters.minPrice.trim() || filters.maxPrice.trim()) n += 1;
  if (filters.uiQuickVolume !== ANY) n += 1;
  if (
    filters.uiQuickMoveWindow !== "any" &&
    filters.uiQuickMoveMinPct.trim() !== ""
  ) {
    n += 1;
  }
  if (filters.uiQuickSma !== "any") n += 1;
  if (filters.uiQuickSide !== "any") n += 1;
  if (filters.scanDeliveryCount !== DEFAULT_SCREENER_FILTERS.scanDeliveryCount) n += 1;
  if (filters.minMarketCapB.trim() || filters.maxMarketCapB.trim()) n += 1;
  if (filters.skipHighImpactNews !== true) n += 1;
  if (filters.accountMode === "funded") n += 1;
  if (filters.personalAccountBalance !== DEFAULT_SCREENER_FILTERS.personalAccountBalance) n += 1;
  if (filters.fundedAccountBalance !== DEFAULT_SCREENER_FILTERS.fundedAccountBalance) n += 1;
  if (JSON.stringify(filters.fundedRisk) !== JSON.stringify(DEFAULT_FUNDED_RISK)) n += 1;
  if (filters.technicals.length > 0) n += filters.technicals.length;
  if (filters.fundamentals.length > 0) n += filters.fundamentals.length;
  if (filters.patterns.length > 0) n += filters.patterns.length;
  return n;
}

function defaultUiSnapshot() {
  return {
    uiAvgVolume: ANY,
    uiRvol: ANY,
    uiChangeToday: ANY,
    uiGap: ANY,
    uiAtrBand: ANY,
    uiRsi: ANY,
    uiSupertrend: ANY,
    uiEma921: ANY,
    uiEma50200: ANY,
    uiSqueeze: ANY,
    uiBollinger: ANY,
    uiMacd: ANY,
    uiUniverse: ANY,
    uiSector: ANY,
    uiCapBand: ANY,
    uiPe: ANY,
    uiEarnings: ANY,
    uiShortFloat: ANY,
    uiInsider: ANY,
    uiAnalyst: ANY,
    uiDividend: ANY,
    uiChartPattern: ANY,
    uiDivergence: ANY,
    uiCandle: ANY,
    uiIchimoku: ANY,
    uiMarketStructure: ANY,
    uiOrderBlock: ANY,
    avizorState: "any" as const,
    maxConcurrentPositions: "5",
  };
}

function capBandFromFilter(value: string): UniverseAsset["capBand"] | null {
  if (value === "mega") return "mega";
  if (value === "large") return "large";
  if (value === "mid") return "mid";
  if (value === "small") return "small";
  if (value === "micro") return "small";
  return null;
}

export function matchesUiSidebarFilters(asset: UniverseAsset, filters: ScreenerFilters): boolean {
  const minCap = parseOptional(filters.minMarketCapB);
  const maxCap = parseOptional(filters.maxMarketCapB);
  if (minCap !== null || maxCap !== null) {
    const estB = capEstimateB(asset);
    if (minCap !== null && estB < minCap) return false;
    if (maxCap !== null && estB > maxCap) return false;
  }

  if (filters.uiAvgVolume !== ANY) {
    const floors: Record<string, number> = {
      "100k": 100_000,
      "500k": 500_000,
      "1m": 1_000_000,
      "5m": 5_000_000,
      "10m": 10_000_000,
      "50m": 50_000_000,
    };
    const floor = floors[filters.uiAvgVolume] ?? 0;
    if (asset.volume < floor) return false;
  }

  if (filters.uiRvol !== ANY) {
    const min = Number(filters.uiRvol);
    if (Number.isFinite(min) && asset.rvol < min) return false;
  }

  if (filters.uiChangeToday !== ANY) {
    const c = asset.changePct;
    const map: Record<string, boolean> = {
      gt0: c > 0,
      gt1: c > 1,
      gt2: c > 2,
      gt3: c > 3,
      gt5: c > 5,
      lt0: c < 0,
      "lt-1": c < -1,
      "lt-2": c < -2,
      "lt-3": c < -3,
    };
    if (!map[filters.uiChangeToday]) return false;
  }

  if (filters.uiGap !== ANY) {
    const g = asset.changePct;
    const ok =
      (filters.uiGap === "up1" && g > 1) ||
      (filters.uiGap === "up2" && g > 2) ||
      (filters.uiGap === "dn1" && g < -1) ||
      (filters.uiGap === "dn2" && g < -2) ||
      (filters.uiGap === "flat" && Math.abs(g) < 0.35);
    if (!ok) return false;
  }

  if (filters.uiAtrBand !== ANY) {
    const a = asset.atrPct;
    const ok =
      (filters.uiAtrBand === "low" && a < 1) ||
      (filters.uiAtrBand === "mid" && a >= 1 && a <= 3) ||
      (filters.uiAtrBand === "high" && a > 3 && a <= 5) ||
      (filters.uiAtrBand === "vhigh" && a > 5);
    if (!ok) return false;
  }

  if (filters.uiRsi !== ANY) {
    // Si hay módulo RSI en technicals, éste tiene prioridad: ignorar el filtro rápido del sidebar
    // para evitar condiciones mutuamente excluyentes (ej: uiRsi=os exige RSI<30 pero el módulo
    // con defaults 30-70 requiere RSI>=30 → 0 resultados).
    const hasRsiModule = filters.technicals.some(m => m.kind === "rsi");
    if (!hasRsiModule) {
      const r = asset.rsi;
      const ok =
        (filters.uiRsi === "os" && r < 30) ||
        (filters.uiRsi === "near-os" && r >= 30 && r < 40) ||
        (filters.uiRsi === "neutral" && r >= 40 && r <= 60) ||
        (filters.uiRsi === "near-ob" && r > 60 && r <= 70) ||
        (filters.uiRsi === "ob" && r > 70) ||
        (filters.uiRsi === "rising-os" && r < 45 && asset.macdHist > 0) ||
        (filters.uiRsi === "falling-ob" && r > 55 && asset.macdHist < 0);
      if (!ok) return false;
    }
  }

  if (filters.uiSupertrend !== ANY) {
    const ok =
      (filters.uiSupertrend === "bull" && asset.supertrend === "bull") ||
      (filters.uiSupertrend === "bear" && asset.supertrend === "bear") ||
      (filters.uiSupertrend === "flip-up" && asset.supertrend === "flip") ||
      (filters.uiSupertrend === "flip-down" && asset.supertrend === "flip" && asset.changePct < 0) ||
      (filters.uiSupertrend === "near-up" && asset.supertrend === "near-flip" && asset.changePct >= 0) ||
      (filters.uiSupertrend === "near-down" && asset.supertrend === "near-flip" && asset.changePct < 0);
    if (!ok) return false;
  }

  if (filters.uiEma921 !== ANY) {
    const ok =
      (filters.uiEma921 === "9over21" && asset.emaCross === "9/21") ||
      (filters.uiEma921 === "9under21" && asset.emaCross === "none" && !asset.ema19Near) ||
      (filters.uiEma921 === "cross-up-soon" && asset.maProximityPct < 0.5 && asset.changePct > 0) ||
      (filters.uiEma921 === "cross-down-soon" && asset.maProximityPct < 0.5 && asset.changePct < 0) ||
      (filters.uiEma921 === "cross-up" && asset.barsSinceMaCross <= 2 && asset.changePct > 0) ||
      (filters.uiEma921 === "cross-down" && asset.barsSinceMaCross <= 2 && asset.changePct < 0);
    if (!ok) return false;
  }

  if (filters.uiEma50200 !== ANY) {
    const ok =
      (filters.uiEma50200 === "over50" && asset.ema19Near) ||
      (filters.uiEma50200 === "under50" && !asset.ema19Near && asset.changePct < 0) ||
      (filters.uiEma50200 === "over200" && asset.regime === "risk-on") ||
      (filters.uiEma50200 === "under200" && asset.regime === "risk-off") ||
      (filters.uiEma50200 === "golden" && asset.emaCross === "50/200" && asset.changePct > 0) ||
      (filters.uiEma50200 === "death" && asset.emaCross === "50/200" && asset.changePct < 0) ||
      (filters.uiEma50200 === "golden-recent" && asset.emaCross === "50/200" && asset.barsSinceMaCross < 30);
    if (!ok) return false;
  }

  if (filters.uiSqueeze !== ANY) {
    const ok =
      (filters.uiSqueeze === "on" && asset.squeeze === "ready") ||
      (filters.uiSqueeze === "fire" && asset.squeeze === "expanding") ||
      (filters.uiSqueeze === "off" && asset.squeeze === "none");
    if (!ok) return false;
  }

  if (filters.uiBollinger !== ANY) {
    const b = asset.bbPctB; // 0=lower band, 50=mid, 100=upper band
    const ok =
      (filters.uiBollinger === "upper" && b > 75) ||
      (filters.uiBollinger === "lower" && b < 25) ||
      (filters.uiBollinger === "squeeze-in" && asset.squeeze === "ready") ||
      (filters.uiBollinger === "expand" && asset.squeeze === "expanding") ||
      (filters.uiBollinger === "mid" && b >= 40 && b <= 60);
    if (!ok) return false;
  }

  if (filters.uiMacd !== ANY) {
    const h = asset.macdHist;
    const ok =
      (filters.uiMacd === "hist-up" && h > 0) ||
      (filters.uiMacd === "hist-down" && h < 0) ||
      (filters.uiMacd === "cross-up" && h > 0 && h < 0.5) ||
      (filters.uiMacd === "cross-down" && h < 0 && h > -0.5) ||
      (filters.uiMacd === "above-zero" && h >= 0) ||
      (filters.uiMacd === "below-zero" && h < 0);
    if (!ok) return false;
  }

  if (filters.uiUniverse !== ANY) {
    const u = filters.uiUniverse;
    if (u === "nasdaq" || u === "sp500" || u === "nyse") {
      if (asset.assetClass !== "equity") return false;
      if (resolveUsEquityListing(asset.ticker) !== u) return false;
    } else if (u === "forex") {
      if (asset.assetClass !== "forex") return false;
    } else if (u === "index") {
      if (asset.assetClass !== "index") return false;
    } else if (u === "crypto") {
      if (asset.assetClass !== "crypto") return false;
    } else if (u === "metal") {
      if (asset.assetClass !== "metal" && asset.assetClass !== "energy") return false;
    }
  }

  if (filters.uiSector !== ANY && asset.sector !== filters.uiSector) {
    return false;
  }

  if (filters.uiCapBand !== ANY) {
    const band = capBandFromFilter(filters.uiCapBand);
    if (band && asset.capBand !== band) return false;
  }

  if (filters.uiPe !== ANY) {
    const pe = asset.pe;
    const ok =
      (filters.uiPe === "profitable" && pe > 0) ||
      (filters.uiPe === "low" && pe > 0 && pe < 15) ||
      (filters.uiPe === "mid" && pe >= 15 && pe <= 30) ||
      (filters.uiPe === "high" && pe > 30) ||
      (filters.uiPe === "negative" && pe <= 0);
    if (!ok) return false;
  }

  if (filters.uiEarnings !== ANY) {
    const d = asset.daysToEarnings;
    const ok =
      (filters.uiEarnings === "week" && d <= 7) ||
      (filters.uiEarnings === "next-week" && d > 7 && d <= 14) ||
      (filters.uiEarnings === "month" && d <= 28) ||
      (filters.uiEarnings === "none-soon" && d > 28);
    if (!ok) return false;
  }

  if (filters.uiDividend !== ANY) {
    const ok =
      (filters.uiDividend === "pays" && asset.fcfPositive) ||
      (filters.uiDividend === "high-yield" && asset.operatingMargin > 12);
    if (!ok) return false;
  }

  if (filters.uiChartPattern !== ANY && asset.pattern !== (filters.uiChartPattern as ChartPattern)) {
    return false;
  }

  if (filters.uiDivergence !== ANY) {
    const ok =
      (filters.uiDivergence.includes("rsi") && filters.uiDivergence.includes("bull") && asset.rsi < 45) ||
      (filters.uiDivergence.includes("rsi") && filters.uiDivergence.includes("bear") && asset.rsi > 55) ||
      (filters.uiDivergence.includes("macd") && filters.uiDivergence.includes("bull") && asset.macdHist > 0) ||
      (filters.uiDivergence.includes("macd") && filters.uiDivergence.includes("bear") && asset.macdHist < 0);
    if (!ok) return false;
  }

  if (filters.avizorState !== "any") {
    const pre = asset.timing === "pre-break" || asset.squeeze === "ready";
    const fired = asset.timing === "exact-break" || asset.squeeze === "expanding";
    if (filters.avizorState === "pre-alert" && !pre) return false;
    if (filters.avizorState === "detonated" && !fired) return false;
  }

  if (filters.uiStoch !== ANY) {
    const k = asset.stochK;
    const ok =
      (filters.uiStoch === "os" && k < 20) ||
      (filters.uiStoch === "near-os" && k >= 20 && k < 30) ||
      (filters.uiStoch === "neutral" && k >= 30 && k <= 70) ||
      (filters.uiStoch === "near-ob" && k > 70 && k <= 80) ||
      (filters.uiStoch === "ob" && k > 80) ||
      (filters.uiStoch === "cross-up" && k < 35 && asset.macdHist > 0) ||
      (filters.uiStoch === "cross-down" && k > 65 && asset.macdHist < 0);
    if (!ok) return false;
  }

  if (filters.uiWilliams !== ANY) {
    const w = asset.williamsR;
    const ok =
      (filters.uiWilliams === "os" && w < -80) ||
      (filters.uiWilliams === "near-os" && w >= -80 && w < -60) ||
      (filters.uiWilliams === "neutral" && w >= -60 && w <= -40) ||
      (filters.uiWilliams === "near-ob" && w > -40 && w <= -20) ||
      (filters.uiWilliams === "ob" && w > -20);
    if (!ok) return false;
  }

  if (filters.uiCci !== ANY) {
    const c = asset.cci;
    const ok =
      (filters.uiCci === "os" && c < -100) ||
      (filters.uiCci === "neutral" && c >= -100 && c <= 100) ||
      (filters.uiCci === "ob" && c > 100) ||
      (filters.uiCci === "extreme-high" && c > 200) ||
      (filters.uiCci === "extreme-low" && c < -200);
    if (!ok) return false;
  }

  if (filters.uiAdx !== ANY) {
    const d = asset.adx;
    const ok =
      (filters.uiAdx === "weak" && d < 20) ||
      (filters.uiAdx === "building" && d >= 20 && d <= 25) ||
      (filters.uiAdx === "strong" && d > 25) ||
      (filters.uiAdx === "very-strong" && d > 40);
    if (!ok) return false;
  }

  if (filters.uiBeta !== ANY) {
    const beta = estimateBeta(asset);
    const ok =
      (filters.uiBeta === "low" && beta < 0.5) ||
      (filters.uiBeta === "mid" && beta >= 0.5 && beta <= 1.5) ||
      (filters.uiBeta === "high" && beta > 1.5 && beta <= 3) ||
      (filters.uiBeta === "very-high" && beta > 3) ||
      (filters.uiBeta === "negative" && asset.changePct < 0 && asset.btcCorrelation < -0.15);
    if (!ok) return false;
  }

  if (filters.uiVolatility !== ANY) {
    const v = asset.hvolPct; // volatilidad histórica anualizada %
    const ok =
      (filters.uiVolatility === "w-low" && v < 20) ||
      (filters.uiVolatility === "w-mid" && v >= 20 && v <= 50) ||
      (filters.uiVolatility === "w-high" && v > 50) ||
      (filters.uiVolatility === "m-low" && v < 25) ||
      (filters.uiVolatility === "m-high" && v > 60);
    if (!ok) return false;
  }

  if (filters.uiPerformancePeriod !== ANY) {
    const c = asset.changePct;
    const g = asset.epsGrowthYoy;
    const ok =
      (filters.uiPerformancePeriod === "week-up" && c > 0.5) ||
      (filters.uiPerformancePeriod === "week-down" && c < -0.5) ||
      (filters.uiPerformancePeriod === "month-up" && (c > 2 || g > 5)) ||
      (filters.uiPerformancePeriod === "month-down" && (c < -2 || g < 0)) ||
      (filters.uiPerformancePeriod === "3m-up" && g > 10) ||
      (filters.uiPerformancePeriod === "ytd-up" && g > 0 && asset.regime === "risk-on") ||
      (filters.uiPerformancePeriod === "ytd-down" && g <= 0 && asset.regime === "risk-off");
    if (!ok) return false;
  }

  if (filters.uiVwap !== ANY) {
    const d = asset.vwapDistancePct;
    const ok =
      (filters.uiVwap === "above" && d > 0.2) ||
      (filters.uiVwap === "below" && d < -0.2) ||
      (filters.uiVwap === "near-above" && d > 0 && d < 0.5) ||
      (filters.uiVwap === "near-below" && d < 0 && d > -0.5) ||
      (filters.uiVwap === "near" && Math.abs(d) < 0.35) ||
      (filters.uiVwap === "far-above" && d > 1.5) ||
      (filters.uiVwap === "far-below" && d < -1.5) ||
      (filters.uiVwap === "vwap-reclaim" && d > 0 && d < 0.3 && asset.changePct > 0);
    if (!ok) return false;
  }

  if (filters.uiChangeFromOpen !== ANY) {
    const c = asset.changePct;
    const ok =
      (filters.uiChangeFromOpen === "gt1" && c > 1) ||
      (filters.uiChangeFromOpen === "gt2" && c > 2) ||
      (filters.uiChangeFromOpen === "lt-1" && c < -1) ||
      (filters.uiChangeFromOpen === "lt-2" && c < -2) ||
      (filters.uiChangeFromOpen === "flat" && Math.abs(c) < 0.5);
    if (!ok) return false;
  }

  if (filters.uiIchimoku !== ANY) {
    const ok =
      (filters.uiIchimoku === "above-cloud" && asset.ichimokuCloud === "above") ||
      (filters.uiIchimoku === "below-cloud" && asset.ichimokuCloud === "below") ||
      (filters.uiIchimoku === "inside-cloud" && asset.ichimokuCloud === "inside") ||
      (filters.uiIchimoku === "cloud-breakout" && asset.ichimokuCloud === "above" && asset.changePct > 0) ||
      (filters.uiIchimoku === "cloud-breakdown" && asset.ichimokuCloud === "below" && asset.changePct < 0) ||
      (filters.uiIchimoku === "tk-cross-bull" && asset.ichimokuTk === "alcista") ||
      (filters.uiIchimoku === "tk-cross-bear" && asset.ichimokuTk === "bajista");
    if (!ok) return false;
  }

  if (filters.uiMarketStructure !== ANY) {
    const ms = asset.marketStructure;
    const ok =
      (filters.uiMarketStructure === "uptrend" && ms === "alcista") ||
      (filters.uiMarketStructure === "downtrend" && ms === "bajista") ||
      (filters.uiMarketStructure === "ranging" && ms === "lateral") ||
      (filters.uiMarketStructure === "bos-bull" && ms === "alcista" && asset.changePct > 1) ||
      (filters.uiMarketStructure === "bos-bear" && ms === "bajista" && asset.changePct < -1) ||
      (filters.uiMarketStructure === "choch-bull" && ms === "alcista" && asset.rsi < 55) ||
      (filters.uiMarketStructure === "choch-bear" && ms === "bajista" && asset.rsi > 45);
    if (!ok) return false;
  }

  const risk = getActiveAccountRisk(filters);
  if (risk.enforceDailyDrawdown && asset.maxDrawdownOk > risk.maxDailyDrawdownPct) {
    return false;
  }

  return true;
}

function parseOptional(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function capEstimateB(asset: UniverseAsset): number {
  if (asset.capBand === "mega") return 250;
  if (asset.capBand === "large") return 50;
  if (asset.capBand === "mid") return 5;
  if (asset.capBand === "small") return 0.8;
  return (asset.last * asset.volume) / 1e9;
}

/** Beta estimada (mock) hasta feed fundamental real. */
function estimateBeta(asset: UniverseAsset): number {
  const capAdj =
    asset.capBand === "mega" ? 0.75 : asset.capBand === "large" ? 0.95 : asset.capBand === "mid" ? 1.15 : 1.35;
  return capAdj + Math.abs(asset.btcCorrelation) * 1.2 + asset.atrPct * 0.25;
}
