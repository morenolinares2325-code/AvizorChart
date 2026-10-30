import type { ChartEngine } from "@/components/chart/lw/engine";

export const CHART_CENTER_EVENT = "avizor-chart-center";
export const CHART_RIGHT_PAD_EVENT = "avizor-chart-right-pad";
export const CHART_RIGHT_PAD_BARS = 22;
export const DEFAULT_BAR_SPACING = 10;
export const MIN_BAR_SPACING = 0.5;
export const DEFAULT_RIGHT_OFFSET = 6;

export const DEFAULT_TIME_SCALE = {
  barSpacing: DEFAULT_BAR_SPACING,
  minBarSpacing: MIN_BAR_SPACING,
  rightOffset: DEFAULT_RIGHT_OFFSET,
} as const;

export interface PriceFormatSpec {
  type: "price";
  precision: number;
  minMove: number;
}

/** Precision/minMove from the actual OHLC so FX (~1.15) is not quantized to 0.01. */
export function priceFormatFromBars(
  bars: Array<{ open: number; high: number; low: number; close: number }>,
): PriceFormatSpec {
  const sample = bars.length > 160 ? bars.slice(-160) : bars;
  let maxAbs = 0;
  let minPositive = Number.POSITIVE_INFINITY;
  for (const bar of sample) {
    maxAbs = Math.max(maxAbs, Math.abs(bar.open), Math.abs(bar.high), Math.abs(bar.low), Math.abs(bar.close));
    const span = Math.abs(bar.high - bar.low);
    const body = Math.abs(bar.close - bar.open);
    const step = Math.min(span > 0 ? span : Infinity, body > 0 ? body : Infinity);
    if (Number.isFinite(step) && step > 0 && step < minPositive) {
      minPositive = step;
    }
  }
  if (!Number.isFinite(maxAbs) || maxAbs <= 0) {
    return { type: "price", precision: 2, minMove: 0.01 };
  }
  let precision = 2;
  if (Number.isFinite(minPositive) && minPositive > 0) {
    precision = Math.max(precision, Math.ceil(-Math.log10(minPositive / 8)));
  }
  if (maxAbs < 2) {
    precision = Math.max(precision, 5);
  } else if (maxAbs < 50) {
    precision = Math.max(precision, 3);
  }
  precision = Math.min(8, Math.max(2, precision));
  const minMove = Number((10 ** -precision).toFixed(precision));
  return { type: "price", precision, minMove };
}

export function requestChartCenter(): void {
  window.dispatchEvent(new Event(CHART_CENTER_EVENT));
}

export function requestChartRightPad(): void {
  window.dispatchEvent(new Event(CHART_RIGHT_PAD_EVENT));
}

interface ScaleHandlers {
  onYLock?: (extent: { min: number; max: number } | null) => void;
  onView?: () => void;
}

export function applyNormalCandleScale(timeScale: {
  applyOptions: (options: { barSpacing: number; minBarSpacing: number; rightOffset: number }) => void;
  scrollToRealTime: () => void;
}): void {
  timeScale.applyOptions({ ...DEFAULT_TIME_SCALE });
  timeScale.scrollToRealTime();
}

export function centerChartView(chart: ChartEngine): { min: number; max: number } | null {
  applyNormalCandleScale(chart.raw.timeScale());
  return null;
}

export function padChartRightView(chart: ChartEngine, enabled: boolean): void {
  chart.raw.timeScale().applyOptions({ rightOffset: enabled ? 18 : 4 });
}

export function beginPlotPan(
  chart: ChartEngine | null,
  clientX: number,
  _clientY: number,
  handlers: ScaleHandlers = {},
): { move: (clientX: number, clientY: number, shift?: boolean) => void; end: () => void } | null {
  if (!chart) {
    return null;
  }
  const originX = clientX;
  const start = chart.raw.timeScale().scrollPosition();
  return {
    move(nextX) {
      const bars = (nextX - originX) / 8;
      chart.raw.timeScale().scrollToPosition(start + bars, false);
      handlers.onView?.();
    },
    end() {
      /* session closed */
    },
  };
}
