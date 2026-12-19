import {
  HistogramSeries,
  LineSeries,
  LineStyle,
  LineType,
  type HistogramData,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type LineData,
  type LineWidth,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts";
import { computeBuiltSeries, type BuiltIndicator } from "@/components/chart/chartIndicatorBuilder";
import { evalPineRecipe } from "@/lib/pineEngine";
import type { ChartVisualTheme } from "@/components/chart/chartVisualTheme";
import type { LwBar } from "@/components/chart/lw/engine";
import { isAvizorNativeIndicator } from "@/components/chart/avizorNativeCatalog";
import type { IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";
import type { IndicatorId } from "@/components/chart/chartTypes";
import { plotsForSelection, type CatalogPlot } from "@/components/chart/lw/indicatorEngine";
import { lciEntry } from "@/components/chart/lciMaster";
import { inferOscillatorGuides } from "@/components/chart/lw/indicatorEngine";
import { clampVolumeSensitivity } from "@/lib/chartVolumeSensitivity";
import { makePaneAllocator, type PaneAllocator } from "@/components/chart/lw/lciPaneAdapter";
import type { OhlcBar } from "@/lib/chartMath";
import { PINE_THEME, runOakSourceOnBars, splitOakRuns, type OakScriptJob } from "@/services/pineEngineService";

export interface OscPaneLegendItem {
  key: string;
  label: string;
  color: string;
  last: number | null;
}

export interface OscPaneView {
  pane: number;
  title: string;
  items: OscPaneLegendItem[];
}

interface OverlaySpec {
  key: string;
  kind: "line" | "dots" | "hist";
  pane: number;
  color: string;
  color2?: string;
  width: number;
  lastValue?: boolean;
  steps?: boolean;
  line?: "solid" | "dashed" | "dotted";
  data: Array<LineData<UTCTimestamp> | HistogramData<UTCTimestamp>>;
  scaleId?: string;
  label?: string;
  groupTitle?: string;
  guides?: number[];
  osc?: boolean;
  /** Histograma de volumen en la franja inferior del panel de velas (estilo TradingView). */
  volumeOverlay?: boolean;
}

/** Franja inferior estilo TradingView (velas arriba, volumen abajo). */
export const VOLUME_OVERLAY_MAIN_BOTTOM = 0.24;
export const VOLUME_OVERLAY_SCALE_TOP = 0.74;
export const VOLUME_OVERLAY_SCALE_BOTTOM = 0.01;

function volumeHistogramPriceFormat(
  data: OverlaySpec["data"],
): { type: "custom"; formatter: (value: number) => string; minMove: number } {
  const nums = data.map((row) => row.value).filter((value): value is number => Number.isFinite(value));
  const peak = nums.length ? Math.max(...nums) : 0;
  const useCompact = peak >= 1_000_000;
  const formatter = (value: number) => {
    const abs = Math.abs(value);
    if (useCompact && abs >= 1_000_000) {
      return `${(value / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
    }
    if (abs >= 1_000) {
      return `${(value / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}K`;
    }
    return String(Math.round(value));
  };
  return { type: "custom", formatter, minMove: 1 };
}

function volumeHistAutoscale(data: OverlaySpec["data"], sensitivity = 1) {
  // Igual que TradingView: la escala del volumen se recalcula sobre el rango
  // VISIBLE (no sobre todo el histórico), así los días normales no se ven
  // aplastados por unos pocos picos lejanos fuera de pantalla.
  const nums = data.map((row) => row.value).filter((value): value is number => Number.isFinite(value));
  const fallbackMax = nums.length ? Math.max(...nums) : 1;
  const gain = clampVolumeSensitivity(sensitivity);
  return (original: () => { priceRange: { minValue: number; maxValue: number } } | null) => {
    const base = original();
    const visibleMax = base && Number.isFinite(base.priceRange.maxValue) && base.priceRange.maxValue > 0
      ? base.priceRange.maxValue
      : fallbackMax;
    const headroom = Math.max(visibleMax * 0.05, 1);
    return {
      priceRange: { minValue: 0, maxValue: (visibleMax + headroom) / gain },
    };
  };
}

function evalPineBuilt(item: BuiltIndicator, ohlc: OhlcBar[], volumes: number[]): Array<number | null> {
  if (!item.pine) {
    return computeBuiltSeries(item, ohlc, volumes);
  }
  const raw = evalPineRecipe(item.pine, { ohlc, volumes });
  if (item.method === "signal_buy" || item.method === "signal_sell") {
    return raw.map((value, i) => {
      if (value == null || value === 0) {
        return null;
      }
      return item.method === "signal_buy" ? ohlc[i][2] : ohlc[i][3];
    });
  }
  return raw;
}

function lwLineStyle(line: "solid" | "dashed" | "dotted" | undefined): LineStyle {
  if (line === "dashed") return LineStyle.Dashed;
  if (line === "dotted") return LineStyle.Dotted;
  return LineStyle.Solid;
}

const paneByChart = new WeakMap<IChartApi, Map<string, number>>();
const guideByChart = new WeakMap<IChartApi, Map<string, IPriceLine[]>>();

function lastOf(data: OverlaySpec["data"]): number | null {
  for (let index = data.length - 1; index >= 0; index -= 1) {
    const value = data[index]?.value;
    if (value != null && Number.isFinite(value)) {
      return value;
    }
  }
  return null;
}

function uniqueLevels(values: number[]): number[] {
  const out: number[] = [];
  for (const value of values) {
    if (!Number.isFinite(value)) {
      continue;
    }
    if (!out.some((item) => Math.abs(item - value) < 1e-9)) {
      out.push(value);
    }
  }
  return out;
}

/** One lightweight-charts pane per indicator id. Re-adding the same overlay=false script updates data, it does not stack panes. */

function pinGuidesToFirstSeries(specs: OverlaySpec[]): void {
  const first = new Map<number, OverlaySpec>();
  const pooled = new Map<number, number[]>();
  for (const spec of specs) {
    if (spec.pane <= 0) {
      spec.guides = undefined;
      continue;
    }
    pooled.set(spec.pane, uniqueLevels([...(pooled.get(spec.pane) ?? []), ...(spec.guides ?? [])]));
    spec.guides = undefined;
    if (!first.has(spec.pane)) {
      first.set(spec.pane, spec);
    }
  }
  for (const [pane, spec] of Array.from(first.entries())) {
    spec.guides = pooled.get(pane);
  }
}

function oscPriceFormat(data: OverlaySpec["data"]): { type: "price"; precision: number; minMove: number } {
  const nums = data.map((row) => row.value).filter((value): value is number => Number.isFinite(value));
  if (nums.length === 0) {
    return { type: "price", precision: 2, minMove: 0.01 };
  }
  let min = nums[0];
  let max = nums[0];
  for (const value of nums) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const span = Math.max(Math.abs(max - min), Math.abs(max), 1e-8);
  const precision = span >= 20 ? 2 : span >= 2 ? 3 : span >= 0.2 ? 4 : 5;
  const minMove = Number((10 ** -precision).toFixed(precision));
  return { type: "price", precision, minMove };
}

function oscAutoscale(guides: number[]) {
  const lo = Math.min(...guides);
  const hi = Math.max(...guides);
  const locked =
    (lo === 30 && hi === 70) || (lo === 20 && hi === 40)
      ? { minValue: 0, maxValue: 100 }
      : lo === -80 && hi === -20
        ? { minValue: -100, maxValue: 0 }
        : lo === -100 && hi === 100
          ? { minValue: -150, maxValue: 150 }
          : null;
  return (original: () => { priceRange: { minValue: number; maxValue: number } } | null) => {
    const base = original();
    if (locked) {
      return { priceRange: locked };
    }
    if (!base) {
      return guides.length > 0 ? { priceRange: { minValue: lo, maxValue: hi } } : base;
    }
    let minValue = base.priceRange.minValue;
    let maxValue = base.priceRange.maxValue;
    for (const guide of guides) {
      minValue = Math.min(minValue, guide);
      maxValue = Math.max(maxValue, guide);
    }
    if (minValue === maxValue) {
      return base;
    }
    const pad = (maxValue - minValue) * 0.06;
    return { priceRange: { minValue: minValue - pad, maxValue: maxValue + pad } };
  };
}

function viewsFromSpecs(specs: OverlaySpec[]): OscPaneView[] {
  const map = new Map<number, OscPaneView>();
  for (const spec of specs) {
    if (spec.pane <= 0 || spec.kind === "dots") {
      continue;
    }
    let view = map.get(spec.pane);
    if (!view) {
      view = { pane: spec.pane, title: spec.groupTitle ?? spec.label ?? spec.key, items: [] };
      map.set(spec.pane, view);
    }
    const label = spec.label ?? spec.key;
    const existing = view.items.find((item) => item.label === label && item.color === spec.color);
    if (existing) {
      const next = lastOf(spec.data);
      if (next != null) {
        existing.last = next;
        existing.key = spec.key;
      }
      continue;
    }
    view.items.push({
      key: spec.key,
      label,
      color: spec.color,
      last: lastOf(spec.data),
    });
  }
  return Array.from(map.values());
}

export interface LayoutChartPanesOptions {
  volumeOverlay?: boolean;
}

/** Último número de paneles por gráfico; solo se reinician proporciones al cambiar el recuento. */
const paneCountByChart = new WeakMap<IChartApi, number>();

export function layoutChartPanes(
  chart: IChartApi,
  look: ChartVisualTheme,
  options?: LayoutChartPanesOptions,
): void {
  const panes = chart.panes?.() ?? [];
  if (panes.length === 0) {
    return;
  }
  const volumeOverlay = Boolean(options?.volumeOverlay);
  const prevPaneCount = paneCountByChart.get(chart);
  const paneCountChanged = prevPaneCount !== panes.length;
  const extra = panes.length - 1;
  panes[0]?.setStretchFactor?.(extra === 0 ? 1 : Math.max(3.6, extra * 2.2));
  for (let index = 1; index < panes.length; index += 1) {
    const pane = panes[index];
    pane?.setStretchFactor?.(1);
  }
  if (paneCountChanged || prevPaneCount === undefined) {
    paneCountByChart.set(chart, panes.length);
  }
  if (!paneCountChanged && prevPaneCount !== undefined) {
    return;
  }
  for (let index = 1; index < panes.length; index += 1) {
    const pane = panes[index];
    pane?.setPreserveEmptyPane?.(false);
    try {
      const oscScale = pane?.priceScale("right");
      const oscAuto = oscScale?.options().autoScale ?? true;
      pane?.priceScale("right").applyOptions({
        autoScale: oscAuto,
        borderVisible: true,
        borderColor: look.grid,
        visible: true,
        entireTextOnly: false,
        ticksVisible: false,
        minimumWidth: 52,
        scaleMargins: { top: 0.1, bottom: 0.12 },
      });
    } catch {
      /* pane without a right scale */
    }
  }
  try {
    const mainScale = chart.priceScale("right");
    const mainAuto = mainScale.options().autoScale ?? true;
    mainScale.applyOptions({
      autoScale: mainAuto,
      borderVisible: true,
      borderColor: look.grid,
      visible: true,
      scaleMargins: volumeOverlay
        ? { top: 0.06, bottom: VOLUME_OVERLAY_MAIN_BOTTOM }
        : { top: 0.08, bottom: 0.08 },
    });
  } catch {
    /* main scale */
  }
  try {
    chart.priceScale("volume").applyOptions({
      autoScale: true,
      scaleMargins: volumeOverlay
        ? { top: VOLUME_OVERLAY_SCALE_TOP, bottom: VOLUME_OVERLAY_SCALE_BOTTOM }
        : { top: 0.82, bottom: 0 },
      visible: false,
      borderVisible: false,
    });
  } catch {
    /* volume scale appears only with the volume series */
  }
}

function syncGuideLines(
  chart: IChartApi,
  series: ISeriesApi<SeriesType>,
  key: string,
  guides: number[] | undefined,
  look: ChartVisualTheme,
): void {
  const store = guideByChart.get(chart) ?? new Map<string, IPriceLine[]>();
  guideByChart.set(chart, store);
  for (const line of store.get(key) ?? []) {
    try {
      series.removePriceLine(line);
    } catch {
      /* gone */
    }
  }
  store.delete(key);
  if (!guides?.length) {
    return;
  }
  const created: IPriceLine[] = [];
  for (const price of guides) {
    if (!Number.isFinite(price)) {
      continue;
    }
    created.push(
      series.createPriceLine({
        price,
        color: look.scheme === "light" ? "rgba(24,24,27,0.28)" : "rgba(132,142,156,0.45)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: String(price),
      }),
    );
  }
  store.set(key, created);
}

function asWidth(value: number | undefined): LineWidth {
  return Math.max(1, Math.min(4, Math.round(value ?? 2))) as LineWidth;
}

function ohlcOf(bars: LwBar[]): OhlcBar[] {
  return bars.map((bar) => [bar.open, bar.close, bar.low, bar.high]);
}

/**
 * Map indicator values onto candle times. Nulls are dropped, not interpolated.
 * Each contiguous run becomes its own dataset so Supertrend cannot draw a
 * diagonal across a trend flip.
 */
export function splitAlignedRuns(
  bars: LwBar[],
  values: Array<number | null | undefined>,
): LineData<UTCTimestamp>[][] {
  const runs: LineData<UTCTimestamp>[][] = [];
  let run: LineData<UTCTimestamp>[] = [];
  const count = Math.min(bars.length, values.length);
  for (let i = 0; i < count; i += 1) {
    const value = values[i];
    if (value == null || !Number.isFinite(value)) {
      if (run.length > 0) {
        runs.push(run);
        run = [];
      }
      continue;
    }
    run.push({ time: bars[i].time, value });
  }
  if (run.length > 0) {
    runs.push(run);
  }
  return runs;
}

function catalogPlotsToSpecs(
  bars: LwBar[],
  plots: CatalogPlot[],
  allocPane: PaneAllocator,
): OverlaySpec[] {
  const specs: OverlaySpec[] = [];
  for (const plot of plots) {
    const overlay = plot.kind === "line" && !plot.osc && plot.scaleId !== "volume";
    const paneIndex = allocPane(`native:${plot.key}`, overlay);
    const meta = {
      label: plot.label ?? plot.groupTitle ?? plot.key,
      groupTitle: plot.groupTitle ?? plot.label ?? plot.key,
      osc: plot.osc,
      guides: plot.guides,
    };
    if (plot.kind === "hist") {
      const volumeOverlay = plot.scaleId === "volume";
      specs.push({
        key: plot.key,
        kind: "hist",
        pane: volumeOverlay ? 0 : paneIndex,
        color: plot.color,
        width: plot.width,
        scaleId: volumeOverlay ? "volume" : plot.scaleId,
        volumeOverlay,
        data: histOnBars(bars, plot.values, (value, index) => plot.barColors?.[index] ?? plot.color),
        ...meta,
      });
      continue;
    }
    if (plot.kind === "dots") {
      const data = splitAlignedRuns(bars, plot.values).flat();
      if (data.length === 0) {
        continue;
      }
      specs.push({
        key: plot.key,
        kind: "dots",
        pane: overlay ? 0 : paneIndex,
        color: plot.color,
        width: plot.width,
        lastValue: false,
        data,
        ...meta,
        osc: false,
        guides: undefined,
      });
      continue;
    }
    const runs = splitAlignedRuns(bars, plot.values);
    runs.forEach((data, index) => {
      specs.push({
        key: runs.length === 1 ? plot.key : `${plot.key}#${index}`,
        kind: "line",
        pane: paneIndex,
        color: plot.color,
        width: plot.width,
        steps: plot.steps,
        line: plot.line,
        lastValue: paneIndex === 0 && index === runs.length - 1,
        data,
        ...meta,
        guides: index === 0 ? meta.guides : undefined,
      });
    });
  }
  return specs;
}

