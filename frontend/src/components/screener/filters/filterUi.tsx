"use client";

import type { ReactNode } from "react";
import { ANY } from "@/lib/screenerFilterOptions";

/** Valor distinto de «sin filtro» (Cualquiera / vacío). */
export function isScreenerFilterEngaged(value: string | undefined): boolean {
  return !!value && value !== ANY && value !== "" && value !== "any";
}

/** Cuadro inactivo del grid de filtros. */
export const FILTER_CELL_IDLE =
  "border-[#ddd8c4]/70 bg-[var(--background)] text-[#8a7a60] hover:border-[#9b9bd4]/75 hover:bg-[var(--panel)] ";

/** Cuadro activo — verde zafiro (filtro aplicado). */
export const FILTER_CELL_ACTIVE =
  "border-emerald-500/60 bg-emerald-600/15 text-emerald-700  ring-1 ring-emerald-500/30 hover:border-emerald-500/85 hover:bg-[var(--border)]/22  hover:ring-2 hover:ring-emerald-500/45";

export function filterCellButtonClass(engaged: boolean): string {
  return engaged ? FILTER_CELL_ACTIVE : FILTER_CELL_IDLE;
}

export function filterCellTitleClass(engaged: boolean): string {
  return engaged ? "text-[#c8ffe8] font-semibold" : "text-[#2a2418] font-semibold";
}

export function filterCellHintClass(engaged: boolean): string {
  return engaged ? "text-emerald-700" : "text-zinc-600";
}

export const inputClass =
  "w-full rounded-md border border-[#ddd8c4]/60 bg-[var(--panel)]/80 px-2 py-1.5 font-mono text-xs tabular-nums text-[#2a2418] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]";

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
    <div className="rounded-lg border border-[#ddd8c4] transition-all hover:border-[#1a56a0]/30">
      <div className="filter-card rounded-[7px] border border-[#ddd8c4]/60 bg-[var(--panel)]/90 p-2.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-[#2a2418]">{title}</p>
          <button
            type="button"
            onClick={onRemove}
            className="rounded px-1.5 text-xs text-zinc-500 hover:bg-[var(--border)] hover:text-[#2a2418]"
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
