"use client";

import Link from "next/link";
import { ArrowRight, Columns3 } from "lucide-react";
import { ChangeCell, formatPrice, ScoreCell } from "@/components/screener/screenerUi";
import { buildCarteraRow, type MesaRecommendation } from "@/lib/carteraRowModel";
import type { MesaSignalSide } from "@/lib/mesaDeskSnapshot";
import { BTN_GOLD_METAL, CARD_GOLD_METAL } from "@/lib/uiClasses";

const PREVIEW_TICKERS = ["NVDA", "AAPL", "MSFT", "EURUSD", "BTC-USD"] as const;
const LIST_TABS = ["Acciones Core", "Forex", "Cripto"] as const;

const BADGE = "avizor-cartera-side-badge inline-flex";

function recBadgeClass(rec: MesaRecommendation): string {
  if (rec === "strong_buy") return `${BADGE} avizor-cartera-side-badge--strong-buy`;
  if (rec === "buy") return `${BADGE} avizor-cartera-side-badge--buy`;
  if (rec === "sell") return `${BADGE} avizor-cartera-side-badge--sell`;
  return `${BADGE} avizor-cartera-side-badge--neutral`;
}

function signalBadgeClass(signal: MesaSignalSide): string {
  if (signal === "BUY") return `${BADGE} avizor-cartera-side-badge--buy`;
  if (signal === "SELL") return `${BADGE} avizor-cartera-side-badge--sell`;
  return `${BADGE} avizor-cartera-side-badge--neutral`;
}

const SIGNAL_LABEL: Record<MesaSignalSide, string> = {
  BUY: "Compra",
  SELL: "Venta",
  NEUTRAL: "Neutral",
};

const th =
  "whitespace-nowrap border-b border-[#ddd8c4]/60 bg-[var(--panel)] px-2.5 py-2 text-left font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#8a7a60]";
const td = "whitespace-nowrap px-2.5 py-2";

export function CarteraHomePreview() {
  const rows = PREVIEW_TICKERS.map((ticker) => buildCarteraRow(ticker));

  return (
    <div
      className={`mt-10 overflow-hidden rounded-xl border border-[#ddd8c4]/40 bg-[var(--panel)] shadow-terminal ${CARD_GOLD_METAL}`}
    >
      <div className="border-b border-[#ddd8c4]/60 bg-[var(--panel)] px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8a7a60]">
            Vista previa · Portafolio / listas
          </p>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-wide text-emerald-200 sm:inline-flex">
              <Columns3 className="h-3 w-3" aria-hidden />
              Columnas
            </span>
            <Link
              href="/cartera"
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wide text-emerald-400/90 hover:text-emerald-300"
            >
              Terminal completo
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {LIST_TABS.map((name, index) => (
            <span
              key={name}
              className={`rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                index === 0
                  ? "border-emerald-500/55 bg-emerald-500/15 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.15)]"
                  : "border-[#ddd8c4]/60 bg-[var(--background)] text-[#8a7a60]"
              }`}
            >
              {name}
            </span>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto bg-[var(--background)]">
        <table className="min-w-[920px] w-full border-collapse text-left text-sm">
          <thead>
            <tr>
              <th className={th}>Símbolo</th>
              <th className={`${th} hidden md:table-cell`}>Sector</th>
              <th className={th}>Precio</th>
              <th className={th}>Cambio %</th>
              <th className={th}>Volumen</th>
              <th className={`${th} hidden sm:table-cell`}>RVOL</th>
              <th className={th}>Score</th>
              <th className={`${th} hidden lg:table-cell`}>RSI</th>
              <th className={th}>Señal</th>
              <th className={th}>Mesa</th>
              <th className={`${th} min-w-[9.5rem]`}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.ticker} className="border-t border-[#ddd8c4]/60/80 hover:bg-emerald-500/[0.04]">
                <td className={td}>
                  <div className="flex min-w-[7.5rem] flex-col">
                    <span className="font-mono text-xs font-semibold text-[#2a2418]">[{row.ticker}]</span>
                    <span className="max-w-[8rem] truncate text-[10px] text-[#8a7a60]">{row.name}</span>
                  </div>
                </td>
                <td className={`${td} hidden md:table-cell text-xs text-[#8a7a60]`}>{row.sector ?? "—"}</td>
                <td className={td}>
                  <span className="font-mono text-xs tabular-nums text-[#2a2418]">{formatPrice(row.price)}</span>
                </td>
                <td className={td}>
                  <ChangeCell value={row.changePct} />
                </td>
                <td className={td}>
                  <span className="font-mono text-[10px] tabular-nums text-[#8a7a60]">{row.volumeLabel}</span>
                </td>
                <td className={`${td} hidden sm:table-cell`}>
                  <span className="font-mono text-[10px] tabular-nums text-[#8a7a60]">{row.rvol.toFixed(2)}×</span>
                </td>
                <td className={td}>
                  <ScoreCell score={row.score} />
                </td>
                <td className={`${td} hidden lg:table-cell`}>
                  <span className="font-mono text-[10px] tabular-nums text-[#8a7a60]">{row.rsi.toFixed(0)}</span>
                </td>
                <td className={td}>
                  <span
                    className={`whitespace-nowrap px-2 py-0.5 font-mono text-[9px] font-semibold uppercase ${signalBadgeClass(row.mesaSignal)}`}
                  >
                    {SIGNAL_LABEL[row.mesaSignal]}
                  </span>
                </td>
                <td className={td}>
                  <span
                    className={`whitespace-nowrap px-2 py-0.5 font-mono text-[9px] font-semibold uppercase ${recBadgeClass(row.recommendation)}`}
                  >
                    {row.recommendationLabel}
                  </span>
                </td>
                <td className={td}>
                  <div className="flex flex-nowrap items-center gap-1">
                    <Link
                      href={`/grafico?symbol=${encodeURIComponent(row.ticker)}`}
                      className="inline-flex h-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bull)] px-2 text-[10px] font-bold text-white"
                    >
                      Gráfico
                    </Link>
                    <Link
                      href={`/screener?ticker=${encodeURIComponent(row.ticker)}&run=1`}
                      className={`inline-flex h-7 shrink-0 items-center justify-center rounded-lg px-2 text-[10px] font-bold ${BTN_GOLD_METAL}`}
                    >
                      Mesa
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}