function histOnBars(
  bars: LwBar[],
  values: Array<number | null | undefined>,
  colorOf: (value: number, index: number) => string | undefined,
): HistogramData<UTCTimestamp>[] {
  const out: HistogramData<UTCTimestamp>[] = [];
  const count = Math.min(bars.length, values.length);
  for (let i = 0; i < count; i += 1) {
    const value = values[i];
    if (value == null || !Number.isFinite(value)) {
      continue;
    }
    const color = colorOf(value, i);
    out.push(color ? { time: bars[i].time, value, color } : { time: bars[i].time, value });
  }
  return out;
}

function addLineSeries(
  chart: IChartApi,
  options: {
    color: string;
    width: number;
    pane?: number;
    dots?: boolean;
    scaleId?: string;
    lastValue?: boolean;
    steps?: boolean;
    line?: "solid" | "dashed" | "dotted";
  },
): ISeriesApi<"Line"> {
  return chart.addSeries(
    LineSeries,
    {
      color: options.color,
      lineWidth: asWidth(options.width),
      lineStyle: lwLineStyle(options.line),
      priceLineVisible: false,
      lastValueVisible: Boolean(options.lastValue),
      lineType: options.steps ? LineType.WithSteps : LineType.Simple,
      crosshairMarkerVisible: true,
      lineVisible: !options.dots,
      pointMarkersVisible: Boolean(options.dots),
      ...(options.scaleId ? { priceScaleId: options.scaleId } : {}),
    },
    options.pane ?? 0,
  );
}

