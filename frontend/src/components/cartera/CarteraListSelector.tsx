"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { LIST_CATEGORIES, type ListCategory, type UserPortfolio } from "@/lib/userPortfolios";

interface CarteraListSelectorProps {
  lists: UserPortfolio[];
  activeId: string;
  onSelect: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onCreate: (category: ListCategory) => void;
  deleteConfirmId: string | null;
  onRequestDelete: (id: string | null) => void;
}

export function CarteraListSelector({
  lists,
  activeId,
  onSelect,
  onRename,
  onDelete,
  onCreate,
  deleteConfirmId,
  onRequestDelete,
}: CarteraListSelectorProps) {
  const active = lists.find((item) => item.id === activeId);

  return (
    <div className="shrink-0 border-b border-[#ddd8c4] bg-[#faf8f2] px-1 py-2">
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        {lists.map((item) => {
          const on = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`shrink-0 rounded-md border px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-wide transition ${
                on
                  ? "border-emerald-500/55 bg-emerald-500/15 text-emerald-700 shadow-[0_0_18px_rgba(16,185,129,0.22)]"
                  : "border-[#ddd8c4] bg-[var(--panel)] text-[#8a7a60] hover:border-[#b8860b]/30 hover:text-[#2a2418]"
              }`}
            >
              {item.name}
            </button>
          );
        })}
        <details className="relative shrink-0">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-md border border-dashed border-[#ddd8c4] bg-[var(--panel)] px-3 py-2 font-mono text-[10px] uppercase tracking-wide text-[#8a7a60] hover:border-accent-500/35 hover:text-accent-400">
            <Plus className="h-3.5 w-3.5" />
            Nueva lista
          </summary>
          <div className="absolute left-0 top-full z-30 mt-1 w-64 rounded-lg border border-[#ddd8c4] bg-[var(--panel)] p-2 shadow-xl">
            <ul className="max-h-52 space-y-0.5 overflow-y-auto">
              {LIST_CATEGORIES.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onCreate(cat.id)}
                    className="w-full rounded-md px-2 py-2 text-left hover:bg-[var(--border)]/50"
                  >
                    <span className="text-xs font-medium text-[#2a2418]">{cat.label}</span>
                    <span className="block font-mono text-[9px] uppercase text-zinc-600">{cat.hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </details>
      </div>

      {active ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 px-1">
          <label className="flex min-w-[12rem] flex-1 items-center gap-2">
            <Pencil className="h-3.5 w-3.5 shrink-0 text-zinc-600" aria-hidden />
            <input
              value={active.name}
              onChange={(event) => onRename(active.id, event.target.value)}
              className="h-8 w-full max-w-md rounded border border-[#ddd8c4] bg-[var(--panel)] px-2 font-mono text-xs uppercase tracking-wide text-[#2a2418] outline-none focus:border-accent-500/40"
            />
          </label>
          {deleteConfirmId === active.id ? (
            <>
              <span className="text-xs text-red-300">¿Eliminar lista?</span>
              <button
                type="button"
                onClick={() => onDelete(active.id)}
                className="rounded border border-red-500/40 px-2 py-1 font-mono text-[10px] uppercase text-red-300"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(null)}
                className="rounded border border-[#ddd8c4] px-2 py-1 font-mono text-[10px] uppercase text-[#8a7a60]"
              >
                Cancelar
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onRequestDelete(active.id)}
              className="inline-flex h-8 items-center gap-1 rounded border border-[#ddd8c4] px-2 font-mono text-[10px] uppercase text-[#8a7a60] hover:border-red-500/30 hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
