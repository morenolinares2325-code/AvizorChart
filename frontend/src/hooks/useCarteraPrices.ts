/**
 * useCarteraPrices — hook que obtiene precios reales + Supertrend (1D)
 * para los tickers de la cartera desde /api/market/quotes (backend).
 *
 * Refresca automáticamente cada 60 segundos.
 */
import { useEffect, useRef, useState } from "react";

export type TickerQuote = {
  ticker: string;
  last: number;
  changePct: number;
  supertrend: "bullish" | "bearish";
  score?: number;
  rsi?: number;
  pattern?: string;
  patternReliability?: string;
  timing?: string;
  timingLabel?: string;
  setupRR?: number;
  atrPct?: number;
  error?: string;
};

type QuotesMap = Record<string, TickerQuote>;

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

async function fetchQuotes(tickers: string[]): Promise<QuotesMap> {
  if (!tickers.length) return {};
  const res = await fetch(`${API_URL}/api/market/quotes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tickers }),
  });
  if (!res.ok) throw new Error(`quotes ${res.status}`);
  const data = await res.json();
  const map: QuotesMap = {};
  for (const q of data.quotes ?? []) {
    map[q.ticker] = q;
  }
  return map;
}

export function useCarteraPrices(tickers: string[], intervalMs = 60_000) {
  const [quotes, setQuotes] = useState<QuotesMap>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickersKey = tickers.slice().sort().join(",");

  useEffect(() => {
    if (!tickers.length) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const map = await fetchQuotes(tickers);
        if (!cancelled) {
          setQuotes(map);
          setError(null);
        }
      } catch (e: unknown) {
        if (!cancelled) setError(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    timerRef.current = setInterval(load, intervalMs);
    return () => {
      cancelled = true;
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickersKey, intervalMs]);

  return { quotes, loading, error };
}
