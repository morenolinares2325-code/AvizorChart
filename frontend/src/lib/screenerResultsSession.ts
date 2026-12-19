import type { FilterVariant, UniverseAsset } from "@/lib/mockScreenerData";
import type { ScreenerScanTimeframe } from "@/lib/screenerEngine";
import { pushNavTrail } from "@/lib/navTrail";

export const SCREENER_RESULTS_SESSION_KEY = "avizor.screener.results.v1";
export const SCREENER_RETURN_KEY = "avizor.screener.return.v1";

export interface ScreenerReturnContext {
  href: string;
  label: string;
  savedAt: number;
}

export function screenerResultsListPath(variant: FilterVariant = "equity"): string {
  const tab = variant === "multi" ? "multi" : "stocks";
  return `/screener?tab=${tab}&restore=1`;
}

/** Guarda la URL actual (p. ej. screener con pestaña y query) como destino de retorno. */
export function captureAppReturnHref(href?: string): void {
  if (typeof window === "undefined") {
    return;
  }
  const target =
    href ??
    `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (!target || target.startsWith("/grafico")) {
    return;
  }
  const ctx: ScreenerReturnContext = {
    href: target,
    label: "Volver a la pantalla anterior",
    savedAt: Date.now(),
  };
  try {
    window.sessionStorage.setItem(SCREENER_RETURN_KEY, JSON.stringify(ctx));
  } catch {
    /* ignore */
  }
  pushNavTrail(target);
}

/** Refresca el «camino de vuelta» antes de abrir gráfico, mesa o cartera. */
export function rememberScreenerResultsList(): void {
  captureAppReturnHref();
}

/** Navegar al Mega Gráfico conservando la pantalla de origen para el botón ←. */
export function pushChartFromHere(router: { push: (href: string) => void }, ticker: string): void {
  captureAppReturnHref();
  router.push(chartUrlForTicker(ticker));
}

export function loadScreenerReturnContext(): ScreenerReturnContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(SCREENER_RETURN_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as ScreenerReturnContext;
    if (!parsed?.href) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isOnScreenerResultsList(pathname: string, tab: string | null, restore: string | null): boolean {
  return pathname === "/screener" && restore === "1" && (tab === "stocks" || tab === "multi");
}

export interface ScreenerResultsSession {
  variant: FilterVariant;
  timeframe: ScreenerScanTimeframe;
  scannedAt: number;
  reviewedCount: number;
  elegidasCount: number;
  elegidas: UniverseAsset[];
  selectedTickers: string[];
  leadTicker: string | null;
  message: string | null;
}

function syncScreenerReturnFromResults(payload: ScreenerResultsSession): void {
  if (typeof window === "undefined" || payload.elegidas.length === 0) {
    return;
  }
  const ctx: ScreenerReturnContext = {
    href: screenerResultsListPath(payload.variant),
    label: "Volver al listado del ojeador",
    savedAt: Date.now(),
  };
  try {
    window.sessionStorage.setItem(SCREENER_RETURN_KEY, JSON.stringify(ctx));
  } catch {
    /* ignore */
  }
}

export function saveScreenerResultsSession(payload: ScreenerResultsSession): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SCREENER_RESULTS_SESSION_KEY, JSON.stringify(payload));
    syncScreenerReturnFromResults(payload);
  } catch {
    /* quota / private mode */
  }
}

export function hydrateScreenerScanFromSession(variant: FilterVariant): {
  backendRanked: UniverseAsset[];
  hasScanned: boolean;
  selected: string[];
  scanSummary: {
    hasScanned: boolean;
    reviewedCount: number;
    elegidasCount: number;
    leadTicker: string | null;
    narrativeSeed: number;
  };
} | null {
  const session = loadScreenerResultsSession();
  if (!session || session.variant !== variant || session.elegidas.length === 0) {
    return null;
  }
  return {
    backendRanked: session.elegidas,
    hasScanned: true,
    selected: session.selectedTickers,
    scanSummary: {
      hasScanned: true,
      reviewedCount: session.reviewedCount,
      elegidasCount: session.elegidasCount,
      leadTicker: session.leadTicker,
      narrativeSeed: session.scannedAt,
    },
  };
}

export function loadScreenerResultsSession(): ScreenerResultsSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SCREENER_RESULTS_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScreenerResultsSession;
    if (!parsed?.elegidas || !Array.isArray(parsed.elegidas)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function normalizeChartTicker(raw: string | null | undefined): string {
  const cleaned = String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!cleaned || cleaned === "UNDEFINED" || cleaned === "NULL") {
    return "NVDA";
  }
  return cleaned;
}

export function chartUrlForTicker(ticker: string): string {
  return `/grafico?symbol=${encodeURIComponent(normalizeChartTicker(ticker))}&from=ojeador`;
}

/** Búsqueda directa en el screener con convocatoria automática de la Mesa. */
export function screenerMesaPathForTicker(ticker: string): string {
  const sym = normalizeChartTicker(ticker);
  return `/screener?tab=direct&ticker=${encodeURIComponent(sym)}&run=1&from=ojeador`;
}

export function carteraFromOjeadorPath(): string {
  return "/cartera?from=ojeador";
}

export function mesaChartPathForTicker(ticker: string): string {
  const sym = normalizeChartTicker(ticker);
  return `/grafico?symbol=${encodeURIComponent(sym)}&dock=chat&from=mesa`;
}

export function writeMesaContext(ticker: string, recommendation?: string): void {
  const sym = normalizeChartTicker(ticker);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      "avizor.mesa.context",
      JSON.stringify({ ticker: sym, recommendation, at: Date.now() }),
    );
  } catch {
    /* ignore */
  }
}

/** @deprecated prefer mesaChartPathForTicker + writeMesaContext on click */
export function mesaChartUrlForTicker(ticker: string, recommendation?: string): string {
  writeMesaContext(ticker, recommendation);
  return mesaChartPathForTicker(ticker);
}
