import {
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts";
import { buildChartTimeBySourceIndex } from "@/components/chart/lw/barTimeline";
import type { CandlePayload } from "@/lib/marketApi";

export type BuilderBar = {
  time: UTCTimestamp;
  open: number;
  close: number;
  low: number;
  high: number;
};

export function buildBuilderBars(payload: CandlePayload): BuilderBar[] {
  const times = buildChartTimeBySourceIndex(payload, "candles");
  return payload.dates.map((_, index) => ({
    time: times[index] as UTCTimestamp,
    open: payload.values[index]?.[0] ?? 0,
    close: payload.values[index]?.[1] ?? 0,
    low: payload.values[index]?.[2] ?? 0,
    high: payload.values[index]?.[3] ?? 0,
  }));
}

function resolveSeriesType(seriesType: unknown): typeof LineSeries | typeof HistogramSeries | unknown {
  if (seriesType === LineSeries || seriesType === HistogramSeries) {
    return seriesType;
  }
  if (typeof seriesType === "string") {
    const key = seriesType.toLowerCase();
    if (key === "line" || key === "lineseries") {
      return LineSeries;
    }
    if (key === "histogram" || key === "hist" || key === "histogramseries") {
      return HistogramSeries;
    }
  }
  return seriesType;
}

/** Contexto `chart` + `data` (barras OHLC) que esperan los scripts del Builder. */
export function createBuilderChartContext(
  chart: IChartApi,
  onSeriesCreated: (series: ISeriesApi<SeriesType>) => void,
): IChartApi {
  return new Proxy(chart, {
    get(target, prop, receiver) {
      if (prop === "addSeries") {
        return (seriesType: unknown, options?: object, pane?: number) => {
          const resolved = resolveSeriesType(seriesType);
          const series = target.addSeries(resolved as never, options as never, pane);
          onSeriesCreated(series);
          return series;
        };
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  }) as IChartApi;
}
