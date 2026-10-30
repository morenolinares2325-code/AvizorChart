import type { ChartPatternPayload } from "@/lib/patternPrimitives";

export type ChartInterval = string;

export interface CandlePayload {
  ticker: string;
  interval: ChartInterval;
  period: string;
  dates: string[];
  values: [number, number, number, number][];
  volumes: number[];
  last: number;
  changePct: number;
  count: number;
}

const SERVER_API_BASE = process.env.AVIZOR_API_URL ?? "http://127.0.0.1:8000";

/** En el navegador usamos same-origin (rewrites de Next → FastAPI). En SSR, URL directa al backend. */
export function resolveApiBase(): string {
  if (typeof window === "undefined") {
    return SERVER_API_BASE;
  }
  return "";
}

export const API_BASE = resolveApiBase();

export const BACKEND_UNAVAILABLE_MSG =
  "No hay conexión con el motor de mercado. Arranca FastAPI en el puerto 8000 (carpeta backend: uvicorn main:app --reload) y pulsa Reintentar.";

export function apiUrl(path: string): string {
  const base = resolveApiBase();
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

const FETCH_RETRY_ATTEMPTS = 3;
const FETCH_RETRY_BASE_MS = 400;

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export function normalizeMarketFetchError(err: unknown): Error {
  if (isAbortError(err)) {
    return err instanceof Error ? err : new Error("AbortError");
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg === "failed to fetch" || msg.includes("networkerror") || msg.includes("load failed")) {
      return new Error(BACKEND_UNAVAILABLE_MSG);
    }
    return err;
  }
  return new Error(BACKEND_UNAVAILABLE_MSG);
}

async function fetchWithRetry(url: string, signal?: AbortSignal): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < FETCH_RETRY_ATTEMPTS; attempt += 1) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    try {
      const res = await fetch(url, { signal, cache: "no-store" });
      return res;
    } catch (err) {
      lastError = err;
      if (isAbortError(err)) {
        throw err;
      }
      if (attempt < FETCH_RETRY_ATTEMPTS - 1) {
        await new Promise((resolve) => {
          setTimeout(resolve, FETCH_RETRY_BASE_MS * (attempt + 1));
        });
      }
    }
  }
  throw normalizeMarketFetchError(lastError);
}

const INTERVAL_PATTERN = /^(\d+)(s|m|h|d|w)$/;

export function parseChartInterval(raw: string): ChartInterval | null {
  const token = raw.trim().toLowerCase();
  if (token === "d") {
    return "1d";
  }
  if (token === "s" || token === "w") {
    return "1w";
  }
  const match = token.match(INTERVAL_PATTERN);
  if (!match) {
    return null;
  }
  const amount = Number(match[1]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 365) {
    return null;
  }
  return `${amount}${match[2]}`;
}

const PERIOD_RANK: Record<string, number> = {
  "1d": 1,
  "5d": 2,
  "1mo": 3,
  "3mo": 4,
  "6mo": 5,
  ytd: 5,
  "1y": 6,
  "2y": 7,
  "5y": 8,
  "10y": 9,
  max: 10,
  "7d": 2,
  "60d": 3,
};

export function clampPeriodForInterval(interval: ChartInterval, period: string): string {
  const parsed = parseChartInterval(interval);
  const unit = parsed ? parsed.slice(-1) : "d";
  const amount = parsed ? Number(parsed.slice(0, -1)) : 1;
  let max = "max";
  if (unit === "s" || (unit === "m" && amount <= 5)) {
    max = "5d";
  } else if (unit === "m") {
    max = "1mo";
  } else if (unit === "h") {
    max = "2y";
  }
  const requested = PERIOD_RANK[period] ?? 3;
  const allowed = PERIOD_RANK[max] ?? 10;
  return requested > allowed ? max : period;
}

export function periodForInterval(interval: ChartInterval): string {
  const parsed = parseChartInterval(interval);
  if (!parsed) {
    return "1mo";
  }
  const amount = Number(parsed.slice(0, -1));
  const unit = parsed.slice(-1);
  if (unit === "s" || (unit === "m" && amount <= 5)) {
    return "1d";
  }
  if (unit === "m") {
    return "5d";
  }
  if (unit === "h" && amount <= 1) {
    return "2y";
  }
  if (unit === "h") {
    return "2y";
  }
  if (unit === "d") {
    return amount === 1 ? "10y" : "max";
  }
  return "max";
}

function asNumber(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatStamp(millis: number, withTime: boolean): string {
  const date = new Date(millis);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  if (!withTime) {
    return date.toISOString().slice(0, 10);
  }
  return date.toISOString().replace("T", " ").slice(0, 16);
}

function fromMatrix(rows: unknown[], interval: ChartInterval): CandlePayload | null {
  const dates: string[] = [];
  const values: [number, number, number, number][] = [];
  const volumes: number[] = [];
  const withTime = !interval.endsWith("d") && !interval.endsWith("w");

  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 5) {
      continue;
    }
    const time = asNumber(row[0]);
    const open = asNumber(row[1]);
    const close = asNumber(row[2]);
    const low = asNumber(row[3]);
    const high = asNumber(row[4]);
    const volume = asNumber(row[5]) ?? 0;
    if (time === null || open === null || close === null || low === null || high === null) {
      continue;
    }
    const millis = time > 10_000_000_000 ? time : time * 1000;
    dates.push(formatStamp(millis, withTime));
    values.push([open, close, low, high]);
    volumes.push(volume);
  }

  if (values.length === 0) {
    return null;
  }
  return toPayload("", interval, "", dates, values, volumes);
}

