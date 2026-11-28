"use client";

import { useRouter } from "next/navigation";
import { BTN_GOLD_METAL } from "@/lib/uiClasses";
import {
  pushChartFromHere,
  screenerMesaPathForTicker,
  writeMesaContext,
  captureAppReturnHref,
} from "@/lib/screenerResultsSession";

interface ElegidosAssetActionsProps {
  ticker: string;
  recommendationLabel?: string;
}

export function ElegidosAssetActions({ ticker, recommendationLabel }: ElegidosAssetActionsProps) {
  const router = useRouter();
  function openChart() {
    pushChartFromHere(router, ticker);
  }

  function openMesa() {
    captureAppReturnHref();
    writeMesaContext(ticker, recommendationLabel);
    router.push(screenerMesaPathForTicker(ticker));
  }

  return (
    <div
      className="relative z-10 flex w-max min-w-[10.25rem] flex-nowrap items-center gap-1.5"
      role="group"
      aria-label={`Abrir ${ticker} en gráfico o mesa de agentes`}
    >
      <button
        type="button"
        onClick={openChart}
        className="inline-flex min-h-[1.75rem] shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#00ff87] px-2.5 py-1.5 text-[11px] font-bold text-black shadow-[0_0_10px_rgba(0,255,135,0.3)] ring-1 ring-[#00ff87]/50 transition hover:brightness-110"
      >
        Gráfico
      </button>
      <button
        type="button"
        onClick={openMesa}
        className={`inline-flex min-h-[1.75rem] shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${BTN_GOLD_METAL}`}
      >
        Mesa
      </button>
    </div>
  );
}
