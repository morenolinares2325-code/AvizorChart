import type { IChartApi } from "lightweight-charts";
import type { CandlePayload } from "@/lib/marketApi";

export interface AvizorChartGlobal {
  chart: IChartApi | null;
  data: CandlePayload | null;
}

export function getAvizorChart(): AvizorChartGlobal | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.avizorChart ?? null;
}

export function publishAvizorChart(partial: Partial<AvizorChartGlobal>): void {
  if (typeof window === "undefined") {
    return;
  }
  const prev = window.avizorChart ?? { chart: null, data: null };
  window.avizorChart = {
    chart: partial.chart !== undefined ? partial.chart : prev.chart,
    data: partial.data !== undefined ? partial.data : prev.data,
  };
}

export function clearAvizorChart(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.avizorChart = { chart: null, data: null };
}
