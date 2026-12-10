"use client";

import { RefreshCw, Search } from "lucide-react";
import {
  NEWS_DESK_FILTER,
  NEWS_SOURCES_FILTER,
  type NewsDeskFilter,
  type NewsSourceFilter,
} from "@/components/news/newsTheme";
import { NEWS_GALLETA, NEWS_INPUT, NEWS_TOOLBAR, NEWS_TRAY } from "@/components/news/newsUi";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";

interface NewsToolbarProps {
  query: string;
  onQuery: (value: string) => void;
  source: NewsSourceFilter;
  onSource: (value: NewsSourceFilter) => void;
  desk: NewsDeskFilter;
  onDesk: (value: NewsDeskFilter) => void;
  onRefresh: () => void;
  loading: boolean;
  count: number;
}

export function NewsToolbar({
  query,
  onQuery,
  source,
  onSource,
  desk,
  onDesk,
  onRefresh,
  loading,
  count,
}: NewsToolbarProps) {
  const sourceSlug = (item: (typeof NEWS_SOURCES_FILTER)[number]) => {
    if (item === "Todas") return "all";
    if (item === "Yahoo Finance") return "yahoo";
    return item.toLowerCase();
  };

  return (
    <div className={`${NEWS_TOOLBAR} pointer-events-none flex shrink-0 flex-col gap-2 pb-2 pt-1.5 pr-3`}>
      <div className={`pointer-events-auto flex min-h-9 items-center gap-2.5 ${PL_IMMERSIVE}`}>
        <span className="avizor-section-mark" aria-hidden />
        <h1 className="font-mono text-sm font-bold uppercase tracking-[0.22em] text-[#2a2418] sm:text-[15px]">
          Noticias / TV
        </h1>
      </div>

      <div className="avizor-news-controls-row pointer-events-auto flex min-h-11 min-w-0 flex-nowrap items-center gap-2 overflow-x-auto px-4 sm:gap-2.5 sm:px-6 lg:px-8">
        <div className="relative shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 z-[2] h-4 w-4 -translate-y-1/2 text-[#b4822a]/85" />
          <input
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            className={`${NEWS_INPUT} avizor-news-input--search h-10 w-[10.5rem] shrink-0 pl-9 pr-2.5 font-mono text-xs sm:w-52 md:w-56`}
            placeholder="Título o ticker"
          />
        </div>

        <nav
          className="avizor-news-desk-tray flex shrink-0 items-center gap-1 overflow-x-auto"
          aria-label="Filtro de mesa"
        >
          {NEWS_DESK_FILTER.map((item) => {
            const active = desk === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onDesk(item.id)}
                data-active={active ? "true" : "false"}
                data-desk={item.id}
                className={`${NEWS_GALLETA} avizor-news-galleta--desk shrink-0 whitespace-nowrap px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-wide sm:px-3.5 sm:text-xs`}
              >
                {item.id === "macro"
                  ? "Alto Impacto / Macro"
                  : item.id === "earnings"
                    ? "Earnings / Corporate"
                    : item.label}
              </button>
            );
          })}
        </nav>

        <div className={`${NEWS_TRAY} flex shrink-0 items-center gap-1 overflow-x-auto p-1`}>
          {NEWS_SOURCES_FILTER.map((item) => {
            const active = source === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => onSource(item)}
                data-active={active ? "true" : "false"}
                data-source={sourceSlug(item)}
                className={`${NEWS_GALLETA} avizor-news-galleta--source shrink-0 whitespace-nowrap px-3 py-2 font-mono text-[11px] font-semibold sm:text-xs`}
              >
                {item === "Yahoo Finance" ? "Yahoo" : item}
              </button>
            );
          })}
        </div>

        <p className="hidden shrink-0 whitespace-nowrap rounded-lg border border-[#ddd8c4] bg-[var(--panel)] px-2.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a7a60] md:inline-flex md:items-center">
          <span className="text-emerald-700">{count}</span>
          <span className="ml-1">teletipos</span>
        </p>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className={`${NEWS_GALLETA} avizor-news-galleta--refresh ml-auto inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap px-3.5 font-mono text-xs font-bold uppercase tracking-wide disabled:opacity-50 disabled:hover:transform-none`}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-[#10587d]" : "text-[#10587d]"}`} />
          Actualizar
        </button>
      </div>
    </div>
  );
}
