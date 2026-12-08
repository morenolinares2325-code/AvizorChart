"use client";

import Link from "next/link";
import { ArrowRight, Loader2, Newspaper, Radio } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  fetchMarketNews,
  formatNewsTime,
  newsBias,
  type NewsArticle,
} from "@/lib/newsApi";
import { CARD_HOME_COOKIE } from "@/lib/uiClasses";

const CARD_CLASS = CARD_HOME_COOKIE;

const FALLBACK_HEADLINES: Pick<NewsArticle, "source" | "title" | "impact" | "sentiment">[] = [
  {
    source: "CNBC",
    title: "Mercados globales: reprecio de tipos y flujos hacia mega-cap tech",
    impact: "high",
    sentiment: "Neutral",
  },
  {
    source: "Yahoo Finance",
    title: "Resultados trimestrales: guía y márgenes en el foco del sector semis",
    impact: "high",
    sentiment: "Bullish",
  },
  {
    source: "MarketWatch",
    title: "Forex: dólar en rango tras datos de empleo y expectativas de la Fed",
    impact: "medium",
    sentiment: "Bearish",
  },
];

function Shimmer() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[.035] to-transparent transition-transform duration-500 group-hover:translate-x-full"
    />
  );
}

function impactBadge(impact: NewsArticle["impact"]) {
  if (impact === "high") {
    return "border border-rose-500/35 bg-rose-500/12 text-rose-300";
  }
  if (impact === "medium") {
    return "border border-amber-500/30 bg-amber-500/10 text-amber-300";
  }
  return "border border-[#ddd8c4]/40 text-[#8a7a60]";
}

function sentimentBadge(sentiment: NewsArticle["sentiment"]) {
  if (sentiment === "Bullish") return "border border-bull/40 bg-bull/10 text-bull";
  if (sentiment === "Bearish") return "border border-bear/40 bg-bear/10 text-bear";
  return "border border-[#ddd8c4]/40 text-[#8a7a60]";
}

function pickHeadlines(articles: NewsArticle[]): NewsArticle[] {
  const rank = (a: NewsArticle) => {
    const impactScore = a.impact === "high" ? 3 : a.impact === "medium" ? 2 : 1;
    const scoreBoost = a.score >= 70 ? 1 : 0;
    return impactScore * 10 + scoreBoost;
  };
  const sorted = [...articles].sort((a, b) => {
    const d = rank(b) - rank(a);
    if (d !== 0) return d;
    return Date.parse(b.published) - Date.parse(a.published);
  });
  const high = sorted.filter((a) => a.impact === "high").slice(0, 4);
  if (high.length >= 3) return high.slice(0, 3);
  return sorted.slice(0, 3);
}

