"use client";

import { LineChart, MessageSquare, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { AssetAlertPopover } from "@/components/cartera/AssetAlertPopover";
import { formatPrice } from "@/components/screener/screenerUi";
import { agentInsightBullets, type CarteraTickerRow } from "@/lib/carteraRowModel";
import { DESK_AGENTS } from "@/lib/mockScreenerData";
import { formatDeskPrice } from "@/lib/mesaDeskSnapshot";

interface CarteraAssetDetailDrawerProps {
  row: CarteraTickerRow | null;
  onClose: () => void;
}

export function CarteraAssetDetailDrawer({ row, onClose }: CarteraAssetDetailDrawerProps) {
  const router = useRouter();

  if (!row) {
    return null;
  }

  const bullets = agentInsightBullets(row);
  const agents = DESK_AGENTS.slice(0, 4);

  function openChart() {
    router.push(`/grafico?ticker=${encodeURIComponent(row.ticker)}`);
  }

  function openMesa() {
    try {
      sessionStorage.setItem(
        "avizor.mesa.context",
        JSON.stringify({ ticker: row.ticker, recommendation: row.recommendationLabel, at: Date.now() }),
      );
    } catch {
      /* ignore */
    }
    router.push(`/grafico?ticker=${encodeURIComponent(row.ticker)}&dock=chat`);
  }

  return (
    <>
      <button
        type="button"
        aria-label="Cerrar detalle"
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-800 bg-[#0A0E17] shadow-2xl">
        <header className="flex items-start gap-3 border-b border-slate-800 px-4 py-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-lg font-semibold text-white">{row.ticker}</p>
            <p className="truncate text-sm text-zinc-500">{row.name}</p>
            <p className="mt-2 font-mono text-2xl tabular-nums text-white">
              {formatPrice(row.price)}{" "}
              <span className="text-sm text-zinc-600">{row.currency}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-800 p-2 text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <section className="rounded-lg border border-slate-800 bg-[#0D1322] p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-500/90">
              Insights · Mesa de Agentes
            </p>
            <ul className="mt-2 space-y-2 text-sm leading-6 text-zinc-300">
              {bullets.map((line) => (
                <li key={line} className="border-l-2 border-emerald-500/30 pl-3">
                  {line}
                </li>
              ))}
            </ul>
            <ul className="mt-4 space-y-2 border-t border-slate-800 pt-3">
              {agents.map((agent) => (
                <li key={agent.id} className="text-xs text-zinc-500">
                  <span className="font-mono text-[10px] text-zinc-600">{agent.code}</span>{" "}
                  <span className="text-zinc-400">{agent.name}</span>
                  <span className="mt-0.5 block leading-5">{agent.focus.slice(0, 120)}…</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-3 rounded-lg border border-slate-800 bg-[#0D1322] p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">Patrón y objetivos</p>
            <p className="mt-2 text-sm font-medium text-zinc-200">{row.desk.pattern}</p>
            <p className="mt-1 text-xs leading-5 text-zinc-500">{row.desk.moment}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded border border-slate-800 bg-[#0A0E17] px-2 py-2">
                <p className="font-mono text-[9px] uppercase text-zinc-600">Target</p>
                <p className="font-mono text-sm text-emerald-400">{formatDeskPrice(row.desk.target)}</p>
              </div>
              <div className="rounded border border-slate-800 bg-[#0A0E17] px-2 py-2">
                <p className="font-mono text-[9px] uppercase text-zinc-600">Vigilancia</p>
                <p className="text-[11px] leading-4 text-zinc-400">{row.desk.nextWatch}</p>
              </div>
            </div>
          </section>

          <section className="mt-3 rounded-lg border border-slate-800 bg-[#0D1322] p-3">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">Alertas rápidas</p>
            <AssetAlertPopover
              ticker={row.ticker}
              price={row.price}
              mesaSignal={row.desk.signal}
            />
          </section>
        </div>

        <footer className="flex flex-col gap-2 border-t border-slate-800 p-4">
          <button
            type="button"
            onClick={openChart}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#00FF66] font-mono text-[11px] font-semibold uppercase tracking-wide text-black"
          >
            <LineChart className="h-4 w-4" />
            Abrir en Mega Gráfico
          </button>
          <button
            type="button"
            onClick={openMesa}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 font-mono text-[11px] font-semibold uppercase tracking-wide text-emerald-300"
          >
            <MessageSquare className="h-4 w-4" />
            Ver en Mesa de Analistas
          </button>
        </footer>
      </aside>
    </>
  );
}
