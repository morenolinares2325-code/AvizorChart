"use client";

import { LeagueTraderCell } from "@/components/league/LeagueTraderCell";
import {
  BRACKET_ROUND_LABELS,
  TRADING_BATTLE_MOCK,
  type BattleMatch,
  type BattleParticipant,
  type TradingBattleState,
} from "@/lib/tradingBattleBracket";
import { bracketStateForTournament, currentRoundMatchesForState } from "@/lib/bracketTournaments";
import { TRADING_BATTLE_TOURNAMENT_ID } from "@/lib/tradingBattleBracket";
import { useTradingBattleBracketState } from "@/lib/useTradingBattleBracketState";
import { BracketProgressRail } from "@/components/league/battle/BracketProgressRail";
import { MkLadderProgressRail } from "@/components/league/battle/MkLadderProgressRail";
import { MORTAL_KOMBAT_TOURNAMENT_ID } from "@/lib/mortalKombatTradingBracket";
import { getCurrentMkOpponent } from "@/lib/mkLadderProgress";
import type { ArenaParticipant } from "@/lib/tradingLeagueTypes";
import { Crown, Radio } from "lucide-react";
import { useMemo } from "react";

function duelPnlFromMock(match: BattleMatch, participantId: string): string | null {
  const m = match.participantA?.id === participantId ? match.metricsA : match.metricsB;
  if (!m) return null;
  const sign = m.pnlPct >= 0 ? "+" : "";
  return `${sign}${m.pnlPct.toFixed(1)}%`;
}

function arenaRowFor(
  participant: BattleParticipant,
  arenaDuelists?: ArenaParticipant[],
): ArenaParticipant | undefined {
  if (!arenaDuelists?.length) return undefined;
  if (participant.isYou) return arenaDuelists.find((r) => r.isYou);
  return arenaDuelists.find((r) => !r.isYou && r.name === participant.nickname);
}

function formatArenaPnlPct(row: ArenaParticipant | undefined): string | null {
  if (!row) return null;
  const active = row.isYou || row.trades > 0 || row.wins > 0 || row.losses > 0;
  if (!active) return "0.0%";
  const sign = row.pnlPct > 0 ? "+" : row.pnlPct < 0 ? "" : "";
  return `${sign}${row.pnlPct.toFixed(1)}%`;
}

function resolveDuelPnl(
  match: BattleMatch,
  participant: BattleParticipant,
  arenaDuelists?: ArenaParticipant[],
): string | null {
  const youIn = Boolean(participant.isYou || match.participantA?.isYou || match.participantB?.isYou);
  if (match.status === "live" && youIn) {
    return formatArenaPnlPct(arenaRowFor(participant, arenaDuelists));
  }
  if (match.status === "live") {
    return null;
  }
  if (match.status === "finished") {
    return duelPnlFromMock(match, participant.id);
  }
  return null;
}

