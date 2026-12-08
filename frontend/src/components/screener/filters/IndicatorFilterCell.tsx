"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  filterCellButtonClass,
  filterCellHintClass,
  filterCellTitleClass,
  isScreenerFilterEngaged,
} from "@/components/screener/filters/filterUi";

interface IndicatorFilterCellProps {
  name: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  editPanel?: ReactNode;
  /** Condición u otros criterios que activan el resaltado zafiro. */
  engaged?: boolean;
  /** Resumen de parámetros del panel «Parámetros». */
  paramSubtitle?: string;
}

export function IndicatorFilterCell({
  name,
  value,
  options,
  onChange,
  editPanel,
  engaged,
  paramSubtitle,
}: IndicatorFilterCellProps) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"cond" | "edit">("cond");
  const rootRef = useRef<HTMLDivElement>(null);

  const conditionActive = isScreenerFilterEngaged(value);
  const highlight = engaged ?? conditionActive;
  const selection = options.find((item) => item.value === value);
  const conditionLabel = conditionActive ? (selection?.label ?? value) : null;
  let subtitle = "Sin filtro";
  if (conditionLabel && paramSubtitle) {
    subtitle = `${conditionLabel} · ${paramSubtitle}`;
  } else if (conditionLabel) {
    subtitle = conditionLabel;
  } else if (paramSubtitle) {
    subtitle = paramSubtitle;
  } else if (engaged) {
    subtitle = "Parámetros activos";
  }

  useEffect(() => {
    if (!open) {
      return;
    }
    const onDoc = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => {
          setOpen((current) => !current);
          setPanel("cond");
        }}
        data-engaged={highlight ? "true" : "false"}
        className={`avizor-filter-galleta flex w-full min-w-0 items-start justify-between gap-1 rounded-md border px-2 py-1.5 text-left outline-none transition-[transform,box-shadow,border-color,background-color,ring-color] duration-200 ease-out hover:z-[2] hover:scale-[1.03] active:scale-[0.99] ${filterCellButtonClass(highlight)}`}
      >
        <span className="min-w-0 flex-1">
          <span className={`block text-[11px] leading-tight ${filterCellTitleClass(highlight)}`}>{name}</span>
          <span className={`mt-0.5 block truncate text-[10px] leading-tight ${filterCellHintClass(highlight)}`}>
            {subtitle}
          </span>
        </span>
        <ChevronDown className={`mt-0.5 h-3 w-3 shrink-0 ${highlight ? "text-emerald-700" : "text-zinc-500"}`} />
      </button>

      {open ? (
        <div className="absolute left-0 top-[calc(100%+4px)] z-[80] w-[min(17.5rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-[#ddd8c4]/70 bg-[var(--panel)] shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
          <div className="flex border-b border-[#ddd8c4]/50">
            <PanelTab active={panel === "cond"} onClick={() => setPanel("cond")}>
              Condición
            </PanelTab>
            {editPanel ? (
              <PanelTab active={panel === "edit"} onClick={() => setPanel("edit")}>
                Parámetros
              </PanelTab>
            ) : null}
          </div>

          {panel === "cond" ? (
            <ul className="max-h-52 overflow-y-auto py-1">
              {options.map((item) => {
                const selected = item.value === value;
                return (
                  <li key={item.value}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(item.value);
                        setOpen(false);
                      }}
                      className={`w-full px-2.5 py-1.5 text-left text-[11px] ${
                        selected ? "bg-accent-500/15 text-accent-300" : "text-[#8a7a60] hover:bg-white/[0.04]"
                      }`}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="max-h-56 overflow-y-auto p-2.5">{editPanel}</div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function PanelTab({
  children,
  active,
  onClick,
}: {
  children: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider ${
        active ? "border-b border-accent-400 text-accent-300" : "text-zinc-600 hover:text-[#8a7a60]"
      }`}
    >
      {children}
    </button>
  );
}
