import type { SeriesMarker, Time } from "lightweight-charts";
import type { LwBar } from "@/components/chart/lw/engine";
import { supertrendSeries, type OhlcBar } from "@/lib/chartMath";

/** Parámetros fijos del indicador Avizor (no editables en UI). */
export const SUPERTREND_BUY_SELL_ID = "supertrend-buy-sell";
export const SUPERTREND_BUY_SELL_PERIOD = 14;
export const SUPERTREND_BUY_SELL_MULT = 1.4;

export const SUPERTREND_BUY_COLOR = "#0ecb81";
export const SUPERTREND_SELL_COLOR = "#f6465d";

export function supertrendBuySellMarkers(bars: LwBar[]): SeriesMarker<Time>[] {
  if (bars.length < 2) {
    return [];
  }
  const ohlc: OhlcBar[] = bars.map((bar) => [bar.open, bar.close, bar.low, bar.high]);
  const { trend } = supertrendSeries(ohlc, SUPERTREND_BUY_SELL_PERIOD, SUPERTREND_BUY_SELL_MULT);
  const markers: SeriesMarker<Time>[] = [];

  for (let i = 1; i < bars.length; i += 1) {
    const prev = trend[i - 1];
    const cur = trend[i];
    if (prev == null || cur == null || prev === cur) {
      continue;
    }
    if (cur === 1) {
      markers.push({
        time: bars[i].time,
        position: "belowBar",
        shape: "arrowUp",
        color: SUPERTREND_BUY_COLOR,
        text: "BUY",
      });
    } else {
      markers.push({
        time: bars[i].time,
        position: "aboveBar",
        shape: "arrowDown",
        color: SUPERTREND_SELL_COLOR,
        text: "SELL",
      });
    }
  }
  return markers;
}
