/** Geometry in bar-index + price space (Pine-style), never screen pixels or UTC. */

export type ChartVectorLayerId = "diagonal-sr" | "patterns" | "indicators";

export interface ChartVectorLayerToggles {
  diagonalSr: boolean;
  patterns: boolean;
  indicators: boolean;
}

export const DEFAULT_VECTOR_LAYERS: ChartVectorLayerToggles = {
  diagonalSr: true,
  patterns: true,
  indicators: true,
};

export interface VectorPoint {
  price: number;
  /** OHLC source row (maps to chart logical index at project time). */
  barIndex?: number;
  /** lightweight-charts logical index (bar_index on screen). */
  logicalIndex?: number;
}

export interface VectorTrendline {
  type: "trendline";
  id: string;
  layer: ChartVectorLayerId;
  color: string;
  width?: number;
  dash?: string;
  label?: string;
}

/** Pine line segment: (x1,y1)→(x2,y2), ray extended to `extendToBarIndex`. */
export type VectorTrendlineResolved = VectorTrendline & {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  extendToBarIndex: number;
};

export interface VectorPolyline {
  type: "polyline";
  id: string;
  layer: ChartVectorLayerId;
  points: VectorPoint[];
  color: string;
  width?: number;
  dash?: string;
  fill?: string;
  opacity?: number;
}

export interface VectorRect {
  type: "rect";
  id: string;
  layer: ChartVectorLayerId;
  barIndex0: number;
  barIndex1: number;
  price0: number;
  price1: number;
  fill: string;
  stroke?: string;
  opacity?: number;
}

export type ChartVectorPrimitive = VectorTrendlineResolved | VectorPolyline | VectorRect;

export interface ViewportLogicalWindow {
  fromLogical: number;
  toLogical: number;
}
