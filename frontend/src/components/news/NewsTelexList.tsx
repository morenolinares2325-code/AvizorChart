"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, CandlestickChart, Minus } from "lucide-react";
import { NEWS_CHIP, NEWS_GALLETA, NEWS_TELEX_CARD } from "@/components/news/newsUi";
import { formatNewsTime, newsBias, primaryChartSymbol, type NewsArticle } from "@/lib/newsApi";

interface NewsTelexListProps {
  articles: NewsArticle[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  loading: boolean;
}

const impactLabel: Record<NewsArticle["impact"], string> = {
  high: "Alto",
  medium: "Medio",
  low: "Bajo",
};

const categoryLabel: Record<NewsArticle["category"], string> = {
  macro: "Macro",
  earnings: "Earnings",
  general: "Corporate",
};

function railTone(article: NewsArticle): string {
  const bias = newsBias(article);
  if (bias.side === "buy") {
    return "bg-[#1a56a0]";
  }
  if (bias.side === "sell") {
    return "bg-[#FF3366]";
  }
  return article.impact === "high" ? "bg-amber-400" : "bg-zinc-600";
}

function BiasMark({ article }: { article: NewsArticle }) {
  const bias = newsBias(article);
  if (bias.side === "buy") {
    return (
      <span className={`${NEWS_CHIP} inline-flex items-center gap-1 border-emerald-500/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-emerald-700`}>
        <ArrowUpRight className="h-3 w-3" />
        BUY · {bias.force}
      </span>
    );
  }
  if (bias.side === "sell") {
    return (
      <span className={`${NEWS_CHIP} inline-flex items-center gap-1 border-[#FF3366]/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[#FF3366]`}>
        <ArrowDownRight className="h-3 w-3" />
        SELL · {bias.force}
      </span>
    );
  }
  return (
    <span className={`${NEWS_CHIP} inline-flex items-center gap-1 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[#8a7a60]`}>
      <Minus className="h-3 w-3" />
      WAIT · {bias.force}
    </span>
  );
}

export function NewsTelexList({ articles, selectedId, onSelect, loading }: NewsTelexListProps) {
  if (loading) {
    return (
      <ul className="space-y-2 p-2">
        {Array.from({ length: 8 }).map((_, index) => (
          <li key={index} className={`${NEWS_TELEX_CARD} animate-pulse p-3`}>
            <div className="h-2 w-24 rounded bg-[var(--border)]" />
            <div className="mt-2 h-3 w-full rounded bg-[var(--border)]" />
            <div className="mt-1.5 h-3 w-2/3 rounded bg-[var(--border)]" />
          </li>
        ))}
      </ul>
    );
  }

  if (articles.length === 0) {
    return (
      <p className="p-4 font-mono text-xs text-zinc-500">No hay teletipos para este filtro.</p>
    );
  }

  return (
    <ul className="space-y-2 p-2">
      {articles.map((article) => {
        const active = article.id === selectedId;
        const chartSymbol = primaryChartSymbol(article);
        const bias = newsBias(article);
        return (
          <li key={article.id}>
            <article
              className={NEWS_TELEX_CARD}
              data-selected={active ? "true" : "false"}
              data-bias={bias.side}
            >
              <div className="flex">
                <span className={`w-1 shrink-0 ${railTone(article)}`} aria-hidden />
                <div className="min-w-0 flex-1 p-3">
                  <button type="button" onClick={() => onSelect(article.id)} className="w-full text-left">
                    <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      <span className={active ? "text-[#8a7a60]" : ""}>{article.source}</span>
                      <span className="text-zinc-700">·</span>
                      <span>{formatNewsTime(article.published)}</span>
                      <span className="ml-auto text-zinc-500">{categoryLabel[article.category]}</span>
                    </div>
                    <p className={`mt-1.5 text-[13px] leading-snug ${active ? "text-[#2a2418]" : "text-[#2a2418]"}`}>
                      {article.title}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <BiasMark article={article} />
                      <span
                        className={`${NEWS_CHIP} px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                          article.impact === "high"
                            ? "border-red-500/40 text-red-300"
                            : article.impact === "medium"
                              ? "border-amber-500/35 text-amber-300"
                              : "text-[#8a7a60]"
                        }`}
                      >
                        Impacto {impactLabel[article.impact]}
                      </span>
                      {article.tickers.map((ticker) => (
                        <span
                          key={ticker}
                          className={`${NEWS_CHIP} px-1.5 py-0.5 font-mono text-[10px] text-[#2a2418]`}
                        >
                          {ticker}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#ddd8c4]">
                      <div
                        className={`h-full rounded-full ${
                          bias.side === "buy" ? "bg-[#1a56a0]" : bias.side === "sell" ? "bg-[#FF3366]" : "bg-zinc-500"
                        }`}
                        style={{ width: `${Math.min(100, bias.force)}%` }}
                      />
                    </div>
                  </button>
                  {chartSymbol ? (
                    <Link
                      href={`/grafico?symbol=${encodeURIComponent(chartSymbol)}`}
                      onClick={(event) => event.stopPropagation()}
                      className={`${NEWS_GALLETA} mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2a2418]`}
                    >
                      <CandlestickChart className="h-3.5 w-3.5" aria-hidden />
                      Analizar en Mega Gráfico
                    </Link>
                  ) : (
                    <p className="mt-2 font-mono text-[10px] text-zinc-600">Sin ticker para el gráfico</p>
                  )}
                </div>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
