import {
  mesaDeskSnapshot,
  universeAssetForTicker,
  type MesaDeskSnapshot,
  type MesaSignalSide,
} from "@/lib/mesaDeskSnapshot";
import {
  findAsset,
  patternLabel,
  supertrendLabel,
  timingLabel,
  type CapBand,
  type UniverseAsset,
} from "@/lib/mockScreenerData";
import { formatVolume } from "@/components/screener/screenerUi";

export type MesaRecommendation = "strong_buy" | "buy" | "neutral" | "sell";

export interface CarteraTickerRow {
  ticker: string;
  name: string;
  price: number;
  changePct: number;
  volume: number;
  volumeLabel: string;
  rvol: number;
  score: number;
  rsi: number;
  setupRR: number;
  atrPct: number;
  sector: string | null;
  pe: number | null;
  marketCapLabel: string;
  metricsLabel: string;
  currency: string;
  mesaSignal: MesaSignalSide;
  recommendation: MesaRecommendation;
  recommendationLabel: string;
  desk: MesaDeskSnapshot;
  priceTarget: number;
  patternLabel: string;
  timingLabel: string;
  supertrendLabel: string;
  keyLevelDistancePct: number;
  adrPct: number;
  forwardPe: number;
  peg: number;
  epsGrowthYoy: number;
  daysToEarnings: number;
}

const CAP_LABEL: Record<CapBand, string> = {
  mega: "Cap. >200B",
  large: "Cap. 10–200B",
  mid: "Cap. 2–10B",
  small: "Cap. <2B",
};

function currencyFor(asset: UniverseAsset): string {
  if (asset.assetClass === "forex") {
    return "FX";
  }
  if (asset.assetClass === "crypto") {
    return "USD";
  }
  return "USD";
}

function marketCapFor(asset: UniverseAsset): string {
  if (asset.capBand) {
    return CAP_LABEL[asset.capBand];
  }
  if (asset.assetClass === "forex" || asset.assetClass === "crypto") {
    return "—";
  }
  const est = asset.last * asset.volume * 0.002;
  if (est >= 1e12) {
    return `${(est / 1e12).toFixed(1)}T`;
  }
  if (est >= 1e9) {
    return `${(est / 1e9).toFixed(1)}B`;
  }
  return `${(est / 1e6).toFixed(0)}M`;
}

export function mesaRecommendation(asset: UniverseAsset): {
  recommendation: MesaRecommendation;
  label: string;
} {
  const score = asset.score;
  if (score >= 72 && asset.volumePressure !== "sell") {
    return { recommendation: "strong_buy", label: "Fuerte compra" };
  }
  if (score >= 58 && (asset.regime === "risk-on" || asset.macdHist >= 0)) {
    return { recommendation: "buy", label: "Compra" };
  }
  if (score <= 38 && asset.volumePressure !== "buy") {
    return { recommendation: "sell", label: "Venta" };
  }
  return { recommendation: "neutral", label: "Neutral" };
}

export function buildCarteraRow(ticker: string): CarteraTickerRow {
  const desk = mesaDeskSnapshot(ticker);
  const asset = findAsset(ticker) ?? universeAssetForTicker(ticker);

  const rec = mesaRecommendation(asset);
  const pe = asset.assetClass === "equity" && asset.pe > 0 ? asset.pe : null;
  const vol = formatVolume(asset.volume);
  const cap = marketCapFor(asset);
  const metricsLabel = pe != null ? `Vol ${vol} · PER ${pe.toFixed(1)} · ${cap}` : `Vol ${vol} · ${cap}`;

  return {
    ticker: desk.ticker,
    name: desk.name,
    price: desk.price,
    changePct: desk.changePct,
    volume: asset.volume,
    volumeLabel: vol,
    rvol: asset.rvol,
    score: asset.score,
    rsi: asset.rsi,
    setupRR: asset.setupRR,
    atrPct: asset.atrPct,
    sector: asset.sector ?? null,
    pe,
    marketCapLabel: cap,
    metricsLabel,
    currency: currencyFor(asset),
    mesaSignal: desk.signal,
    recommendation: rec.recommendation,
    recommendationLabel: rec.label,
    desk,
    priceTarget: desk.target,
    patternLabel: patternLabel(asset.pattern),
    timingLabel: timingLabel(asset.timing),
    supertrendLabel: supertrendLabel(asset.supertrend),
    keyLevelDistancePct: asset.keyLevelDistancePct,
    adrPct: asset.adrPct,
    forwardPe: asset.forwardPe,
    peg: asset.peg,
    epsGrowthYoy: asset.epsGrowthYoy,
    daysToEarnings: asset.daysToEarnings,
  };
}

export function agentInsightBullets(row: CarteraTickerRow): string[] {
  const { desk, recommendationLabel } = row;
  return [
    `Consenso mesa: ${recommendationLabel} (score operativo alineado con ${desk.signal}).`,
    `Estructura: ${desk.pattern}. ${desk.moment}.`,
    `Objetivo algorítmico ${desk.target.toFixed(desk.target >= 1 ? 2 : 4)} · ${desk.nextWatch}`,
  ];
}
