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

type LwPaneLike = {
  getHeight?: () => number;
  getHTMLElement?: () => HTMLElement | null;
  paneIndex?: () => number;
  priceScale: (id: string) => {
    getVisibleRange: () => { from: number; to: number } | null;
    setVisibleRange: (range: { from: number; to: number }) => void;
    options: () => { autoScale?: boolean };
    setAutoScale: (value: boolean) => void;
  };
};

/** Panel bajo el puntero (pane 0 = velas). */
export function chartPaneAtClient(
  chart: ChartEngine,
  clientX: number,
  clientY: number,
): { paneIndex: number; pane: LwPaneLike } | null {
  const host = chart.getDom();
  const panes = (chart.raw.panes?.() ?? []) as LwPaneLike[];
  if (panes.length === 0) {
    return null;
  }
  const hostRect = host.getBoundingClientRect();
  if (
    clientX < hostRect.left ||
    clientX > hostRect.right ||
    clientY < hostRect.top ||
    clientY > hostRect.bottom
  ) {
    return null;
  }
  const ranked = panes
    .map((pane, index) => {
      const el = pane.getHTMLElement?.() ?? null;
      const rect = el?.getBoundingClientRect();
      return {
        pane,
        paneIndex: pane.paneIndex?.() ?? index,
        top: rect?.top ?? hostRect.top,
        bottom: rect?.bottom ?? hostRect.bottom,
      };
    });
  for (const item of ranked) {
    if (clientY >= item.top - 0.5 && clientY <= item.bottom + 0.5) {
      return { paneIndex: item.paneIndex, pane: item.pane };
    }
  }
  return { paneIndex: 0, pane: ranked[0]?.pane ?? panes[0] };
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
  try {
    chart.raw.priceScale("right").setAutoScale(true);
  } catch {
    /* scale missing */
  }
  return null;
}

export function beginChartPan(
  chart: ChartEngine | null,
  clientX: number,
  clientY: number,
  handlers: ScaleHandlers = {},
): { move: (clientX: number, clientY: number, shift?: boolean) => void; end: () => void } | null {
  if (!chart) {
    return null;
  }
  const originX = clientX;
  const originY = clientY;
  const paneHit = chartPaneAtClient(chart, clientX, clientY);
  const verticalPanEnabled = paneHit == null || paneHit.paneIndex === 0;
  const timeScale = chart.raw.timeScale();
  const startScroll = timeScale.scrollPosition();
  const priceScale = verticalPanEnabled
    ? chart.raw.priceScale("right")
    : (paneHit?.pane.priceScale("right") as ReturnType<ChartEngine["raw"]["priceScale"]>);
  let startRange: { from: number; to: number } | null = null;
  let paneHeight = 1;
  try {
    if (verticalPanEnabled) {
      startRange = priceScale.getVisibleRange();
      if (startRange && priceScale.options().autoScale) {
        priceScale.setAutoScale(false);
        startRange = priceScale.getVisibleRange();
      }
    }
    const panes = chart.raw.panes?.() ?? [];
    const mainPane = paneHit?.pane ?? panes[0];
    paneHeight = Math.max(
      1,
      mainPane && typeof mainPane.getHeight === "function"
        ? mainPane.getHeight()
        : chart.getDom().clientHeight,
    );
  } catch {
    startRange = null;
  }
  return {
    move(nextX, nextY) {
      const spacing = timeScale.options().barSpacing;
      const barSpacing =
        typeof spacing === "number" && Number.isFinite(spacing) && spacing > 0
          ? spacing
          : DEFAULT_BAR_SPACING;
      timeScale.scrollToPosition(startScroll - (nextX - originX) / barSpacing, false);
      if (verticalPanEnabled && startRange) {
        const span = startRange.to - startRange.from;
        const shift = ((nextY - originY) / paneHeight) * span;
        try {
          priceScale.setVisibleRange({
            from: startRange.from + shift,
            to: startRange.to + shift,
          });
        } catch {
          /* ignore */
        }
      }
      handlers.onView?.();
    },
    end() {
      /* session closed */
    },
  };
}

export function padChartRightView(chart: ChartEngine, enabled: boolean): void {
  chart.raw.timeScale().applyOptions({ rightOffset: enabled ? 18 : 4 });
}

