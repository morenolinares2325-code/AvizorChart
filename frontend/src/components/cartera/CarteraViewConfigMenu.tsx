"use client";

import { SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_CARTERA_VIEW,
  loadCarteraViewPrefs,
  saveCarteraViewPrefs,
  type CarteraCardViewPrefs,
} from "@/lib/carteraViewPrefs";

interface CarteraViewConfigMenuProps {
  prefs: CarteraCardViewPrefs;
  onChange: (next: CarteraCardViewPrefs) => void;
}

const TOGGLES: { key: keyof CarteraCardViewPrefs; label: string }[] = [
  { key: "mesaSignal", label: "Estado Mesa (BUY/SELL)" },
  { key: "patternMoment", label: "Patrón y momento" },
  { key: "projections", label: "Proyecciones de precio" },
  { key: "nextSignal", label: "Próxima señal esperada" },
];

export function CarteraViewConfigMenu({ prefs, onChange }: CarteraViewConfigMenuProps) {
  const [open, setOpen] = useState(false);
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

  function patch(key: keyof CarteraCardViewPrefs, value: boolean) {
    const next = { ...prefs, [key]: value };
    onChange(next);
    saveCarteraViewPrefs(next);
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 items-center gap-2 rounded-md border border-[#ddd8c4] bg-[#faf8f2] px-3 font-mono text-[10px] uppercase tracking-wide text-[#2a2418]/80 hover:border-[#b8860b]/30"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Configurar vista
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-30 mt-1 w-64 rounded-lg border border-[#ddd8c4] bg-[#f3f0e6] p-3 shadow-xl">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">Bloques en tarjetas</p>
          <ul className="space-y-1.5">
            {TOGGLES.map((item) => (
              <li key={item.key}>
                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-white/[0.03]">
                  <span className="text-xs text-[#2a2418]/80">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={(event) => patch(item.key, event.target.checked)}
                    className="accent-accent-500"
                  />
                </label>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              onChange(DEFAULT_CARTERA_VIEW);
              saveCarteraViewPrefs(DEFAULT_CARTERA_VIEW);
            }}
            className="mt-2 w-full rounded-md border border-[#ddd8c4] py-1.5 font-mono text-[10px] uppercase tracking-wide text-zinc-500 hover:text-[#8a7a60]"
          >
            Restaurar todo
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function useCarteraViewPrefs(): [CarteraCardViewPrefs, (next: CarteraCardViewPrefs) => void] {
  const [prefs, setPrefs] = useState<CarteraCardViewPrefs>(DEFAULT_CARTERA_VIEW);
  useEffect(() => {
    setPrefs(loadCarteraViewPrefs());
  }, []);
  return [prefs, setPrefs];
}
