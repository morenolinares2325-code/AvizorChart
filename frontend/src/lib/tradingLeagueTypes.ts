import type { ChartInterval } from "@/lib/marketApi";
import type { LeagueGender } from "@/lib/tradingLeaguePlayers";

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
  country: string;
  gender: LeagueGender;
  /** Legacy; rivales son jugadores simulados */
  isBot: boolean;
  isYou?: boolean;
  pnlPct: number;
  pnlCash: number;
  trades: number;
  /** Operaciones cerradas en beneficio */
  wins: number;
  /** Operaciones cerradas en pérdida */
  losses: number;
  rank: number;
}

export interface NarratorLine {
  id: string;
  at: number;
  text: string;
  tone: "neutral" | "hype" | "warning";
}