export function TradingArenaBracketFeed({
  arenaDuelists,
  onSelect,
  tournamentId,
}: {
  arenaDuelists?: ArenaParticipant[];
  onSelect?: (match: BattleMatch) => void;
  tournamentId?: string;
}) {
  const isMk = tournamentId === MORTAL_KOMBAT_TOURNAMENT_ID;
  const isBattle = tournamentId === TRADING_BATTLE_TOURNAMENT_ID;
  const liveBattleState = useTradingBattleBracketState();
  const bracketState: TradingBattleState = isBattle
    ? liveBattleState
    : tournamentId
      ? bracketStateForTournament(tournamentId)
      : TRADING_BATTLE_MOCK;
  const round = bracketState.meta.currentRound;
  const roundLabel = bracketState.meta.currentRoundLabel;

  const rows = useMemo(() => {
    const current = currentRoundMatchesForState(bracketState);
    const live = current.filter((m) => m.status === "live");
    const finished = current.filter((m) => m.status === "finished");
    const sampleOthers = finished.filter((m) => !m.participantA?.isYou && !m.participantB?.isYou).slice(0, 8);
    return { live, sampleOthers };
  }, [bracketState, round]);

  if (isMk) {
    const current = getCurrentMkOpponent();
    return (
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        <div className="mb-3 rounded-lg border border-white/[0.08] bg-black/25 px-2 py-2">
          <MkLadderProgressRail compact />
        </div>
        <h4 className="px-1 text-[10px] font-semibold uppercase tracking-wider text-cyan-200/90">
          Tu ascenso
        </h4>
        <p className="mt-2 px-1 text-[11px] leading-relaxed text-zinc-400">
          {current ? (
            <>
              Combate activo contra <span className="text-cyan-200">{current.name}</span> (#{current.rank}
              ). Al ganar, vuelve al torneo para el siguiente.
            </>
          ) : (
            <span className="text-amber-200">Torre completada.</span>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
      <div className="mb-3 rounded-lg border border-white/[0.08] bg-black/25 px-2 py-2">
        <BracketProgressRail compact state={bracketState} />
      </div>

      <h4 className="px-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200/90">
        {roundLabel} · en curso
      </h4>
      <ul className="mt-1.5 space-y-1.5">
        {rows.live.map((m) => (
          <FeedCard
            key={m.id}
            match={m}
            onSelect={onSelect}
            highlight
            arenaDuelists={arenaDuelists}
          />
        ))}
      </ul>

      <h4 className="mt-4 px-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
        Otros cruces de la ronda (simulado)
      </h4>
      <ul className="mt-1.5 space-y-1.5 pb-2">
        {rows.sampleOthers.map((m) => (
          <FeedCard key={m.id} match={m} onSelect={onSelect} arenaDuelists={arenaDuelists} />
        ))}
      </ul>
    </div>
  );
}

function FeedCard({
  match,
  onSelect,
  highlight,
  arenaDuelists,
}: {
  match: BattleMatch;
  onSelect?: (m: BattleMatch) => void;
  highlight?: boolean;
  arenaDuelists?: ArenaParticipant[];
}) {
  const a = match.participantA;
  const b = match.participantB;
  if (!a || !b) return null;
  const winner = match.winnerId === a.id ? a : match.winnerId === b.id ? b : null;
  const liveYouDuel =
    match.status === "live" && (a.isYou || b.isYou);

  const Tag = onSelect ? "button" : "div";
  return (
    <Tag
      type={onSelect ? "button" : undefined}
      onClick={onSelect ? () => onSelect(match) : undefined}
      className={[
        "w-full rounded-lg border px-2 py-2 text-left text-[11px] transition",
        highlight ? "border-bull/30 bg-bull/[0.06]" : "border-white/[0.08] bg-black/20",
        onSelect ? "hover:border-amber-400/35" : "",
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono text-[9px] uppercase text-zinc-500">
          {BRACKET_ROUND_LABELS[match.round]} · #{match.slot + 1}
        </span>
        {match.status === "live" ? (
          <span className="inline-flex items-center gap-0.5 text-bull">
            <Radio className="h-2.5 w-2.5" aria-hidden />
            En curso
          </span>
        ) : match.status === "finished" ? (
          <span className="text-zinc-500">Final</span>
        ) : (
          <span className="text-zinc-600">Próximo</span>
        )}
      </div>
      {liveYouDuel ? (
        <p className="mt-1 font-mono text-[9px] text-zinc-500">PnL en vivo · se actualiza al operar</p>
      ) : null}
      <div className="mt-1.5 space-y-1">
        <DuelLine
          participant={a}
          pnl={resolveDuelPnl(match, a, arenaDuelists)}
          won={winner?.id === a.id}
        />
        <DuelLine
          participant={b}
          pnl={resolveDuelPnl(match, b, arenaDuelists)}
          won={winner?.id === b.id}
        />
      </div>
    </Tag>
  );
}

function DuelLine({
  participant,
  pnl,
  won,
}: {
  participant: NonNullable<BattleMatch["participantA"]>;
  pnl: string | null;
  won: boolean;
}) {
  const flatZero = pnl === "0.0%";
  return (
    <div
      className={`flex items-center justify-between gap-1 ${won ? "rounded-md bg-amber-500/10 px-1" : ""}`}
    >
      <LeagueTraderCell
        name={participant.nickname}
        country={participant.country}
        gender={participant.gender}
        isYou={participant.isYou}
        compact
        highContrast
      />
      <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] tabular-nums">
        {won ? <Crown className="h-2.5 w-2.5 text-amber-300" aria-hidden /> : null}
        {pnl ? (
          <span
            className={
              flatZero ? "text-zinc-500" : pnl.startsWith("+") ? "text-emerald-300" : "text-rose-300"
            }
          >
            {flatZero ? "0.0%" : pnl}
          </span>
        ) : (
          <span className="text-zinc-600">—</span>
        )}
      </span>
    </div>
  );
}
