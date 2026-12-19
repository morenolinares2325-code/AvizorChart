import { MK_STARTING_HP } from "@/lib/mortalKombatTradingBracket";

/** Daño al rival por trade cerrado en positivo. */
export const MK_DAMAGE_ON_HIT = 10;

/** Daño propio por trade fallado (cerrado en negativo). */
export const MK_DAMAGE_ON_SELF_FAIL = 5;

/** Velas mínimas en posición para contar como «racha fuerte». */
export const MK_RUN_MIN_BARS = 3;

/** Ganancia mínima sobre nocional del trade (%) para activar bonus. */
export const MK_RUN_MIN_PNL_PCT = 1.2;

/** Vida recuperada tras una racha ganadora larga. */
export const MK_HEAL_ON_BIG_RUN = 5;

/** Daño extra al rival (plus negativo) tras tu racha ganadora. */
export const MK_BURST_DAMAGE_TO_RIVAL = 5;

export type MkVitalityAdjustments = {
  heal?: number;
  burstFromOpponent?: number;
};

export type MkDuelOutcome = "pending" | "you-win" | "you-lose";

export function vitalityBarFillClass(pct: number): string {
  const p = Math.max(0, Math.min(100, pct));
  if (p >= 66) {
    return "bg-gradient-to-r from-emerald-400 via-green-500 to-lime-500";
  }
  if (p >= 40) {
    return "bg-gradient-to-r from-lime-400 via-amber-400 to-orange-500";
  }
  if (p >= 18) {
    return "bg-gradient-to-r from-orange-500 via-red-500 to-red-600";
  }
  return "bg-gradient-to-r from-red-600 via-red-700 to-rose-900";
}

export function computeFighterHp(
  ownWins: number,
  ownLosses: number,
  opponentWins: number,
  adjustments?: MkVitalityAdjustments,
): number {
  const heal = adjustments?.heal ?? 0;
  const burst = adjustments?.burstFromOpponent ?? 0;
  return Math.max(
    0,
    Math.min(
      MK_STARTING_HP,
      MK_STARTING_HP -
        opponentWins * MK_DAMAGE_ON_HIT -
        ownLosses * MK_DAMAGE_ON_SELF_FAIL -
        burst +
        heal,
    ),
  );
}

export function qualifiesMkBigRun(
  barsHeld: number,
  pnl: number,
  entry: number,
  qty: number,
): boolean {
  if (barsHeld < MK_RUN_MIN_BARS || pnl <= 0 || entry <= 0 || qty <= 0) {
    return false;
  }
  const pnlPct = (pnl / (entry * qty)) * 100;
  return pnlPct >= MK_RUN_MIN_PNL_PCT;
}

export function resolveMkDuelOutcome(
  you: { wins: number; losses: number },
  rival: { wins: number; losses: number },
  vitality?: {
    you?: MkVitalityAdjustments;
    rival?: MkVitalityAdjustments;
  },
): MkDuelOutcome {
  const youHp = computeFighterHp(you.wins, you.losses, rival.wins, vitality?.you);
  const rivalHp = computeFighterHp(rival.wins, rival.losses, you.wins, vitality?.rival);
  if (rivalHp <= 0 && youHp > 0) return "you-win";
  if (youHp <= 0 && rivalHp > 0) return "you-lose";
  if (rivalHp <= 0 && youHp <= 0) {
    return you.wins >= rival.wins ? "you-win" : "you-lose";
  }
  return "pending";
}
