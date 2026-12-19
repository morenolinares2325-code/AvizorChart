"use client";

import { LeagueTraderCell } from "@/components/league/LeagueTraderCell";
import type { BattleMatch } from "@/lib/tradingBattleBracket";
import { BRACKET_ROUND_LABELS } from "@/lib/tradingBattleBracket";
import { TradingBattleEquityChart } from "@/components/league/battle/TradingBattleEquityChart";
import { X } from "lucide-react";
import { useEffect } from "react";

export function TradingBattleMatchModal({
  match,
  onClose,
}: {
  match: BattleMatch | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!match) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [match, onClose]);

  if (!match?.participantA || !match.participantB) return null;

  const { participantA, participantB, metricsA, metricsB } = match;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button
        type="button"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Cerrar panel"
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-amber-500/25 bg-zinc-950 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-400/90">
              {BRACKET_ROUND_LABELS[match.round]}
            </p>
            <h3 className="mt-1 text-lg font-semibold text-zinc-50">Detalle del duelo</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 p-1.5 text-zinc-400 transition hover:text-zinc-100"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <TeamCard participant={participantA} metrics={metricsA} />
          <TeamCard participant={participantB} metrics={metricsB} />
        </div>

        {metricsA && metricsB ? (
          <div className="mt-5">
            <TradingBattleEquityChart
              seriesA={metricsA.equityCurve}
              seriesB={metricsB.equityCurve}
              labelA={participantA.nickname}
              labelB={participantB.nickname}
            />
          </div>
        ) : (
          <p className="mt-5 text-sm text-zinc-500">Las métricas se publican al iniciar el duelo.</p>
        )}
      </div>
    </div>
  );
}

function TeamCard({
  participant,
  metrics,
}: {
  participant: NonNullable<BattleMatch["participantA"]>;
  metrics: BattleMatch["metricsA"];
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
      <LeagueTraderCell
        name={participant.nickname}
        country={participant.country}
        gender={participant.gender}
        isYou={participant.isYou}
        highContrast
      />
      {metrics ? (
        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <Metric label="Win Rate" value={`${metrics.winRate}%`} />
          <Metric label="Drawdown" value={`${metrics.drawdown.toFixed(1)}%`} />
          <Metric label="Profit Factor" value={metrics.profitFactor.toFixed(2)} />
          <Metric
            label="PnL ronda"
            value={`${metrics.pnlPct >= 0 ? "+" : ""}${metrics.pnlPct.toFixed(1)}%`}
            highlight
          />
        </dl>
      ) : (
        <p className="mt-3 text-xs text-zinc-500">Pendiente de apertura de sesión.</p>
      )}
    </div>
  );
}

function Metric({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</dt>
      <dd className={`font-mono font-semibold tabular-nums ${highlight ? "text-bull" : "text-zinc-200"}`}>
        {value}
      </dd>
    </div>
  );
}