function HeadlineCard({ article, live }: { article: NewsArticle | (typeof FALLBACK_HEADLINES)[number]; live: boolean }) {
  const bias = live && "id" in article ? newsBias(article as NewsArticle) : null;
  const impact = article.impact;
  const sentiment = article.sentiment;

  const inner = (
    <>
      <Shimmer />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8a7a60]">{article.source}</span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${impactBadge(impact)}`}>
          {impact === "high" ? "Alto impacto" : impact === "medium" ? "Impacto medio" : "Impacto bajo"}
        </span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${sentimentBadge(sentiment)}`}>
          {sentiment}
        </span>
        {bias ? (
          <span className="ml-auto font-mono text-[10px] text-[#9a8a70]">{bias.label}</span>
        ) : null}
      </div>
      <p className="mt-3 text-sm font-semibold leading-snug text-[#2a2418]">{article.title}</p>
      {live && "published" in article && article.published ? (
        <p className="mt-2 text-[10px] text-zinc-600">{formatNewsTime(article.published)}</p>
      ) : null}
    </>
  );

  if (live && "url" in article && article.url) {
    return (
      <a
        href={article.url}
        target="_blank"
        rel="noopener noreferrer"
        className={`${CARD_CLASS} block`}
      >
        {inner}
      </a>
    );
  }

  return <article className={CARD_CLASS}>{inner}</article>;
}


function HeadlineCarousel({ items, live }: { items: (NewsArticle | (typeof FALLBACK_HEADLINES)[number])[]; live: boolean }) {
  const [idx, setIdx] = useState(0);
  const total = items.length;
  const prev = () => setIdx((i) => (i - 1 + total) % total);
  const next = () => setIdx((i) => (i + 1) % total);

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % total), 4500);
    return () => clearInterval(t);
  }, [total]);

  const item = items[idx];
  if (!item) return null;

  return (
    <div className="relative">
      <div className="overflow-hidden rounded-xl">
        <div
          className="flex transition-transform duration-500 ease-in-out"
          style={{ transform: `translateX(-${idx * 100}%)` }}
        >
          {items.map((it, i) => (
            <div key={i} className="w-full shrink-0">
              <HeadlineCard article={it} live={live && "id" in it} />
            </div>
          ))}
        </div>
      </div>
      {total > 1 && (
        <div className="mt-3 flex items-center justify-between px-1">
          <button onClick={prev} className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#8a7a60] transition hover:border-white/20 hover:text-zinc-200">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <div className="flex gap-1.5">
            {items.map((_, i) => (
              <button key={i} onClick={() => setIdx(i)} className={`h-1.5 rounded-full transition-all ${i === idx ? "w-5 bg-[#1a56a0]" : "w-1.5 bg-zinc-600 hover:bg-zinc-500"}`} />
            ))}
          </div>
          <button onClick={next} className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#8a7a60] transition hover:border-white/20 hover:text-zinc-200">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>
      )}
    </div>
  );
}

export function NoticiasHomePreview() {
  const [articles, setArticles] = useState<NewsArticle[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    void (async () => {
      try {
        const list = await fetchMarketNews();
        if (!ac.signal.aborted) {
          setArticles(list);
          setError(false);
        }
      } catch {
        if (!ac.signal.aborted) {
          setError(true);
          setArticles(null);
        }
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();
    return () => ac.abort();
  }, []);

  const headlines = useMemo(() => (articles ? pickHeadlines(articles) : []), [articles]);
  const live = !error && headlines.length > 0;

  return (
    <div className="mt-10 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
      <article className={`${CARD_CLASS} flex flex-col justify-between bg-gradient-to-br from-amber-500/[0.08] via-white/[.03] to-transparent`}>
        <Shimmer />
        <div>
          <div className="flex items-center gap-2 text-amber-200/80">
            <Newspaper className="h-5 w-5" aria-hidden />
            <span className="text-[10px] font-bold uppercase tracking-[0.22em]">Telex en vivo</span>
          </div>
          <p className="mt-5 font-serif text-2xl font-semibold leading-tight text-[#2a2418] md:text-[1.65rem]">
            Lo que mueve el mercado hoy, antes del primer trade.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-[#8a7a60]">
            Titulares de CNBC, Yahoo Finance, MarketWatch e Investing, ordenados por impacto y sesgo.
            Del dato a la acción: filtra macro, resultados o general y salta al gráfico del ticker.
          </p>
          <ul className="mt-5 space-y-2 text-[12px] text-[#9a8a70]">
            <li className="flex items-center gap-2">
              <span className="h-1 w-1 rounded-full bg-bull" />
              Alertas de alto impacto en tiempo casi real
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1 w-1 rounded-full bg-amber-400" />
              Sentimiento Bullish / Bearish / Neutral por titular
            </li>
            <li className="flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 text-[#1a56a0]/60" />
              Mismo escritorio: noticias + TV financiera global
            </li>
          </ul>
        </div>
        <Link
          href="/noticias"
          className="mt-8 inline-flex items-center gap-2 rounded-full border border-bull/35 bg-bull/10 px-4 py-2.5 text-sm font-bold text-bull transition hover:bg-bull/15"
        >
          Abrir Noticias/TV <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </article>

      <div className="relative overflow-hidden">
        {loading ? (
          <div className={`${CARD_CLASS} flex min-h-[220px] items-center justify-center gap-2 text-sm text-[#9a8a70]`}>
            <Loader2 className="h-4 w-4 animate-spin text-[#1a56a0]/70" />
            Cargando titulares…
          </div>
        ) : (
          <HeadlineCarousel items={live ? headlines : FALLBACK_HEADLINES} live={live} />
        )}
        {!loading && error ? (
          <p className="mt-2 px-1 text-center text-[11px] text-zinc-600">
            Conecta FastAPI para ver titulares en vivo — mostrando ejemplos.
          </p>
        ) : null}
      </div>
    </div>
  );
}
