"use client";

import { AreaChart, BarChart3, CandlestickChart, ChevronDown, CircleDot, LineChart, Square } from "lucide-react";
import { SectionLabel } from "@/components/chart/chartChrome";
import { DOMENEC_LEGEND } from "@/components/chart/chartDomenec";
import { CHART_PRICE_TYPES, type ChartPriceType } from "@/components/chart/chartPriceTypes";
import { CHART_BAR_CONTROL, CHART_CHROME_CHIP, CHART_CHROME_LABEL } from "@/lib/uiClasses";

const TYPE_ICONS: Record<ChartPriceType, typeof CandlestickChart> = {
  candles: CandlestickChart,
  domenec: CandlestickChart,
  heikin: CandlestickChart,
  line: LineChart,
  area: AreaChart,
  scatter: CircleDot,
  bars: BarChart3,
  renko: Square,
};

interface ChartStyleMenuProps {
  open: boolean;
  onToggle: () => void;
  chartType: ChartPriceType;
  onChartType: (id: ChartPriceType) => void;
}

export function ChartStyleMenu({ open, onToggle, chartType, onChartType }: ChartStyleMenuProps) {
  const current = CHART_PRICE_TYPES.find((item) => item.id === chartType) ?? CHART_PRICE_TYPES[0];

  return (
    <div className="relative shrink-0" data-chart-menu-root>
      <button
        type="button"
        onClick={onToggle}
        title="Tipo de gráfico"
        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] font-semibold tracking-tight text-zinc-100 ${CHART_BAR_CONTROL} ${CHART_CHROME_CHIP} ${CHART_CHROME_LABEL}`}
      >
        {(() => {
          const Icon = TYPE_ICONS[current.id];
          return <Icon className="h-3.5 w-3.5 text-zinc-100" strokeWidth={2.1} />;
        })()}
        <span className="hidden max-w-[7.5rem] truncate sm:inline">{current.label}</span>
        <ChevronDown className={`h-3 w-3 text-zinc-300 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div
          data-chrome="menu"
          className="absolute left-0 top-full z-[80] mt-1 max-h-[min(32rem,70vh)] w-[17.5rem] overflow-y-auto rounded-lg border border-[#38384a] bg-[#3a3a5c] py-1"
        >
          <SectionLabel>Tipo de gráfico</SectionLabel>
          {CHART_PRICE_TYPES.map((item) => {
            const Icon = TYPE_ICONS[item.id];
            return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChartType(item.id)}
              className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left ${
                chartType === item.id ? "bg-[#C8CCF0]/10 text-[#C8CCF0]" : "text-zinc-300 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0 opacity-80" strokeWidth={1.7} />
              <span className="min-w-0">
                <span className="block font-mono text-[11px] tracking-tight">{item.label}</span>
                <span className="block font-mono text-[9px] text-zinc-500">{item.hint}</span>
              </span>
            </button>
            );
          })}
          {chartType === "domenec" ? (
            <div className="mt-1 border-t border-[#38384a] px-3 py-2">
              <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Leyenda de colores</p>
              <ul className="grid grid-cols-1 gap-1">
                {DOMENEC_LEGEND.map((item) => (
                  <li key={item.color} className="flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: item.color }} />
                    <span className="font-mono text-[10px] text-zinc-400">{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
