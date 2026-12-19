import { MK_LADDER_FIGHT_ORDER } from "@/lib/mkLadderProgress";

/** Fondos de escenario (combate 1 = Sub-Zero … combate 10 = Shao Kahn). */
export const MK_ARENA_STAGE_BACKGROUNDS: readonly string[] = [
  "/league/mk-stages/mk-stage-01.jpg",
  "/league/mk-stages/mk-stage-02.jpg",
  "/league/mk-stages/mk-stage-03.jpg",
  "/league/mk-stages/mk-stage-04.jpg",
  "/league/mk-stages/mk-stage-05.jpg",
  "/league/mk-stages/mk-stage-06.jpg",
  "/league/mk-stages/mk-stage-07.jpg",
  "/league/mk-stages/mk-stage-08.jpg",
  "/league/mk-stages/mk-stage-09.jpg",
  "/league/mk-stages/mk-stage-10.jpg",
] as const;

/** Número de combate 1–10 según el ranking del rival en la torre (10 = primero, 1 = jefe). */
export function mkFightNumberForRank(fighterRank: number): number {
  const idx = MK_LADDER_FIGHT_ORDER.findIndex((f) => f.rank === fighterRank);
  if (idx < 0) return 1;
  return idx + 1;
}

export function mkArenaBackgroundForFightNumber(fightNumber: number): string {
  const clamped = Math.max(1, Math.min(10, Math.floor(fightNumber)));
  return MK_ARENA_STAGE_BACKGROUNDS[clamped - 1] ?? MK_ARENA_STAGE_BACKGROUNDS[0];
}

export function mkArenaBackgroundForRank(fighterRank: number): string {
  return mkArenaBackgroundForFightNumber(mkFightNumberForRank(fighterRank));
}
