"use client";

import { LeagueTraderCell } from "@/components/league/LeagueTraderCell";
import type { BattleMatch, BattleParticipant } from "@/lib/tradingBattleBracket";
import { Crown, Radio } from "lucide-react";

const STATUS_CHIP: Record<BattleMatch["status"], { label: string; className: string }> = {
  upcoming: { label: "Próximo", className: "border-zinc-600/50 text-zinc-400" },
  live: { label: "En curso", className: "border-bull/40 bg-bull/10 text-bull" },
  finished: { label: "Finalizado", className: "border-zinc-600/40 text-zinc-500" },
};

function pnlFor(participantId: string, match: BattleMatch): string | null {
  const metrics =
    match.participantA?.id === participantId ? match.metricsA : match.metricsB;
  if (!metrics) return null;
  const sign = metrics.pnlPct >= 0 ? "+" : "";
  return `${sign}${metrics.pnlPct.toFixed(1)}%`;
}

function DuelistRow({
  participant,
  match,
}: {
  participant: BattleParticipant;
  match: BattleMatch;
}) {
  const won = match.status === "finished" && match.winnerId === participant.id;
  const lost = match.status === "finished" && match.winnerId && match.winnerId !== participant.id;
  const pnl = pnlFor(participant.id, match);

  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 transition ${
        won
          ? "border-amber-400/55 bg-amber-500/10 shadow-[0_0_12px_rgba(251,191,36,0.15)]"
          : lost
            ? "border-transparent bg-zinc-900/30 opacity-45"
            : "border-zinc-800/80 bg-zinc-950/60"
      }`}
    >
      <div className="flex min-w-0 items-center gap-1">
        <LeagueTraderCell
          name={participant.nickname}
          country={participant.country}
          gender={participant.gender}
          isYou={participant.isYou}
          compact
          highContrast={!lost}
        />
        {won ? <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden /> : null}
      </div>
      {pnl ? (
        <span
          className={`shrink-0 font-mono text-[11px] font-semibold tabular-nums ${
            pnl.startsWith("+") ? "text-bull" : "text-bear"
          }`}
        >
          {pnl}
        </span>
      ) : (
        <span className="shrink-0 text-[10px] text-zinc-600">—</span>
      )}
    </div>
  );
}

export function TradingBattleMatchCard({
  match,
  onSelect,
  compact,
}: {
  match: BattleMatch;
  onSelect: (match: BattleMatch) => void;
  compact?: boolean;
}) {
  const chip = STATUS_CHIP[match.status];
  const { participantA, participantB } = match;

  if (!participantA || !participantB) return null;

  return (
    <button
      type="button"
      onClick={() => onSelect(match)}
      className={`group relative w-full text-left transition ${
        compact ? "min-w-[168px]" : "min-w-[188px] max-w-[210px]"
      }`}
    >
      <div
        className={`rounded-lg border bg-zinc-950/90 p-2 ${
          match.status === "live"
            ? "border-bull/35 ring-1 ring-bull/20"
            : "border-amber-500/20 hover:border-amber-400/35"
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between gap-1">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${chip.className}`}
          >
            {match.status === "live" ? <Radio className="h-2.5 w-2.5" aria-hidden /> : null}
            {chip.label}
          </span>
        </div>
        <div className="space-y-1">
          <DuelistRow participant={participantA} match={match} />
          <DuelistRow participant={participantB} match={match} />
        </div>
        <span className="pointer-events-none absolute -right-px top-1/2 hidden h-8 w-2 -translate-y-1/2 border-y border-r border-amber-500/25 bg-amber-500/10 group-hover:block lg:block" />
      </div>
    </button>
  );
}
