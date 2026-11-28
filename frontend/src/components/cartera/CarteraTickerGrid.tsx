"use client";

import { ElegidosAssetActions } from "@/components/screener/ElegidosAssetActions";
import { Bell, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ALERTS_CHANGED_EVENT } from "@/components/chart/chartAlertTypes";
import { formatPrice, ChangeCell, ScoreCell } from "@/components/screener/screenerUi";
import type { CarteraTickerRow, MesaRecommendation } from "@/lib/carteraRowModel";
import {
  CARTERA_ALERTS_CHANGED_EVENT,
  summarizeAlertsForTicker,
} from "@/lib/carteraAssetAlerts";
import type { MesaSignalSide } from "@/lib/mesaDeskSnapshot";
import {
  CARTERA_COLUMN_CATALOG,
  visibleCarteraColumnOrder,
  type CarteraTableColumnId,
  type CarteraTableColumnsPrefs,
} from "@/lib/carteraTableColumns";

interface CarteraTickerGridProps {
  rows: CarteraTickerRow[];
  selectedTicker: string | null;
  onSelectRow: (ticker: string) => void;
  onRemoveTicker?: (ticker: string) => void;
  columns: CarteraTableColumnsPrefs;
}

const CARTERA_BADGE_BASE = "avizor-cartera-side-badge inline-flex";

function recBadgeClass(rec: MesaRecommendation): string {
  if (rec === "strong_buy") {
    return `${CARTERA_BADGE_BASE} avizor-cartera-side-badge--strong-buy`;
  }
  if (rec === "buy") {
    return `${CARTERA_BADGE_BASE} avizor-cartera-side-badge--buy`;
  }
  if (rec === "sell") {
    return `${CARTERA_BADGE_BASE} avizor-cartera-side-badge--sell`;
  }
  return `${CARTERA_BADGE_BASE} avizor-cartera-side-badge--neutral`;
}

function signalBadgeClass(signal: MesaSignalSide): string {
  if (signal === "BUY") {
    return `${CARTERA_BADGE_BASE} avizor-cartera-side-badge--buy`;
  }
  if (signal === "SELL") {
    return `${CARTERA_BADGE_BASE} avizor-cartera-side-badge--sell`;
  }
  return `${CARTERA_BADGE_BASE} avizor-cartera-side-badge--neutral`;
}

const SIGNAL_LABEL: Record<MesaSignalSide, string> = {
  BUY: "Compra",
  SELL: "Venta",
  NEUTRAL: "Neutral",
};

const th =
  "sticky top-0 z-10 whitespace-nowrap border-b border-slate-800 bg-[#0D1322] px-2.5 py-2 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500";

const td = "whitespace-nowrap px-2.5 py-2";

const HEADER_BY_ID = Object.fromEntries(
  CARTERA_COLUMN_CATALOG.map((col) => [col.id, col.label]),
) as Record<CarteraTableColumnId, string>;

function useAlertCatalogRevision(): number {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const bump = () => setRevision((value) => value + 1);
    window.addEventListener(CARTERA_ALERTS_CHANGED_EVENT, bump);
    window.addEventListener(ALERTS_CHANGED_EVENT, bump);
    return () => {
      window.removeEventListener(CARTERA_ALERTS_CHANGED_EVENT, bump);
      window.removeEventListener(ALERTS_CHANGED_EVENT, bump);
    };
  }, []);
  return revision;
}

function headerClass(id: CarteraTableColumnId): string {
  if (id === "actions") {
    return `${th} min-w-[11rem]`;
  }
  if (id === "remove") {
    return `${th} sticky right-0 z-20 bg-[#0D1322] text-center`;
  }
  return th;
}

