import type { CatalogItem } from "@/components/chart/indicatorCatalog";
import { DEFAULT_CHART_THEME } from "@/components/chart/chartVisualTheme";
import {
  SUPERTREND_BUY_COLOR,
  SUPERTREND_BUY_SELL_ID,
  SUPERTREND_BUY_SELL_MULT,
  SUPERTREND_BUY_SELL_PERIOD,
  SUPERTREND_SELL_COLOR,
} from "@/components/chart/supertrendBuySell";

/** Indicadores nativos Avizor (no LCI) con motor en indicatorEngine / ChartCanvas. */
export const AVIZOR_NATIVE_IDS = new Set<string>([SUPERTREND_BUY_SELL_ID, "vol_hist", "trend_meter"]);

export const AVIZOR_NATIVE_CATALOG: CatalogItem[] = [
  {
    id: SUPERTREND_BUY_SELL_ID,
    label: "SuperTrend BUY/SELL",
    group: "trend",
    method: "supertrend_buy_sell",
    pane: "overlay",
    period: SUPERTREND_BUY_SELL_PERIOD,
    mult: SUPERTREND_BUY_SELL_MULT,
    color: SUPERTREND_BUY_COLOR,
    color2: SUPERTREND_SELL_COLOR,
    width: 1,
    strokes: [
      {
        key: "buy",
        label: "BUY",
        color: SUPERTREND_BUY_COLOR,
        width: 1,
        line: "solid",
        kind: "line",
      },
      {
        key: "sell",
        label: "SELL",
        color: SUPERTREND_SELL_COLOR,
        width: 1,
        line: "solid",
        kind: "line",
      },
    ],
  },
  {
    id: "vol_hist",
    label: "Volumen típico",
    group: "flow",
    method: "vol_hist",
    pane: "overlay",
    color: DEFAULT_CHART_THEME.bull,
    color2: DEFAULT_CHART_THEME.bear,
    mult: 100,
    width: 1,
    strokes: [
      {
        key: "up",
        label: "Alcista",
        color: DEFAULT_CHART_THEME.bull,
        width: 1,
        line: "solid",
        kind: "hist",
      },
      {
        key: "dn",
        label: "Bajista",
        color: DEFAULT_CHART_THEME.bear,
        width: 1,
        line: "solid",
        kind: "hist",
      },
    ],
  },
  {
    id: "trend_meter",
    label: "Lucky Trend Meter",
    group: "trend",
    method: "trend_meter",
    pane: "osc",
    period: 7,
    period2: 14,
    period3: 21,
    color: "#00e676",
    color2: "#00bcd4",
    color3: "#ff9800",
    width: 2,
    strokes: [
      { key: "strong_buy",  label: "Compra fuerte",  color: "#00e676", width: 2, line: "solid" as const, kind: "hist" as const },
      { key: "weak_buy",    label: "Compra débil",   color: "#00bcd4", width: 2, line: "solid" as const, kind: "hist" as const },
      { key: "weak_sell",   label: "Venta débil",    color: "#ff9800", width: 2, line: "solid" as const, kind: "hist" as const },
      { key: "strong_sell", label: "Venta fuerte",   color: "#f6465d", width: 2, line: "solid" as const, kind: "hist" as const },
    ],
  },
];

export function isAvizorNativeIndicator(id: string): boolean {
  return AVIZOR_NATIVE_IDS.has(id);
}
