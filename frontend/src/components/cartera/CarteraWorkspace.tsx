"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { PortfolioDesk } from "@/components/cartera/PortfolioDesk";
import { AlertasSeguimientoPanel } from "@/components/cartera/AlertasSeguimientoPanel";
import { loadUserPortfolios, saveUserPortfolios, type UserPortfolio } from "@/lib/userPortfolios";
import { CARD_GREY_METAL } from "@/lib/uiClasses";

export function CarteraWorkspace() {
  const [portfolios, setPortfolios] = useState<UserPortfolio[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setPortfolios(loadUserPortfolios());
  }, []);

  function persist() {
    saveUserPortfolios(portfolios);
    setSaved(true);
  }

  return (
    <div className="flex min-h-screen w-full flex-col overflow-hidden bg-[var(--background)]">
      <header
        className={`sticky top-0 z-50 flex h-14 shrink-0 items-center gap-3 border-b border-[#ddd8c4]/40 px-4 sm:px-6 ${CARD_GREY_METAL}`}
      >
        <Link
          href="/"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#ddd8c4] text-[#8a7a60] transition hover:border-white/20 hover:text-[#2a2418]"
          aria-label="Volver al inicio"
          title="Inicio"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.25} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-[#2a2418] sm:text-[13px]">
            Portafolio / listas · seguimiento
          </h1>
        </div>
        <button
          type="button"
          onClick={persist}
          className="h-9 shrink-0 rounded-md border border-[#ddd8c4]/80 bg-[var(--panel)]/90 px-4 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#2a2418] transition hover:border-zinc-500 hover:bg-[var(--panel)]"
        >
          {saved ? "Guardado" : "Guardar"}
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto max-w-7xl space-y-6 px-0 py-0 md:px-4 md:py-4">
          <PortfolioDesk
            portfolios={portfolios}
            onChange={(next) => {
              setPortfolios(next);
              setSaved(false);
            }}
          />
          <div className="rounded-xl border border-[#ddd8c4]/40 bg-[var(--panel)]/80">
            <AlertasSeguimientoPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
