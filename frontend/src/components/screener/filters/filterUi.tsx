"use client";

import type { ReactNode } from "react";
import { ANY } from "@/lib/screenerFilterOptions";

/** Valor distinto de «sin filtro» (Cualquiera / vacío). */
export function isScreenerFilterEngaged(value: string | undefined): boolean {
  return !!value && value !== ANY && value !== "" && value !== "any";
}

/** Cuadro inactivo del grid de filtros. */
export const FILTER_CELL_IDLE =
  "border-[#6e6ea8]/70 bg-[#13131a] text-zinc-300 hover:border-[#9b9bd4]/75 hover:bg-[#1a1a26] hover:shadow-[0_0_22px_rgba(110,110,168,0.28)]";

/** Cuadro activo — verde zafiro (filtro aplicado). */
export const FILTER_CELL_ACTIVE =
  "border-[#00ff87]/60 bg-[#00ff87]/14 text-[#9dffd0] shadow-[inset_0_0_0_1px_rgba(0,255,135,0.28)] ring-1 ring-[#00ff87]/30 hover:border-[#00ff87]/85 hover:bg-[#00ff87]/22 hover:shadow-[0_0_26px_rgba(0,255,135,0.28)] hover:ring-2 hover:ring-[#00ff87]/45";

export function filterCellButtonClass(engaged: boolean): string {
  return engaged ? FILTER_CELL_ACTIVE : FILTER_CELL_IDLE;
}

export function filterCellTitleClass(engaged: boolean): string {
  return engaged ? "text-[#c8ffe8] font-semibold" : "text-zinc-200 font-semibold";
}

export function filterCellHintClass(engaged: boolean): string {
  return engaged ? "text-[#00ff87]/95" : "text-zinc-600";
}

export const inputClass =
  "w-full rounded-md border border-[#6e6ea8]/60 bg-[#2e2e48]/80 px-2 py-1.5 font-mono text-xs tabular-nums text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-[11px] text-zinc-500">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function ModuleCard({
  title,
  onRemove,
  children,
}: {
  title: string;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg bg-gradient-to-br from-zinc-500/40 via-zinc-800 to-zinc-950 p-[1px] transition-all hover:from-zinc-400/40">
      <div className="filter-card rounded-[7px] border border-[#6e6ea8]/60 bg-[#2e2e48]/90 p-2.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-zinc-200">{title}</p>
          <button
            type="button"
            onClick={onRemove}
            className="rounded px-1.5 text-xs text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
            aria-label={`Quitar ${title}`}
          >
            ×
          </button>
        </div>
        <div className="grid gap-2">{children}</div>
      </div>
    </div>
  );
}

export function AddSelect({
  label,
  options,
  onPick,
}: {
  label: string;
  options: { value: string; label: string }[];
  onPick: (value: string) => void;
}) {
  return (
    <select
      className={`${inputClass} font-sans text-accent-400`}
      defaultValue=""
      onChange={(event) => {
        const value = event.target.value;
        if (value) {
          onPick(value);
          event.target.value = "";
        }
      }}
    >
      <option value="" disabled>
        {label}
      </option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
