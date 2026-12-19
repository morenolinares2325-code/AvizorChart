import type { IChartApi, ISeriesApi, SeriesType } from "lightweight-charts";
import { IndicatorRenderer } from "lightweight-charts-indicators/render";
import type { IndicatorRegistryEntry } from "lightweight-charts-indicators";
import type { Bar } from "oakscriptjs";
import { indicatorStyle, type IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";
import { DEFAULT_CHART_THEME } from "@/components/chart/chartVisualTheme";
import type { IndicatorId } from "@/components/chart/chartTypes";
import type { LwBar } from "@/components/chart/lw/engine";
import { lciEntry } from "@/components/chart/lciMaster";
import {
  isMaCrossIndicator,
  withMaCrossCircleMarkers,
  type LciCalcResultLike,
} from "@/components/chart/lw/lciMaCrossMarkers";
import { is24HourVolumeIndicator, with24HourVolumeBarColors } from "@/components/chart/lw/lci24HourVolume";

export interface LciPaneView {
  pane: number;
  title: string;
  items: Array<{ key: string; label: string; color: string; last: number | null }>;
}

export type PaneAllocator = (key: string, overlay: boolean) => number;

export function makePaneAllocator(): PaneAllocator {
  const slots = new Map<string, number>();
  let next = 1;
  return (key: string, overlay: boolean) => {
    if (overlay) {
      return 0;
    }
    const hit = slots.get(key);
    if (hit != null) {
      return hit;
    }
    const index = next;
    next += 1;
    slots.set(key, index);
    return index;
  };
}

interface LciSlot {
  id: string;
  entry: IndicatorRegistryEntry;
  renderer: IndicatorRenderer;
  pane: number;
  overlay: boolean;
  series: Map<string, ISeriesApi<SeriesType>>;
}

const slotsByChart = new WeakMap<IChartApi, Map<string, LciSlot>>();
const hoverByChart = new WeakMap<IChartApi, Map<string, ISeriesApi<SeriesType>>>();

function oakBars(bars: LwBar[]): Bar[] {
  return bars.map((bar) => ({
    time: Number(bar.time),
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
    volume: bar.volume,
  }));
}

function lastFinite(rows: Array<{ value?: number }> | undefined): number | null {
  if (!rows?.length) {
    return null;
  }
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const value = rows[index]?.value;
    if (value != null && Number.isFinite(value)) {
      return value;
    }
  }
  return null;
}

export function inputsFor(entry: IndicatorRegistryEntry, id: IndicatorId, settings: IndicatorSettingsMap): Record<string, unknown> {
  const inputs = { ...(entry.defaultInputs ?? {}) };
  const style = settings[id];
  if (!style) {
    return inputs;
  }
  const numeric = (entry.inputConfig ?? []).filter(
    (input) => (input.type === "int" || input.type === "float") && input.display !== "none",
  );
  const values = [style.period, style.period2, style.period3, style.mult];
  let cursor = 0;
  for (const input of numeric) {
    while (cursor < values.length && (values[cursor] == null || !Number.isFinite(values[cursor] as number))) {
      cursor += 1;
    }
    if (cursor >= values.length) {
      break;
    }
    inputs[input.id] = values[cursor];
    cursor += 1;
  }
  return inputs;
}

type PlotRenderOverride = {
  color?: string;
  lineWidth?: number;
  visible?: boolean;
  style?:
    | "area"
    | "line"
    | "cross"
    | "histogram"
    | "columns"
    | "areabr"
    | "stepline"
    | "circles"
    | "steplinebr"
    | "linebr"
    | "stepline_diamond";
};

function plotOverrides(entry: IndicatorRegistryEntry, id: IndicatorId, settings: IndicatorSettingsMap) {
  const strokes = indicatorStyle(id, settings).strokes;
  const plots: Record<string, PlotRenderOverride> = {};
  for (const plot of entry.plotConfig ?? []) {
    const stroke = strokes[plot.id];
    if (stroke) {
      plots[plot.id] = {
        color: stroke.color,
        lineWidth: Math.max(1, Math.min(4, Math.round(stroke.width))),
      };
    }
    if (isMaCrossIndicator(entry) && plot.id === "plot2") {
      plots[plot.id] = {
        ...plots[plot.id],
        visible: false,
      };
    }
    if (is24HourVolumeIndicator(entry) && plot.id === "plot0") {
      const style = indicatorStyle(id, settings);
      plots.plot0 = {
        ...plots.plot0,
        color: style.strokes.up?.color ?? style.color,
        style: "histogram",
      };
    }
  }
  if (isMaCrossIndicator(entry) && !plots.plot2) {
    plots.plot2 = { visible: false };
  }
  return plots;
}

