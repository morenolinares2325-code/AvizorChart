import {
  createSeriesMarkers,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts";
import { computeBuiltSeries, type BuiltIndicator } from "@/components/chart/chartIndicatorBuilder";
import { buildBuilderBars, createBuilderChartContext } from "@/lib/builderChartContext";
import { buildChartTimeBySourceIndex } from "@/components/chart/lw/barTimeline";
import { getAvizorChart } from "@/lib/avizorChartBridge";
import { compileBuilderTypeScript } from "@/lib/builderCompile";
import type { OhlcBar } from "@/lib/chartMath";
import type { CandlePayload } from "@/lib/marketApi";
import {
  applyConstantSubstitutions,
  buildScriptRuntimePrelude,
  extractScriptConstants,
  extractScriptParams,
  missingConstants,
} from "@/lib/builderScriptInputs";
import { autocorrectIndicatorSource } from "@/lib/oakScriptBuilderRuntime";

export type EnabledBuilderScript = {
  id: string;
  name: string;
  source: string;
  plots?: BuiltIndicator[];
};

const runtimeSeries = new WeakMap<IChartApi, Map<string, ISeriesApi<SeriesType>[]>>();

function chartRuntimeStore(chart: IChartApi): Map<string, ISeriesApi<SeriesType>[]> {
  let store = runtimeSeries.get(chart);
  if (!store) {
    store = new Map();
    runtimeSeries.set(chart, store);
  }
  return store;
}

export function clearBuilderRuntimeSeries(chart: IChartApi, scriptId: string): void {
  const store = runtimeSeries.get(chart);
  if (!store) {
    return;
  }
  for (const series of store.get(scriptId) ?? []) {
    try {
      chart.removeSeries(series);
    } catch {
      /* gone */
    }
  }
  store.delete(scriptId);
}

function lineDataFromValues(times: number[], values: Array<number | null>): LineData<UTCTimestamp>[] {
  const out: LineData<UTCTimestamp>[] = [];
  const count = Math.min(times.length, values.length);
  for (let i = 0; i < count; i += 1) {
    const value = values[i];
    const time = times[i];
    if (value == null || !Number.isFinite(value) || !Number.isFinite(time)) {
      continue;
    }
    out.push({ time: time as UTCTimestamp, value });
  }
  return out;
}

function applyDslPlots(
  chart: IChartApi,
  scriptId: string,
  plots: BuiltIndicator[],
  data: CandlePayload,
): ISeriesApi<SeriesType>[] {
  const times = buildChartTimeBySourceIndex(data, "candles");
  const ohlc: OhlcBar[] = data.values.map((row) => [row[0], row[1], row[2], row[3]]);
  const volumes = data.volumes;
  const created: ISeriesApi<SeriesType>[] = [];

  for (const plot of plots) {
    const values = computeBuiltSeries(plot, ohlc, volumes);
    const points = lineDataFromValues(times, values);
    if (points.length === 0) {
      continue;
    }
    const pane = plot.pane === "pane" ? 1 : 0;
    if (plot.style === "hist") {
      const series = chart.addSeries(
        HistogramSeries,
        { color: plot.color, priceLineVisible: false, lastValueVisible: false },
        pane,
      );
      series.setData(points.map((p) => ({ time: p.time, value: p.value, color: plot.color })));
      created.push(series);
      continue;
    }
    const series = chart.addSeries(
      LineSeries,
      {
        color: plot.color,
        lineWidth: Math.max(1, Math.min(4, Math.round(plot.width ?? 2))) as 1 | 2 | 3 | 4,
        priceLineVisible: false,
        lastValueVisible: plot.pane === "overlay",
      },
      pane,
    );
    series.setData(points);
    created.push(series);
  }

  chartRuntimeStore(chart).set(scriptId, created);
  return created;
}

function applyFunctionScript(
  chart: IChartApi,
  scriptId: string,
  source: string,
  data: CandlePayload,
): { ok: true } | { ok: false; message: string } {
  clearBuilderRuntimeSeries(chart, scriptId);
  const trimmed = source.trim();
  const params = extractScriptParams(trimmed);
  const constants = extractScriptConstants(trimmed);
  const missing = missingConstants(trimmed, constants);
  if (missing.length > 0) {
    return {
      ok: false,
      message: `Define ${missing.join(", ")} (p. ej. const ${missing[0]} = 21) o usa overlay(ema(close, 21), { title: "EMA", color: "#C8CCF0" }).`,
    };
  }
  let code = autocorrectIndicatorSource(trimmed);
  code = applyConstantSubstitutions(code, constants);
  const prelude = buildScriptRuntimePrelude(trimmed, params);
  if (prelude) {
    code = `${prelude}\n${code}`;
  }
  const bars = buildBuilderBars(data);
  const created: ISeriesApi<SeriesType>[] = [];
  const chartCtx = createBuilderChartContext(chart, (series) => {
    created.push(series);
  });

  try {
    // eslint-disable-next-line no-new-func
    const runner = new Function(
      "chart",
      "data",
      "bars",
      "payload",
      "LineSeries",
      "HistogramSeries",
      "close",
      "open",
      "high",
      "low",
      "volume",
      "createSeriesMarkers",
      code,
    ) as (
      chart: IChartApi,
      barRows: typeof bars,
      barRowsAlias: typeof bars,
      payload: CandlePayload,
      lineSeries: typeof LineSeries,
      histSeries: typeof HistogramSeries,
      close: number[],
      open: number[],
      high: number[],
      low: number[],
      volume: number[],
      csm: typeof createSeriesMarkers,
    ) => void;

    runner(
      chartCtx,
      bars,
      bars,
      data,
      LineSeries,
      HistogramSeries,
      data.values.map((row) => row[1]),
      data.values.map((row) => row[0]),
      data.values.map((row) => row[3]),
      data.values.map((row) => row[2]),
      data.volumes,
      createSeriesMarkers,
    );
    if (created.length > 0) {
      chartRuntimeStore(chart).set(scriptId, created);
    }
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, message };
  }
}

