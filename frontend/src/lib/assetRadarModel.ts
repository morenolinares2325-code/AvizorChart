import type { CandlePayload } from "@/lib/marketApi";
import { findAsset, type UniverseAsset } from "@/lib/mockScreenerData";

export type ConsensusVerdict = "COMPRA FUERTE" | "COMPRA" | "MANTENER" | "VENTA";
export type HealthSignal = "good" | "warn" | "bad";

export interface AssetRadarSnapshot {
  symbol: string;
  name: string;
  currentPrice: number;
  targetLow: number;
  targetMid: number;
  targetHigh: number;
  upsidePct: number;
  verdict: ConsensusVerdict;
  shortFloatPct: number;
  rvol: number;
  institutionalPct: number;
  pe: number;
  marginPct: number;
  debtEquity: number;
  peSignal: HealthSignal;
  marginSignal: HealthSignal;
  debtSignal: HealthSignal;
  earningsDate: Date;
  daysToEarnings: number;
  epsEstimate: number;
}

function hashTicker(ticker: string): number {
  let h = 0;
  for (let i = 0; i < ticker.length; i += 1) {
    h = (h * 31 + ticker.charCodeAt(i)) >>> 0;
  }
  return h;
}

function seededShortFloat(ticker: string): number {
  const h = hashTicker(ticker);
  return 4 + (h % 180) / 10;
}

function seededInstitutional(ticker: string): number {
  const h = hashTicker(ticker);
  return 52 + (h % 380) / 10;
}

function verdictFromAsset(asset: UniverseAsset, upsidePct: number): ConsensusVerdict {
  if (asset.score >= 82 && upsidePct >= 12) {
    return "COMPRA FUERTE";
  }
  if (asset.score >= 68 && upsidePct >= 4) {
    return "COMPRA";
  }
  if (upsidePct <= -8 || asset.score < 42) {
    return "VENTA";
  }
  return "MANTENER";
}

function peSignal(pe: number, forwardPe: number): HealthSignal {
  if (!Number.isFinite(pe) || pe <= 0) {
    return "warn";
  }
  const rich = pe > forwardPe * 1.25 || pe > 45;
  const cheap = pe < forwardPe * 0.85 || pe < 18;
  if (cheap) {
    return "good";
  }
  if (rich) {
    return "bad";
  }
  return "warn";
}

function marginSignal(margin: number): HealthSignal {
  if (margin >= 22) {
    return "good";
  }
  if (margin >= 10) {
    return "warn";
  }
  return "bad";
}

function debtSignal(debtEquity: number): HealthSignal {
  if (debtEquity <= 0.6) {
    return "good";
  }
  if (debtEquity <= 1.4) {
    return "warn";
  }
  return "bad";
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

export function buildAssetRadarSnapshot(ticker: string, quote?: CandlePayload | null): AssetRadarSnapshot | null {
  const symbol = ticker.trim().toUpperCase();
  const asset = findAsset(symbol);
  if (!asset) {
    return null;
  }

  const currentPrice = quote?.last && Number.isFinite(quote.last) ? quote.last : asset.last;
  const span = Math.max(0.06, asset.vertexDistancePct / 100 + 0.08);
  const targetMid = currentPrice * (1 + span * (asset.score >= 70 ? 1.1 : 0.65));
  const targetLow = currentPrice * (1 - span * 0.35);
  const targetHigh = currentPrice * (1 + span * 1.45);
  const upsidePct = ((targetMid - currentPrice) / currentPrice) * 100;

  const daysToEarnings = Math.max(0, asset.daysToEarnings);
  const earningsDate = addDays(new Date(), daysToEarnings);
  const epsBase = currentPrice / Math.max(asset.pe, 8);
  const epsEstimate = epsBase * (1 + asset.epsGrowthYoy / 100) * 0.92;

  return {
    symbol,
    name: asset.name,
    currentPrice,
    targetLow,
    targetMid,
    targetHigh,
    upsidePct,
    verdict: verdictFromAsset(asset, upsidePct),
    shortFloatPct: seededShortFloat(symbol),
    rvol: asset.rvol,
    institutionalPct: seededInstitutional(symbol),
    pe: asset.pe,
    marginPct: asset.operatingMargin,
    debtEquity: asset.debtEquity,
    peSignal: peSignal(asset.pe, asset.forwardPe),
    marginSignal: marginSignal(asset.operatingMargin),
    debtSignal: debtSignal(asset.debtEquity),
    earningsDate,
    daysToEarnings,
    epsEstimate,
  };
}
