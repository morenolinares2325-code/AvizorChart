import type { ChartInterval } from "@/lib/marketApi";

export interface ArenaMatchRoll {
  ticker: string;
  interval: ChartInterval;
  seed: string;
  rolledAt: number;
}

export interface ArenaRiskCaps {
  maxLeverage: number;
  maxPositionPct: number;
  label: string;
}

export interface ArenaParticipant {
  id: string;
  name: string;
  isBot: boolean;
  isYou?: boolean;
  pnlPct: number;
  pnlCash: number;
  trades: number;
  rank: number;
}

export interface NarratorLine {
  id: string;
  at: number;
  text: string;
  tone: "neutral" | "hype" | "warning";
}
