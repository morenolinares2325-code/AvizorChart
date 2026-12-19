"use client";
// No imports from server — this runs on client only
import type { ActiveTournament, LeagueLeaderboardRow } from "@/lib/tradingLeagueData";
import type { ArenaParticipant } from "@/lib/tradingLeagueTypes";
import { GLOBAL_LEAGUE_ROSTER } from "@/lib/tradingLeaguePlayers";
import {
  bracketArenaOpponent,
  bracketStateForTournament,
  isBracketDuelTournament,
} from "@/lib/bracketTournaments";

const ARENA_ROSTER_MIN = 8;
const ARENA_ROSTER_MAX = 100;

/** Jugadores en pista según ocupación del torneo (8–100); bracket 1v1 = solo el duelo actual. */
export function arenaRosterSize(tournament: ActiveTournament): number {
  if (isBracketDuelTournament(tournament.id)) {
    return 2;
  }
  const ratio = tournament.participants / Math.max(1, tournament.maxParticipants);
  const scaled = Math.round(ARENA_ROSTER_MIN + ratio * (ARENA_ROSTER_MAX - ARENA_ROSTER_MIN));
  return Math.min(ARENA_ROSTER_MAX, Math.max(ARENA_ROSTER_MIN, scaled));
}

export function seedParticipants(
  tournament: ActiveTournament,
  startBalance: number,
  displayName = "Tú",
  targetPlayers = ARENA_ROSTER_MIN,
): ArenaParticipant[] {
  if (isBracketDuelTournament(tournament.id)) {
    const rival = bracketArenaOpponent(
      bracketStateForTournament(tournament.id),
      tournament.id,
    );
    return rerank([
      {
        id: `${tournament.id}-you`,
        name: displayName,
        country: "ES",
        gender: "m",
        isBot: false,
        isYou: true,
        pnlPct: 0,
        pnlCash: 0,
        trades: 0,
        wins: 0,
        losses: 0,
        rank: 1,
      },
      {
        id: `${tournament.id}-rival`,
        name: rival.name,
        country: rival.country,
        gender: rival.gender,
        isBot: false,
        isYou: false,
        pnlPct: 0,
        pnlCash: 0,
        trades: 0,
        wins: 0,
        losses: 0,
        rank: 2,
      },
    ]);
  }

  const minPlayers = Math.min(ARENA_ROSTER_MAX, Math.max(ARENA_ROSTER_MIN, targetPlayers));
  // Build base list — everyone starts at 0
  const base: ArenaParticipant[] = tournament.leaderboard.map((row, i) => ({
    id: `${tournament.id}-${row.trader}`,
    name: row.isYou ? displayName : row.trader,
    country: row.country,
    gender: row.gender,
    isBot: false,
    isYou: row.isYou ?? false,
    pnlPct: 0,
    pnlCash: 0,
    trades: 0,
    wins: 0,
    losses: 0,
    rank: i + 1,
  }));

  // Ensure user slot exists
  if (!base.some((p) => p.isYou)) {
    base.push({
      id: `${tournament.id}-you`,
      name: displayName,
      country: "ES",
      gender: "m",
      isBot: false,
      isYou: true,
      pnlPct: 0,
      pnlCash: 0,
      trades: 0,
      wins: 0,
      losses: 0,
      rank: base.length + 1,
    });
  }

  const usedNames = new Set(base.map((p) => p.name));
  const fillers = GLOBAL_LEAGUE_ROSTER.filter((p) => !usedNames.has(p.trader));
  if (fillers.length === 0) {
    return rerank(base);
  }
  let fi = 0;
  let guard = 0;
  const guardMax = minPlayers * 4;
  while (base.length < minPlayers && guard < guardMax) {
    guard += 1;
    const pick = fillers[fi % fillers.length]!;
    fi += 1;
    const dup = fi > fillers.length ? ` ${Math.floor((fi - 1) / fillers.length) + 1}` : "";
    const name = `${pick.trader}${dup}`;
    if (usedNames.has(name)) continue;
    usedNames.add(name);
    base.push({
      id: `${tournament.id}-fill-${fi}`,
      name,
      country: pick.country,
      gender: pick.gender,
      isBot: false,
      isYou: false,
      pnlPct: 0,
      pnlCash: 0,
      trades: 0,
      wins: 0,
      losses: 0,
      rank: base.length + 1,
    });
  }

  return rerank(base);
}

export function rerank(participants: ArenaParticipant[]): ArenaParticipant[] {
  const sorted = [...participants].sort((a, b) => b.pnlPct - a.pnlPct);
  return sorted.map((row, index) => ({ ...row, rank: index + 1 }));
}

/** Rivales solo acumulan PnL cuando registran una operación (trades &gt; 0). */
export function tickBots(
  participants: ArenaParticipant[],
  barDeltaPct: number,
  cursor: number,
  startBalance: number,
): ArenaParticipant[] {
  return participants.map((p) => {
    if (p.isYou) return p;
    // 3.5% de probabilidad por barra — evita scalping masivo
    if (Math.random() >= 0.035) return p;
    // Ruido grande: los bots no son perfectos, cometen errores
    const noise = (Math.random() - 0.52) * 0.6;          // sesgo ligeramente negativo
    const dirBias = barDeltaPct * 0.15;                   // poca correlación con el mercado
    const tradePnl = dirBias + noise;
    const hit = tradePnl >= 0;
    return {
      ...p,
      trades: p.trades + 1,
      wins: p.wins + (hit ? 1 : 0),
      losses: p.losses + (hit ? 0 : 1),
      pnlPct: p.pnlPct + tradePnl,
      pnlCash: p.pnlCash + (startBalance * tradePnl) / 100,
    };
  });
}

export function rivalHadNewTrade(
  before: ArenaParticipant[],
  after: ArenaParticipant[],
): ArenaParticipant[] {
  return after.filter((p) => {
    if (p.isYou) return false;
    const prev = before.find((x) => x.id === p.id);
    return prev !== undefined && p.trades > prev.trades;
  });
}

export function rowToParticipant(
  row: LeagueLeaderboardRow,
  balance: number,
  tournamentId: string,
): ArenaParticipant {
  return {
    id: `${tournamentId}-${row.trader}`,
    name: row.trader,
    country: row.country,
    gender: row.gender,
    isBot: false,
    isYou: row.isYou,
    pnlPct: row.pnlPct,
    pnlCash: (balance * row.pnlPct) / 100,
    trades: row.trades,
    wins: 0,
    losses: 0,
    rank: row.rank,
  };
}
