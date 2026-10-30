"use client";

import { formatPrice, ChangeCell } from "@/components/screener/screenerUi";
import type { CarteraTickerRow, MesaRecommendation } from "@/lib/carteraRowModel";

interface CarteraTickerGridProps {
  rows: CarteraTickerRow[];
  selectedTicker: string | null;
  onSelectRow: (ticker: string) => void;
}

function recBadgeClass(rec: MesaRecommendation): string {
  if (rec === "strong_buy") {
    return "border-emerald-400/50 bg-emerald-500/15 text-emerald-300";
  }
  if (rec === "buy") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";
  }
  if (rec === "sell") {
    return "border-red-500/35 bg-red-500/10 text-red-300";
  }
  return "border-slate-600/60 bg-slate-800/50 text-zinc-400";
}

const th =
  "sticky top-0 z-10 border-b border-slate-800 bg-[#0D1322] px-3 py-2 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500";

export function CarteraTickerGrid({ rows, selectedTicker, onSelectRow }: CarteraTickerGridProps) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center border border-dashed border-slate-800 bg-[#0D1322] p-8 text-sm text-zinc-500">
        Añade símbolos a la lista para poblar la tabla.
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-slate-800 bg-[#0D1322]">
      <table className="min-w-full border-collapse text-left text-sm">
        <thead>
          <tr>
            <th className={th}>Símbolo</th>
            <th className={th}>Precio</th>
            <th className={th}>Cambio %</th>
            <th className={`${th} hidden md:table-cell`}>Volumen · PER · Cap.</th>
            <th className={th}>Mesa</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const selected = selectedTicker === row.ticker;
            return (
              <tr
                key={row.ticker}
                onClick={() => onSelectRow(row.ticker)}
                className={`cursor-pointer border-b border-slate-800/80 transition hover:bg-white/[0.03] ${
                  selected ? "bg-emerald-500/[0.07]" : ""
                }`}
              >
                <td className="px-3 py-2">
                  <div className="flex min-w-[10rem] flex-col">
                    <span className="font-mono text-[13px] font-semibold tabular-nums text-white">
                      [{row.ticker}]
                    </span>
                    <span className="truncate text-xs text-zinc-500">{row.name}</span>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <span className="font-mono text-[13px] tabular-nums text-zinc-100">
                    {formatPrice(row.price)}
                  </span>
                  <span className="ml-1 font-mono text-[10px] text-zinc-600">{row.currency}</span>
                </td>
                <td className="px-3 py-2">
                  <ChangeCell value={row.changePct} />
                </td>
                <td className="hidden px-3 py-2 md:table-cell">
                  <span className="font-mono text-[11px] tabular-nums text-zinc-400">{row.metricsLabel}</span>
                </td>
                <td className="px-3 py-2">
                  <span
                    className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${recBadgeClass(row.recommendation)}`}
                  >
                    {row.recommendationLabel}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
