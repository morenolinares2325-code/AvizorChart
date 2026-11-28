"use client";

import {
  BRACKET_ROUND_LABELS,
  TRADING_BATTLE_MOCK,
  isBracketRoundOpen,
  type BattleMatch,
  type BattleParticipant,
  type BracketRound,
  type TradingBattleState,
} from "@/lib/tradingBattleBracket";
import { countryFlag } from "@/lib/tradingLeaguePlayers";
import Image from "next/image";

const WING_ROUNDS: BracketRound[] = ["r32", "r16", "qf", "sf"];

const ROUND_SLOT_CLASS: Record<BracketRound, string> = {
  r32: "avizor-battle-bracket-slot--round-r32",
  r16: "avizor-battle-bracket-slot--round-r16",
  qf: "avizor-battle-bracket-slot--round-qf",
  sf: "avizor-battle-bracket-slot--round-sf",
  final: "avizor-battle-bracket-slot--round-final",
};

const ROUND_LABEL_CLASS: Record<BracketRound, string> = {
  r32: "text-cyan-300/90",
  r16: "text-emerald-300/90",
  qf: "text-amber-200/90",
  sf: "text-pink-300/90",
  final: "text-amber-100",
};

const COL_MIN_H: Record<BracketRound, number> = {
  r32: 520,
  r16: 520,
  qf: 520,
  sf: 520,
  final: 120,
};

function wingSlice(state: TradingBattleState, round: BracketRound, side: "L" | "R"): BattleMatch[] {
  const all = state.matchesByRound[round];
  const half = Math.ceil(all.length / 2);
  return side === "L" ? all.filter((m) => m.slot < half) : all.filter((m) => m.slot >= half);
}

function shortName(p: BattleParticipant): string {
  if (p.isYou) return "Tú";
  const n = p.nickname.replace(/^@/, "");
  return n.length > 14 ? `${n.slice(0, 12)}…` : n;
}

function BracketSlot({
  match,
  onSelect,
  locked,
  round,
}: {
  match: BattleMatch;
  onSelect: (m: BattleMatch) => void;
  locked?: boolean;
  round: BracketRound;
}) {
  const a = match.participantA;
  const b = match.participantB;
  const open = !a || !b || locked;

  if (open) {
    return (
      <div className="relative w-[5.5rem] sm:w-[6.25rem]" aria-hidden={locked}>
        <div className="avizor-battle-bracket-slot avizor-battle-bracket-slot--tbd space-y-0.5 px-1 py-1.5">
          <EmptyRow />
          <EmptyRow />
        </div>
      </div>
    );
  }

  const winA = match.winnerId === a.id;
  const winB = match.winnerId === b.id;

  return (
    <button
      type="button"
      onClick={() => onSelect(match)}
      className="group relative w-[5.5rem] sm:w-[6.25rem]"
    >
      <span
        className="absolute -right-1 top-1/2 z-[1] hidden h-px w-3 -translate-y-1/2 bg-zinc-500 sm:block"
        aria-hidden
      />
      <div
        className={[
          "avizor-battle-bracket-slot space-y-0.5 px-1 py-1",
          ROUND_SLOT_CLASS[round],
          match.status === "live"
            ? "avizor-battle-bracket-slot--live"
            : match.status === "finished"
              ? "avizor-battle-bracket-slot--finished"
              : "",
        ].join(" ")}
      >
        <SlotRow
          label={shortName(a)}
          country={a.country}
          active={!match.winnerId || winA}
          isYou={a.isYou}
          pending={match.status === "upcoming"}
        />
        <SlotRow
          label={shortName(b)}
          country={b.country}
          active={!match.winnerId || winB}
          isYou={b.isYou}
          pending={match.status === "upcoming"}
        />
      </div>
    </button>
  );
}

function EmptyRow() {
  return (
    <div className="flex h-4 w-full items-center rounded-sm border border-violet-400/25 bg-violet-950/30 px-1 text-[8px] font-medium text-violet-200/70">
      TBD
    </div>
  );
}

