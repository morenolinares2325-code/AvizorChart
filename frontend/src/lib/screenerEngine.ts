import {
  estimateBasketVolatility,
  estimatePairCorrelation,
  type CapBand,
  type ChartPattern,
  type FilterVariant,
  type SignalTiming,
  type SupertrendState,
  type Timeframe,
  type UniverseAsset,
} from "@/lib/mockScreenerData";
import { ANY } from "@/lib/screenerFilterOptions";
import { computeAvizorInflectionScore } from "@/lib/screenerAvizorScore";
import { matchesQuickSidebarFilters } from "@/lib/screenerQuickFilters";
import { matchesUiSidebarFilters } from "@/lib/screenerUiFilters";

// El mínimo que ofrece AvizorChart es 4H.
//
// En acciones USA no hay 6H ni 12H: la sesión dura 6,5 h, así que al agrupar
// por reloj caían en los mismos cortes que el 4H y daban velas idénticas (el
// backend llegó a redirigirlas al 4H a escondidas).
//
// En multiactivo (divisas, cripto, índices, materias primas) sí existen,
// porque son mercados de 24 horas y ahí son velas reales y distintas.
export type ScreenerScanTimeframe = "4H" | "6H" | "12H" | "1D" | "1W";

export const SCREENER_SCAN_TIMEFRAMES: ScreenerScanTimeframe[] = [
  "4H",
  "1D",
  "1W",
];

/** Mercados de 24 h: el 6H y el 12H sí son velas reales aquí. */
export const SCREENER_SCAN_TIMEFRAMES_MULTI: ScreenerScanTimeframe[] = [
  "4H",
  "6H",
  "12H",
  "1D",
  "1W",
];

/** Temporalidades disponibles según la pestaña del ojeador. */
export function screenerTimeframesPorVariante(
  variant: string,
): ScreenerScanTimeframe[] {
  return variant === "multi"
    ? SCREENER_SCAN_TIMEFRAMES_MULTI
    : SCREENER_SCAN_TIMEFRAMES;
}

/** Etiquetas UI del marco temporal del ojeador (1 semana → 1S). */
export const SCREENER_TIMEFRAME_LABELS: Record<ScreenerScanTimeframe, string> = {
  "4H": "4H",
  "6H": "6H",
  "12H": "12H",
  "1D": "1D",
  "1W": "1S",
};

export function coerceScreenerScanTimeframe(value: string): ScreenerScanTimeframe {
  const normalized = value === "1S" ? "1W" : value;
  if (SCREENER_SCAN_TIMEFRAMES_MULTI.includes(normalized as ScreenerScanTimeframe)) {
    return normalized as ScreenerScanTimeframe;
  }
  return "1D";
}
export type RewardRiskOption = "1:1" | "1:1.5" | "1:2" | "1:2.5" | "1:3" | "1:4" | "1:5";
export type RiskPerTradeOption =
  | 0.25
  | 0.5
  | 0.75
  | 1
  | 1.25
  | 1.5
  | 2
  | 2.5
  | 3
  | 4
  | 5
  | 6
  | 7.5
  | 10;
export type AccountMode = "personal" | "funded";

/** Límites de cuenta (personal o fondeo) con interruptor por regla. */
export interface AccountRiskCaps {
  enforceTotalDrawdown: boolean;
  maxDrawdownPct: number;
  enforceDailyDrawdown: boolean;
  maxDailyDrawdownPct: number;
  enforceMaxProfit: boolean;
  maxProfitPct: number;
}

/** Personal no aplica reglas de prop firm; se guarda por compatibilidad de preset. */
export const DEFAULT_PERSONAL_RISK: AccountRiskCaps = {
  enforceTotalDrawdown: false,
  maxDrawdownPct: 6,
  enforceDailyDrawdown: false,
  maxDailyDrawdownPct: 3,
  enforceMaxProfit: false,
  maxProfitPct: 10,
};

const PERSONAL_RISK_INACTIVE: AccountRiskCaps = DEFAULT_PERSONAL_RISK;

