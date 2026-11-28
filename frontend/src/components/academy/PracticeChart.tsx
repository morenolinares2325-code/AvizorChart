"use client";

import { CandlestickSeries, ColorType, createChart, type IChartApi, type ISeriesApi } from "lightweight-charts";
import { useEffect, useRef } from "react";
import { priceFormatFromBars } from "@/components/chart/lw/scale";
import { timestampForDate } from "@/components/chart/lw/time";
import type { CandlePayload } from "@/lib/marketApi";

const BULL = "#22c55e";
const BEAR = "#ef4444";

export function PracticeChart({
  data,
  entry,
  side,
}: {
  data: CandlePayload;
  entry: number | null;
  side: "long" | "short" | "flat";
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    const chart = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#a1a1aa",
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: "#38384a" },
        horzLines: { color: "#38384a" },
      },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: BULL,
      downColor: BEAR,
      borderVisible: false,
      wickUpColor: BULL,
      wickDownColor: BEAR,
    });
    chartRef.current = chart;
    seriesRef.current = series;
    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) {
      return;
    }
    let last = 0;
    const bars = data.values.flatMap((bar, index) => {
      const [open, close, low, high] = bar;
      if (![open, close, low, high].every((value) => Number.isFinite(value))) {
        return [];
      }
      let time = Math.floor(timestampForDate(data.dates[index] ?? "") / 1000);
      if (!Number.isFinite(time) || time <= 0) {
        time = last > 0 ? last + 1 : 1;
      }
      if (time <= last) {
        time = last + 1;
      }
      last = time;
      return [
        {
          time: time as never,
          open,
          high: Math.max(high, open, close),
          low: Math.min(low, open, close),
          close,
        },
      ];
    });
    series.setData(bars);
    const priceFormat = priceFormatFromBars(bars);
    series.applyOptions({ priceFormat });
    chart.applyOptions({
      localization: {
        priceFormatter: (price: number) => (Number.isFinite(price) ? price.toFixed(priceFormat.precision) : ""),
      },
    });
    if (entry && side !== "flat") {
      series.createPriceLine({
        price: entry,
        color: side === "long" ? BULL : BEAR,
        lineWidth: 2,
        title: side === "long" ? "Entrada LONG" : "Entrada SHORT",
      });
    }
    chart.timeScale().fitContent();
  }, [data, entry, side]);

  return <div ref={hostRef} className="h-full w-full" />;
}
