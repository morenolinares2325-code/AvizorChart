import type { IndicatorRegistryEntry } from "lightweight-charts-indicators";
import type { Bar } from "oakscriptjs";
import { DEFAULT_CHART_THEME } from "@/components/chart/chartVisualTheme";
import { indicatorStyle, type IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";
import type { IndicatorId } from "@/components/chart/chartTypes";

export const TWENTY_FOUR_HOUR_VOLUME_ID = "24-hour-volume";

export interface LciPlotPoint {
  time?: number;
  value?: number;
  color?: string;
}

export interface Lci24hVolResult {
  plots?: Record<string, LciPlotPoint[]>;
  markers?: unknown[];
}

export function is24HourVolumeIndicator(entry: IndicatorRegistryEntry): boolean {
  return entry.id === TWENTY_FOUR_HOUR_VOLUME_ID;
}

/** Columnas 24H vol: verde en velas alcistas, rojo en bajistas (estilo TradingView). */
export function with24HourVolumeBarColors(
  entry: IndicatorRegistryEntry,
  result: Lci24hVolResult,
  bars: Bar[],
  settingsId: IndicatorId,
  settings: IndicatorSettingsMap,
): Lci24hVolResult {
  if (!is24HourVolumeIndicator(entry)) {
    return result;
  }
  const plot = result.plots?.plot0;
  if (!plot?.length) {
    return result;
  }
  const style = indicatorStyle(settingsId, settings);
  const volUp =
    style.strokes.up?.color ?? style.strokes.plot0?.color ?? DEFAULT_CHART_THEME.bull;
  const volDn = style.strokes.dn?.color ?? style.color2 ?? DEFAULT_CHART_THEME.bear;
  const colored = plot.map((point, index) => {
    const bar = bars[index];
    if (!bar || point.value == null || Number.isNaN(point.value)) {
      return point;
    }
    const c = bar.close >= bar.open ? volUp : volDn;
    return { ...point, color: c };
  });
  return { ...result, plots: { ...result.plots, plot0: colored } };
}
