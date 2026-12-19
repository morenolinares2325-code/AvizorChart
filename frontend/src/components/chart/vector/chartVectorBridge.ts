import { sanitizePatternOverlays, type PatternNode, type PatternOverlay } from "@/components/chart/chartAutoPatterns";
import type { AutoSRDiagonal } from "@/lib/chartMath";
import type {
  ChartVectorLayerToggles,
  ChartVectorPrimitive,
  VectorPoint,
  VectorPolyline,
  VectorRect,
  VectorTrendlineResolved,
  ViewportLogicalWindow,
} from "@/components/chart/vector/chartVectorTypes";
import type { ChartEngine } from "@/components/chart/lw/engine";

function clampIndex(index: number, n: number): number {
  return Math.max(0, Math.min(n - 1, index));
}

/** TradingView / Pine: y = y1 + (y2 - y1) * (x - x1) / (x2 - x1) on bar_index steps. */
export function interpolatePineLine(
  y1: number,
  y2: number,
  x1: number,
  x2: number,
  x: number,
): number {
  const dx = x2 - x1;
  if (dx === 0) {
    return y1;
  }
  return y1 + ((y2 - y1) * (x - x1)) / dx;
}

export type PineSegment = Pick<VectorTrendlineResolved, "x1" | "y1" | "x2" | "y2" | "extendToBarIndex">;

/** Current x1/x2 model or legacy anchor/pivot trendlines. */
export function pineSegmentFromTrendline(line: VectorTrendlineResolved | null | undefined): PineSegment | null {
  if (!line) {
    return null;
  }
  if (
    Number.isFinite(line.x1) &&
    Number.isFinite(line.y1) &&
    Number.isFinite(line.x2) &&
    Number.isFinite(line.y2) &&
    Number.isFinite(line.extendToBarIndex)
  ) {
    return {
      x1: line.x1,
      y1: line.y1,
      x2: line.x2,
      y2: line.y2,
      extendToBarIndex: line.extendToBarIndex,
    };
  }
  const legacy = line as VectorTrendlineResolved & {
    anchor?: VectorPoint | null;
    pivot?: VectorPoint | null;
    extendBarIndex?: number;
  };
  const anchor = legacy.anchor;
  const pivot = legacy.pivot;
  if (!anchor || !pivot) {
    return null;
  }
  const ax = anchor?.barIndex;
  const bx = pivot?.barIndex;
  if (typeof ax !== "number" || typeof bx !== "number") {
    return null;
  }
  if (!Number.isFinite(anchor.price) || !Number.isFinite(pivot.price)) {
    return null;
  }
  return {
    x1: ax,
    y1: anchor.price,
    x2: bx,
    y2: pivot.price,
    extendToBarIndex:
      typeof legacy.extendBarIndex === "number"
        ? legacy.extendBarIndex
        : typeof legacy.extendToBarIndex === "number"
          ? legacy.extendToBarIndex
          : bx,
  };
}

function isVectorPrimitive(item: ChartVectorPrimitive | null | undefined): item is ChartVectorPrimitive {
  return item != null && typeof item.type === "string";
}

function isPatternOverlay(hit: unknown): hit is PatternOverlay {
  if (!hit || typeof hit !== "object") {
    return false;
  }
  const row = hit as PatternOverlay;
  return typeof row.id === "string" && typeof row.color === "string" && Array.isArray(row.line);
}

function appendPrimitives(target: ChartVectorPrimitive[], batch: ChartVectorPrimitive[]): void {
  for (let i = 0; i < batch.length; i += 1) {
    const item = batch[i];
    if (isVectorPrimitive(item)) {
      target.push(item);
    }
  }
}

function pointInLogicalView(
  chart: ChartEngine,
  point: VectorPoint | null | undefined,
  view: ViewportLogicalWindow,
): boolean {
  if (!point) {
    return false;
  }
  if (typeof point.barIndex === "number") {
    const logical = chart.sourceToLogical(point.barIndex);
    return logical != null && logical >= view.fromLogical && logical <= view.toLogical;
  }
  const logical = point.logicalIndex;
  return logical != null && logical >= view.fromLogical && logical <= view.toLogical;
}