export function CarteraTickerGrid({
  rows,
  selectedTicker,
  onSelectRow,
  onRemoveTicker,
  columns,
}: CarteraTickerGridProps) {
  const alertRevision = useAlertCatalogRevision();
  const columnOrder = useMemo(() => visibleCarteraColumnOrder(columns), [columns]);
  const tableMinWidth = useMemo(() => Math.max(720, 520 + columnOrder.length * 76), [columnOrder]);

  const alertByTicker = useMemo(() => {
    const map = new Map<string, ReturnType<typeof summarizeAlertsForTicker>>();
    for (const row of rows) {
      map.set(row.ticker, summarizeAlertsForTicker(row.ticker));
    }
    return map;
  }, [rows, alertRevision]);

  function renderCell(
    id: CarteraTableColumnId,
    row: CarteraTickerRow,
    selected: boolean,
    alerts: ReturnType<typeof summarizeAlertsForTicker>,
  ): ReactNode {
    switch (id) {
      case "symbol":
        return (
          <div className="flex min-w-[9rem] flex-col">
            <span className="font-mono text-[13px] font-semibold tabular-nums text-white">[{row.ticker}]</span>
            <span className="max-w-[11rem] truncate text-xs text-zinc-500">{row.name}</span>
          </div>
        );
      case "sector":
        return <span className="text-xs text-zinc-400">{row.sector ?? "—"}</span>;
      case "price":
        return (
          <>
            <span className="font-mono text-[13px] tabular-nums text-zinc-100">{formatPrice(row.price)}</span>
            <span className="ml-1 font-mono text-[10px] text-zinc-600">{row.currency}</span>
          </>
        );
      case "changePct":
        return <ChangeCell value={row.changePct} />;
      case "volume":
        return <span className="font-mono text-[11px] tabular-nums text-zinc-400">{row.volumeLabel}</span>;
      case "rvol":
        return <span className="font-mono text-[11px] tabular-nums text-zinc-400">{row.rvol.toFixed(2)}×</span>;
      case "priceTarget": {
        const upside = ((row.priceTarget - row.price) / row.price) * 100;
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[11px] tabular-nums text-sky-200">{formatPrice(row.priceTarget)}</span>
            <span
              className={`font-mono text-[10px] tabular-nums ${upside >= 0 ? "text-emerald-400/90" : "text-red-400/90"}`}
            >
              {upside >= 0 ? "+" : ""}
              {upside.toFixed(1)}%
            </span>
          </div>
        );
      }
      case "score":
        return <ScoreCell score={row.score} />;
      case "rsi":
        return (
          <span
            className={`font-mono text-[11px] tabular-nums ${
              row.rsi >= 70 ? "text-amber-400" : row.rsi <= 30 ? "text-sky-400" : "text-zinc-400"
            }`}
          >
            {row.rsi.toFixed(0)}
          </span>
        );
      case "pe":
        return (
          <span className="font-mono text-[11px] tabular-nums text-zinc-400">
            {row.pe != null ? row.pe.toFixed(1) : "—"}
          </span>
        );
      case "forwardPe":
        return (
          <span className="font-mono text-[11px] tabular-nums text-zinc-400">
            {row.forwardPe > 0 ? row.forwardPe.toFixed(1) : "—"}
          </span>
        );
      case "peg":
        return (
          <span className="font-mono text-[11px] tabular-nums text-zinc-400">
            {row.peg > 0 ? row.peg.toFixed(2) : "—"}
          </span>
        );
      case "epsGrowth":
        return (
          <span
            className={`font-mono text-[11px] tabular-nums ${
              row.epsGrowthYoy >= 0 ? "text-emerald-400/90" : "text-red-400/90"
            }`}
          >
            {row.epsGrowthYoy >= 0 ? "+" : ""}
            {row.epsGrowthYoy.toFixed(0)}%
          </span>
        );
      case "marketCap":
        return <span className="font-mono text-[11px] text-zinc-400">{row.marketCapLabel}</span>;
      case "daysToEarnings":
        return (
          <span className="font-mono text-[11px] tabular-nums text-zinc-400">{row.daysToEarnings}d</span>
        );
      case "setupRR":
        return <span className="font-mono text-[11px] tabular-nums text-zinc-400">{row.setupRR.toFixed(1)}</span>;
      case "atrPct":
        return <span className="font-mono text-[11px] tabular-nums text-zinc-500">{row.atrPct.toFixed(1)}%</span>;
      case "adrPct":
        return <span className="font-mono text-[11px] tabular-nums text-zinc-500">{row.adrPct.toFixed(1)}%</span>;
      case "keyLevel":
        return (
          <span className="font-mono text-[11px] tabular-nums text-zinc-400">
            {row.keyLevelDistancePct.toFixed(1)}%
          </span>
        );
      case "supertrend":
        return <span className="font-mono text-[10px] text-zinc-400">{row.supertrendLabel}</span>;
      case "pattern":
        return <span className="max-w-[8rem] truncate text-[10px] text-zinc-400">{row.patternLabel}</span>;
      case "timing":
        return <span className="font-mono text-[10px] text-zinc-400">{row.timingLabel}</span>;
      case "mesaSignal":
        return (
          <span
            className={`whitespace-nowrap px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${signalBadgeClass(row.mesaSignal)}`}
          >
            {SIGNAL_LABEL[row.mesaSignal]}
          </span>
        );
      case "mesaRec":
        return (
          <span
            className={`whitespace-nowrap px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${recBadgeClass(row.recommendation)}`}
          >
            {row.recommendationLabel}
          </span>
        );
      case "actions":
        return (
          <ElegidosAssetActions ticker={row.ticker} recommendationLabel={row.recommendationLabel} />
        );
      case "alerts":
        return (
          <div
            className="flex max-w-[11rem] items-start gap-1.5"
            title={
              alerts.active
                ? alerts.types.join(" · ")
                : "Sin alertas activas · configura en el detalle del activo"
            }
          >
            <span
              className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                alerts.active
                  ? "border-amber-500/45 bg-amber-500/12 text-amber-300"
                  : "border-slate-800/80 bg-transparent text-zinc-600"
              }`}
              aria-hidden
            >
              <Bell className={`h-3.5 w-3.5 ${alerts.active ? "fill-amber-400/25" : ""}`} />
            </span>
            <div className="min-w-0 flex-1">
              {alerts.active ? (
                <ul className="space-y-0.5">
                  {alerts.types.map((label) => (
                    <li key={label} className="truncate font-mono text-[10px] leading-tight text-amber-200/90">
                      {label}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="font-mono text-[10px] text-zinc-600">—</span>
              )}
            </div>
          </div>
        );
      case "remove":
        if (!onRemoveTicker) {
          return null;
        }
        return (
          <button
            type="button"
            title={`Quitar ${row.ticker} de la lista`}
            aria-label={`Quitar ${row.ticker} de la lista`}
            onClick={(event) => {
              event.stopPropagation();
              onRemoveTicker(row.ticker);
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-700/80 text-zinc-500 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.25} />
          </button>
        );
      default:
        return null;
    }
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center border border-dashed border-slate-800 bg-[#0D1322] p-8 text-sm text-zinc-500">
        Añade símbolos a la lista para poblar la tabla.
      </div>
    );
  }

  const showRemove = columns.remove && Boolean(onRemoveTicker);
  const visibleIds = columnOrder.filter((id) => id !== "remove" || showRemove);

  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-slate-800 bg-[#0D1322]">
      <table className="w-full border-collapse text-left text-sm" style={{ minWidth: tableMinWidth }}>
        <thead>
          <tr>
            {visibleIds.map((id) => (
              <th key={id} className={headerClass(id)}>
                {HEADER_BY_ID[id]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const selected = selectedTicker === row.ticker;
            const alerts = alertByTicker.get(row.ticker) ?? { active: false, types: [] };
            return (
              <tr
                key={row.ticker}
                onClick={() => onSelectRow(row.ticker)}
                className={`cursor-pointer border-b border-slate-800/80 transition hover:bg-white/[0.03] ${
                  selected ? "bg-emerald-500/[0.08] ring-1 ring-inset ring-emerald-500/20" : ""
                }`}
              >
                {visibleIds.map((id) => {
                  const stickyRemove = id === "remove";
                  const stopClick = id === "actions" || id === "remove";
                  return (
                    <td
                      key={id}
                      className={`${td} ${stickyRemove ? `sticky right-0 z-[1] text-center ${selected ? "bg-[#0c1a16]" : "bg-[#0D1322]"}` : ""} ${id === "alerts" ? "max-w-[11rem]" : ""}`}
                      onClick={stopClick ? (e) => e.stopPropagation() : undefined}
                    >
                      {renderCell(id, row, selected, alerts)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}