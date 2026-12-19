import type { LeagueGender } from "@/lib/tradingLeaguePlayers";
import { GLOBAL_LEAGUE_ROSTER } from "@/lib/tradingLeaguePlayers";
import { getBattleCurrentRound } from "@/lib/tradingBattleProgress";

export const TRADING_BATTLE_TOURNAMENT_ID = "trading-battle-64";

export type BattleMatchStatus = "upcoming" | "live" | "finished";

export type BracketRound = "r32" | "r16" | "qf" | "sf" | "final";

export interface BattleParticipant {
  id: string;
  nickname: string;
  country: string;
  gender: LeagueGender;
  isYou?: boolean;
}

export interface BattleDuelMetrics {
  winRate: number;
  drawdown: number;
  profitFactor: number;
  pnlPct: number;
  equityCurve: number[];
}

export interface BattleMatch {
  id: string;
  round: BracketRound;
  slot: number;
  participantA: BattleParticipant | null;
  participantB: BattleParticipant | null;
  winnerId: string | null;
  status: BattleMatchStatus;
  metricsA?: BattleDuelMetrics;
  metricsB?: BattleDuelMetrics;
}

export interface BracketRoundProgress {
  /** Plazas al inicio del torneo */
  fieldSize: number;
  /** Traders que siguen con opciones de avanzar en la ronda abierta */
  aliveNow: number;
  /** Tras cerrar esta ronda, cuántos clasifican */
  advanceTo: number;
  currentRound: BracketRound;
  currentRoundLabel: string;
  finishedDuels: number;
  totalDuels: number;
  liveDuels: number;
}

export interface TradingBattleEventMeta {
  title: string;
  edition: string;
  statusLabel: string;
  currentRound: BracketRound;
  currentRoundLabel: string;
  prizePoolUsd: number;
  roundEndsAt: Date;
  participantsTotal: number;
  coverImage: string;
  progress: BracketRoundProgress;
}

export interface TradingBattleState {
  meta: TradingBattleEventMeta;
  participants: BattleParticipant[];
  matchesByRound: Record<BracketRound, BattleMatch[]>;
  allMatches: BattleMatch[];
}

const ROUND_ORDER: BracketRound[] = ["r32", "r16", "qf", "sf", "final"];

/** Participantes vivos al inicio de cada fase (eliminación 50 % por ronda). */
export const BRACKET_FIELD_SIZES: Record<BracketRound, number> = {
  r32: 32,
  r16: 16,
  qf: 8,
  sf: 4,
  final: 2,
};

export const BRACKET_ROUND_LABELS: Record<BracketRound, string> = {
  r32: "Dieciseisavos (32 plazas)",
  r16: "Octavos",
  qf: "Cuartos de final",
  sf: "Semifinales",
  final: "Gran Final",
};

const EXTRA_SEEDS: { trader: string; country: string; gender: LeagueGender }[] = [
  { trader: "Nikolai Petrov", country: "RU", gender: "m" },
  { trader: "Camille Laurent", country: "FR", gender: "f" },
  { trader: "Jonas Berg", country: "SE", gender: "m" },
  { trader: "Aaliyah Brooks", country: "US", gender: "f" },
  { trader: "Mateo Silva", country: "AR", gender: "m" },
  { trader: "Yasmine El-Amrani", country: "MA", gender: "f" },
  { trader: "Felix Wagner", country: "DE", gender: "m" },
  { trader: "Anika Shrestha", country: "NP", gender: "f" },
  { trader: "Rui Chen", country: "TW", gender: "m" },
  { trader: "Beatriz Alves", country: "PT", gender: "f" },
  { trader: "Idris Sow", country: "SN", gender: "m" },
  { trader: "Harper Collins", country: "GB", gender: "f" },
  { trader: "Leo Papadopoulos", country: "GR", gender: "m" },
  { trader: "Min-Ji Yoon", country: "KR", gender: "f" },
  { trader: "Carlos Mendoza", country: "CO", gender: "m" },
  { trader: "Eva Horváth", country: "HU", gender: "f" },
  { trader: "Samuel Kariuki", country: "KE", gender: "m" },
  { trader: "Nina Olsen", country: "NO", gender: "f" },
  { trader: "Pablo Gutiérrez", country: "CL", gender: "m" },
  { trader: "Layla Mansour", country: "EG", gender: "f" },
  { trader: "Tomasz Wiśniewski", country: "PL", gender: "m" },
  { trader: "Ruby Anderson", country: "NZ", gender: "f" },
  { trader: "Hiroshi Yamamoto", country: "JP", gender: "m" },
  { trader: "Zainab Iqbal", country: "PK", gender: "f" },
];

function hashPair(a: string, b: string, salt: number): number {
  let h = salt;
  for (const ch of `${a}:${b}`) {
    h = (h * 31 + ch.charCodeAt(0)) | 0;
  }
  return Math.abs(h);
}