export function resolveTrendline(diag: AutoSRDiagonal, sourceBarCount: number, idx: number): VectorTrendlineResolved {
  const origin = diag.a.i <= diag.b.i ? diag.a : diag.b;
  const pivot = diag.a.i <= diag.b.i ? diag.b : diag.a;
  const extendIndex = clampIndex(diag.extendTo, sourceBarCount);
  const color = diag.kind === "resistance" ? "#f6465d" : "#0ecb81";
  return {
    type: "trendline",
    id: `diag-${diag.kind}-${idx}-${origin.i}`,
    layer: "diagonal-sr",
    x1: origin.i,
    y1: origin.price,
    x2: pivot.i,
    y2: pivot.price,
    extendToBarIndex: extendIndex,
    color,
    width: 2,
    dash: "7 5",
    label: diag.kind === "resistance" ? "R" : "S",
  };
}

export function diagonalsToTrendlines(diagonals: AutoSRDiagonal[], sourceBarCount: number): VectorTrendlineResolved[] {
  return diagonals
    .filter(
      (diag): diag is AutoSRDiagonal =>
        Boolean(
          diag?.a &&
            diag.b &&
            Number.isFinite(diag.a.i) &&
            Number.isFinite(diag.a.price) &&
            Number.isFinite(diag.b.i) &&
            Number.isFinite(diag.b.price),
        ),
    )
    .map((diag, idx) => resolveTrendline(diag, sourceBarCount, idx));
}

function rectFromPatternArea(
  hitId: string,
  color: string,
  area: { start: number; end: number; y0: number; y1: number },
): VectorRect | null {
  if (
    !Number.isFinite(area.start) ||
    !Number.isFinite(area.end) ||
    !Number.isFinite(area.y0) ||
    !Number.isFinite(area.y1)
  ) {
    return null;
  }
  return {
    type: "rect",
    id: `${hitId}-area-${area.start}`,
    layer: "patterns",
    barIndex0: area.start,
    barIndex1: area.end,
    price0: area.y0,
    price1: area.y1,
    fill: color,
    opacity: 0.12,
  };
}

function polylineFromNodes(
  id: string,
  color: string,
  nodes: PatternNode[] | null | undefined,
  sourceBarCount: number,
): VectorPolyline | null {
  const points: VectorPoint[] = [];
  for (const node of nodes ?? []) {
    if (!node || typeof node.i !== "number" || !Number.isFinite(node.price)) {
      continue;
    }
    if (node.i < 0 || node.i >= sourceBarCount) {
      continue;
    }
    points.push({ barIndex: node.i, price: node.price });
  }
  if (points.length < 2) {
    return null;
  }
  points.sort((a, b) => (a.barIndex ?? 0) - (b.barIndex ?? 0));
  return {
    type: "polyline",
    id,
    layer: "patterns",
    points,
    color,
    width: 1.8,
    dash: "",
    opacity: 0.94,
  };
}

function appendPatternOverlay(out: ChartVectorPrimitive[], hit: PatternOverlay, sourceBarCount: number): void {
  const main = polylineFromSeries(hit.id, hit.color, hit.line ?? [], sourceBarCount, "patterns");
  if (main) {
    out.push(main);
  }
  const nodeLine = polylineFromNodes(`${hit.id}-nodes`, hit.color, hit.nodes, sourceBarCount);
  if (nodeLine) {
    out.push(nodeLine);
  }
  const extras = hit.extraLines ?? [];
  for (let li = 0; li < extras.length; li += 1) {
    const series = extras[li];
    if (!Array.isArray(series)) {
      continue;
    }
    const extra = polylineFromSeries(`${hit.id}-x${li}`, hit.color, series, sourceBarCount, "patterns");
    if (extra) {
      out.push(extra);
    }
  }
  for (const area of hit.areas ?? []) {
    if (!area) {
      continue;
    }
    const rect = rectFromPatternArea(hit.id, hit.color, area);
    if (rect) {
      out.push(rect);
    }
  }
}

export function patternsToVectors(
  patterns: PatternOverlay[] | null | undefined,
  sourceBarCount: number,
): ChartVectorPrimitive[] {
  const n = Math.max(0, Math.floor(sourceBarCount));
  if (n < 1 || !patterns?.length) {
    return [];
  }
  const out: ChartVectorPrimitive[] = [];
  const cleaned = sanitizePatternOverlays(
    patterns.filter((hit): hit is PatternOverlay => isPatternOverlay(hit)),
    n,
  );
  for (const hit of cleaned) {
    try {
      appendPatternOverlay(out, hit, n);
    } catch (error) {
      if (typeof console !== "undefined") {
        console.warn("[vector] pattern overlay omitido", hit.id, error);
      }
    }
  }
  return out;
}