export function lciHoverSeries(chart: IChartApi): Map<string, ISeriesApi<SeriesType>> {
  return hoverByChart.get(chart) ?? new Map();
}

export function clearLciIndicators(chart: IChartApi): void {
  const slots = slotsByChart.get(chart);
  if (!slots) {
    return;
  }
  for (const slot of Array.from(slots.values())) {
    try {
      slot.renderer.clear();
    } catch {
      /* chart already gone */
    }
  }
  slots.clear();
  hoverByChart.delete(chart);
}

export function syncLciIndicators(
  chart: IChartApi,
  mainSeries: ISeriesApi<SeriesType>,
  bars: LwBar[],
  indicators: Set<IndicatorId>,
  settings: IndicatorSettingsMap,
  allocPane: PaneAllocator,
): LciPaneView[] {
  const slots = slotsByChart.get(chart) ?? new Map<string, LciSlot>();
  slotsByChart.set(chart, slots);
  const hover = new Map<string, ISeriesApi<SeriesType>>();
  hoverByChart.set(chart, hover);

  const keep = new Set<string>();
  for (const raw of Array.from(indicators)) {
    const entry = lciEntry(raw);
    if (entry) {
      keep.add(entry.id);
    }
  }
  for (const [id, slot] of Array.from(slots.entries())) {
    if (keep.has(id)) {
      continue;
    }
    try {
      slot.renderer.clear();
    } catch {
      /* gone */
    }
    slots.delete(id);
  }

  const views: LciPaneView[] = [];
  if (bars.length === 0 || keep.size === 0) {
    return views;
  }
  const data = oakBars(bars);

  for (const raw of Array.from(indicators)) {
    const entry = lciEntry(raw);
    if (!entry) {
      continue;
    }
    const overlay = Boolean(entry.overlay ?? entry.metadata?.overlay);
    const pane = allocPane(`lci:${entry.id}`, overlay);
    let slot = slots.get(entry.id);
    if (!slot) {
      slot = {
        id: entry.id,
        entry,
        renderer: new IndicatorRenderer(chart, {
          paneIndex: pane,
          mainSeries,
          preserveEmptyPane: false,
        }),
        pane,
        overlay,
        series: new Map(),
      };
      slots.set(entry.id, slot);
    } else if (slot.pane !== pane) {
      slot.renderer.setPaneIndex(pane);
      slot.pane = pane;
    }
    const inputs = inputsFor(entry, raw, settings);
    let result: LciCalcResultLike;
    try {
      result = entry.calculate(data, inputs) as typeof result;
    } catch {
      continue;
    }
    result = withMaCrossCircleMarkers(entry, result, data) as typeof result;
    result = with24HourVolumeBarColors(entry, result, data, raw, settings) as typeof result;
    try {
      slot.renderer.render(entry, result as never, data, {
        inputs,
        plots: plotOverrides(entry, raw, settings),
        reuseSeries: true,
        lastValueVisible: overlay,
        titleVisible: overlay,
        priceLineVisible: false,
        autoscale: true,
      });
    } catch {
      continue;
    }
    const drawn = slot.renderer.series();
    const items: LciPaneView["items"] = [];
    (entry.plotConfig ?? []).forEach((plot, index) => {
      const series = drawn[index];
      const key = `${entry.id}:${plot.id}`;
      if (series) {
        hover.set(key, series);
      }
      if (plot.display === "none" || /^plot$/i.test(plot.title || "")) {
        return;
      }
      const last = lastFinite(result.plots?.[plot.id]);
      if (last == null) {
        return;
      }
      const legendColor = is24HourVolumeIndicator(entry)
        ? (indicatorStyle(raw, settings).strokes.up?.color ?? DEFAULT_CHART_THEME.bull)
        : typeof plot.color === "string"
          ? plot.color
          : "#2962FF";
      items.push({
        key,
        label: plot.title || plot.id,
        color: legendColor,
        last,
      });
    });
    if (!overlay && items.length > 0) {
      views.push({
        pane,
        title: entry.shortName || entry.name,
        items,
      });
    }
  }
  return views;
}
