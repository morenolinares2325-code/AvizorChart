import { ANY } from "@/lib/screenerFilterOptions";
import type { UniverseAsset } from "@/lib/mockScreenerData";
import type { QuickMoveWindow, QuickSmaFilter, ScreenerFilters } from "@/lib/screenerEngine";

/** Estimación mock de |movimiento| en ventana (hasta tener OHLCV por API). */
export function estimateMoveAbsPct(asset: UniverseAsset, window: QuickMoveWindow): number {
  const day = Math.abs(asset.changePct);
  const adr = asset.adrPct;
  switch (window) {
    case "1d":
      return day;
    case "3d":
      return day * 1.6 + adr * 0.35;
    case "5d":
      return day * 2.1 + adr * 0.55;
    case "1w":
      return day * 2.8 + adr * 0.9;
    case "1m":
      return day * 4.5 + adr * 1.6;
    default:
      return day;
  }
}

export function matchesQuickSidebarFilters(asset: UniverseAsset, filters: ScreenerFilters): boolean {
  if (filters.uiQuickVolume !== ANY) {
    const floors: Record<string, number> = {
      "500k": 500_000,
      "1m": 1_000_000,
      "5m": 5_000_000,
      "10m": 10_000_000,
    };
    const floor = floors[filters.uiQuickVolume] ?? 0;
    if (asset.volume < floor) return false;
  }

  if (isQuickMoveFilterActive(filters)) {
    const min = parseOptionalPct(filters.uiQuickMoveMinPct)!;
    if (estimateMoveAbsPct(asset, filters.uiQuickMoveWindow) < min) return false;
  }

  if (filters.uiQuickSma !== "any") {
    if (!matchesQuickSma(asset, filters.uiQuickSma)) return false;
  }

  return true;
}

export function parseQuickMoveMinPct(raw: string): number | null {
  return parseOptionalPct(raw);
}

export function isQuickMoveFilterActive(filters: ScreenerFilters): boolean {
  return (
    filters.uiQuickMoveWindow !== "any" &&
    parseOptionalPct(filters.uiQuickMoveMinPct) !== null
  );
}

/** Ventana y mínimo van acoplados: o las dos activas o ninguna. */
export function syncQuickMoveFields(
  prev: ScreenerFilters,
  change: { window?: QuickMoveWindow; minPct?: string },
): Pick<ScreenerFilters, "uiQuickMoveWindow" | "uiQuickMoveMinPct"> {
  let window = change.window ?? prev.uiQuickMoveWindow;
  let minPct = change.minPct ?? prev.uiQuickMoveMinPct;

  if (change.window !== undefined) {
    window = change.window;
    if (window === "any") {
      minPct = "";
    } else if (parseOptionalPct(minPct) === null) {
      minPct = "1";
    }
  }

  if (change.minPct !== undefined) {
    minPct = change.minPct;
    if (parseOptionalPct(minPct) === null) {
      window = "any";
    } else if (window === "any") {
      window = "1d";
    }
  }

  return { uiQuickMoveWindow: window, uiQuickMoveMinPct: minPct };
}

function parseOptionalPct(raw: string): number | null {
  if (raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function matchesQuickSma(asset: UniverseAsset, sma: QuickSmaFilter): boolean {
  switch (sma) {
    case "price-above-sma20":
      return asset.ema19Near || asset.maProximityPct < 1.2;
    case "price-below-sma20":
      return !asset.ema19Near && asset.maProximityPct >= 1.2;
    case "price-above-sma50":
      return asset.emaCross === "50/200" || asset.ema19Near;
    case "price-below-sma50":
      return asset.emaCross === "none" && !asset.ema19Near && asset.changePct < 0;
    case "price-above-sma200":
      return asset.regime === "risk-on" || asset.changePct > 0.2;
    case "price-below-sma200":
      return asset.regime === "risk-off" || asset.changePct < -0.2;
    case "sma50-above-sma200":
      return asset.emaCross === "50/200" && asset.changePct >= 0;
    case "sma50-below-sma200":
      return asset.emaCross === "50/200" && asset.changePct < 0;
    default:
      return true;
  }
}