function polylineFromSeries(
  id: string,
  color: string,
  series: (number | null)[] | null | undefined,
  sourceBarCount: number,
  layer: "patterns",
): VectorPolyline | null {
  if (!Array.isArray(series) || series.length === 0 || sourceBarCount < 1) {
    return null;
  }
  const points: VectorPoint[] = [];
  for (let i = 0; i < Math.min(series.length, sourceBarCount); i += 1) {
    const value = series[i];
    if (value == null || !Number.isFinite(value)) {
      continue;
    }
    points.push({ barIndex: i, price: value });
  }
  if (points.length < 2) {
    return null;
  }
  return {
    type: "polyline",
    id,
    layer,
    points,
    color,
    width: 1.6,
    dash: "4 3",
    opacity: 0.92,
  };
}

/** Drop layers whose toggles are off (even if raw geometry was passed in). */
export function applyVectorLayerToggles(
  scene: ChartVectorPrimitive[],
  toggles: ChartVectorLayerToggles,
): ChartVectorPrimitive[] {
  return scene.filter((item) => {
    if (!isVectorPrimitive(item)) {
      return false;
    }
    switch (item.layer) {
      case "diagonal-sr":
        return toggles.diagonalSr;
      case "patterns":
        return toggles.patterns;
      case "indicators":
        return toggles.indicators;
      default:
        return false;
    }
  });
}

export function buildVectorScene(
  toggles: ChartVectorLayerToggles,
  diagonals: AutoSRDiagonal[],
  patterns: PatternOverlay[],
  sourceBarCount: number,
): ChartVectorPrimitive[] {
  const scene: ChartVectorPrimitive[] = [];
  if (toggles.diagonalSr && (diagonals?.length ?? 0) > 0) {
    appendPrimitives(scene, diagonalsToTrendlines(diagonals, sourceBarCount));
  }
  if (toggles.patterns && (patterns?.length ?? 0) > 0) {
    appendPrimitives(scene, patternsToVectors(patterns, sourceBarCount));
  }
  return applyVectorLayerToggles(scene.filter(isVectorPrimitive), toggles);
}

export function visibleLogicalWindow(chart: ChartEngine | null): ViewportLogicalWindow | null {
  if (!chart) {
    return null;
  }
  try {
    const range = chart.raw.timeScale().getVisibleLogicalRange();
    if (!range) {
      return null;
    }
    const span = Math.max(1, range.to - range.from);
    const pad = Math.max(0.5, span * 0.08);
    return {
      fromLogical: range.from - pad,
      toLogical: range.to + pad,
    };
  } catch {
    return null;
  }
}

function logicalSpanForSourceRange(
  chart: ChartEngine,
  fromSource: number,
  toSource: number,
): { lo: number; hi: number } | null {
  const a = chart.sourceToLogical(fromSource);
  const b = chart.sourceToLogical(toSource);
  if (a == null && b == null) {
    return null;
  }
  const vals = [a, b].filter((v): v is number => v != null);
  if (vals.length === 0) {
    return null;
  }
  return { lo: Math.min(...vals), hi: Math.max(...vals) };
}

function intersectsLogical(
  itemLo: number,
  itemHi: number,
  view: ViewportLogicalWindow,
): boolean {
  return itemHi >= view.fromLogical && itemLo <= view.toLogical;
}

export function cullVectors(
  primitives: ChartVectorPrimitive[],
  view: ViewportLogicalWindow | null,
  chart: ChartEngine | null,
): ChartVectorPrimitive[] {
  const safe = primitives.filter(isVectorPrimitive);
  if (!view || !chart) {
    return safe;
  }
  return safe
    .filter((item) => {
      if (item.type === "trendline") {
        const seg = pineSegmentFromTrendline(item);
        if (!seg) {
          return false;
        }
        const iMin = Math.min(seg.x1, seg.x2, seg.extendToBarIndex);
        const iMax = Math.max(seg.x1, seg.x2, seg.extendToBarIndex);
        const span = logicalSpanForSourceRange(chart, iMin, iMax);
        return span ? intersectsLogical(span.lo, span.hi, view) : true;
      }
      if (item.type === "polyline") {
        return (item.points ?? []).some((p) => pointInLogicalView(chart, p, view));
      }
      if (item.type === "rect") {
        const span = logicalSpanForSourceRange(chart, item.barIndex0, item.barIndex1);
        return span ? intersectsLogical(span.lo, span.hi, view) : true;
      }
      return true;
    })
    .map((item) => {
      if (item.type !== "polyline") {
        return item;
      }
      const clipped = (item.points ?? []).filter((p) => pointInLogicalView(chart, p, view));
      return clipped.length >= 2 ? { ...item, points: clipped } : item;
    });
}