function nativeIndicatorSelection(indicators: Set<IndicatorId>): Set<IndicatorId> {
  const out = new Set<IndicatorId>();
  for (const id of Array.from(indicators)) {
    if (isAvizorNativeIndicator(id) && !lciEntry(id)) {
      out.add(id);
    }
  }
  return out;
}

function specsFor(
  bars: LwBar[],
  look: ChartVisualTheme,
  built: BuiltIndicator[],
  oakJobs: OakScriptJob[] = [],
  allocPane: PaneAllocator = makePaneAllocator(),
  catalogIndicators?: Set<IndicatorId>,
  catalogSettings?: IndicatorSettingsMap,
): OverlaySpec[] {
  const specs: OverlaySpec[] = [];
  const ohlc = ohlcOf(bars);
  const volumes = bars.map((bar) => bar.volume);

  const line = (
    key: string,
    values: Array<number | null>,
    color: string,
    width: number,
    pane = 0,
    steps = false,
    kind: "line" | "dots" = "line",
    lineStyle: "solid" | "dashed" | "dotted" = "solid",
    meta?: { label?: string; groupTitle?: string; guides?: number[]; osc?: boolean },
  ) => {
    if (kind === "dots") {
      const data = splitAlignedRuns(bars, values).flat();
      if (data.length === 0) {
        return;
      }
      specs.push({
        key,
        kind: "dots",
        pane,
        color,
        width,
        lastValue: false,
        data,
        label: meta?.label,
        groupTitle: meta?.groupTitle,
        guides: meta?.guides,
        osc: meta?.osc,
      });
      return;
    }
    const runs = splitAlignedRuns(bars, values);
    runs.forEach((data, index) => {
      specs.push({
        key: runs.length === 1 ? key : `${key}#${index}`,
        kind: "line",
        pane,
        color,
        width,
        steps,
        line: lineStyle,
        lastValue: pane === 0 && index === runs.length - 1,
        data,
        label: meta?.label,
        groupTitle: meta?.groupTitle,
        guides: index === 0 ? meta?.guides : undefined,
        osc: meta?.osc,
      });
    });
  };

  const extraGuides = new Map<number, number[]>();
  const addGuides = (paneIndex: number, levels: number[]) => {
    if (paneIndex <= 0 || levels.length === 0) {
      return;
    }
    extraGuides.set(paneIndex, uniqueLevels([...(extraGuides.get(paneIndex) ?? []), ...levels]));
  };

  for (const item of built.filter((plot) => plot.enabled !== false)) {
    const overlay = item.pane !== "pane";
    const paneIndex = allocPane(`built:${item.group ?? item.id}`, overlay);
    if (item.hline || item.pine?.kind === "num") {
      const price = item.pine?.kind === "num" ? item.pine.value : Number.NaN;
      if (Number.isFinite(price)) {
        addGuides(paneIndex, [price]);
      }
      continue;
    }
    const series = item.pine
      ? evalPineBuilt(item, ohlc, volumes)
      : computeBuiltSeries(item, ohlc, volumes);
    const key = `built-${item.id}`;
    const stepped =
      Boolean(item.steps) ||
      (item.method === "pine" && /supertrend|donchian|keltner|pivot|step/i.test(item.name));
    const meta = {
      label: item.name,
      groupTitle: item.group ?? item.name,
      osc: !overlay,
      guides: !overlay ? inferOscillatorGuides([series]) : undefined,
    };
    if (item.method === "signal_buy" || item.method === "signal_sell") {
      line(key, series, item.color, item.width, overlay ? 0 : paneIndex, false, "dots", "solid", {
        ...meta,
        osc: false,
        guides: undefined,
      });
      continue;
    }
    if (item.style === "hist" || item.style === "bar") {
      specs.push({
        key,
        kind: "hist",
        pane: paneIndex,
        color: item.color,
        color2: item.color2 ?? look.bear,
        width: item.width,
        data: histOnBars(bars, series, (value) => (value >= 0 ? item.color : item.color2 ?? look.bear)),
        ...meta,
      });
    } else {
      line(key, series, item.color, item.width, paneIndex, stepped, "line", "solid", meta);
    }
  }

  for (const job of oakJobs) {
    const oakPlots = runOakSourceOnBars(job.source, job.name, bars);
    const jobGuides = uniqueLevels(oakPlots.flatMap((plot) => plot.guides ?? []));
    let paintedPane = false;
    for (const plot of oakPlots) {
      const overlay = plot.pane !== "pane";
      const paneIndex = allocPane(`oak:${job.id}`, overlay);
      if (!overlay) {
        addGuides(paneIndex, jobGuides);
      }
      const color =
        plot.color === PINE_THEME.bull ? look.bull : plot.color === PINE_THEME.bear ? look.bear : plot.color;
      const stepped = plot.steps || /supertrend|donchian|keltner|pivot|step|linebr/i.test(plot.title);
      const inferred = !overlay ? inferOscillatorGuides([plot.data.map((row) => row.value)]) : [];
      const oakMeta = {
        label: plot.title || job.name,
        groupTitle: job.name,
        osc: !overlay,
        guides: !overlay ? uniqueLevels([...(!paintedPane ? jobGuides : []), ...inferred]) : undefined,
      };
      if (!overlay) {
        paintedPane = true;
      }
      if (plot.style === "hist") {
        const data = plot.data
          .filter((row) => Number.isFinite(row.time) && Number.isFinite(row.value))
          .map((row) => {
            const tint =
              row.color === PINE_THEME.bull
                ? look.bull
                : row.color === PINE_THEME.bear
                  ? look.bear
                  : row.color;
            return {
              time: row.time as UTCTimestamp,
              value: row.value,
              color: tint ?? (row.value >= 0 ? look.bull : look.bear),
            };
          });
        if (data.length > 0) {
          specs.push({
            key: `oak-${job.id}-${plot.id}`,
            kind: "hist",
            pane: paneIndex,
            color,
            color2: look.bear,
            width: plot.width,
            data,
            ...oakMeta,
          });
        }
      } else if (plot.style === "dots") {
        const data = plot.data
          .filter((row) => Number.isFinite(row.time) && Number.isFinite(row.value))
          .map((row) => ({ time: row.time as UTCTimestamp, value: row.value }));
        if (data.length > 0) {
          specs.push({
            key: `oak-${job.id}-${plot.id}`,
            kind: "dots",
            pane: overlay ? 0 : paneIndex,
            color,
            width: plot.width,
            steps: false,
            lastValue: false,
            data,
            label: oakMeta.label,
            groupTitle: oakMeta.groupTitle,
            osc: false,
          });
        }
      } else {
        const runs = (plot.runs.length > 0 ? plot.runs : splitOakRuns(bars, plot.data)).filter(
          (run) => run.length > 0,
        );
        runs.forEach((run, index) => {
          specs.push({
            key: runs.length === 1 ? `oak-${job.id}-${plot.id}` : `oak-${job.id}-${plot.id}#${index}`,
            kind: "line",
            pane: paneIndex,
            color,
            width: plot.width,
            steps: stepped,
            lastValue: paneIndex === 0 && index === runs.length - 1,
            data: run.map((row) => ({ time: row.time as UTCTimestamp, value: row.value })),
            ...oakMeta,
            guides: index === 0 ? oakMeta.guides : undefined,
          });
        });
      }
    }
    if (!paintedPane && jobGuides.length > 0) {
      addGuides(allocPane(`oak:${job.id}`, false), jobGuides);
    }
  }

  if (catalogIndicators && catalogSettings) {
    const natives = nativeIndicatorSelection(catalogIndicators);
    if (natives.size > 0) {
      const plots = plotsForSelection(bars, natives, catalogSettings, look);
      specs.push(...catalogPlotsToSpecs(bars, plots, allocPane));
    }
  }

  pinGuidesToFirstSeries(specs);
  for (const [pane, levels] of Array.from(extraGuides.entries())) {
    const host = specs.find((spec) => spec.pane === pane);
    if (host) {
      host.guides = uniqueLevels([...(host.guides ?? []), ...levels]);
    }
  }

  return specs;
}

