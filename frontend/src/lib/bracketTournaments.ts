import {
  loadTradingBattleState,
  TRADING_BATTLE_MOCK,
  TRADING_BATTLE_TOURNAMENT_ID,
  type BattleMatch,
  type TradingBattleState,
} from "@/lib/tradingBattleBracket";
import {
  MORTAL_KOMBAT_MOCK,
  MORTAL_KOMBAT_TOURNAMENT_ID,
} from "@/lib/mortalKombatTradingBracket";
import { mkArenaOpponentProfile } from "@/lib/mkLadderProgress";
import type { LeagueGender } from "@/lib/tradingLeaguePlayers";

export const BRACKET_DUEL_TOURNAMENT_IDS = [
  TRADING_BATTLE_TOURNAMENT_ID,
  MORTAL_KOMBAT_TOURNAMENT_ID,
] as const;

export function isBracketDuelTournament(id: string): boolean {
  return (BRACKET_DUEL_TOURNAMENT_IDS as readonly string[]).includes(id);
}

export function bracketStateForTournament(tournamentId: string): TradingBattleState {
  if (tournamentId === MORTAL_KOMBAT_TOURNAMENT_ID) {
    return MORTAL_KOMBAT_MOCK;
  }
  if (typeof window !== "undefined") {
    return loadTradingBattleState();
  }
  return TRADING_BATTLE_MOCK;
}

function matchesForParticipant(state: TradingBattleState, participantId: string): BattleMatch[] {
  return state.allMatches.filter(
    (m) => m.participantA?.id === participantId || m.participantB?.id === participantId,
  );
}

/** Rival del duelo en curso (cuadro mock o torre MK). */
export function bracketArenaOpponent(
  state: TradingBattleState,
  tournamentId?: string,
): {
  name: string;
  country: string;
  gender: LeagueGender;
} {
  if (tournamentId === MORTAL_KOMBAT_TOURNAMENT_ID) {
    const mk = mkArenaOpponentProfile();
    return { name: mk.name, country: mk.country, gender: mk.gender };
  }
  const you = state.participants.find((p) => p.isYou);
  const userMatches = you ? matchesForParticipant(state, you.id) : [];
  const live =
    userMatches.find((m) => m.status === "live") ??
    state.allMatches.find(
      (m) => m.status === "live" && (m.participantA?.isYou || m.participantB?.isYou),
    );
  const pick = live ?? userMatches[userMatches.length - 1];
  const a = pick?.participantA;
  const b = pick?.participantB;
  const opp = a?.isYou ? b : b?.isYou ? a : b ?? a;
  if (opp) {
    return { name: opp.nickname, country: opp.country, gender: opp.gender };
  }
  return { name: "Rival del cuadro", country: "US", gender: "m" };
}

export function currentRoundMatchesForState(state: TradingBattleState): BattleMatch[] {
  const round = state.meta.currentRound;
  return state.matchesByRound[round];
}
