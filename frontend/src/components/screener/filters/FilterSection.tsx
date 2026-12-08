"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

interface FilterSectionProps {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export function FilterSection({ title, open, onToggle, children }: FilterSectionProps) {
  return (
    <section className="border-b border-[#ddd8c4]/50">
      <button
        type="button"
        onClick={onToggle}
        className="flex h-10 w-full cursor-pointer items-center justify-between border-b border-[#ddd8c4]/50 bg-[var(--panel)] px-4 text-left transition hover:bg-white/[0.03]"
      >
        <span className="text-[11px] uppercase tracking-widest text-zinc-400">{title}</span>
        <ChevronDown
          className={`h-4 w-4 text-zinc-500 transition duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open ? <div className="space-y-4 bg-[#faf8f2] px-4 py-3">{children}</div> : null}
    </section>
  );
}