export function isPriceScalePointer(chart: ChartEngine, clientX: number, clientY?: number): boolean {
  const rect = chart.getDom().getBoundingClientRect();
  const x = clientX - rect.left;
  let scaleWidth = 58;
  try {
    scaleWidth = Math.max(52, chart.raw.priceScale("right").width() + 4);
  } catch {
    /* fallback width */
  }
  if (x < rect.width - scaleWidth) {
    return false;
  }
  if (clientY == null) {
    return true;
  }
  return chartPaneAtClient(chart, clientX, clientY) != null;
}

/** Arrastrar en la columna de precios: estira / comprime el eje Y (zoom vertical). */
export function beginPriceScaleStretch(
  chart: ChartEngine | null,
  clientX: number,
  clientY: number,
  handlers: ScaleHandlers = {},
): { move: (clientX: number, clientY: number) => void; end: () => void } | null {
  if (!chart) {
    return null;
  }
  try {
    const hit = chartPaneAtClient(chart, clientX, clientY);
    const priceScale =
      hit && hit.paneIndex > 0
        ? (hit.pane.priceScale("right") as ReturnType<ChartEngine["raw"]["priceScale"]>)
        : chart.raw.priceScale("right");
    let startRange = priceScale.getVisibleRange();
    if (!startRange) {
      return null;
    }
    if (priceScale.options().autoScale) {
      priceScale.setAutoScale(false);
      startRange = priceScale.getVisibleRange();
    }
    if (!startRange) {
      return null;
    }
    const originY = clientY;
    const startFrom = startRange.from;
    const startTo = startRange.to;
    const startSpan = startTo - startFrom;
  return {
    move(_nextX, nextY) {
      const gain = (originY - nextY) * 0.0055;
      const factor = Math.max(0.06, Math.min(10, 1 + gain));
      const mid = (startFrom + startTo) / 2;
      const half = startSpan / factor / 2;
      priceScale.setVisibleRange({ from: mid - half, to: mid + half });
      handlers.onView?.();
    },
    end() {
      /* session closed */
    },
  };
  } catch {
    return null;
  }
}

function applyPriceWheelZoom(
  chart: ChartEngine,
  delta: number,
  handlers: ScaleHandlers = {},
): void {
  try {
    const priceScale = chart.raw.priceScale("right");
    let range = priceScale.getVisibleRange();
    if (!range) {
      return;
    }
    if (priceScale.options().autoScale) {
      priceScale.setAutoScale(false);
      range = priceScale.getVisibleRange();
    }
    if (!range) {
      return;
    }
    const span = range.to - range.from;
    const mid = (range.from + range.to) / 2;
    const zoomIn = delta < 0;
    const factor = zoomIn ? 0.88 : 1.12;
    const half = (span * factor) / 2;
    priceScale.setVisibleRange({ from: mid - half, to: mid + half });
    handlers.onView?.();
  } catch {
    /* ignore */
  }
}

export function beginPlotPan(
  chart: ChartEngine | null,
  clientX: number,
  clientY: number,
  handlers: ScaleHandlers = {},
): { move: (clientX: number, clientY: number, shift?: boolean) => void; end: () => void } | null {
  return beginChartPan(chart, clientX, clientY, handlers);
}

/** Rueda sobre el overlay: zoom tiempo (velas) o precio con Shift. */
export function handleChartWheel(
  chart: ChartEngine,
  event: WheelEvent,
  handlers: ScaleHandlers = {},
  options?: { onPriceColumn?: boolean },
): void {
  const delta =
    event.deltaMode === WheelEvent.DOM_DELTA_LINE
      ? event.deltaY * 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
        ? event.deltaY * 120
        : event.deltaY;

  const onPriceColumn =
    options?.onPriceColumn ?? isPriceScalePointer(chart, event.clientX, event.clientY);

  if (event.shiftKey || onPriceColumn) {
    applyPriceWheelZoom(chart, delta, handlers);
    return;
  }

  const timeScale = chart.raw.timeScale();
  const opts = timeScale.options();
  const cur = typeof opts.barSpacing === "number" ? opts.barSpacing : DEFAULT_BAR_SPACING;
  const min = typeof opts.minBarSpacing === "number" ? opts.minBarSpacing : MIN_BAR_SPACING;
  const step = Math.max(0.2, cur * 0.14);
  const next = delta < 0 ? Math.min(96, cur + step) : Math.max(min, cur - step);
  timeScale.applyOptions({ barSpacing: next });
  handlers.onView?.();
}
