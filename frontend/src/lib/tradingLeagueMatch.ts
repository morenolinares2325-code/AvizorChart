import type { ChartInterval } from "@/lib/marketApi";
import { multiplier } from "@/lib/replayEngine";
import type { ArenaMatchRoll, ArenaRiskCaps } from "@/lib/tradingLeagueTypes";

/** Tope duro de unidades por orden en cualquier torneo. */
export const ARENA_ORDER_QTY_ABSOLUTE_MAX = 100_000;

const TOURNAMENT_TICKERS: Record<string, string[]> = {
  "nueva-york-trading-masters": ["SPY", "QQQ", "AAPL", "MSFT", "NVDA", "JPM"],
  "londres-market-cup": ["EURUSD=X", "GBPUSD=X", "USDJPY=X", "EURGBP=X", "GBPJPY=X"],
  "singapur-capital-clash": ["USDJPY=X", "EWJ", "FXI", "BABA", "TSM", "USDHKD=X"],
  "dubai-gold-league": ["GC=F", "GLD", "DX-Y.NYB", "CL=F", "USO", "SLV"],
  "tokio-trading-challenge": ["USDJPY=X", "EWJ", "SONY", "TM", "HMC", "FXI"],
  "madrid-trading-open": ["EURUSD=X", "SAN", "BBVA", "TEF", "SAP", "EWG"],
  "johannesburgo-market-summit": ["USDZAR=X", "GDX", "GOLD", "VALE", "BHP", "GLD"],
  "sidney-pacific-cup": ["AUDUSD=X", "NZDUSD=X", "EWA", "BHP", "RIO", "FXA"],
  "toronto-trading-league": ["USDCAD=X", "ENB", "TD", "CNQ", "SU", "XLE"],
  "sao-paulo-trading-arena": ["USDBRL=X", "EWZ", "VALE", "PBR", "ITUB", "ABEV"],
  "nvda-momentum-cup": ["NVDA", "AMD", "AVGO", "SMCI", "TSM", "INTC"],
  "forex-london-open": ["EURUSD=X", "GBPUSD=X", "USDJPY=X", "AUDUSD=X"],
  "crypto-volatility-arena": ["BTC-USD", "ETH-USD", "SOL-USD"],
};

const DEFAULT_TICKERS = ["NVDA", "AAPL", "MSFT", "SPY", "BTC-USD", "EURUSD=X"];

const ARENA_INTERVALS: ChartInterval[] = ["5m", "15m", "1h", "4h", "1d"];

function hashSeed(parts: string[]): number {
  let h = 2166136261;
  for (const part of parts) {
    for (let i = 0; i < part.length; i += 1) {
      h ^= part.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return h >>> 0;
}

function pick<T>(list: T[], seed: number, salt: number): T {
  const idx = (seed + salt) % list.length;
  return list[idx]!;
}

/** Par + temporalidad únicos por seed (anti-memorización entre intentos). */
export function rollArenaMatch(tournamentId: string, attemptNonce: string): ArenaMatchRoll {
  const tickers = TOURNAMENT_TICKERS[tournamentId] ?? DEFAULT_TICKERS;
  const rolledAt = Date.now();
  const seedNum = hashSeed([tournamentId, attemptNonce, String(rolledAt)]);
  const seed = seedNum.toString(36);
  const ticker = pick(tickers, seedNum, 3);
  const interval = pick(ARENA_INTERVALS, seedNum, 17);
  return { ticker, interval, seed, rolledAt };
}

export function riskCapsForTournament(tournamentId: string): ArenaRiskCaps {
  const forexHeavy = new Set([
    "londres-market-cup",
    "sidney-pacific-cup",
    "johannesburgo-market-summit",
    "forex-london-open",
    "sao-paulo-trading-arena",
    "tokio-trading-challenge",
  ]);
  const elite = new Set(["dubai-gold-league", "nueva-york-trading-masters", "sao-paulo-trading-arena"]);
  const crypto = new Set(["crypto-volatility-arena"]);

  if (crypto.has(tournamentId)) {
    return { maxLeverage: 5, maxPositionPct: 0.08, label: "5:1 · máx 8% equity / trade" };
  }
  if (forexHeavy.has(tournamentId)) {
    return { maxLeverage: 10, maxPositionPct: 0.12, label: "10:1 · máx 12% equity / trade" };
  }
  if (elite.has(tournamentId)) {
    return { maxLeverage: 2, maxPositionPct: 0.1, label: "2:1 · máx 10% equity / trade" };
  }
  return { maxLeverage: 1, maxPositionPct: 0.15, label: "Sin apalancamiento · máx 15% equity" };
}

/** Máximo de acciones/unidades permitido por riesgo del torneo y precio actual. */
export function arenaMaxOrderQty(
  startBalance: number,
  riskCaps: ArenaRiskCaps,
  price: number,
): number {
  if (startBalance <= 0) return 1;
  if (price <= 0) return 1;
  const notionalCap = startBalance * riskCaps.maxPositionPct * riskCaps.maxLeverage;
  const byRisk = Math.floor(notionalCap / (price * multiplier("shares")));
  return Math.max(1, Math.min(byRisk, ARENA_ORDER_QTY_ABSOLUTE_MAX));
}

export function clampArenaOrderQty(qty: number, maxQty: number): number {
  const max = Math.max(1, Math.floor(maxQty) || 1);
  const n = Math.floor(Number(qty));
  if (!Number.isFinite(n)) return 1;
  return Math.min(Math.max(1, n), max);
}

export function periodForInterval(interval: ChartInterval): string {
  if (interval === "1d" || interval === "1w") {
    return "5y";
  }
  if (interval === "4h" || interval === "1h") {
    return "2y";
  }
  return "60d";
}