function metricsFor(participantId: string, roundIndex: number, won: boolean): BattleDuelMetrics {
  const base = hashPair(participantId, "pnl", roundIndex) % 900;
  const sign = won ? 1 : -1;
  const pnlPct = sign * (4 + (base % 180) / 10);
  const winRate = 42 + (hashPair(participantId, "wr", roundIndex) % 45);
  const drawdown = 2.5 + (hashPair(participantId, "dd", roundIndex) % 120) / 10;
  const profitFactor = 1.05 + (hashPair(participantId, "pf", roundIndex) % 140) / 100;
  const curve: number[] = [];
  let level = 100;
  for (let i = 0; i < 14; i++) {
    const jitter = ((hashPair(participantId, `c${i}`, roundIndex) % 21) - 10) / 4;
    level += jitter + (won ? 0.35 : -0.12);
    curve.push(Math.max(88, Math.min(118, level)));
  }
  return {
    winRate,
    drawdown,
    profitFactor: Math.round(profitFactor * 100) / 100,
    pnlPct: Math.round(pnlPct * 10) / 10,
    equityCurve: curve,
  };
}

function buildParticipants(): BattleParticipant[] {
  const seeds = [
    ...GLOBAL_LEAGUE_ROSTER.map((s) => ({ ...s, isYou: false as boolean | undefined })),
    ...EXTRA_SEEDS.map((s) => ({ ...s, isYou: false as boolean | undefined })),
  ].slice(0, 32);

  seeds[11] = { trader: "Tú", country: "ES", gender: "m", isYou: true };

  return seeds.map((s, i) => ({
    id: `bp-${i}`,
    nickname: s.trader,
    country: s.country,
    gender: s.gender,
    isYou: s.isYou,
  }));
}

function roundIndex(round: BracketRound): number {
  return ROUND_ORDER.indexOf(round);
}

function pickWinnerForced(
  a: BattleParticipant,
  b: BattleParticipant,
  you: BattleParticipant,
  rIdx: number,
  slot: number,
): BattleParticipant {
  const youIn = a.id === you.id || b.id === you.id;
  if (youIn) return you;
  return hashPair(a.id, b.id, rIdx + slot) % 2 === 0 ? a : b;
}

function youInMatch(match: Pick<BattleMatch, "participantA" | "participantB">, you: BattleParticipant): boolean {
  return match.participantA?.id === you.id || match.participantB?.id === you.id;
}

function statusInCurrentRound(
  round: BracketRound,
  slot: number,
  duelCount: number,
  currentRound: BracketRound,
  you: BattleParticipant,
  match: Pick<BattleMatch, "participantA" | "participantB" | "slot">,
): BattleMatchStatus {
  const rIdx = roundIndex(round);
  const cIdx = roundIndex(currentRound);
  if (rIdx < cIdx) return "finished";
  if (rIdx > cIdx) return "upcoming";

  if (youInMatch(match, you)) return "live";

  return "upcoming";
}

function applyMatchPresentation(
  match: BattleMatch,
  projectedWinnerId: string,
  you: BattleParticipant,
): BattleMatch {
  const rIdx = roundIndex(match.round);
  const { status, participantA, participantB } = match;
  if (!participantA || !participantB) return match;

  const winnerId =
    status === "finished"
      ? projectedWinnerId
      : status === "live"
        ? null
        : null;

  const aWon = winnerId === participantA.id;
  const bWon = winnerId === participantB.id;

  return {
    ...match,
    winnerId,
    metricsA:
      status === "finished"
        ? metricsFor(participantA.id, rIdx, aWon)
        : undefined,
    metricsB: status === "finished" ? metricsFor(participantB.id, rIdx, bWon) : undefined,
  };
}

function computeProgress(
  currentRound: BracketRound,
  roundMatches: BattleMatch[],
): BracketRoundProgress {
  const fieldStart = BRACKET_FIELD_SIZES[currentRound];
  const advanceTo = fieldStart / 2;
  const finishedDuels = roundMatches.filter((m) => m.status === "finished").length;
  const liveDuels = roundMatches.filter((m) => m.status === "live").length;
  const eliminated = finishedDuels * 2;
  const aliveNow = Math.max(advanceTo, fieldStart - eliminated);

  return {
    fieldSize: fieldStart,
    aliveNow,
    advanceTo,
    currentRound,
    currentRoundLabel: BRACKET_ROUND_LABELS[currentRound],
    finishedDuels,
    totalDuels: roundMatches.length,
    liveDuels,
  };
}

function placeholderMatches(round: BracketRound): BattleMatch[] {
  const slots = BRACKET_FIELD_SIZES[round] / 2;
  return Array.from({ length: slots }, (_, slot) => ({
    id: `${round}-${slot}`,
    round,
    slot,
    participantA: null,
    participantB: null,
    winnerId: null,
    status: "upcoming" as const,
  }));
}

