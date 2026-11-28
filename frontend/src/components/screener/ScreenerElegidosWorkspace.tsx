"use client";

import { TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { ElegidosAssetActions } from "@/components/screener/ElegidosAssetActions";
import {
  ChangeCell,
  ScoreBar,
  SqueezeBadge,
  SupertrendBadge,
  TimingBadge,
  formatPrice,
  hudPanelClass,
  primaryButtonClass,
} from "@/components/screener/screenerUi";
import { agentInsightBullets, buildCarteraRow } from "@/lib/carteraRowModel";
import { patternLabel } from "@/lib/mockScreenerData";
import { loadScreenerResultsSession, type ScreenerResultsSession } from "@/lib/screenerResultsSession";

export function ScreenerElegidosWorkspace() {
  const [session, setSession] = useState<ScreenerResultsSession | null>(null);
  useEffect(() => {
    setSession(loadScreenerResultsSession());
  }, []);

  const rows = useMemo(() => {
    if (!session) return [];
    return session.elegidas.map((asset) => ({
      asset,
      cartera: buildCarteraRow(asset.ticker),
    }));
  }, [session]);

  if (!session) {
    return (
      <div className={`${hudPanelClass} mx-auto max-w-lg p-8 text-center`}>
        <p className="text-lg font-semibold text-zinc-100">Sin cribado reciente</p>
        <p className="mt-2 text-sm text-zinc-500">
          Ejecuta el ojeador y pulsa el botón de acciones revisadas al final del panel de filtros.
        </p>
        <Link
          href="/screener"
          className={`${primaryButtonClass} mt-6 inline-flex px-5 py-2.5 text-sm`}
        >
          Ir al Ojeador
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <header className="border-b border-white/5 pb-4">
        <Link
          href="/screener"
          className="mb-2 inline-flex items-center gap-1.5 text-xs text-zinc-500 transition hover:text-zinc-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al ojeador
        </Link>
        <h1 className="text-xl font-semibold text-zinc-50">Acciones elegidas</h1>
        <p className="mt-1 text-sm text-zinc-500">
          <span className="font-mono text-zinc-300">{session.reviewedCount}</span> revisadas en cribado
          · <span className="font-mono text-[#00ff87]">{session.elegidasCount}</span> entregadas · TF{" "}
          {session.timeframe}
        </p>
        {session.message ? (
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">{session.message}</p>
        ) : null}
      </header>

      <ul className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
        {rows.map(({ asset, cartera }) => {
          const bullets = agentInsightBullets(cartera);
          return (
            <li key={asset.ticker} className={`${hudPanelClass} overflow-visible`}>
              <div className="space-y-2 border-b border-[#6e6ea8]/60 bg-[#0c0c10] px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-lg font-semibold text-white">{asset.ticker}</p>
                    <p className="text-sm text-zinc-400">{asset.name}</p>
                    <p className="mt-0.5 font-mono text-base tabular-nums text-zinc-100">
                      {formatPrice(asset.last)}{" "}
                      <ChangeCell value={asset.changePct} />
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <ScoreBar score={asset.score} />
                    <span className="text-[11px] font-medium text-zinc-400">
                      {cartera.recommendationLabel}
                    </span>
                  </div>
                </div>
                <ElegidosAssetActions
                  ticker={asset.ticker}
                  recommendationLabel={cartera.recommendationLabel}
                />
              </div>

              <div className="grid gap-3 px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
                <Metric label="RSI" value={asset.rsi.toFixed(1)} />
                <Metric label="RVOL" value={`${asset.rvol.toFixed(2)}×`} />
                <Metric label="ATR%" value={`${asset.atrPct.toFixed(2)}%`} />
                <Metric label="R:R setup" value={`1:${asset.setupRR.toFixed(1)}`} />
                <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                  <SupertrendBadge state={asset.supertrend} />
                  <SqueezeBadge state={asset.squeeze} />
                  <TimingBadge timing={asset.timing} />
                </div>
                <p className="text-sm text-zinc-400 sm:col-span-2 lg:col-span-4">
                  {patternLabel(asset.pattern)} · {cartera.desk.moment}
                </p>
              </div>

              <div className="border-t border-[#6e6ea8]/50 px-4 py-3">
                <ul className="space-y-2 text-sm leading-relaxed text-zinc-300">
                  {bullets.map((line) => (
                    <li key={line} className="border-l-2 border-accent-500/30 pl-3">
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-zinc-600">{label}</p>
      <p className="font-mono text-sm text-zinc-200">{value}</p>
    </div>
  );
}
