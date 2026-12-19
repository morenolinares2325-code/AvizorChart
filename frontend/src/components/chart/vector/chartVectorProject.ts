import type { ChartEngine } from "@/components/chart/lw/engine";
import { interpolatePineLine, pineSegmentFromTrendline } from "@/components/chart/vector/chartVectorBridge";
import type {
  ChartVectorPrimitive,
  VectorPoint,
  VectorPolyline,
  VectorRect,
  ViewportLogicalWindow,
} from "@/components/chart/vector/chartVectorTypes";
import type { VectorTrendlineResolved } from "@/components/chart/vector/chartVectorTypes";

const MAX_POLYLINE_POINTS = 320;

export function vectorDebugEnabled(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.localStorage.getItem("avizor:vector-debug") === "1";
}

/** X = logicalToCoordinate(bar_index); Y = price scale. No timestamps. */
export function projectVectorPoint(
  chart: ChartEngine | null,
  point: VectorPoint | null | undefined,
): { x: number; y: number } | null {
  if (!chart || !point || !Number.isFinite(point.price)) {
    return null;
  }
  let logical = point.logicalIndex;
  if (logical == null && typeof point.barIndex === "number") {
    logical = chart.sourceToLogical(point.barIndex) ?? undefined;
  }
  if (logical == null) {
    return null;
  }
  const hit = chart.convertLogicalToPixel(logical, point.price);
  if (hit && vectorDebugEnabled()) {
    console.debug("[vector] bar_index→px", {
      barIndex: point.barIndex,
      logical,
      price: point.price,
      ...hit,
    });
  }
  return hit;
}

function sampleTrendline(
  line: VectorTrendlineResolved,
  view: ViewportLogicalWindow | null,
  chart: ChartEngine,
): VectorPoint[] {
  const seg = pineSegmentFromTrendline(line);
  if (!seg) {
    return [];
  }
  const { x1, y1, x2, y2, extendToBarIndex } = seg;
  if (x2 === x1) {
    const px = projectVectorPoint(chart, { barIndex: x1, price: y1 });
    return px ? [{ barIndex: x1, price: y1 }] : [];
  }

  const iLo = Math.min(x1, extendToBarIndex);
  const iHi = Math.max(x2, extendToBarIndex);
  let from = iLo;
  let to = iHi;
  if (view) {
    for (let i = iLo; i <= iHi; i += 1) {
      const logical = chart.sourceToLogical(i);
      if (logical != null && logical >= view.fromLogical) {
        from = i;
        break;
      }
    }
    for (let i = iHi; i >= iLo; i -= 1) {
      const logical = chart.sourceToLogical(i);
      if (logical != null && logical <= view.toLogical) {
        to = i;
        break;
      }
    }
  }
  if (to <= from) {
    return [
      { barIndex: x1, price: y1 },
      { barIndex: extendToBarIndex, price: interpolatePineLine(y1, y2, x1, x2, extendToBarIndex) },
    ];
  }

  const span = to - from + 1;
  const stride = Math.max(1, Math.ceil(span / MAX_POLYLINE_POINTS));
  const out: VectorPoint[] = [];
  for (let barIndex = from; barIndex <= to; barIndex += stride) {
    const price = interpolatePineLine(y1, y2, x1, x2, barIndex);
    out.push({ barIndex, price });
  }
  const last = out[out.length - 1];
  if (!last || last.barIndex !== extendToBarIndex) {
    out.push({
      barIndex: extendToBarIndex,
      price: interpolatePineLine(y1, y2, x1, x2, extendToBarIndex),
    });
  }
  if (out.length >= 2) {
    return out;
  }
  return [
    { barIndex: x1, price: y1 },
    { barIndex: extendToBarIndex, price: interpolatePineLine(y1, y2, x1, x2, extendToBarIndex) },
  ];
}

function lineToPath(chart: ChartEngine, samples: VectorPoint[]): string | null {
  let d = "";
  let started = false;
  for (const point of samples) {
    if (!point) {
      continue;
    }
    const px = projectVectorPoint(chart, point);
    if (!px) {
      continue;
    }
    d += started ? ` L ${px.x.toFixed(1)} ${px.y.toFixed(1)}` : `M ${px.x.toFixed(1)} ${px.y.toFixed(1)}`;
    started = true;
  }
  return started ? d : null;
}