export function buildBracketTournamentState(
  participants: BattleParticipant[],
  metaBase: Pick<
    TradingBattleEventMeta,
    "title" | "edition" | "coverImage" | "prizePoolUsd" | "participantsTotal"
  >,
  currentRound: BracketRound = "r32",
): TradingBattleState {
  const you = participants.find((p) => p.isYou)!;
  const currentIdx = roundIndex(currentRound);

  const matchesByRound = {} as Record<BracketRound, BattleMatch[]>;
  const allMatches: BattleMatch[] = [];

  for (const round of ROUND_ORDER) {
    const rIdx = roundIndex(round);

    if (rIdx > currentIdx) {
      const placeholders = placeholderMatches(round);
      matchesByRound[round] = placeholders;
      allMatches.push(...placeholders);
      continue;
    }

    const roundMatches: BattleMatch[] = [];
    const projectedWinners = new Map<string, string>();
    let advancing: BattleParticipant[] = participants;

    if (rIdx > 0) {
      const prevRound = ROUND_ORDER[rIdx - 1]!;
      const prevMatches = matchesByRound[prevRound] ?? [];
      advancing = [];
      for (const m of prevMatches) {
        if (m.winnerId && m.participantA && m.participantB) {
          advancing.push(m.winnerId === m.participantA.id ? m.participantA : m.participantB);
        }
      }
    }

    for (let slot = 0; slot < advancing.length; slot += 2) {
      const a = advancing[slot];
      const b = advancing[slot + 1];
      if (!a || !b) continue;

      const slotIndex = slot / 2;
      const id = `${round}-${slotIndex}`;
      const forced = pickWinnerForced(a, b, you, rIdx, slotIndex);
      projectedWinners.set(id, forced.id);

      const status = statusInCurrentRound(
        round,
        slotIndex,
        advancing.length / 2,
        currentRound,
        you,
        { participantA: a, participantB: b, slot: slotIndex },
      );

      const base: BattleMatch = {
        id,
        round,
        slot: slotIndex,
        participantA: a,
        participantB: b,
        winnerId: null,
        status,
      };

      roundMatches.push(applyMatchPresentation(base, projectedWinners.get(id)!, you));
    }

    matchesByRound[round] = roundMatches;
    allMatches.push(...roundMatches);
  }

  const currentMatches = matchesByRound[currentRound];
  const progress = computeProgress(currentRound, currentMatches);

  return {
    meta: {
      ...metaBase,
      statusLabel: `Ronda 1 en curso · ${progress.aliveNow} de ${metaBase.participantsTotal} · pasan ${progress.advanceTo}`,
      currentRound,
      currentRoundLabel: BRACKET_ROUND_LABELS[currentRound],
      roundEndsAt: new Date(Date.now() + 1000 * 60 * 60 * 22),
      progress,
    },
    participants,
    matchesByRound,
    allMatches,
  };
}

const TRADING_BATTLE_META_BASE: Pick<
  TradingBattleEventMeta,
  "title" | "edition" | "coverImage" | "prizePoolUsd" | "participantsTotal"
> = {
  title: "Trading Battle Arena",
  edition: "Edición 32 Traders",
  coverImage: "/league/tournaments/trading-battle-arena.jpg",
  prizePoolUsd: 128_000,
  participantsTotal: 32,
};

function buildTradingBattleState(currentRound: BracketRound = "r32"): TradingBattleState {
  return buildBracketTournamentState(buildParticipants(), TRADING_BATTLE_META_BASE, currentRound);
}

export function loadTradingBattleState(): TradingBattleState {
  if (typeof window === "undefined") {
    return buildTradingBattleState("r32");
  }
  return buildTradingBattleState(getBattleCurrentRound());
}

export const TRADING_BATTLE_MOCK: TradingBattleState = buildTradingBattleState();

export function bracketRoundProgress(): BracketRoundProgress {
  return TRADING_BATTLE_MOCK.meta.progress;
}

export function isBracketRoundOpen(
  round: BracketRound,
  state: TradingBattleState = TRADING_BATTLE_MOCK,
): boolean {
  return roundIndex(round) <= roundIndex(state.meta.currentRound);
}

export function findBattleMatch(matchId: string): BattleMatch | undefined {
  return TRADING_BATTLE_MOCK.allMatches.find((m) => m.id === matchId);
}

export function matchesForUser(participantId: string): BattleMatch[] {
  return TRADING_BATTLE_MOCK.allMatches.filter(
    (m) => m.participantA?.id === participantId || m.participantB?.id === participantId,
  );
}

export function currentRoundMatches(): BattleMatch[] {
  const round = TRADING_BATTLE_MOCK.meta.currentRound;
  return TRADING_BATTLE_MOCK.matchesByRound[round];
}

/** Duelos finalizados recientes en otras llaves del cuadro (para panel de espectador). */
export function recentResolvedDuels(
  limit = 16,
  state: TradingBattleState = TRADING_BATTLE_MOCK,
): BattleMatch[] {
  const finished = state.allMatches.filter((m) => m.status === "finished");
  return finished.slice(-limit).reverse();
}

export function liveDuelsAcrossBracket(): BattleMatch[] {
  return TRADING_BATTLE_MOCK.allMatches.filter((m) => m.status === "live");
}