/** Scripts sin overlay()/pane() — el resto va por builtIndicators + syncLwIndicators. */
export function syncEnabledBuilderScripts(
  enabled: EnabledBuilderScript[],
  chartOverride?: IChartApi | null,
  dataOverride?: CandlePayload | null,
): string[] {
  const bridge = getAvizorChart();
  const chart = chartOverride ?? bridge?.chart ?? null;
  const data = dataOverride ?? bridge?.data ?? null;
  if (!chart) {
    return [];
  }

  const enabledIds = new Set(enabled.map((item) => item.id));
  const store = chartRuntimeStore(chart);
  for (const id of Array.from(store.keys())) {
    if (!enabledIds.has(id)) {
      clearBuilderRuntimeSeries(chart, id);
    }
  }

  if (!data) {
    return enabled.map((item) => `${item.name}: sin datos OHLCV`);
  }

  const errors: string[] = [];
  for (const item of enabled) {
    const result = applyBuilderScriptToChart(
      item.id,
      item.source,
      item.name,
      chart,
      data,
      item.plots,
    );
    if (!result.ok) {
      errors.push(`${item.name}: ${result.message}`);
    }
  }
  return errors;
}

export function applyBuilderScriptToChart(
  scriptId: string,
  source: string,
  nameHint = "Indicador",
  chartOverride?: IChartApi | null,
  dataOverride?: CandlePayload | null,
  savedPlots?: BuiltIndicator[],
): { ok: true } | { ok: false; message: string } {
  const bridge = getAvizorChart();
  const chart = chartOverride ?? bridge?.chart ?? null;
  const data = dataOverride ?? bridge?.data ?? null;
  if (!chart || !data) {
    return { ok: false, message: "El gráfico aún no está listo." };
  }

  const trimmed = source.trim();
  const dsl = compileBuilderTypeScript(trimmed, nameHint);
  if (dsl.ok && dsl.plots.length > 0) {
    clearBuilderRuntimeSeries(chart, scriptId);
    applyDslPlots(chart, scriptId, dsl.plots, data);
    return { ok: true };
  }

  const plots = savedPlots?.filter((plot) => plot.enabled !== false) ?? [];
  if (plots.length > 0) {
    clearBuilderRuntimeSeries(chart, scriptId);
    applyDslPlots(chart, scriptId, plots, data);
    return { ok: true };
  }

  const fnResult = applyFunctionScript(chart, scriptId, source, data);
  if (!fnResult.ok && dsl.ok === false && dsl.issues.length > 0) {
    const hint = dsl.issues[0]?.message;
    if (hint) {
      return { ok: false, message: `${fnResult.message} (${hint})` };
    }
  }
  return fnResult;
}
