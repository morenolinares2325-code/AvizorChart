"use client";

import { LineChart, MessageSquare, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AssetAlertPopover } from "@/components/cartera/AssetAlertPopover";
import { ChangeCell, formatPrice, ScoreCell } from "@/components/screener/screenerUi";
import { agentInsightBullets, type CarteraTickerRow } from "@/lib/carteraRowModel";
import { DESK_AGENTS } from "@/lib/mockScreenerData";
import { formatDeskPrice } from "@/lib/mesaDeskSnapshot";
import { chartUrlForTicker, screenerMesaPathForTicker, writeMesaContext } from "@/lib/screenerResultsSession";

interface CarteraAssetDetailDrawerProps {
  row: CarteraTickerRow | null;
  onClose: () => void;
}

export function CarteraAssetDetailDrawer({ row, onClose }: CarteraAssetDetailDrawerProps) {
  const router = useRouter();

  useEffect(() => {
    if (!row) {
      return;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, row]);

  if (!row) {
    return null;
  }

  const bullets = agentInsightBullets(row);
  const agents = DESK_AGENTS.slice(0, 4);
  const { ticker, recommendationLabel } = row;

  function openChart() {
    router.push(chartUrlForTicker(ticker));
  }

  function openMesa() {
    writeMesaContext(ticker, recommendationLabel);
    router.push(screenerMesaPathForTicker(ticker));
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-14 z-[80] flex flex-col bg-[#faf8f2]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cartera-detail-title"
    >
      <header className="flex shrink-0 items-center gap-4 border-b border-[#ddd8c4] bg-[#faf8f2]/95 px-4 py-3 backdrop-blur-sm sm:px-6">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#ddd8c4]/80 text-[#8a7a60] transition hover:border-[#ddd8c4] hover:bg-white/[0.04] hover:text-white"
          aria-label="Cerrar y volver a la lista"
          title="Cerrar"
        >
          <X className="h-5 w-5" strokeWidth={2.25} />
        </button>
        <div className="min-w-0 flex-1">
          <p id="cartera-detail-title" className="font-mono text-xl font-semibold tracking-tight text-white sm:text-2xl">
            {row.ticker}
          </p>
          <p className="truncate text-sm text-zinc-500">{row.name}</p>
        </div>
        <div className="hidden shrink-0 text-right sm:block">
          <p className="font-mono text-2xl tabular-nums text-white">
            {formatPrice(row.price)}
            <span className="ml-1.5 text-sm text-zinc-600">{row.currency}</span>
          </p>
          <ChangeCell value={row.changePct} />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:hidden">
            <div>
              <p className="font-mono text-3xl tabular-nums text-white">
                {formatPrice(row.price)}
                <span className="ml-1 text-base text-zinc-600">{row.currency}</span>
              </p>
              <ChangeCell value={row.changePct} />
            </div>
          </div>

          <dl className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            <div className="rounded-lg border border-[#ddd8c4] bg-[#f3f0e6] px-3 py-2.5">
              <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-600">Score</dt>
              <dd className="mt-1">
                <ScoreCell score={row.score} />
              </dd>
            </div>
            {(
              [
                ["RSI", row.rsi.toFixed(0)],
                ["RVOL", `${row.rvol.toFixed(2)}×`],
                ["PER", row.pe != null ? row.pe.toFixed(1) : "—"],
                ["R:R", row.setupRR.toFixed(1)],
                ["ATR", `${row.atrPct.toFixed(1)}%`],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-lg border border-[#ddd8c4] bg-[#f3f0e6] px-3 py-2.5">
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-600">{label}</dt>
                <dd className="mt-1 font-mono text-sm text-[#2a2418]">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-[#ddd8c4] bg-[#f3f0e6] p-5 sm:p-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-500/90">
                Insights · Mesa de Agentes
              </p>
              <ul className="mt-4 space-y-4 text-base leading-7 text-[#2a2418]/80">
                {bullets.map((line) => (
                  <li key={line} className="border-l-[3px] border-accent-500/35 pl-4">
                    {line}
                  </li>
                ))}
              </ul>
              <ul className="mt-6 space-y-4 border-t border-[#ddd8c4] pt-5">
                {agents.map((agent) => (
                  <li key={agent.id} className="rounded-lg border border-[#ddd8c4]/80 bg-[#faf8f2] px-3 py-3">
                    <p className="text-sm text-[#2a2418]/80">
                      <span className="font-mono text-[10px] text-accent-500/80">{agent.code}</span>{" "}
                      <span className="font-medium text-[#2a2418]">{agent.name}</span>
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-zinc-500">{agent.focus.slice(0, 200)}…</p>
                  </li>
                ))}
              </ul>
            </section>

            <div className="flex flex-col gap-6">
              <section className="rounded-xl border border-[#ddd8c4] bg-[#f3f0e6] p-5 sm:p-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                  Patrón y objetivos
                </p>
                <p className="mt-3 text-lg font-medium text-[#2a2418]">{row.desk.pattern}</p>
                <p className="mt-2 text-sm leading-6 text-zinc-500">{row.desk.moment}</p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-[#ddd8c4] bg-[#faf8f2] px-4 py-3">
                    <p className="font-mono text-[9px] uppercase tracking-wide text-zinc-600">Target</p>
                    <p className="mt-1 font-mono text-xl text-accent-400">{formatDeskPrice(row.desk.target)}</p>
                  </div>
                  <div className="rounded-lg border border-[#ddd8c4] bg-[#faf8f2] px-4 py-3 sm:col-span-2 lg:col-span-1">
                    <p className="font-mono text-[9px] uppercase tracking-wide text-zinc-600">Vigilancia</p>
                    <p className="mt-1 text-sm leading-6 text-[#8a7a60]">{row.desk.nextWatch}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-md border border-[#ddd8c4]/80 bg-[#faf8f2] px-2.5 py-1 font-mono text-[10px] uppercase text-[#8a7a60]">
                    Señal {row.desk.signal}
                  </span>
                  <span className="rounded-md border border-accent-500/25 bg-accent-500/10 px-2.5 py-1 font-mono text-[10px] uppercase text-accent-300">
                    {row.recommendationLabel}
                  </span>
                  {row.sector ? (
                    <span className="rounded-md border border-[#ddd8c4]/80 px-2.5 py-1 text-[10px] text-zinc-500">
                      {row.sector}
                    </span>
                  ) : null}
                </div>
              </section>

              <section className="rounded-xl border border-[#ddd8c4] bg-[#f3f0e6] p-5 sm:p-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-500">Alertas rápidas</p>
                <p className="mt-1 text-sm text-zinc-500">
                  Precio y cambio de señal Mesa · sincronizado con el motor del gráfico.
                </p>
                <div className="mt-4">
                  <AssetAlertPopover ticker={row.ticker} price={row.price} mesaSignal={row.desk.signal} />
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>

      <footer className="flex shrink-0 flex-col gap-2 border-t border-[#ddd8c4] bg-[#faf8f2]/95 px-4 py-4 backdrop-blur-sm sm:flex-row sm:justify-center sm:px-6">
        <button
          type="button"
          onClick={openChart}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-[#1a56a0] font-mono text-[11px] font-semibold uppercase tracking-wide text-[#2a2418] sm:max-w-xs"
        >
          <LineChart className="h-4 w-4" />
          Abrir en Mega Gráfico
        </button>
        <button
          type="button"
          onClick={openMesa}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-accent-500/35 bg-accent-500/10 font-mono text-[11px] font-semibold uppercase tracking-wide text-accent-300 sm:max-w-xs"
        >
          <MessageSquare className="h-4 w-4" />
          Ver en Mesa de Analistas
        </button>
      </footer>
    </div>
  );
}
