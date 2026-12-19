import { priceBarsForType, type ChartPriceType } from "@/components/chart/chartPriceTypes";
import { timestampForDate } from "@/components/chart/lw/time";
import type { CandlePayload } from "@/lib/marketApi";

/** UTC seconds per source OHLC index — must match `toBars()` / lightweight-charts series times. */
export function buildChartTimeBySourceIndex(
  data: CandlePayload,
  chartType: ChartPriceType = "candles",
): number[] {
  const sourced = priceBarsForType(
    chartType === "heikin" || chartType === "renko" ? chartType : "candles",
    data.values,
  );
  const times = new Array<number>(data.dates.length).fill(Number.NaN);
  let last = 0;
  for (let i = 0; i < data.dates.length; i += 1) {
    const bar = sourced[i];
    if (!bar) {
      continue;
    }
    const [open, close, low, high] = bar;
    if (![open, close, low, high].every((value) => Number.isFinite(value))) {
      continue;
    }
    let time = Math.floor(timestampForDate(data.dates[i] ?? "") / 1000);
    if (!Number.isFinite(time) || time <= 0) {
      time = last > 0 ? last + 1 : 1;
    }
    if (time <= last) {
      time = last + 1;
    }
    last = time;
    times[i] = time;
  }
  return times;
}
