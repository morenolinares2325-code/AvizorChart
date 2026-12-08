"use client";

import Link from "next/link";
import { CandlestickChart } from "lucide-react";
import { NEWS_CHIP, NEWS_GALLETA, NEWS_PANEL } from "@/components/news/newsUi";
import { newsBias, primaryChartSymbol, toChartSymbol, type NewsArticle } from "@/lib/newsApi";

const sentimentStyle: Record<NewsArticle["sentiment"], string> = {
  Bullish: "border-[#1a56a0]/40 bg-[#1a56a0]/10 text-[#2a2418]",
  Bearish: "border-red-500/40 bg-red-500/10 text-red-400",
  Neutral: "border-[#ddd8c4] bg-[var(--border)] text-[#8a7a60]",
};

const barStyle: Record<NewsArticle["sentiment"], string> = {
  Bullish: "bg-[#1a56a0]",
  Bearish: "bg-red-500",
  Neutral: "bg-zinc-500",
};

const impactLabel: Record<NewsArticle["impact"], string> = {
  high: "Alto impacto",
  medium: "Impacto medio",
  low: "Impacto bajo",
};

export function NewsImpactBlock({ article }: { article: NewsArticle }) {
  const chartSymbol = primaryChartSymbol(article);
  const bias = newsBias(article);
  return (
    <section
      className={`${NEWS_PANEL} p-3 ${
        bias.side === "buy"
          ? "!border-emerald-500/50"
          : bias.side === "sell"
            ? "!border-[#FF3366]/40"
            : ""
      }`}
    >
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
        Evaluación de impacto y sesgo
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span
          className={`${NEWS_CHIP} px-2 py-0.5 font-mono text-[11px] font-semibold ${
            bias.side === "buy"
              ? "border-emerald-500/50 text-emerald-700"
              : bias.side === "sell"
                ? "border-[#FF3366]/40 text-[#FF3366]"
                : sentimentStyle[article.sentiment]
          }`}
        >
          {bias.label} · fuerza {bias.force}
        </span>
        <span className={`${NEWS_CHIP} px-2 py-0.5 font-mono text-[11px] ${sentimentStyle[article.sentiment]}`}>
          {article.sentiment}
        </span>
        <span
          className={`font-mono text-[11px] ${
            article.impact === "high" ? "text-red-400" : article.impact === "medium" ? "text-amber-300" : "text-[#8a7a60]"
          }`}
        >
          {impactLabel[article.impact]}
        </span>
        <span className="ml-auto font-mono text-xs tabular-nums text-[#2a2418]">{article.score}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className={`h-full rounded-full ${barStyle[article.sentiment]}`}
          style={{ width: `${article.score}%` }}
        />
      </div>
      {article.tickers.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {article.tickers.map((ticker) => (
            <Link
              key={ticker}
              href={`/grafico?symbol=${encodeURIComponent(toChartSymbol(ticker))}`}
              className={`${NEWS_CHIP} px-1.5 py-0.5 font-mono text-[11px] text-[#2a2418]`}
            >
              {ticker}
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-3 font-mono text-[10px] text-zinc-600">Sin tickers detectados</p>
      )}
      {chartSymbol ? (
        <Link
          href={`/grafico?symbol=${encodeURIComponent(chartSymbol)}`}
          className={`${NEWS_GALLETA} mt-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2a2418]`}
        >
          <CandlestickChart className="h-3.5 w-3.5" aria-hidden />
          Analizar en Mega Gráfico
        </Link>
      ) : null}
    </section>
  );
}