export const DEFAULT_FUNDED_RISK: AccountRiskCaps = {
  enforceTotalDrawdown: true,
  maxDrawdownPct: 10,
  enforceDailyDrawdown: true,
  maxDailyDrawdownPct: 5,
  enforceMaxProfit: true,
  maxProfitPct: 10,
};

export function getActiveAccountRisk(filters: ScreenerFilters): AccountRiskCaps {
  return filters.accountMode === "funded" ? filters.fundedRisk : PERSONAL_RISK_INACTIVE;
}

export function getActiveAccountBalance(filters: ScreenerFilters): string {
  return filters.accountMode === "funded"
    ? filters.fundedAccountBalance
    : filters.personalAccountBalance;
}

export function parseAccountBalanceUsd(raw: string): number | null {
  const normalized = raw.replace(/[\s,$€]/g, "").replace(",", ".");
  if (normalized.trim() === "") return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Presets v1 guardaban maxDrawdownPct plano en la raíz. */
export function normalizeScreenerFilters(
  input: Partial<ScreenerFilters> & {
    maxDrawdownPct?: number;
    maxDailyDrawdownPct?: number;
  },
): ScreenerFilters {
  const merged: ScreenerFilters = {
    ...DEFAULT_SCREENER_FILTERS,
    ...input,
    personalRisk: {
      ...DEFAULT_PERSONAL_RISK,
      ...(input.personalRisk ?? {}),
    },
    fundedRisk: {
      ...DEFAULT_FUNDED_RISK,
      ...(input.fundedRisk ?? {}),
    },
  };
  if (input.maxDrawdownPct != null && input.personalRisk == null) {
    merged.personalRisk = {
      ...merged.personalRisk,
      maxDrawdownPct: input.maxDrawdownPct,
    };
  }
  if (input.maxDailyDrawdownPct != null && input.personalRisk == null) {
    merged.personalRisk = {
      ...merged.personalRisk,
      maxDailyDrawdownPct: input.maxDailyDrawdownPct,
    };
  }
  merged.timeframe = coerceScreenerScanTimeframe(String(merged.timeframe));
  merged.scanDeliveryCount = coerceDeliveryCount(Number(merged.scanDeliveryCount));
  merged.uiUniverse = coerceUiUniverse(String(merged.uiUniverse));
  return merged;
}

export function coerceUiUniverse(value: string): string {
  if (value === "ndx100" || value === "nasdaq100") return "nasdaq";
  if (value === "r1000" || value === "r2000" || value === "all") return ANY;
  if (
    value === "nasdaq" ||
    value === "sp500" ||
    value === "nyse" ||
    value === "forex" ||
    value === "index" ||
    value === "crypto" ||
    value === "metal"
  ) {
    return value;
  }
  return ANY;
}
export type AvizorStateFilter = "any" | "pre-alert" | "detonated";
export type QuickMoveWindow = "any" | "1d" | "3d" | "5d" | "1w" | "1m";
export type QuickTradeSide = "any" | "buy" | "sell" | "both";
export type QuickSmaFilter =
  | "any"
  | "price-above-sma20"
  | "price-below-sma20"
  | "price-above-sma50"
  | "price-below-sma50"
  | "price-above-sma200"
  | "price-below-sma200"
  | "sma50-above-sma200"
  | "sma50-below-sma200";
export type CupoSize = 1 | 5 | 10 | 20;

/** Acciones entregadas tras el cribado (top por score). */
export type ScreenerDeliveryCount = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export const DEFAULT_SCAN_DELIVERY: ScreenerDeliveryCount = 5;

export function coerceDeliveryCount(value: number): ScreenerDeliveryCount {
  const n = Math.round(value);
  if (n < 1) return 1;
  if (n > 10) return 10;
  return n as ScreenerDeliveryCount;
}

export type TechnicalKind =
  | "supertrend"
  | "squeeze"
  | "ma-cross"
  | "bollinger"
  | "rsi"
  | "macd"
  | "atr"
  | "rvol"
  | "volume-pressure"
  | "stoch"
  | "williams"
  | "cci"
  | "adx";

export type MaCrossCondition =
  | "cross-bars"
  | "proximity"
  | "price-above"
  | "price-below"
  | "touch-or-breakout";

export type FundamentalKind =
  | "market-cap"
  | "pe"
  | "peg"
  | "growth"
  | "debt-equity"
  | "fcf"
  | "op-margin"
  | "earnings-days";

export const TECHNICAL_CATALOG: { kind: TechnicalKind; label: string }[] = [
  { kind: "supertrend", label: "Supertrend" },
  { kind: "squeeze", label: "Bollinger / Keltner Squeeze" },
  { kind: "ma-cross", label: "Cruces EMA / SMA" },
  { kind: "bollinger", label: "Bandas de Bollinger" },
  { kind: "rsi", label: "RSI" },
  { kind: "macd", label: "MACD" },
  { kind: "atr", label: "ATR / ADR%" },
  { kind: "rvol", label: "Volumen relativo (RVOL)" },
  { kind: "volume-pressure", label: "Presión / OBV / VWAP" },
  { kind: "stoch", label: "Estocástico" },
  { kind: "williams", label: "Williams %R" },
  { kind: "cci", label: "CCI" },
  { kind: "adx", label: "ADX (fuerza > 25)" },
];

export const FUNDAMENTAL_CATALOG: { kind: FundamentalKind; label: string }[] = [
  { kind: "market-cap", label: "Capitalización bursátil" },
  { kind: "pe", label: "PER actual / Forward P/E" },
  { kind: "peg", label: "PEG Ratio" },
  { kind: "growth", label: "Crecimiento EPS / Ventas YoY" },
  { kind: "debt-equity", label: "Deuda / Capital" },
  { kind: "fcf", label: "Free Cash Flow positivo" },
  { kind: "op-margin", label: "Margen operativo" },
  { kind: "earnings-days", label: "Días hasta earnings" },
];

export interface SupertrendModule {
  id: string;
  kind: "supertrend";
  atrPeriod: number;
  multiplier: number;
  state: SupertrendState;
  nearPct: number;
}

export interface SqueezeModule {
  id: string;
  kind: "squeeze";
  length: number;
  deviation: number;
  state: "on" | "fire" | "expansion";
}

export interface MaCrossModule {
  id: string;
  kind: "ma-cross";
  type: "EMA" | "SMA";
  fast: number;
  slow: number;
  /** Media de referencia para precio encima/debajo o ruptura. */
  reference: "fast" | "slow";
  condition: MaCrossCondition;
  bars: number;
  proximityPct: number;
}

export interface BollingerModule {
  id: string;
  kind: "bollinger";
  length: number;
  deviation: number;
  condition: "near-upper" | "near-lower" | "squeeze" | "expansion" | "mid";
  /** Distancia a la banda o al centro, en %. */
  bandPct: number;
}

export interface RsiModule {
  id: string;
  kind: "rsi";
  period: number;
  oversold: number;
  overbought: number;
  divergence: "none" | "bull" | "bear";
}

export interface MacdModule {
  id: string;
  kind: "macd";
  fast: number;
  slow: number;
  signal: number;
  condition: "hist-pos" | "hist-neg" | "zero-cross";
}

export interface AtrModule {
  id: string;
  kind: "atr";
  period: number;
  minPct: number;
}

export interface RvolModule {
  id: string;
  kind: "rvol";
  period: number;
  factor: 1.5 | 2;
}

export interface VolumePressureModule {
  id: string;
  kind: "volume-pressure";
  vwapPct: number;
  requireAccumulation: boolean;
}

export interface StochModule {
  id: string;
  kind: "stoch";
  maxK: number;
}

export interface WilliamsModule {
  id: string;
  kind: "williams";
  maxR: number;
}

export interface CciModule {
  id: string;
  kind: "cci";
  min: number;
}

export interface AdxModule {
  id: string;
  kind: "adx";
  min: number;
}

export type TechnicalModule =
  | SupertrendModule
  | SqueezeModule
  | MaCrossModule
  | BollingerModule
  | RsiModule
  | MacdModule
  | AtrModule
  | RvolModule
  | VolumePressureModule
  | StochModule
  | WilliamsModule
  | CciModule
  | AdxModule;

export interface MarketCapModule {
  id: string;
  kind: "market-cap";
  band: CapBand;
}

export interface PeModule {
  id: string;
  kind: "pe";
  minPe: number;
  maxPe: number;
  maxForwardPe: number;
}

export interface PegModule {
  id: string;
  kind: "peg";
  maxPeg: 1 | 1.5;
}

export interface GrowthModule {
  id: string;
  kind: "growth";
  minYoy: 15 | 25;
}

export interface DebtEquityModule {
  id: string;
  kind: "debt-equity";
  maxRatio: number;
}

export interface FcfModule {
  id: string;
  kind: "fcf";
}

export interface OpMarginModule {
  id: string;
  kind: "op-margin";
  minMargin: number;
}

export interface EarningsDaysModule {
  id: string;
  kind: "earnings-days";
  minDays: number;
}

export type FundamentalModule =
  | MarketCapModule
  | PeModule
  | PegModule
  | GrowthModule
  | DebtEquityModule
  | FcfModule
  | OpMarginModule
  | EarningsDaysModule;

export interface PatternModule {
  id: string;
  pattern: ChartPattern;
  timing: Exclude<SignalTiming, "idle">;
  proximityPct: number;
}

export interface ScreenerFilters {
  timeframe: ScreenerScanTimeframe;
  /** Nº de tickers entregados tras cribado (top score). */
  scanDeliveryCount: ScreenerDeliveryCount;
  accountMode: AccountMode;
  /** Saldo / equity de la cuenta personal (USD). */
  personalAccountBalance: string;
  /** Saldo / equity de la cuenta de fondeo (USD). */
  fundedAccountBalance: string;
  personalRisk: AccountRiskCaps;
  fundedRisk: AccountRiskCaps;
  minRR: RewardRiskOption;
  riskPerTradePct: RiskPerTradeOption;
  maxConcurrentPositions: string;
  skipHighImpactNews: boolean;
  minPrice: string;
  maxPrice: string;
  minMarketCapB: string;
  maxMarketCapB: string;
  minAtrPct: string;
  nearKeyLevel: boolean;
  /** Filtros ligeros (menor coste API) — pestaña Mercado. */
  uiQuickVolume: string;
  uiQuickMoveWindow: QuickMoveWindow;
  uiQuickMoveMinPct: string;
  uiQuickSma: QuickSmaFilter;
  uiQuickSide: QuickTradeSide;
  uiAvgVolume: string;
  uiRvol: string;
  uiChangeToday: string;
  uiGap: string;
  uiAtrBand: string;
  uiRsi: string;
  uiSupertrend: string;
  uiEma921: string;
  uiEma50200: string;
  uiSqueeze: string;
  uiBollinger: string;
  uiMacd: string;
  uiUniverse: string;
  uiSector: string;
  uiCapBand: string;
  uiPe: string;
  uiEarnings: string;
  uiShortFloat: string;
  uiInsider: string;
  uiAnalyst: string;
  uiDividend: string;
  uiChartPattern: string;
  uiDivergence: string;
  uiCandle: string;

  // ── Cuenta adicional ──────────────────────────────────────
  maxDailyLossPct: string;
  maxTradesPerDay: string;
  dailyProfitTargetPct: string;
  maxLeverage: string;
  trailingDrawdownPct: string;
  // ── Fundamental extendido ────────────────────────────────
  uiForwardPe: string;
  uiPeg: string;
  uiPs: string;
  uiPb: string;
  uiRoe: string;
  uiRoa: string;
  uiRoi: string;
  uiGrossMargin: string;
  uiNetMargin: string;
  uiDebtEquity: string;
  uiEpsGrowth: string;
  uiSalesGrowth: string;
  uiCurrentRatio: string;
  uiFloat: string;
  uiSharesOutstanding: string;
  uiTargetPrice: string;
  uiInsiderTrans: string;
  uiPayoutRatio: string;
  uiStoch: string;
  uiWilliams: string;
  uiCci: string;
  uiAdx: string;
  // ── Riesgo / rendimiento (pestaña Fundamental) ───────────
  uiBeta: string;
  uiVolatility: string;
  uiPerformancePeriod: string;
  // ── Técnico extendido ────────────────────────────────────
  uiHighLow52W: string;
  uiHighLow50D: string;
  uiChangeFromOpen: string;
  // ── Avizor propios ───────────────────────────────────────
  uiVwap: string;
  uiIchimoku: string;
  uiOrderBlock: string;
  uiMarketStructure: string;
  uiFibonacci: string;
  // ── Geográfico ───────────────────────────────────────────
  uiCountry: string;
  uiIndustry: string;
  avizorState: AvizorStateFilter;
  technicals: TechnicalModule[];
  fundamentals: FundamentalModule[];
  patterns: PatternModule[];
  requireOpenSession: boolean;
  maxSpreadBps: string;
  minAbsBtcCorr: string;
  maxPairCorrelation: number;
  maxBasketVol: string;
  minSectors: number;
}

export const PRESET_STORAGE_KEY = "avizor.screener.filters.v2";

export const DEFAULT_SCREENER_FILTERS: ScreenerFilters = {
  timeframe: "1D",
  scanDeliveryCount: DEFAULT_SCAN_DELIVERY,
  accountMode: "personal",
  personalAccountBalance: "10000",
  fundedAccountBalance: "100000",
  personalRisk: DEFAULT_PERSONAL_RISK,
  fundedRisk: DEFAULT_FUNDED_RISK,
  minRR: "1:2",
  riskPerTradePct: 2,
  maxConcurrentPositions: "5",
  skipHighImpactNews: false,
  minPrice: "",
  maxPrice: "",
  minMarketCapB: "",
  maxMarketCapB: "",
  minAtrPct: "",
  nearKeyLevel: false,
  uiQuickVolume: ANY,
  uiQuickMoveWindow: "any",
  uiQuickMoveMinPct: "",
  uiQuickSma: "any",
  uiQuickSide: "any",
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

  // ── Cuenta adicional ──────────────────────────────────────
  maxDailyLossPct: "any",
  maxTradesPerDay: "any",
  dailyProfitTargetPct: "any",
  maxLeverage: "1",
  trailingDrawdownPct: "any",
  // ── Fundamental extendido ────────────────────────────────
  uiForwardPe: "any",
  uiPeg: "any",
  uiPs: "any",
  uiPb: "any",
  uiRoe: "any",
  uiRoa: "any",
  uiRoi: "any",
  uiGrossMargin: "any",
  uiNetMargin: "any",
  uiDebtEquity: "any",
  uiEpsGrowth: "any",
  uiSalesGrowth: "any",
  uiCurrentRatio: "any",
  uiFloat: "any",
  uiSharesOutstanding: "any",
  uiTargetPrice: "any",
  uiInsiderTrans: "any",
  uiPayoutRatio: "any",
  uiStoch: ANY,
  uiWilliams: ANY,
  uiCci: ANY,
  uiAdx: ANY,
  uiBeta: "any",
  uiVolatility: "any",
  uiPerformancePeriod: "any",
  uiHighLow52W: "any",
  uiHighLow50D: "any",
  uiChangeFromOpen: "any",
  // ── Avizor propios ───────────────────────────────────────
  uiVwap: "any",
  uiIchimoku: "any",
  uiOrderBlock: "any",
  uiMarketStructure: "any",
  uiFibonacci: "any",
  // ── Geográfico ───────────────────────────────────────────
  uiCountry: "any",
  uiIndustry: "any",
  avizorState: "any",
  technicals: [],
  fundamentals: [],
  patterns: [],
  requireOpenSession: false,
  maxSpreadBps: "",
  minAbsBtcCorr: "",
  maxPairCorrelation: 0.7,
  maxBasketVol: "35",
  minSectors: 4,
};

export function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createTechnical(kind: TechnicalKind): TechnicalModule {
  const id = createId(kind);
  switch (kind) {
    case "supertrend":
      return { id, kind, atrPeriod: 10, multiplier: 3, state: "flip", nearPct: 1.5 };
    case "squeeze":
      return { id, kind, length: 20, deviation: 2, state: "on" };
    case "ma-cross":
      return {
        id,
        kind,
        type: "EMA",
        fast: 9,
        slow: 21,
        reference: "slow",
        condition: "proximity",
        bars: 3,
        proximityPct: 1.5,
      };
    case "bollinger":
      return { id, kind, length: 20, deviation: 2, condition: "squeeze", bandPct: 1.5 };
    case "rsi":
      return { id, kind, period: 14, oversold: 30, overbought: 70, divergence: "none" };
    case "macd":
      return { id, kind, fast: 12, slow: 26, signal: 9, condition: "hist-pos" };
    case "atr":
      return { id, kind, period: 14, minPct: 1.5 };
    case "rvol":
      return { id, kind, period: 20, factor: 1.5 };
    case "volume-pressure":
      return { id, kind, vwapPct: 1.5, requireAccumulation: true };
    case "stoch":
      return { id, kind, maxK: 30 };
    case "williams":
      return { id, kind, maxR: -80 };
    case "cci":
      return { id, kind, min: 100 };
    default:
      return { id, kind: "adx", min: 25 };
  }
}

export function createFundamental(kind: FundamentalKind): FundamentalModule {
  const id = createId(kind);
  switch (kind) {
    case "market-cap":
      return { id, kind, band: "mega" };
    case "pe":
      return { id, kind, minPe: 0, maxPe: 40, maxForwardPe: 35 };
    case "peg":
      return { id, kind, maxPeg: 1.5 };
    case "growth":
      return { id, kind, minYoy: 15 };
    case "debt-equity":
      return { id, kind, maxRatio: 1 };
    case "fcf":
      return { id, kind };
    case "op-margin":
      return { id, kind, minMargin: 15 };
    default:
      return { id, kind: "earnings-days", minDays: 7 };
  }
}

export function createPattern(pattern: ChartPattern): PatternModule {
  return {
    id: createId("pattern"),
    pattern,
    timing: "pre-break",
    proximityPct: 1.5,
  };
}

const TIMEFRAME_RANK: Record<Timeframe | ScreenerScanTimeframe, number> = {
  "1H": 1,
  "4H": 2,
  "6H": 2.25,
  "12H": 2.5,
  "1D": 3,
  "1W": 4,
};

function rrFloor(option: RewardRiskOption): number {
  const map: Record<RewardRiskOption, number> = {
    "1:1": 1,
    "1:1.5": 1.5,
    "1:2": 2,
    "1:2.5": 2.5,
    "1:3": 3,
    "1:4": 4,
    "1:5": 5,
  };
  return map[option] ?? 2;
}

function parseOptionalNumber(value: string): number | null {
  if (value.trim() === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function matchesTechnical(asset: UniverseAsset, module: TechnicalModule): boolean {
  switch (module.kind) {
    case "supertrend":
      if (module.state === "near-flip") {
        return asset.supertrend === "near-flip" || asset.keyLevelDistancePct < module.nearPct;
      }
      return asset.supertrend === module.state;
    case "squeeze":
      if (module.state === "on") {
        return asset.squeeze === "ready";
      }
      if (module.state === "fire") {
        return asset.squeeze === "expanding";
      }
      return asset.squeeze === "none" && asset.rvol >= 1.2;
    case "ma-cross": {
      const pct = module.proximityPct;
      const slowRef = module.reference === "slow" || module.slow >= module.fast;
      if (module.condition === "cross-bars") {
        return asset.barsSinceMaCross <= module.bars;
      }
      if (module.condition === "proximity") {
        return asset.maProximityPct < pct;
      }
      if (module.condition === "price-above") {
        if (slowRef && module.slow >= 50) {
          return asset.regime === "risk-on" || asset.ema19Near;
        }
        return asset.ema19Near || asset.changePct > 0;
      }
      if (module.condition === "price-below") {
        if (slowRef && module.slow >= 50) {
          return asset.regime === "risk-off" || (!asset.ema19Near && asset.changePct < 0);
        }
        return !asset.ema19Near && asset.changePct < 0;
      }
      if (module.condition === "touch-or-breakout") {
        return (
          asset.maProximityPct < pct ||
          asset.barsSinceMaCross <= module.bars ||
          asset.keyLevelDistancePct < pct
        );
      }
      return asset.maProximityPct < pct;
    }
    case "bollinger":
      switch (module.condition) {
        case "near-upper":
          // bbPctB > 100 = precio por encima de banda superior
          return asset.bbPctB >= (100 - module.bandPct);
        case "near-lower":
          // bbPctB < 0 = precio por debajo de banda inferior
          return asset.bbPctB <= module.bandPct;
        case "squeeze":
          return asset.squeeze === "ready";
        case "expansion":
          return asset.squeeze === "expanding";
        case "mid":
          return asset.bbPctB >= (50 - module.bandPct) && asset.bbPctB <= (50 + module.bandPct);
        default:
          return true;
      }
    case "rsi":
      if (module.divergence === "bull") {
        return asset.rsi <= module.oversold + 8 && asset.volumePressure === "buy";
      }
      if (module.divergence === "bear") {
        return asset.rsi >= module.overbought - 8 && asset.volumePressure === "sell";
      }
      return asset.rsi >= module.oversold && asset.rsi <= module.overbought;
    case "macd":
      if (module.condition === "hist-pos") {
        return asset.macdHist > 0;
      }
      if (module.condition === "hist-neg") {
        return asset.macdHist < 0;
      }
      return Math.abs(asset.macdHist) < 0.35;
    case "atr":
      return asset.atrPct >= module.minPct;
    case "rvol":
      return asset.rvol >= module.factor;
    case "volume-pressure":
      if (module.requireAccumulation && !asset.obvAccumulating) {
        return false;
      }
      return asset.vwapDistancePct <= module.vwapPct;
    case "stoch":
      return asset.stochK <= module.maxK;
    case "williams":
      return asset.williamsR <= module.maxR;
    case "cci":
      return asset.cci >= module.min;
    case "adx":
      return asset.adx >= module.min;
    default:
      return true;
  }
}

function matchesFundamental(asset: UniverseAsset, module: FundamentalModule): boolean {
  switch (module.kind) {
    case "market-cap":
      return asset.capBand === module.band;
    case "pe":
      return asset.pe >= module.minPe && asset.pe <= module.maxPe && asset.forwardPe <= module.maxForwardPe;
    case "peg":
      return asset.peg <= module.maxPeg;
    case "growth":
      return asset.epsGrowthYoy >= module.minYoy || asset.salesGrowthYoy >= module.minYoy;
    case "debt-equity":
      return asset.debtEquity < module.maxRatio;
    case "fcf":
      return asset.fcfPositive;
    case "op-margin":
      return asset.operatingMargin >= module.minMargin;
    case "earnings-days":
      return asset.daysToEarnings > module.minDays;
    default:
      return true;
  }
}

function matchesPattern(asset: UniverseAsset, module: PatternModule): boolean {
  if (asset.pattern !== module.pattern) {
    return false;
  }
  if (asset.timing !== module.timing) {
    return false;
  }
  if (module.timing === "pre-break" && asset.vertexDistancePct >= module.proximityPct) {
    return false;
  }
  return true;
}

export function matchesScreenerFilters(
  asset: UniverseAsset,
  filters: ScreenerFilters,
  variant: FilterVariant,
): boolean {
  if (
    variant !== "equity" &&
    TIMEFRAME_RANK[asset.setupTimeframe] < TIMEFRAME_RANK[filters.timeframe]
  ) {
    return false;
  }
  if (variant !== "equity" && asset.setupRR < rrFloor(filters.minRR)) {
    return false;
  }
  if (variant !== "equity" && asset.compatibleRiskPct > filters.riskPerTradePct) {
    return false;
  }
  const risk = getActiveAccountRisk(filters);
  if (risk.enforceTotalDrawdown && asset.maxDrawdownOk > risk.maxDrawdownPct) {
    return false;
  }
  if (risk.enforceMaxProfit && asset.profitTargetLoadPct > risk.maxProfitPct) {
    return false;
  }
  if (
    filters.skipHighImpactNews &&
    asset.hoursToHighImpactNews !== null &&
    asset.hoursToHighImpactNews < 24
  ) {
    return false;
  }

  const minPrice = parseOptionalNumber(filters.minPrice);
  const maxPrice = parseOptionalNumber(filters.maxPrice);
  const minAtr = parseOptionalNumber(filters.minAtrPct);
  if (minPrice !== null && asset.last < minPrice) {
    return false;
  }
  if (maxPrice !== null && asset.last > maxPrice) {
    return false;
  }
  if (minAtr !== null && asset.atrPct < minAtr) {
    return false;
  }
  if (filters.nearKeyLevel && asset.keyLevelDistancePct >= 1.5) {
    return false;
  }

  for (const module of filters.technicals) {
    if (!matchesTechnical(asset, module)) {
      return false;
    }
  }

  if (variant === "equity" || variant === "portfolio") {
    for (const module of filters.fundamentals) {
      if (!matchesFundamental(asset, module)) {
        return false;
      }
    }
  }

  if (variant === "multi") {
    if (filters.requireOpenSession && asset.session) {
      const open = asset.session.ny || asset.session.london || asset.session.asia;
      if (!open) {
        return false;
      }
    }
    const maxSpread = parseOptionalNumber(filters.maxSpreadBps);
    if (maxSpread !== null && (asset.spreadBps ?? 99) > maxSpread) {
      return false;
    }
    const minCorr = parseOptionalNumber(filters.minAbsBtcCorr);
    if (minCorr !== null && Math.abs(asset.btcCorrelation) < minCorr) {
      return false;
    }
  }

  if (filters.patterns.length > 0) {
    const anyPattern = filters.patterns.some((module) => matchesPattern(asset, module));
    if (!anyPattern) {
      return false;
    }
  }

  if (!matchesQuickSidebarFilters(asset, filters)) {
    return false;
  }
  if (!matchesUiSidebarFilters(asset, filters)) {
    return false;
  }

  return true;
}

export function filterUniverse(
  universe: UniverseAsset[],
  filters: ScreenerFilters,
  variant: FilterVariant,
): UniverseAsset[] {
  return universe
    .filter((asset) => matchesScreenerFilters(asset, filters, variant))
    .map((asset) => ({
      ...asset,
      score: computeAvizorInflectionScore(asset, filters.uiQuickSide),
    }))
    .sort((a, b) => b.score - a.score);
}

export function takeTopCandidates(
  rows: UniverseAsset[],
  cupo: CupoSize | ScreenerDeliveryCount | number,
): UniverseAsset[] {
  const n = typeof cupo === "number" ? coerceDeliveryCount(cupo) : cupo;
  return rows.slice(0, n);
}

export function filterUniverseForDelivery(
  universe: UniverseAsset[],
  filters: ScreenerFilters,
  variant: FilterVariant,
): UniverseAsset[] {
  return takeTopCandidates(filterUniverse(universe, filters, variant), filters.scanDeliveryCount);
}

export function pairCorrelationBreach(holdings: UniverseAsset[], maxPair: number): boolean {
  for (let i = 0; i < holdings.length; i += 1) {
    for (let j = i + 1; j < holdings.length; j += 1) {
      if (estimatePairCorrelation(holdings[i], holdings[j]) > maxPair) {
        return true;
      }
    }
  }
  return false;
}

export function basketPassesPortfolioGuards(
  holdings: { asset: UniverseAsset; weight: number }[],
  filters: ScreenerFilters,
): { volOk: boolean; corrOk: boolean; sectorsOk: boolean; vol: number } {
  const vol = estimateBasketVolatility(holdings);
  const maxVol = parseOptionalNumber(filters.maxBasketVol);
  const assets = holdings.map((item) => item.asset);
  const sectors = new Set(assets.map((asset) => asset.sector).filter(Boolean));
  return {
    vol,
    volOk: maxVol === null || vol <= maxVol,
    corrOk: !pairCorrelationBreach(assets, filters.maxPairCorrelation),
    sectorsOk: sectors.size >= filters.minSectors,
  };
}