function SlotRow({
  label,
  country,
  active,
  isYou,
  pending,
}: {
  label: string;
  country: string;
  active: boolean;
  isYou?: boolean;
  pending?: boolean;
}) {
  return (
    <div
      className={[
        "flex w-full items-center gap-0.5 truncate rounded-sm px-0.5 py-0.5 text-[9px] font-semibold",
        pending
          ? "avizor-battle-bracket-row--pending"
          : active
            ? isYou
              ? "avizor-battle-bracket-row--you"
              : "avizor-battle-bracket-row--active"
            : "avizor-battle-bracket-row--eliminated line-through",
      ].join(" ")}
    >
      <span className="text-[8px]">{countryFlag(country)}</span>
      <span className="truncate">{label}</span>
    </div>
  );
}

function WingColumn({
  state,
  round,
  side,
  onSelect,
}: {
  state: TradingBattleState;
  round: BracketRound;
  side: "L" | "R";
  onSelect: (m: BattleMatch) => void;
}) {
  const matches = wingSlice(state, round, side);
  const open = isBracketRoundOpen(round, state);

  return (
    <div
      className={`relative flex min-w-[6.5rem] flex-col justify-around py-2 ${open ? "" : "opacity-70"}`}
      style={{ minHeight: COL_MIN_H[round] }}
    >
      <p
        className={`pointer-events-none absolute -top-1 left-0 right-0 text-center text-[8px] font-semibold uppercase tracking-wider ${
          open ? ROUND_LABEL_CLASS[round] : "text-zinc-700"
        }`}
      >
        {BRACKET_ROUND_LABELS[round].split(" (")[0]}
      </p>
      <span
        className={`pointer-events-none absolute top-8 bottom-8 w-px ${
          open ? "bg-gradient-to-b from-transparent via-amber-400/35 to-transparent" : "bg-zinc-600/50"
        } ${side === "L" ? "right-0" : "left-0"}`}
        aria-hidden
      />
      {matches.map((m) => (
        <BracketSlot key={m.id} match={m} round={round} onSelect={onSelect} locked={!open} />
      ))}
    </div>
  );
}

export function TradingBattleBracketSchematic({
  onSelect,
  state = TRADING_BATTLE_MOCK,
}: {
  onSelect: (match: BattleMatch) => void;
  state?: TradingBattleState;
}) {
  const { currentRoundLabel, coverImage } = state.meta;
  const finalMatch = state.matchesByRound.final[0];
  const finalOpen = isBracketRoundOpen("final", state);

  return (
    <section className="avizor-league-lobby-panel overflow-x-auto border-[#6e6ea8]/40 p-3 sm:p-4">
      <p className="mb-1 text-center text-xs text-zinc-400">
        Solo <span className="text-amber-200/90">{currentRoundLabel}</span> está activa. Al cerrar la
        fase, los clasificados (incluido tú si ganas) rellenan la siguiente columna.
      </p>
      <p className="mb-3 text-center text-[10px] text-zinc-600">
        Octavos, cuartos, semis y final permanecen en TBD hasta que se jueguen.
      </p>
      <div className="mx-auto flex min-w-[52rem] items-stretch justify-center gap-0">
        {WING_ROUNDS.map((round) => (
          <WingColumn key={`L-${round}`} state={state} round={round} side="L" onSelect={onSelect} />
        ))}

        <div className="flex w-28 shrink-0 flex-col items-center justify-center border-x border-amber-500/30 bg-gradient-to-b from-amber-500/[0.07] via-transparent to-amber-500/[0.07] px-2">
          <p className={`mb-2 text-[8px] font-semibold uppercase ${ROUND_LABEL_CLASS.final}`}>Final</p>
          {finalMatch ? (
            <BracketSlot match={finalMatch} round="final" onSelect={onSelect} locked={!finalOpen} />
          ) : null}
          <div className="mt-4 flex flex-col items-center">
            <div className="avizor-battle-cup-frame relative h-[5.75rem] w-[4.75rem] sm:h-24 sm:w-20">
              <Image
                src={coverImage}
                alt="Copa del campeón — Trading Battle"
                fill
                className="object-cover object-[50%_36%] saturate-[1.18] contrast-[1.08]"
                sizes="96px"
              />
            </div>
            <p className="mt-2 text-center font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-amber-100">
              Champion
            </p>
          </div>
        </div>

        {[...WING_ROUNDS].reverse().map((round) => (
          <WingColumn key={`R-${round}`} state={state} round={round} side="R" onSelect={onSelect} />
        ))}
      </div>
    </section>
  );
}
