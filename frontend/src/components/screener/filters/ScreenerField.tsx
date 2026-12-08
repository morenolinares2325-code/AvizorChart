"use client";

import type { ReactNode } from "react";
import type { FilterSelectOption } from "@/components/screener/filters/FilterSelect";

const selectClass =
  "h-9 w-full rounded border border-[#ddd8c4]/60 bg-[#faf8f2] px-3 text-sm text-white outline-none transition-colors hover:border-[#ddd8c4] focus:border-[#ddd8c4]";

export function ScreenerField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[11px] uppercase tracking-wide text-zinc-500">{label}</p>
      {children}
    </div>
  );
}

interface ScreenerSelectProps {
  label: string;
  value: string;
  options: FilterSelectOption[];
  onChange: (value: string) => void;
}

export function ScreenerSelect({ label, value, options, onChange }: ScreenerSelectProps) {
  return (
    <ScreenerField label={label}>
      <select
        className={selectClass}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-[#faf8f2] text-white">
            {option.label}
          </option>
        ))}
      </select>
    </ScreenerField>
  );
}

export { selectClass };