function debugAnchor(chart: ChartEngine, logical: number, price: number, color: string): string {
  const px = projectVectorPoint(chart, { logicalIndex: logical, price });
  if (!px) {
    return "";
  }
  return `<circle cx="${px.x.toFixed(1)}" cy="${px.y.toFixed(1)}" r="4" fill="${color}" stroke="#fff" stroke-width="1" opacity="0.95" />`;
}

export function renderVectorLayer(
  chart: ChartEngine | null,
  primitives: ChartVectorPrimitive[],
  view: ViewportLogicalWindow | null,
  _scheme: "dark" | "light",
): string {
  if (!chart || primitives.length === 0) {
    return "";
  }
  const debug = vectorDebugEnabled();
  let html = "";
  for (const item of primitives) {
    if (!item || typeof item.type !== "string") {
      continue;
    }
    try {
      if (item.type === "trendline") {
      const line = item;
      const samples = sampleTrendline(line, view, chart);
      const path = lineToPath(chart, samples);
      if (!path) {
        continue;
      }
      html += `<path d="${path}" fill="none" stroke="${line.color}" stroke-width="${line.width ?? 2}" stroke-dasharray="${line.dash ?? "7 5"}" opacity="0.92" />`;
      if (debug) {
        const lx1 = chart.sourceToLogical(line.x1);
        const lx2 = chart.sourceToLogical(line.x2);
        if (lx1 != null) {
          html += debugAnchor(chart, lx1, line.y1, "#00E5FF");
        }
        if (lx2 != null) {
          html += debugAnchor(chart, lx2, line.y2, "#FFD700");
        }
      }
      if (line.label) {
        const end = samples.length > 0 ? samples[samples.length - 1] : null;
        const px = end ? projectVectorPoint(chart, end) : null;
        if (px) {
          html += `<text x="${px.x.toFixed(1)}" y="${(px.y - 6).toFixed(1)}" fill="${line.color}" font-size="9" font-family="ui-monospace, monospace">${line.label}</text>`;
        }
      }
        continue;
      }
      if (item.type === "polyline") {
        html += polylineHtml(chart, item, debug);
        continue;
      }
      if (item.type === "rect") {
        html += rectHtml(chart, item);
      }
    } catch (error) {
      if (typeof console !== "undefined") {
        console.warn("[vector] primitive omitido", item?.id, error);
      }
    }
  }
  return html;
}

function polylineHtml(chart: ChartEngine, item: VectorPolyline, debug: boolean): string {
  const path = lineToPath(chart, item.points ?? []);
  if (!path) {
    return "";
  }
  let html = `<path d="${path}" fill="none" stroke="${item.color}" stroke-width="${item.width ?? 1.5}" stroke-dasharray="${item.dash ?? ""}" opacity="${item.opacity ?? 0.9}" />`;
  if (debug && item.points[0]) {
    const px = projectVectorPoint(chart, item.points[0]);
    if (px) {
      html += `<circle cx="${px.x.toFixed(1)}" cy="${px.y.toFixed(1)}" r="4" fill="#C8CCF0" stroke="#fff" stroke-width="1" />`;
    }
  }
  return html;
}

function rectHtml(chart: ChartEngine, item: VectorRect): string {
  const p0 = projectVectorPoint(chart, { barIndex: item.barIndex0, price: item.price0 });
  const p1 = projectVectorPoint(chart, { barIndex: item.barIndex1, price: item.price1 });
  if (!p0 || !p1) {
    return "";
  }
  const x = Math.min(p0.x, p1.x);
  const y = Math.min(p0.y, p1.y);
  const w = Math.abs(p1.x - p0.x);
  const h = Math.abs(p1.y - p0.y);
  return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${item.fill}" opacity="${item.opacity ?? 0.14}" stroke="${item.stroke ?? item.fill}" stroke-width="0.8" />`;
}