export function syncLwIndicators(
  chart: IChartApi,
  store: Map<string, ISeriesApi<SeriesType>>,
  bars: LwBar[],
  look: ChartVisualTheme,
  built: BuiltIndicator[],
  oakJobs: OakScriptJob[] = [],
  allocPane: PaneAllocator = makePaneAllocator(),
  catalogIndicators?: Set<IndicatorId>,
  catalogSettings?: IndicatorSettingsMap,
  volumeSensitivity = 1,
): OscPaneView[] {
  const specs = specsFor(
    bars,
    look,
    built,
    oakJobs,
    allocPane,
    catalogIndicators,
    catalogSettings,
  );
  const keep = new Set(specs.map((item) => item.key));
  const guides = guideByChart.get(chart) ?? new Map<string, IPriceLine[]>();
  guideByChart.set(chart, guides);
  for (const [key, series] of Array.from(store.entries())) {
    if (keep.has(key)) {
      continue;
    }
    for (const line of guides.get(key) ?? []) {
      try {
        series.removePriceLine(line);
      } catch {
        /* gone */
      }
    }
    guides.delete(key);
    try {
      chart.removeSeries(series);
    } catch {
      /* gone */
    }
    store.delete(key);
  }

  const slots = paneByChart.get(chart) ?? new Map<string, number>();
  paneByChart.set(chart, slots);
  for (const spec of specs) {
    let series = store.get(spec.key);
    if (series && slots.get(spec.key) !== spec.pane) {
      for (const line of guides.get(spec.key) ?? []) {
        try {
          series.removePriceLine(line);
        } catch {
          /* gone */
        }
      }
      guides.delete(spec.key);
      try {
        chart.removeSeries(series);
      } catch {
        /* gone */
      }
      store.delete(spec.key);
      series = undefined;
    }
    const volumeFormat = spec.volumeOverlay ? volumeHistogramPriceFormat(spec.data) : undefined;
    const oscFormat =
      !spec.volumeOverlay && (spec.pane > 0 || spec.osc) ? oscPriceFormat(spec.data) : undefined;
    const autoscale = spec.volumeOverlay
      ? volumeHistAutoscale(spec.data, volumeSensitivity)
      : spec.guides?.length
        ? oscAutoscale(spec.guides)
        : undefined;
    if (!series) {
      if (spec.kind === "hist") {
        series = chart.addSeries(
          HistogramSeries,
          {
            color: spec.color,
            priceLineVisible: false,
            lastValueVisible: false,
            ...(spec.pane > 0 || spec.volumeOverlay ? { base: 0 } : {}),
            ...(volumeFormat ? { priceFormat: volumeFormat } : {}),
            ...(oscFormat ? { priceFormat: oscFormat } : {}),
            ...(autoscale ? { autoscaleInfoProvider: autoscale } : {}),
            ...(spec.scaleId ? { priceScaleId: spec.scaleId } : {}),
          },
          spec.pane,
        );
        if (spec.volumeOverlay) {
          series.priceScale().applyOptions({
            autoScale: true,
            scaleMargins: {
              top: VOLUME_OVERLAY_SCALE_TOP,
              bottom: VOLUME_OVERLAY_SCALE_BOTTOM,
            },
            visible: false,
            borderVisible: false,
          });
        }
      } else {
        series = addLineSeries(chart, {
          color: spec.color,
          width: spec.width,
          pane: spec.pane,
          dots: spec.kind === "dots",
          scaleId: spec.scaleId,
          lastValue: spec.pane > 0 ? false : spec.lastValue,
          steps: spec.steps,
          line: spec.line,
        });
        series.applyOptions({
          ...(oscFormat ? { priceFormat: oscFormat } : {}),
          ...(autoscale ? { autoscaleInfoProvider: autoscale } : {}),
        });
      }
      store.set(spec.key, series);
    } else if (spec.kind !== "hist") {
      (series as ISeriesApi<"Line">).applyOptions({
        color: spec.color,
        lineWidth: asWidth(spec.width),
        lastValueVisible: spec.pane > 0 ? false : Boolean(spec.lastValue),
        lineType: spec.steps ? LineType.WithSteps : LineType.Simple,
        lineStyle: lwLineStyle(spec.line),
        priceScaleId: spec.scaleId ?? "right",
        ...(oscFormat ? { priceFormat: oscFormat } : {}),
        ...(autoscale ? { autoscaleInfoProvider: autoscale } : {}),
      });
    } else {
      series.applyOptions({
        color: spec.color,
        priceScaleId: spec.scaleId ?? "right",
        lastValueVisible: false,
        ...(volumeFormat ? { priceFormat: volumeFormat } : {}),
        ...(oscFormat ? { priceFormat: oscFormat } : {}),
        ...(autoscale ? { autoscaleInfoProvider: autoscale } : {}),
      });
      if (spec.volumeOverlay) {
        series.priceScale().applyOptions({
          autoScale: true,
          scaleMargins: {
            top: VOLUME_OVERLAY_SCALE_TOP,
            bottom: VOLUME_OVERLAY_SCALE_BOTTOM,
          },
          visible: false,
          borderVisible: false,
        });
      }
    }
    series.setData(spec.data as never);
    syncGuideLines(chart, series, spec.key, spec.guides, look);
    slots.set(spec.key, spec.pane);
  }
  layoutChartPanes(chart, look, {
    volumeOverlay: specs.some((item) => item.volumeOverlay),
  });
  return viewsFromSpecs(specs);
}

export type ChartPriceLevel = {
  price: number;
  color: string;
  title: string;
  lineWidth?: number;
  lineStyle?: number;
};

export function applyPriceLevels(
  series: ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area">,
  levels: ChartPriceLevel[],
  existing: IPriceLine[] = [],
): IPriceLine[] {
  for (const line of existing) {
    try {
      series.removePriceLine(line);
    } catch {
      /* gone with the series */
    }
  }
  const created: IPriceLine[] = [];
  for (const level of levels) {
    if (!Number.isFinite(level.price)) {
      continue;
    }
    created.push(
      series.createPriceLine({
        price: level.price,
        color: level.color,
        lineWidth: (level.lineWidth ?? 1) as LineWidth,
        lineStyle: level.lineStyle ?? 2,
        axisLabelVisible: true,
        title: level.title,
      }),
    );
  }
  return created;
}
