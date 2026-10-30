import type { ChartInterval } from "@/lib/marketApi";
import type { ArenaMatchRoll, ArenaRiskCaps } from "@/lib/tradingLeagueTypes";

const TOURNAMENT_TICKERS: Record<string, string[]> = {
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
  if (tournamentId === "forex-london-open") {
    return { maxLeverage: 10, maxPositionPct: 0.12, label: "10:1 · máx 12% equity / trade" };
  }
  if (tournamentId === "crypto-volatility-arena") {
    return { maxLeverage: 5, maxPositionPct: 0.08, label: "5:1 · máx 8% equity / trade" };
  }
  return { maxLeverage: 1, maxPositionPct: 0.15, label: "Sin apalancamiento · máx 15% equity" };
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
