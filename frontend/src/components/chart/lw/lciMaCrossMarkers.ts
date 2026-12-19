import type { IndicatorRegistryEntry } from "lightweight-charts-indicators";
import type { Bar } from "oakscriptjs";

const MA_CROSS_IDS = new Set(["ma-cross"]);

export const MA_CROSS_BUY_COLOR = "#0ecb81";
export const MA_CROSS_SELL_COLOR = "#f6465d";

export interface LciMarkerLike {
  time: number;
  position: string;
  shape: string;
  color: string;
  text?: string;
  size?: number;
  price?: number;
}

export interface LciCalcResultLike {
  plots?: Record<string, Array<{ time?: number; value?: number }>>;
  markers?: LciMarkerLike[];
}

export function isMaCrossIndicator(entry: IndicatorRegistryEntry): boolean {
  return MA_CROSS_IDS.has(entry.id);
}

/** Sustituye cruces azules por círculos verde (compra) / rojo (venta) en el precio. */
export function withMaCrossCircleMarkers(
  entry: IndicatorRegistryEntry,
  result: LciCalcResultLike,
  bars: Bar[],
): LciCalcResultLike {
  if (!isMaCrossIndicator(entry)) {
    return result;
  }
  const short = result.plots?.plot0;
  const long = result.plots?.plot1;
  const cross = result.plots?.plot2;
  if (!short?.length || !long?.length || !cross?.length) {
    return result;
  }

  const markers: LciMarkerLike[] = [...(result.markers ?? [])];
  const count = Math.min(bars.length, short.length, long.length, cross.length);

  for (let i = 1; i < count; i += 1) {
    const hit = cross[i]?.value;
    if (hit == null || !Number.isFinite(hit)) {
      continue;
    }
    const s = short[i]?.value;
    const l = long[i]?.value;
    if (s == null || l == null || !Number.isFinite(s) || !Number.isFinite(l)) {
      continue;
    }
    const bullish = s > l;
    markers.push({
      time: bars[i].time,
      position: bullish ? "belowBar" : "aboveBar",
      shape: "circle",
      color: bullish ? MA_CROSS_BUY_COLOR : MA_CROSS_SELL_COLOR,
      text: "",
      size: 1.35,
    });
  }

  return {
    ...result,
    markers,
    plots: {
      ...result.plots,
      plot2: cross.map((point) => ({
        ...point,
        value: Number.NaN,
      })),
    },
  };
}
