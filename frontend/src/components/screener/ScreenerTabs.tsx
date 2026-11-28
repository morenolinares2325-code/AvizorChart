"use client";

import { SCREENER_TABS, type ScreenerTabId } from "@/lib/mockScreenerData";
import { SCREENER_MODE_TAB, SCREENER_MODE_TAB_DELAYS } from "@/lib/uiClasses";

interface ScreenerTabsProps {
  active: ScreenerTabId;
  onChange: (id: ScreenerTabId) => void;
}

const TAB_HINT: Record<ScreenerTabId, string> = {
  direct: "Ticker → Mesa de Analistas",
  stocks: "Cribado Nasdaq · S&P 500 · NYSE",
  multi: "Forex · Índices · Metales · Cripto",
};

export function ScreenerTabs({ active, onChange }: ScreenerTabsProps) {
  return (
    <div
      className="avizor-screener-mode-tab-row mx-auto w-full max-w-5xl"
      role="tablist"
      aria-label="Modos del screener"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {SCREENER_TABS.map((tab, index) => {
          const selected = tab.id === active;
          const delayClass = SCREENER_MODE_TAB_DELAYS[index] ?? SCREENER_MODE_TAB_DELAYS[0];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-active={selected ? "true" : "false"}
              title={tab.title}
              onClick={() => onChange(tab.id)}
              className={`${SCREENER_MODE_TAB} ${delayClass} min-h-[3.5rem] w-full px-5 py-3.5 text-left sm:min-h-[4rem] sm:px-6 sm:py-4`}
            >
              <span className="block text-base font-bold tracking-wide sm:text-lg">{tab.label}</span>
              <span className="mt-1 block text-[10px] font-medium leading-snug opacity-90 sm:text-[11px]">
                {TAB_HINT[tab.id]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
