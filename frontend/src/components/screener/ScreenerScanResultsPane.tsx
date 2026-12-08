"use client";

import { CheckCircle2, Filter, Loader2, ScanSearch } from "lucide-react";
import { OjeadorScanNarrative } from "@/components/screener/OjeadorScanNarrative";
import { ScreenerResultsTable } from "@/components/screener/ScreenerResultsTable";
import type { ScreenerScanMeta, ScreenerScanSummary } from "@/hooks/useScreenerScan";
import type { UniverseAsset } from "@/lib/mockScreenerData";
import type { CupoSize } from "@/lib/screenerEngine";

interface ScreenerScanResultsPaneProps {
  scanSummary: ScreenerScanSummary;
  scanning: boolean;
  hasScanned: boolean;
  rows: UniverseAsset[];
  selected: string[];
  onToggle: (ticker: string) => void;
  onToggleAll: () => void;
  cupo: CupoSize;
  onMarkTop: (cupo: CupoSize) => void;
  meta: ScreenerScanMeta;
  /** Tras cribado: prioriza tabla a pantalla completa; narrativa abajo. */
  tableFocus?: boolean;
}

function FlowStep({
  label,
  active,
  done,
}: {
  label: string;
  active: boolean;
  done: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] uppercase tracking-wide ${
        done
          ? "border-emerald-500/40 bg-emerald-100 text-emerald-700"
          : active
            ? "border-zinc-500 bg-white/5 text-white"
            : "border-[#ddd8c4]/60 text-zinc-600"
      }`}
    >
      {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : active ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {label}
    </div>
  );
}

export function ScreenerScanResultsPane({
  scanSummary,
  scanning,
  hasScanned,
  rows,
  selected,
  onToggle,
  onToggleAll,
  cupo,
  onMarkTop,
  meta,
  tableFocus = false,
}: ScreenerScanResultsPaneProps) {
  const phase = meta.phase;
  const showTable = hasScanned;

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--panel)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(0,255,135,0.06),transparent_55%)]" />
      <div
        className={`relative flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#ddd8c4]/50 px-6 ${
          tableFocus ? "py-2" : "py-3"
        }`}
      >
        {!tableFocus ? (
          <div>
            <p className="text-[11px] uppercase tracking-widest text-zinc-500">Ventana de resultados</p>
            <p className="mt-0.5 text-sm text-[#8a7a60]">Filtros → David Chen (cribado) → revisión por activo</p>
          </div>
        ) : (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700/90">
            Listado filtrado
          </p>
        )}
        {!tableFocus ? (
          <div className="flex flex-wrap items-center gap-2">
            <FlowStep label="Filtros" active={scanning && phase === "cribado"} done={hasScanned} />
            <FlowStep
              label="Cribado"
              active={scanning && phase === "cribado"}
              done={phase === "done" || (hasScanned && !scanning)}
            />
            <FlowStep label="Revisión" active={false} done={hasScanned && !scanning} />
          </div>
        ) : null}
        {hasScanned ? (
          <div className="flex items-center gap-4 text-right text-sm">
            <div>
              <p className="text-[11px] uppercase text-zinc-600">Pasaron</p>
              <p className="font-mono text-lg font-semibold tabular-nums text-emerald-700">
                {scanSummary.reviewedCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase text-zinc-600">Entregadas</p>
              <p className="font-mono text-lg font-semibold tabular-nums text-[#2a2418]">
                {scanSummary.elegidasCount}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {!showTable ? (
        <div className="relative flex flex-1 flex-col items-center justify-center px-8 py-12 text-center">
          <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-600/5">
            {scanning ? (
              <ScanSearch className="h-8 w-8 animate-pulse text-emerald-700" />
            ) : (
              <Filter className="h-8 w-8 text-emerald-700/80" />
            )}
          </div>
          <h3 className="text-lg font-semibold text-[#2a2418]">
            {scanning ? "Procesando ojeador…" : "Listo para el cribado"}
          </h3>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
            Configura filtros (pestaña Mercado primero) y pulsa{" "}
            <span className="text-[#8a7a60]">Ejecutar Cribado Cuantitativo</span>.
          </p>
        </div>
      ) : (
        <div
          className={`relative flex flex-col gap-3 p-4 ${tableFocus ? "min-h-[calc(100vh-11rem)]" : "min-h-0 flex-1 overflow-hidden"}`}
        >
          <div
            data-screener-table-anchor
            className={`scroll-mt-3 ${tableFocus ? "min-h-[min(72vh,640px)] shrink-0" : "min-h-0 flex-1 overflow-hidden"}`}
          >
            <ScreenerResultsTable
              rows={rows}
              selected={selected}
              onToggle={onToggle}
              onToggleAll={onToggleAll}
              scanning={scanning}
              emptyLabel="Ningún activo pasó el cribado con los filtros actuales."
              cupo={cupo}
              onMarkTop={onMarkTop}
            />
          </div>

          <div className={tableFocus ? "shrink-0 border-t border-[#ddd8c4]/50 pt-3" : ""}>
            <OjeadorScanNarrative scanSummary={scanSummary} meta={meta} />
          </div>
        </div>
      )}
    </div>
  );
}
