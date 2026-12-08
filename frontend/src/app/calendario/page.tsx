"use client";
import { CalendarioEconomico } from "@/components/calendario/CalendarioEconomico";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function CalendarioPage() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--background)]">
      <header className="sticky top-0 z-50 flex h-14 shrink-0 items-center gap-3 border-b border-[#ddd8c4]/40 bg-[var(--background)]/90 px-4 backdrop-blur sm:px-6">
        <Link
          href="/"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 text-[#8a7a60] transition hover:border-white/20 hover:text-[#2a2418]"
          aria-label="Volver al inicio"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.25} />
        </Link>
        <h1 className="font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-[#2a2418]">
          Calendario Económico
        </h1>
      </header>
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        <CalendarioEconomico />
      </div>
    </div>
  );
}
