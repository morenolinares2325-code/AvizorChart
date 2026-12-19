"use client";

import { LeagueTraderCell } from "@/components/league/LeagueTraderCell";
import {
  BRACKET_ROUND_LABELS,
  recentResolvedDuels,
  TRADING_BATTLE_MOCK,
  type BattleMatch,
  type BattleMatchStatus,
  type TradingBattleState,
} from "@/lib/tradingBattleBracket";
import { Crown, Radio } from "lucide-react";
import { useMemo, useState } from "react";

type ResultFilter = "all" | "finished" | "live" | "upcoming";

function pnl(participantId: string, match: BattleMatch): number | null {
  const m = match.participantA?.id === participantId ? match.metricsA : match.metricsB;
  return m?.pnlPct ?? null;
}

function filterMatches(matches: BattleMatch[], f: ResultFilter): BattleMatch[] {
  if (f === "all") return matches;
  return matches.filter((m) => m.status === f);
}

export function TradingBattleClassificacion({
  onSelect,
  state = TRADING_BATTLE_MOCK,
}: {
  onSelect: (match: BattleMatch) => void;
  state?: TradingBattleState;
}) {
  const { meta } = state;
  const round = meta.currentRound;
  const roundMatches = state.matchesByRound[round];
  const [filter, setFilter] = useState<ResultFilter>("all");

  const visible = useMemo(() => filterMatches(roundMatches, filter), [roundMatches, filter]);

  const playersLeft = meta.progress.aliveNow;
  const advanceTo = meta.progress.advanceTo;

  const summary = useMemo(() => {
    const finished = roundMatches.filter((m) => m.status === "finished").length;
    const live = roundMatches.filter((m) => m.status === "live").length;
    const upcoming = roundMatches.filter((m) => m.status === "upcoming").length;
    return { finished, live, upcoming, duels: roundMatches.length };
  }, [roundMatches]);

  const otherBracketResults = useMemo(() => {
    const currentIds = new Set(roundMatches.map((m) => m.id));
    return recentResolvedDuels(20, state).filter((m) => !currentIds.has(m.id));
  }, [roundMatches, state]);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4 md:p-5">
        <h3 className="text-sm font-semibold text-zinc-100">Clasificación del cuadro</h3>
        <p className="mt-2 text-xs leading-relaxed text-zinc-400">
          Modo <span className="font-semibold text-amber-200/90">duelo aislado</span>: en cada cruce solo compiten{" "}
          <span className="text-zinc-200">dos traders</span> en arenas paper independientes. El ganador avanza; el
          eliminado sale del bracket. Los 32 nunca comparten el mismo gráfico ni la misma mesa.
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <Stat label="Ronda" value={BRACKET_ROUND_LABELS[round]} />
          <Stat label="Duelos en fase" value={String(summary.duels)} />
          <Stat label="Vivos ahora" value={`${playersLeft} / ${meta.participantsTotal}`} />
          <Stat label="Pasan a siguiente" value={String(advanceTo)} accent />
        </dl>
      </section>

      <section className="rounded-xl border border-amber-500/20 bg-zinc-950/90">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-zinc-100">Resultados simulados · {meta.currentRoundLabel}</p>
            <p className="text-[11px] text-zinc-500">
              Seguimiento en vivo del resto de participantes en sus duelos de la ronda.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "Todos"],
                ["live", "En curso"],
                ["finished", "Finalizados"],
                ["upcoming", "Próximos"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                  filter === id
                    ? "border-bull/40 bg-bull/10 text-bull"
                    : "border-zinc-800 text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[420px] overflow-y-auto overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="sticky top-0 z-[1] bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-500">
              <tr className="border-b border-zinc-800">
                <th className="px-4 py-2.5">Duelo</th>
                <th className="px-3 py-2.5">Trader A</th>
                <th className="px-3 py-2.5 text-right">PnL</th>
                <th className="px-3 py-2.5">Trader B</th>
                <th className="px-3 py-2.5 text-right">PnL</th>
                <th className="px-3 py-2.5">Estado</th>
                <th className="px-4 py-2.5">Avance</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((match) => (
                <ResultRow key={match.id} match={match} onSelect={onSelect} />
              ))}
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-zinc-500">
                    No hay duelos con este filtro en la ronda actual.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {otherBracketResults.length > 0 ? (
        <section className="rounded-xl border border-zinc-800/90 bg-zinc-950/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Otros participantes · duelos simulados en otras llaves
          </p>
          <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
            {otherBracketResults.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onSelect(m)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/40 px-3 py-2 text-left text-xs transition hover:border-zinc-700"
                >
                  <span className="text-zinc-500">
                    {BRACKET_ROUND_LABELS[m.round]} · #{m.slot + 1}
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-zinc-300">
                    <span>
                      {m.participantA?.nickname} vs {m.participantB?.nickname}
                    </span>
                    {m.winnerId ? (
                      <span className="inline-flex items-center gap-1 text-amber-200">
                        <Crown className="h-3 w-3" aria-hidden />
                        {m.winnerId === m.participantA?.id ? m.participantA?.nickname : m.participantB?.nickname}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2">
      <dt className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</dt>
      <dd className={`mt-0.5 font-semibold tabular-nums ${accent ? "text-bull" : "text-zinc-100"}`}>{value}</dd>
    </div>
  );
}

function ResultRow({ match, onSelect }: { match: BattleMatch; onSelect: (m: BattleMatch) => void }) {
  const a = match.participantA;
  const b = match.participantB;
  if (!a || !b) return null;
  const pnlA = pnl(a.id, match);
  const pnlB = pnl(b.id, match);
  const winner = match.winnerId === a.id ? a : match.winnerId === b.id ? b : null;

  return (
    <tr
      className="cursor-pointer border-b border-zinc-800/70 transition hover:bg-zinc-900/50"
      onClick={() => onSelect(match)}
    >
      <td className="px-4 py-3 font-mono text-[11px] text-zinc-500">#{match.slot + 1}</td>
      <td className="px-3 py-3">
        <LeagueTraderCell name={a.nickname} country={a.country} gender={a.gender} isYou={a.isYou} compact />
      </td>
      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">
        <Pnl value={pnlA} placeholder={match.status === "upcoming"} />
      </td>
      <td className="px-3 py-3">
        <LeagueTraderCell name={b.nickname} country={b.country} gender={b.gender} isYou={b.isYou} compact />
      </td>
      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">
        <Pnl value={pnlB} placeholder={match.status === "upcoming"} />
      </td>
      <td className="px-3 py-3">
        <StatusChip status={match.status} />
      </td>
      <td className="px-4 py-3 text-xs text-zinc-300">
        {winner ? (
          <span className="inline-flex items-center gap-1 text-amber-200">
            <Crown className="h-3 w-3" aria-hidden />
            {winner.nickname}
          </span>
        ) : match.status === "live" ? (
          <span className="text-bull">Decisión al cierre</span>
        ) : (
          <span className="text-zinc-600">—</span>
        )}
      </td>
    </tr>
  );
}

function Pnl({ value, placeholder }: { value: number | null; placeholder?: boolean }) {
  if (placeholder || value === null) return <span className="text-zinc-600">—</span>;
  const sign = value >= 0 ? "+" : "";
  return (
    <span className={value >= 0 ? "text-bull" : "text-bear"}>
      {sign}
      {value.toFixed(1)}%
    </span>
  );
}

function StatusChip({ status }: { status: BattleMatchStatus }) {
  const map: Record<BattleMatchStatus, string> = {
    live: "border-bull/40 bg-bull/10 text-bull",
    finished: "border-zinc-700 text-zinc-400",
    upcoming: "border-zinc-700 text-zinc-500",
  };
  const label: Record<BattleMatchStatus, string> = {
    live: "En curso",
    finished: "Finalizado",
    upcoming: "Próximo",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${map[status]}`}
    >
      {status === "live" ? <Radio className="h-2.5 w-2.5" aria-hidden /> : null}
      {label[status]}
    </span>
  );
}
