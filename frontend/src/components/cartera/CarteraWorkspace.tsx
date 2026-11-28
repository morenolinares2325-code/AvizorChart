"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { PortfolioDesk } from "@/components/cartera/PortfolioDesk";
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
    <div className="flex min-h-screen w-full flex-col overflow-hidden bg-[#0A0E17]">
      <header
        className={`sticky top-0 z-50 flex h-14 shrink-0 items-center gap-3 border-b border-[#6e6ea8]/40 px-4 sm:px-6 ${CARD_GREY_METAL}`}
      >
        <Link
          href="/"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 text-zinc-400 transition hover:border-white/20 hover:text-zinc-200"
          aria-label="Volver al inicio"
          title="Inicio"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.25} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-zinc-200 sm:text-[13px]">
            Portafolio / listas · seguimiento
          </h1>
        </div>
        <button
          type="button"
          onClick={persist}
          className="h-9 shrink-0 rounded-md border border-zinc-600/80 bg-[#2e2e48]/90 px-4 font-mono text-[11px] font-semibold uppercase tracking-wide text-zinc-100 transition hover:border-zinc-500 hover:bg-[#3a3a5c]"
        >
          {saved ? "Guardado" : "Guardar"}
        </button>
      </header>

      <div className="min-h-0 flex-1">
        <PortfolioDesk
          portfolios={portfolios}
          onChange={(next) => {
            setPortfolios(next);
            setSaved(false);
          }}
        />
      </div>
    </div>
  );
}
