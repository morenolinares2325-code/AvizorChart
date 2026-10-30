"use client";

import { Table2 } from "lucide-react";
import { useEffect, useState } from "react";
import { PortfolioDesk } from "@/components/cartera/PortfolioDesk";
import { loadUserPortfolios, saveUserPortfolios, type UserPortfolio } from "@/lib/userPortfolios";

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
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#0A0E17]">
      <header className="pointer-events-none flex h-14 shrink-0 items-center gap-3 border-b border-slate-800 bg-[#0D1322] pl-12 pr-3">
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-3">
          <Table2 className="h-5 w-5 shrink-0 text-[#00FF66]" aria-hidden />
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#00FF66]">
              Carteras / Listas
            </p>
            <p className="truncate text-[11px] text-zinc-500">Ticker grid · terminal Mesa</p>
          </div>
          <button
            type="button"
            onClick={persist}
            className="ml-auto h-9 shrink-0 rounded-md bg-[#00FF66] px-4 font-mono text-[11px] font-semibold uppercase tracking-wide text-black"
          >
            {saved ? "Guardado" : "Guardar"}
          </button>
        </div>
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
