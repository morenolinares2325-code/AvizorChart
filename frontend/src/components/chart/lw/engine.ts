import type { IChartApi, ISeriesApi, SeriesType, Time } from "lightweight-charts";
import type { UTCTimestamp } from "lightweight-charts";

export interface LwBar {
  time: UTCTimestamp;
  /** Index in the source OHLC array (`CandlePayload.values`). */
  sourceIndex: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  color?: string;
  wickColor?: string;
  borderColor?: string;
}

export interface ChartEngine {
  kind: "lightweight";
  raw: IChartApi;
  getDom: () => HTMLElement;
  convertFromPixel: (px: number, py: number) => { cat: number; price: number } | null;
  convertToPixel: (cat: number, price: number) => { x: number; y: number } | null;
  /** Map OHLC source row → series logical index (0…n-1 on the chart). */
  sourceToLogical: (sourceIndex: number) => number | null;
  /** X via `timeScale().logicalToCoordinate`, Y via main series price scale. */
  convertLogicalToPixel: (logical: number, price: number) => { x: number; y: number } | null;
  /** Resolves source index to logical, then projects (no wall-clock time on X). */
  convertSourceToPixel: (sourceIndex: number, price: number) => { x: number; y: number } | null;
  seriesBarCount: () => number;
  resize: () => void;
}

/** Bar indexes currently on screen (+ small padding) for viewport-aware overlays. */
export interface VisibleBarWindow {
  start: number;
  end: number;
  count: number;
}

export function visibleLogicalBarWindow(chart: ChartEngine | null, barCount: number): VisibleBarWindow {
  const full: VisibleBarWindow = { start: 0, end: Math.max(0, barCount - 1), count: barCount };
  if (!chart || barCount < 1) {
    return full;
  }
  try {
    const range = chart.raw.timeScale().getVisibleLogicalRange();
    if (!range) {
      return full;
    }
    const from = Math.max(0, Math.floor(range.from));
    const to = Math.min(barCount - 1, Math.ceil(range.to));
    const visible = Math.max(1, to - from + 1);
    const pad = Math.max(3, Math.round(visible * 0.1));
    return {
      start: Math.max(0, from - pad),
      end: Math.min(barCount - 1, to + pad),
      count: visible,
    };
  } catch {
    return full;
  }
}

function timeValue(time: Time | null | undefined): number | null {
  if (time == null) {
    return null;
  }
  if (typeof time === "number") {
    return time;
  }
  if (typeof time === "string") {
    const parsed = Date.parse(time);
    return Number.isFinite(parsed) ? parsed / 1000 : null;
  }
  if (typeof time === "object" && "timestamp" in time) {
    return Number((time as { timestamp: number }).timestamp);
  }
  return null;
}

function logicalIndexForSource(bars: LwBar[], sourceIndex: number): number | null {
  const rounded = Math.round(sourceIndex);
  const exact = bars.findIndex((bar) => bar.sourceIndex === rounded);
  if (exact >= 0) {
    return exact;
  }
  let best = -1;
  let dist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < bars.length; i += 1) {
    const delta = Math.abs(bars[i].sourceIndex - rounded);
    if (delta < dist) {
      dist = delta;
      best = i;
    }
  }
  return best >= 0 ? best : null;
}

function nearestIndex(bars: LwBar[], time: number): number {
  let best = 0;
  let dist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < bars.length; i += 1) {
    const delta = Math.abs(Number(bars[i].time) - time);
    if (delta < dist) {
      dist = delta;
      best = i;
    }
  }
  return best;
}

export function wrapLwChart(
  chart: IChartApi,
  host: HTMLElement,
  getBars: () => LwBar[],
  getSeries: () => ISeriesApi<SeriesType> | null,
): ChartEngine {
  return {
    kind: "lightweight",
    raw: chart,
    getDom: () => host,
    convertFromPixel(px, py) {
      try {
        const time = chart.timeScale().coordinateToTime(px);
        const series = getSeries();
        const price = series ? Number(series.coordinateToPrice(py)) : NaN;
        const stamp = timeValue(time);
        const bars = getBars();
        if (!Number.isFinite(price) || stamp == null || bars.length === 0) {
          return null;
        }
        const logical = nearestIndex(bars, stamp);
        const bar = bars[logical];
        return { cat: bar?.sourceIndex ?? logical, price };
      } catch {
        return null;
      }
    },
    convertToPixel(cat, price) {
      try {
        const bars = getBars();
        const series = getSeries();
        if (!series || bars.length === 0) {
          return null;
        }
        const logical = logicalIndexForSource(bars, Math.round(cat));
        if (logical == null) {
          return null;
        }
        const x = chart.timeScale().logicalToCoordinate(logical);
        const y = series.priceToCoordinate(price);
        if (x == null || y == null) {
          return null;
        }
        return { x, y };
      } catch {
        return null;
      }
    },
    sourceToLogical(sourceIndex) {
      return logicalIndexForSource(getBars(), sourceIndex);
    },
    convertLogicalToPixel(logical, price) {
      try {
        const series = getSeries();
        if (!series || !Number.isFinite(logical) || !Number.isFinite(price)) {
          return null;
        }
        const x = chart.timeScale().logicalToCoordinate(logical);
        const y = series.priceToCoordinate(price);
        if (x == null || y == null) {
          return null;
        }
        return { x, y };
      } catch {
        return null;
      }
    },
    convertSourceToPixel(sourceIndex, price) {
      const logical = logicalIndexForSource(getBars(), sourceIndex);
      if (logical == null) {
        return null;
      }
      try {
        const series = getSeries();
        if (!series || !Number.isFinite(price)) {
          return null;
        }
        const x = chart.timeScale().logicalToCoordinate(logical);
        const y = series.priceToCoordinate(price);
        if (x == null || y == null) {
          return null;
        }
        return { x, y };
      } catch {
        return null;
      }
    },
    seriesBarCount() {
      return getBars().length;
    },
    resize() {
      /* autoSize already handles the canvas; do not fitContent or candles collapse to hairlines */
    },
  };
}
