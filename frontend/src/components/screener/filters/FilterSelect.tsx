"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export interface FilterSelectOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  label: string;
  value: string;
  options: FilterSelectOption[];
  onChange: (value: string) => void;
  fullWidth?: boolean;
}

export function FilterSelect({ label, value, options, onChange, fullWidth = true }: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = options.find((item) => item.value === value)?.label ?? value;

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

  return (
    <div ref={rootRef} className={`relative ${fullWidth ? "w-full" : ""}`}>
      <p className="mb-0.5 text-[10px] uppercase text-zinc-500">{label}</p>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-7 w-full items-center justify-between rounded border border-[#6e6ea8]/60 bg-[#1a1a1a] px-2 text-xs text-zinc-200 hover:border-zinc-600"
      >
        <span className="truncate text-left">{current}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <ul className="absolute z-50 mt-0.5 max-h-48 w-full overflow-y-auto rounded border border-zinc-700 bg-[#1c1c1c] shadow-xl">
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={option.value}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`w-full px-2 py-1 text-left text-xs hover:bg-white/5 ${
                    active ? "bg-[#00ff87]/5 text-[#00ff87]" : "text-zinc-300"
                  }`}
                >
                  {option.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
