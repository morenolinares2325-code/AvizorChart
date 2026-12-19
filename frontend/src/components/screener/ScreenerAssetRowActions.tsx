"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BTN_GOLD_METAL } from "@/lib/uiClasses";
import {
  carteraFromOjeadorPath,
  pushChartFromHere,
  rememberScreenerResultsList,
  screenerMesaPathForTicker,
  writeMesaContext,
} from "@/lib/screenerResultsSession";
import { appendTickerToDefaultWatchlist } from "@/lib/userPortfolios";

interface ScreenerAssetRowActionsProps {
  ticker: string;
}

const BTN_SEGUIMIENTO =
  "inline-flex items-center justify-center rounded-lg bg-[#a855f7] px-2 py-1 text-[10px] font-bold text-white shadow-[0_0_10px_rgba(168,85,247,0.45)] ring-1 ring-[#c084fc]/50 transition hover:brightness-110";

const BTN_CHART =
  "inline-flex items-center justify-center rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white shadow-sm ring-1 ring-emerald-500/50 transition hover:brightness-110";

const BTN_MESA =
  `inline-flex items-center justify-center rounded-lg px-2 py-1 text-[10px] font-bold shadow-[0_0_10px_rgba(234,179,8,0.25)] ring-1 ring-amber-400/40 transition hover:brightness-110 ${BTN_GOLD_METAL}`;

export function ScreenerAssetRowActions({ ticker }: ScreenerAssetRowActionsProps) {
  const router = useRouter();
  const [watchFlash, setWatchFlash] = useState(false);

  function openChart() {
    rememberScreenerResultsList();
    pushChartFromHere(router, ticker);
  }

  function openMesa() {
    rememberScreenerResultsList();
    writeMesaContext(ticker);
    router.push(screenerMesaPathForTicker(ticker));
  }

  function addToWatchlist() {
    rememberScreenerResultsList();
    appendTickerToDefaultWatchlist(ticker);
    setWatchFlash(true);
    window.setTimeout(() => setWatchFlash(false), 1200);
    router.push(carteraFromOjeadorPath());
  }

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Acciones para ${ticker}`}>
      <button type="button" onClick={openMesa} className={BTN_MESA} title="Mesa de Analistas">
        Mesa
      </button>
      <button
        type="button"
        onClick={addToWatchlist}
        className={`${BTN_SEGUIMIENTO} ${watchFlash ? "brightness-125" : ""}`}
        title="Lista de seguimiento"
      >
        {watchFlash ? "Añadido" : "Seguimiento"}
      </button>
      <button type="button" onClick={openChart} className={BTN_CHART} title="Ver en Mega Gráfico">
        Gráfico
      </button>
    </div>
  );
}
