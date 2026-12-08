"use client";

import { LayoutPanelLeft, ScanLine } from "lucide-react";
import { hudPanelClass } from "@/components/screener/screenerUi";

interface ScreenerScanFocusPanelProps {
  scanning: boolean;
  resultCount: number;
  variantLabel: string;
}

export function ScreenerScanFocusPanel({
  scanning,
  resultCount,
  variantLabel,
}: ScreenerScanFocusPanelProps) {
  return (
    <div className={`${hudPanelClass} flex min-h-[280px] flex-col justify-center p-6 md:p-8`}>
      <div className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/85">
          {scanning ? (
            <ScanLine className="h-6 w-6 animate-pulse text-accent-400" />
          ) : (
            <LayoutPanelLeft className="h-6 w-6 text-zinc-500" />
          )}
        </div>
        <h2 className="mt-4 text-base font-semibold text-[#2a2418]">Filtros y motor · {variantLabel}</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-500">
          Configura el cribado en el panel izquierdo y pulsa{" "}
          <span className="font-mono text-[#8a7a60]">Ejecutar cribado</span>. Los resultados, la selección del
          ojeador y el traspaso a la Mesa de Analistas se abrirán en una ventana dedicada (fuera de esta vista).
        </p>
        {scanning ? (
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.16em] text-accent-400">
            Escaneando universo…
          </p>
        ) : resultCount > 0 ? (
          <p className="mt-4 rounded-lg border border-accent-500/25 bg-accent-500/10 px-3 py-2 font-mono text-sm text-accent-300">
            Último cribado: {resultCount} activos · pendiente de abrir en ventana de resultados
          </p>
        ) : (
          <p className="mt-4 text-xs text-zinc-600">Aún no hay un cribado aplicado en esta sesión.</p>
        )}
      </div>
    </div>
  );
}
