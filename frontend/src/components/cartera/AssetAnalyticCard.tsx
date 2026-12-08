"use client";

import { LineChart, TrendingDown, TrendingUp } from "lucide-react";
import { AssetAlertPopover } from "@/components/cartera/AssetAlertPopover";
import type { CarteraCardViewPrefs } from "@/lib/carteraViewPrefs";
import {
  formatDeskPrice,
  mesaDeskSnapshot,
  type MesaSignalSide,
} from "@/lib/mesaDeskSnapshot";

interface AssetAnalyticCardProps {
  ticker: string;
  view: CarteraCardViewPrefs;
  onOpenChart: (ticker: string) => void;
}

function signalStyles(signal: MesaSignalSide): string {
  if (signal === "BUY") {
    return "bg-accent-500/15 text-accent-400 ring-accent-500/35";
  }
  if (signal === "SELL") {
    return "bg-red-500/15 text-red-400 ring-red-500/35";
  }
  return "bg-[var(--border)]/80 text-[#8a7a60] ring-[#ddd8c4]/50";
}

export function AssetAnalyticCard({ ticker, view, onOpenChart }: AssetAnalyticCardProps) {
  const snap = mesaDeskSnapshot(ticker);
  const changeTone = snap.changePct >= 0 ? "text-accent-400" : "text-red-400";

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpenChart(snap.ticker)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpenChart(snap.ticker);
        }
      }}
      className="group flex cursor-pointer flex-col rounded-xl border border-[#ddd8c4] bg-[#f3f0e6] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition hover:border-[#b8860b]/30 hover:bg-[var(--border)]"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-mono text-base font-semibold tracking-tight text-white">{snap.ticker}</h3>
            <span className="rounded-full border border-[#ddd8c4]/80 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-zinc-500">
              {snap.category}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-zinc-500">{snap.name}</p>
        </div>
        <AssetAlertPopover ticker={snap.ticker} price={snap.price} mesaSignal={snap.signal} />
      </div>

      {view.mesaSignal ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider ring-1 ${signalStyles(snap.signal)}`}
          >
            {snap.signal === "BUY" ? <TrendingUp className="h-3.5 w-3.5" /> : null}
            {snap.signal === "SELL" ? <TrendingDown className="h-3.5 w-3.5" /> : null}
            {snap.signal}
          </span>
          <span className={`font-mono text-xs ${changeTone}`}>
            {snap.changePct >= 0 ? "+" : ""}
            {snap.changePct.toFixed(2)}%
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wide text-zinc-600">Mesa de analistas</span>
        </div>
      ) : null}

      {view.patternMoment ? (
        <div className="mt-3 rounded-lg border border-[#ddd8c4]/90 bg-[#faf8f2] px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-600">Patrón · momento</p>
          <p className="mt-1 text-sm leading-snug text-[#2a2418]">{snap.pattern}</p>
          <p className="mt-1 text-xs leading-5 text-zinc-500">{snap.moment}</p>
        </div>
      ) : null}

      {view.projections ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-[#ddd8c4]/90 bg-[#faf8f2] px-3 py-2">
            <p className="font-mono text-[9px] uppercase tracking-wide text-zinc-600">Precio</p>
            <p className="mt-1 font-mono text-lg font-semibold text-white">{formatDeskPrice(snap.price)}</p>
          </div>
          <div className="rounded-lg border border-[#ddd8c4]/90 bg-[#faf8f2] px-3 py-2">
            <p className="font-mono text-[9px] uppercase tracking-wide text-zinc-600">Target Mesa</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#2a2418]">{formatDeskPrice(snap.target)}</p>
          </div>
        </div>
      ) : null}

      {view.nextSignal ? (
        <p className="mt-3 text-xs leading-5 text-[#8a7a60]">
          <span className="font-mono text-[9px] uppercase tracking-wide text-zinc-600">Próxima señal · </span>
          {snap.nextWatch}
        </p>
      ) : null}

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onOpenChart(snap.ticker);
        }}
        className="mt-4 inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[#ddd8c4] bg-[#1a56a0]/10 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2a2418] opacity-90 transition group-hover:opacity-100 hover:bg-[#1a56a0]/15"
      >
        <LineChart className="h-3.5 w-3.5" />
        Mega Gráfico
      </button>
    </article>
  );
}
