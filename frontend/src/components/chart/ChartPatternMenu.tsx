"use client";

import { ChevronDown, Scan } from "lucide-react";
import { SectionLabel } from "@/components/chart/chartChrome";
import type { AutoPatternId } from "@/components/chart/chartAutoPatterns";
import { CHART_BAR_CONTROL, CHART_CHROME_CHIP } from "@/lib/uiClasses";

// Solo patrones geométricos — lo que realmente tiene utilidad en trading chartista
const GEO_PATTERNS: { id: AutoPatternId; label: string }[] = [
  { id: "triangle_sym",  label: "Triángulo simétrico" },
  { id: "triangle_asc",  label: "Triángulo ascendente" },
  { id: "triangle_desc", label: "Triángulo descendente" },
  { id: "wedge_rising",  label: "Cuña alcista (Rising Wedge)" },
  { id: "wedge_falling", label: "Cuña bajista (Falling Wedge)" },
  { id: "rectangle",     label: "Rectángulo / Consolidación" },
  { id: "double_triple", label: "Doble / Triple techo-suelo" },
  { id: "channel_auto",  label: "Canal paralelo automático" },
];

const ALL_GEO_IDS = new Set<AutoPatternId>(GEO_PATTERNS.map((p) => p.id));

interface ChartPatternMenuProps {
  open: boolean;
  onToggle: () => void;
  value: Set<AutoPatternId>;
  onChange: (next: Set<AutoPatternId>) => void;
}

export function ChartPatternMenu({ open, onToggle, value, onChange }: ChartPatternMenuProps) {
  const active = value.size > 0;
  const allChecked = GEO_PATTERNS.every((p) => value.has(p.id));

  function toggleAll() {
    onChange(allChecked ? new Set() : new Set(ALL_GEO_IDS));
  }

  function toggleId(id: AutoPatternId) {
    const next = new Set(value);
    next.has(id) ? next.delete(id) : next.add(id);
    onChange(next);
  }

  return (
    <div className="relative shrink-0" data-chart-menu-root>
      <button
        type="button"
        onClick={onToggle}
        title="Detectar patrones chartistas"
        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-1.5 font-mono text-[11px] tracking-tight ${CHART_BAR_CONTROL} ${CHART_CHROME_CHIP} ${
          active ? "text-[#FFD700]" : "text-zinc-300 hover:text-white"
        }`}
      >
        <Scan className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span className="hidden xl:inline">Patrones</span>
        <ChevronDown className={`h-3 w-3 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div
          data-chrome="menu"
          className="absolute right-0 top-full z-[80] mt-1 w-60 rounded-lg border border-[#38384a] bg-[#3a3a5c] py-1.5"
        >
          <SectionLabel>Patrones Geométricos</SectionLabel>

          {/* Todos */}
          <label className="flex cursor-pointer items-center gap-2 px-3 py-1 text-xs font-semibold text-zinc-200">
            <input
              type="checkbox"
              checked={allChecked}
              onChange={toggleAll}
              className="accent-[#FFD700]"
            />
            Todos
          </label>

          <div className="my-1 mx-3 border-t border-[#4a4a6a]" />

          {GEO_PATTERNS.map((p) => (
            <label
              key={p.id}
              className="flex cursor-pointer items-center gap-2 px-3 py-0.5 text-xs text-zinc-300 hover:text-white"
            >
              <input
                type="checkbox"
                checked={value.has(p.id)}
                onChange={() => toggleId(p.id)}
                className="accent-[#C8CCF0]"
              />
              {p.label}
            </label>
          ))}

          {active && (
            <>
              <div className="my-1 mx-3 border-t border-[#4a4a6a]" />
              <button
                type="button"
                onClick={() => onChange(new Set())}
                className="w-full px-3 py-1 text-left text-[10px] text-zinc-500 hover:text-zinc-300"
              >
                Limpiar selección
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
