"use client";

import {
  BRACKET_ROUND_LABELS,
  type BattleMatch,
  type BracketRound,
  TRADING_BATTLE_MOCK,
} from "@/lib/tradingBattleBracket";
import { TradingBattleMatchCard } from "@/components/league/battle/TradingBattleMatchCard";
import { Trophy } from "lucide-react";

const ROUND_ORDER: BracketRound[] = ["r32", "r16", "qf", "sf", "final"];

const ROW_SCALE: Record<BracketRound, number> = {
  r32: 1,
  r16: 2,
  qf: 4,
  sf: 8,
  final: 16,
};

function BracketColumn({
  round,
  matches,
  onSelect,
  hideEarlyRounds,
}: {
  round: BracketRound;
  matches: BattleMatch[];
  onSelect: (m: BattleMatch) => void;
  hideEarlyRounds?: boolean;
}) {
  if (hideEarlyRounds && round === "r32") return null;

  const gap = ROW_SCALE[round];

  return (
    <div className="flex shrink-0 flex-col px-2 first:pl-0 last:pr-4">
      <h4 className="mb-3 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400/85">
        {BRACKET_ROUND_LABELS[round]}
      </h4>
      <div
        className="flex flex-col justify-around"
        style={{ minHeight: `${Math.max(520, gap * 42)}px`, gap: `${Math.max(4, gap * 2)}px` }}
      >
        {matches.map((m) => (
          <TradingBattleMatchCard key={m.id} match={m} onSelect={onSelect} compact={gap < 4} />
        ))}
        {round === "final" && matches.length === 1 ? (
          <p className="pointer-events-none mt-2 flex items-center justify-center gap-1 text-[10px] text-amber-300/80">
            <Trophy className="h-3 w-3" aria-hidden />
            TBT Champion
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function TradingBattleBracketView({
  matches,
  onSelect,
  phaseFocus,
}: {
  matches?: BattleMatch[];
  onSelect: (m: BattleMatch) => void;
  phaseFocus?: BracketRound | "all";
}) {
  if (matches) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {matches.map((m) => (
          <TradingBattleMatchCard key={m.id} match={m} onSelect={onSelect} />
        ))}
      </div>
    );
  }

  const focus = phaseFocus && phaseFocus !== "all" ? phaseFocus : null;

  return (
    <div className="relative rounded-xl border border-amber-500/15 bg-gradient-to-br from-zinc-950 via-[#0a0a12] to-zinc-950/90 p-3">
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-max items-stretch py-2">
          {ROUND_ORDER.map((round) => {
            if (focus && round !== focus) return null;
            const roundMatches = TRADING_BATTLE_MOCK.matchesByRound[round];
            return (
              <BracketColumn
                key={round}
                round={round}
                matches={roundMatches}
                onSelect={onSelect}
                hideEarlyRounds={!focus}
              />
            );
          })}
        </div>
      </div>
      <p className="mt-1 text-center text-[10px] text-zinc-600">
        Desliza horizontalmente para recorrer el cuadro completo
      </p>
    </div>
  );
}
