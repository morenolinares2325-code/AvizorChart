"use client";

import {
  BRACKET_FIELD_SIZES,
  BRACKET_ROUND_LABELS,
  TRADING_BATTLE_MOCK,
  type BracketRound,
  type TradingBattleState,
} from "@/lib/tradingBattleBracket";

const STEPS: BracketRound[] = ["r32", "r16", "qf", "sf", "final"];

export function BracketProgressRail({
  compact,
  state = TRADING_BATTLE_MOCK,
}: {
  compact?: boolean;
  state?: TradingBattleState;
}) {
  const { currentRound, progress, participantsTotal } = state.meta;
  const currentIdx = STEPS.indexOf(currentRound);

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"}>
      {!compact ? (
        <p className="text-[10px] leading-relaxed text-zinc-400">
          Empiezan <span className="text-zinc-200">{participantsTotal}</span>; al cerrar cada ronda pasa la mitad (
          <span className="text-amber-200">32→16→8→4→2→campeón</span>).
        </p>
      ) : null}
      <div
        className={`flex flex-wrap items-center gap-1 ${compact ? "font-mono text-[9px]" : "text-[10px]"}`}
        aria-label="Progreso del cuadro"
      >
        {STEPS.map((step, i) => {
          const n = BRACKET_FIELD_SIZES[step];
          const done = i < currentIdx;
          const active = i === currentIdx;
          return (
            <span key={step} className="flex items-center gap-1">
              <span
                className={[
                  "rounded-md border px-1.5 py-0.5 font-semibold tabular-nums",
                  done
                    ? "border-[#ddd8c4]/45 bg-[#2a2a40]/80 text-zinc-400"
                    : active
                      ? "border-amber-400/60 bg-gradient-to-b from-amber-500/22 to-amber-950/30 text-amber-50 shadow-[0_0_14px_rgba(251,191,36,0.2)]"
                      : "border-[#ddd8c4]/35 bg-[#1c1c2c]/60 text-zinc-500",
                ].join(" ")}
                title={BRACKET_ROUND_LABELS[step]}
              >
                {n}
              </span>
              {i < STEPS.length - 1 ? (
                <span className="text-zinc-600" aria-hidden>
                  →
                </span>
              ) : null}
            </span>
          );
        })}
      </div>
      <p
        className={`tabular-nums text-zinc-400 ${compact ? "font-mono text-[9px]" : "text-[10px]"}`}
      >
        Ahora: <span className="text-zinc-200">{progress.aliveNow}</span> vivos · clasifican{" "}
        <span className="text-bull">{progress.advanceTo}</span> · {progress.finishedDuels}/
        {progress.totalDuels} duelos cerrados
      </p>
    </div>
  );
}
