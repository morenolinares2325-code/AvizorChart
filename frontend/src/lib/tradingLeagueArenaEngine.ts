import type { ActiveTournament, LeagueLeaderboardRow } from "@/lib/tradingLeagueData";
import type { ArenaParticipant } from "@/lib/tradingLeagueTypes";

export function seedParticipants(
  tournament: ActiveTournament,
  startBalance: number,
): ArenaParticipant[] {
  return tournament.leaderboard.map((row, index) => ({
    id: `${tournament.id}-${row.trader}`,
    name: row.trader,
    isBot: row.isBot,
    isYou: row.isYou,
    pnlPct: row.pnlPct,
    pnlCash: (startBalance * row.pnlPct) / 100,
    trades: row.trades,
    rank: row.rank || index + 1,
  }));
}

export function rerank(participants: ArenaParticipant[]): ArenaParticipant[] {
  const sorted = [...participants].sort((a, b) => b.pnlPct - a.pnlPct);
  return sorted.map((row, index) => ({ ...row, rank: index + 1 }));
}

export function tickBots(
  participants: ArenaParticipant[],
  barDeltaPct: number,
  cursor: number,
): ArenaParticipant[] {
  const jitter = barDeltaPct * 0.35;
  return participants.map((p) => {
    if (p.isYou) {
      return p;
    }
    const noise = (Math.sin(cursor * 0.7 + p.name.length) + Math.random() * 0.4 - 0.2) * 0.35;
    const nextPct = p.pnlPct + jitter + noise;
    return {
      ...p,
      pnlPct: nextPct,
      pnlCash: p.pnlCash + (p.pnlCash * (jitter + noise)) / 100,
      trades: p.trades + (Math.random() < 0.08 ? 1 : 0),
    };
  });
}

export function rowToParticipant(row: LeagueLeaderboardRow, balance: number, tournamentId: string): ArenaParticipant {
  return {
    id: `${tournamentId}-${row.trader}`,
    name: row.trader,
    isBot: row.isBot,
    isYou: row.isYou,
    pnlPct: row.pnlPct,
    pnlCash: (balance * row.pnlPct) / 100,
    trades: row.trades,
    rank: row.rank,
  };
}
