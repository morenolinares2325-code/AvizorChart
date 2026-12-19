"use client";

import { Columns3 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  CARTERA_COLUMN_CATALOG,
  DEFAULT_CARTERA_TABLE_COLUMNS,
  carteraColumnGroupLabel,
  loadCarteraTableColumns,
  saveCarteraTableColumns,
  type CarteraColumnGroup,
  type CarteraTableColumnId,
  type CarteraTableColumnsPrefs,
} from "@/lib/carteraTableColumns";

const GROUPS: CarteraColumnGroup[] = ["precio", "tecnico", "fundamental", "mesa", "operativa"];

interface CarteraTableColumnsPanelProps {
  prefs: CarteraTableColumnsPrefs;
  onChange: (next: CarteraTableColumnsPrefs) => void;
}

export function useCarteraTableColumns(): [CarteraTableColumnsPrefs, (next: CarteraTableColumnsPrefs) => void] {
  const [prefs, setPrefs] = useState<CarteraTableColumnsPrefs>(DEFAULT_CARTERA_TABLE_COLUMNS);
  useEffect(() => {
    setPrefs(loadCarteraTableColumns());
  }, []);
  return [prefs, setPrefs];
}

export function CarteraTableColumnsPanel({ prefs, onChange }: CarteraTableColumnsPanelProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<CarteraColumnGroup | "all">("all");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  function patch(id: CarteraTableColumnId, value: boolean) {
    const meta = CARTERA_COLUMN_CATALOG.find((item) => item.id === id);
    if (meta?.locked) {
      return;
    }
    const next = { ...prefs, [id]: value };
    onChange(next);
    saveCarteraTableColumns(next);
  }

  const visibleCount = CARTERA_COLUMN_CATALOG.filter((col) => prefs[col.id]).length;

  const items =
    tab === "all"
      ? CARTERA_COLUMN_CATALOG.filter((col) => !col.locked)
      : CARTERA_COLUMN_CATALOG.filter((col) => col.group === tab && !col.locked);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 items-center gap-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-3 font-mono text-[10px] font-semibold uppercase tracking-wide text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.18)] hover:border-emerald-400/55"
      >
        <Columns3 className="h-3.5 w-3.5" aria-hidden />
        Columnas
        <span className="rounded border border-emerald-500/30 bg-emerald-950/40 px-1.5 py-0.5 text-[9px] text-emerald-300/90">
          {visibleCount}
        </span>
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-40 mt-1 w-[min(100vw-1.5rem,22rem)] rounded-lg border border-[#ddd8c4] bg-[#f3f0e6] p-3 shadow-2xl">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
            Perfil de visualización · guardado en este dispositivo
          </p>
          <div className="mb-2 flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setTab("all")}
              className={`rounded-md px-2 py-1 font-mono text-[9px] uppercase tracking-wide ${
                tab === "all"
                  ? "border border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
                  : "border border-[#ddd8c4] text-zinc-500 hover:text-[#8a7a60]"
              }`}
            >
              Todas
            </button>
            {GROUPS.map((group) => (
              <button
                key={group}
                type="button"
                onClick={() => setTab(group)}
                className={`rounded-md px-2 py-1 font-mono text-[9px] uppercase tracking-wide ${
                  tab === group
                    ? "border border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
                    : "border border-[#ddd8c4] text-zinc-500 hover:text-[#8a7a60]"
                }`}
              >
                {carteraColumnGroupLabel(group).replace(" y ", " · ").split(" ")[0]}
              </button>
            ))}
          </div>
          <ul className="max-h-64 space-y-1 overflow-y-auto pr-0.5">
            {items.map((item) => (
              <li key={item.id}>
                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-white/[0.03]">
                  <span className="text-xs text-[#2a2418]/80">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[item.id]}
                    onChange={(event) => patch(item.id, event.target.checked)}
                    className="accent-emerald-500"
                  />
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(DEFAULT_CARTERA_TABLE_COLUMNS);
                saveCarteraTableColumns(DEFAULT_CARTERA_TABLE_COLUMNS);
              }}
              className="flex-1 rounded-md border border-[#ddd8c4] py-1.5 font-mono text-[10px] uppercase tracking-wide text-zinc-500 hover:text-[#8a7a60]"
            >
              Restaurar
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 py-1.5 font-mono text-[10px] uppercase tracking-wide text-emerald-200"
            >
              Listo
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}