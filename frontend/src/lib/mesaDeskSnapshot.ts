import type { AssetClass } from "@/lib/mockScreenerData";
import {
  findAsset,
  patternLabel,
  supertrendLabel,
  timingLabel,
  type UniverseAsset,
} from "@/lib/mockScreenerData";

export type MesaSignalSide = "BUY" | "SELL" | "NEUTRAL";

export interface MesaDeskSnapshot {
  ticker: string;
  name: string;
  category: string;
  signal: MesaSignalSide;
  pattern: string;
  moment: string;
  price: number;
  target: number;
  nextWatch: string;
  changePct: number;
}

const CLASS_LABEL: Record<AssetClass, string> = {
  equity: "Acciones",
  forex: "Forex",
  crypto: "Cripto",
  index: "Índices",
  metal: "Metales",
  energy: "Energía",
};

function hashTicker(ticker: string): number {
  let h = 0;
  for (let i = 0; i < ticker.length; i += 1) {
    h = (h * 31 + ticker.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function universeAssetForTicker(ticker: string): UniverseAsset {
  const h = hashTicker(ticker);
  const last = 10 + (h % 900) + (h % 100) / 100;
  const score = 35 + (h % 55);
  return {
    ticker: ticker.toUpperCase(),
    name: ticker.toUpperCase(),
    // Por defecto se trata como acción (equity/USD): esta función solo se usa
    // como último recurso, para tickers que no están en el listado curado
    // de mockScreenerData.ts (antes asignaba forex/equity/cripto al azar).
    assetClass: "equity",
    last,
    changePct: ((h % 200) - 100) / 50,
    volume: 1_000_000,
    rvol: 1,
    score,
    squeeze: "none",
    emaCross: "none",
    vertexDistancePct: 2,
    regime: score > 55 ? "risk-on" : score < 45 ? "risk-off" : "neutral",
    volatilityPct: 1.5,
    adrPct: 2,
    atrPct: 1.2,
    keyLevelDistancePct: 1.5,
    supertrend: score > 58 ? "bull" : score < 42 ? "bear" : "near-flip",
    supertrendPreset: "10/3",
    ema19Near: false,
    rsi: 40 + (h % 35),
    macdHist: ((h % 20) - 10) / 10,
    volumePressure: score > 55 ? "buy" : score < 45 ? "sell" : "balanced",
    epsAccelerating: false,
    daysToEarnings: 30,
    pattern: "channel-range",
    timing: score > 60 ? "pullback" : "idle",
    setupRR: 2.2,
    hoursToHighImpactNews: null,
    compatibleRiskPct: 1,
    maxDrawdownOk: 8,
    profitTargetLoadPct: 5,
    btcCorrelation: 0.3,
    pe: 20,
    forwardPe: 18,
    peg: 1.2,
    epsGrowthYoy: 10,
    salesGrowthYoy: 8,
    debtEquity: 0.4,
    fcfPositive: true,
    operatingMargin: 15,
    stochK: 50,
    williamsR: -50,
    cci: 0,
    adx: 22,
    vwapDistancePct: 0.5,
    obvAccumulating: score > 50,
    barsSinceMaCross: 5,
    maProximityPct: 1.2,
    setupTimeframe: "4H",
    bbPctB: 30 + (h % 50),
    hvolPct: 10 + (h % 40),
    ichimokuSignal: "neutro",
    ichimokuCloud: "inside",
    ichimokuTk: "neutro",
    marketStructure: "lateral",
  };
}

function resolveSignal(asset: UniverseAsset): MesaSignalSide {
  if (asset.score >= 62 && asset.volumePressure !== "sell") {
    return "BUY";
  }
  if (asset.score <= 42 && asset.volumePressure !== "buy") {
    return "SELL";
  }
  if (asset.regime === "risk-on" && asset.changePct > 0.4 && asset.score >= 55) {
    return "BUY";
  }
  if (asset.regime === "risk-off" && asset.changePct < -0.4 && asset.score <= 48) {
    return "SELL";
  }
  return "NEUTRAL";
}

function targetFor(asset: UniverseAsset, signal: MesaSignalSide): number {
  const rr = asset.setupRR || 2;
  const atrMove = asset.last * (asset.atrPct / 100) * rr;
  if (signal === "BUY") {
    return asset.last + atrMove;
  }
  if (signal === "SELL") {
    return asset.last - atrMove;
  }
  const bias = asset.changePct >= 0 ? 1 : -1;
  return asset.last + bias * atrMove * 0.45;
}

function nextWatchFor(asset: UniverseAsset, signal: MesaSignalSide): string {
  const dist = asset.keyLevelDistancePct.toFixed(1);
  if (signal === "BUY") {
    return `Vigilar ruptura con volumen · nivel clave a ${dist}%`;
  }
  if (signal === "SELL") {
    return `Vigilar pérdida de soporte H4 · extensión ${dist}%`;
  }
  if (asset.squeeze === "ready") {
    return "Compresión activa · esperar expansión direccional";
  }
  return `Rango · mesa atenta a giro (${supertrendLabel(asset.supertrend).toLowerCase()})`;
}

export function mesaDeskSnapshot(ticker: string): MesaDeskSnapshot {
  const asset = findAsset(ticker) ?? universeAssetForTicker(ticker);
  const signal = resolveSignal(asset);
  const pat = asset.pattern !== "none" ? patternLabel(asset.pattern) : "Consolidación";
  const timing = timingLabel(asset.timing);
  const moment =
    timing !== "Inactivo"
      ? `${timing} · ${supertrendLabel(asset.supertrend)}`
      : `${supertrendLabel(asset.supertrend)} · H4`;

  return {
    ticker: asset.ticker,
    name: asset.name,
    category: CLASS_LABEL[asset.assetClass],
    signal,
    pattern: pat,
    moment,
    price: asset.last,
    target: targetFor(asset, signal),
    nextWatch: nextWatchFor(asset, signal),
    changePct: asset.changePct,
  };
}

export function formatDeskPrice(value: number): string {
  if (value >= 1000) {
    return value.toFixed(2);
  }
  if (value >= 1) {
    return value.toFixed(2);
  }
  return value.toFixed(4);
}