function fromCandleObjects(rows: unknown[], interval: ChartInterval): CandlePayload | null {
  const dates: string[] = [];
  const values: [number, number, number, number][] = [];
  const volumes: number[] = [];
  const withTime = !interval.endsWith("d") && !interval.endsWith("w");

  for (const row of rows) {
    if (!row || typeof row !== "object") {
      continue;
    }
    const item = row as Record<string, unknown>;
    const time = asNumber(item.time);
    const open = asNumber(item.open);
    const close = asNumber(item.close);
    const low = asNumber(item.low);
    const high = asNumber(item.high);
    const volume = asNumber(item.volume) ?? 0;
    if (time === null || open === null || close === null || low === null || high === null) {
      continue;
    }
    const millis = time > 10_000_000_000 ? time : time * 1000;
    dates.push(formatStamp(millis, withTime));
    values.push([open, close, low, high]);
    volumes.push(volume);
  }

  if (values.length === 0) {
    return null;
  }
  return toPayload("", interval, "", dates, values, volumes);
}

function toPayload(
  ticker: string,
  interval: ChartInterval,
  period: string,
  dates: string[],
  values: [number, number, number, number][],
  volumes: number[],
): CandlePayload {
  const last = values[values.length - 1][1];
  const prev = values.length > 1 ? values[values.length - 2][1] : last;
  const changePct = prev ? ((last - prev) / prev) * 100 : 0;
  return {
    ticker,
    interval,
    period,
    dates,
    values,
    volumes,
    last,
    changePct: Number(changePct.toFixed(4)),
    count: values.length,
  };
}

function parseHistoryPayload(json: unknown, fallbackInterval: ChartInterval): CandlePayload {
  if (!json || typeof json !== "object") {
    throw new Error("La API no devolvió un JSON de velas válido.");
  }
  const body = json as Record<string, unknown>;
  const interval = String(body.interval ?? fallbackInterval);
  const ticker = String(body.ticker ?? "");
  const period = String(body.period ?? "");

  if (Array.isArray(body.dates) && Array.isArray(body.values) && body.values.length > 0) {
    const dates = body.dates.map((item) => String(item));
    const values = (body.values as unknown[])
      .map((row) => {
        if (!Array.isArray(row) || row.length < 4) {
          return null;
        }
        const open = asNumber(row[0]);
        const close = asNumber(row[1]);
        const low = asNumber(row[2]);
        const high = asNumber(row[3]);
        if (open === null || close === null || low === null || high === null) {
          return null;
        }
        return [open, close, low, high] as [number, number, number, number];
      })
      .filter((row): row is [number, number, number, number] => row !== null);
    const volumes = Array.isArray(body.volumes)
      ? body.volumes.map((item) => asNumber(item) ?? 0)
      : values.map(() => 0);
    if (values.length > 0) {
      return toPayload(ticker, interval, period, dates.slice(0, values.length), values, volumes);
    }
  }

  if (Array.isArray(body.candles) && body.candles.length > 0) {
    const parsed = fromCandleObjects(body.candles, interval);
    if (parsed) {
      return { ...parsed, ticker, period, interval };
    }
  }

  if (Array.isArray(body.data) && body.data.length > 0) {
    const parsed = fromMatrix(body.data, interval);
    if (parsed) {
      return { ...parsed, ticker, period, interval };
    }
  }

  throw new Error("La respuesta no contiene velas (candles/data vacíos).");
}

export async function fetchCandles(
  ticker: string,
  interval: ChartInterval,
  signal?: AbortSignal,
  periodOverride?: string,
): Promise<CandlePayload> {
  const apiInterval = interval === "1s" ? "1w" : interval;
  const period = periodOverride
    ? clampPeriodForInterval(apiInterval, periodOverride)
    : periodForInterval(apiInterval);
  const url = `${apiUrl("/api/market/history")}?ticker=${encodeURIComponent(ticker)}&period=${encodeURIComponent(period)}&interval=${encodeURIComponent(apiInterval)}`;

  try {
    const res = await fetchWithRetry(url, signal);
    if (!res.ok) {
      throw new Error(`Error HTTP: ${res.status} - ${res.statusText}`);
    }
    const json: unknown = await res.json();
    return parseHistoryPayload(json, interval);
  } catch (err) {
    if (isAbortError(err)) {
      throw err;
    }
    const normalized = normalizeMarketFetchError(err);
    console.error("Fallo al conectar con el backend de FastAPI:", normalized.message);
    throw normalized;
  }
}

export async function fetchChartPatterns(
  ticker: string,
  interval: ChartInterval,
  signal?: AbortSignal,
  periodOverride?: string,
): Promise<ChartPatternPayload> {
  const apiInterval = interval === "1s" ? "1w" : interval;
  const period = periodOverride
    ? clampPeriodForInterval(apiInterval, periodOverride)
    : periodForInterval(apiInterval);
  const url = `${apiUrl(`/api/patterns/${encodeURIComponent(ticker)}`)}?period=${encodeURIComponent(period)}&interval=${encodeURIComponent(apiInterval)}`;
  let res: Response;
  try {
    res = await fetchWithRetry(url, signal);
  } catch (err) {
    if (isAbortError(err)) {
      throw err;
    }
    throw normalizeMarketFetchError(err);
  }
  if (!res.ok) {
    throw new Error(`Patrones HTTP ${res.status}`);
  }
  const json = (await res.json()) as { data?: ChartPatternPayload };
  const data = json.data;
  if (!data) {
    return { pivots: [], supports: [], resistances: [], patterns: [] };
  }
  return {
    pivots: Array.isArray(data.pivots) ? data.pivots : [],
    supports: Array.isArray(data.supports) ? data.supports : [],
    resistances: Array.isArray(data.resistances) ? data.resistances : [],
    patterns: Array.isArray(data.patterns) ? data.patterns : [],
  };
}
