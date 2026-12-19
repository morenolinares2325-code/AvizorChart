import { indicatorRegistry, type IndicatorCategory, type IndicatorRegistryEntry } from "lightweight-charts-indicators";
import type { CatalogItem, CatalogStroke, IndicatorGroupId, IndicatorPane } from "@/components/chart/indicatorCatalog";
import { DEFAULT_CHART_THEME } from "@/components/chart/chartVisualTheme";

export type LciFamily = "standard" | "community" | "candlestick";

export const LCI_STANDARD_CATEGORIES: Array<{ id: IndicatorCategory; label: string }> = [
  { id: "Moving Averages", label: "Medias móviles" },
  { id: "Oscillators", label: "Osciladores" },
  { id: "Momentum", label: "Momentum" },
  { id: "Trend", label: "Tendencia" },
  { id: "Volatility", label: "Volatilidad" },
  { id: "Channels & Bands", label: "Canales" },
  { id: "Volume", label: "Volumen" },
  { id: "Candlestick Patterns", label: "Patrones de velas" },
];

/** Saved-profile ids from the previous in-house catalog. */
const LEGACY_IDS: Record<string, string> = {
  psar: "parabolic-sar",
  alligator: "williams-alligator",
  willr: "williams-r",
  ao: "awesome-oscillator",
  uo: "ultimate-osc",
  cmf: "chaikin-mf",
  ad: "accumulation-distribution",
  vol: "volume-delta",
  "vol-profile": "vwap",
  pivots: "pivot-points-standard",
  fib: "auto-fib-retracement",
  "prev-hl": "pivot-points-high-low",
  fractals: "williams-fractals",
};

const GROUP_BY_CATEGORY: Record<IndicatorCategory, IndicatorGroupId> = {
  "Moving Averages": "trend",
  Oscillators: "osc",
  Momentum: "osc",
  Trend: "trend",
  Volatility: "vol",
  "Channels & Bands": "vol",
  Volume: "flow",
  "Candlestick Patterns": "sr",
};

const ES_LABEL: Record<string, string> = {
  sma: "SMA",
  ema: "EMA",
  hma: "HMA",
  vwma: "VWMA",
  vwap: "VWAP",
  rsi: "RSI",
  stoch: "Estocástico",
  macd: "MACD",
  cci: "CCI",
  roc: "ROC",
  "williams-r": "Williams %R",
  adx: "ADX / DMI",
  "awesome-oscillator": "Awesome Oscillator",
  tsi: "TSI",
  "ultimate-osc": "Ultimate Oscillator",
  "stoch-rsi": "Stoch RSI",
  obv: "OBV",
  "24-hour-volume": "24H Vol",
  "ma-cross": "Cruce de medias (MA)",
  vol_hist: "Volumen típico",
  mfi: "MFI",
  "chaikin-mf": "Chaikin Money Flow",
  "accumulation-distribution": "Acumulación / Distribución",
  bb: "Bollinger Bands",
  keltner: "Keltner",
  donchian: "Donchian",
  envelope: "Envelope",
  atr: "ATR",
  supertrend: "Supertrend",
  "supertrend-buy-sell": "SuperTrend BUY/SELL",
  ichimoku: "Ichimoku",
  "parabolic-sar": "Parabolic SAR",
  "williams-alligator": "Alligator",
  "williams-fractals": "Fractales",
};

export const LCI_BY_ID = new Map<string, IndicatorRegistryEntry>();
for (const entry of indicatorRegistry) {
  LCI_BY_ID.set(entry.id, entry);
}

export function resolveLciId(id: string): string {
  return LEGACY_IDS[id] ?? id;
}

export function lciEntry(id: string): IndicatorRegistryEntry | undefined {
  return LCI_BY_ID.get(resolveLciId(id));
}

export function indicatorLabel(id: string): string {
  const resolved = resolveLciId(id);
  return ES_LABEL[resolved] ?? LCI_BY_ID.get(resolved)?.shortName ?? LCI_BY_ID.get(resolved)?.name ?? id;
}

function strokeKind(style: string | undefined): CatalogStroke["kind"] {
  if (style === "histogram" || style === "columns") {
    return "hist";
  }
  if (style === "area" || style === "areabr") {
    return "area";
  }
  return "line";
}

function plotColor(color: unknown): string {
  return typeof color === "string" && color.startsWith("#") ? color : "#2962FF";
}

function strokesForEntry(entry: IndicatorRegistryEntry): CatalogStroke[] {
  if (entry.id === "24-hour-volume") {
    return [
      {
        key: "up",
        label: "Buy",
        color: DEFAULT_CHART_THEME.bull,
        width: 1,
        line: "solid",
        kind: "hist",
      },
      {
        key: "dn",
        label: "Sell",
        color: DEFAULT_CHART_THEME.bear,
        width: 1,
        line: "solid",
        kind: "hist",
      },
    ];
  }
  return (entry.plotConfig ?? []).map((plot) => ({
    key: plot.id,
    label: plot.title || plot.id,
    color: plotColor(plot.color),
    width: Number(plot.lineWidth ?? 1) || 1,
    line: plot.linestyle === "dotted" ? "dotted" : plot.linestyle === "dashed" ? "dashed" : "solid",
    kind: strokeKind(plot.style),
  }));
}

export function catalogItemFromEntry(entry: IndicatorRegistryEntry): CatalogItem {
  const strokes = strokesForEntry(entry);
  const numeric = (entry.inputConfig ?? []).filter(
    (input) => (input.type === "int" || input.type === "float") && input.display !== "none",
  );
  const [a, b, c] = numeric;
  const pane: IndicatorPane = entry.overlay ? "overlay" : "osc";
  return {
    id: entry.id,
    label: ES_LABEL[entry.id] ?? entry.shortName ?? entry.name,
    group: GROUP_BY_CATEGORY[entry.category] ?? "trend",
    method: entry.id,
    pane,
    period: typeof a?.defval === "number" ? a.defval : undefined,
    period2: typeof b?.defval === "number" ? b.defval : undefined,
    period3: typeof c?.defval === "number" ? c.defval : undefined,
    color: strokes[0]?.color ?? "#2962FF",
    color2: strokes[1]?.color,
    color3: strokes[2]?.color,
    width: strokes[0]?.width ?? 1,
    strokes,
  };
}

export const LCI_CATALOG: CatalogItem[] = indicatorRegistry.map(catalogItemFromEntry);
export const LCI_CATALOG_BY_ID = new Map(LCI_CATALOG.map((item) => [item.id, item]));

export interface LciMenuGroup {
  id: string;
  label: string;
  family: LciFamily | "community";
  items: Array<{ id: string; label: string; overlay: boolean }>;
}

function menuItem(entry: IndicatorRegistryEntry) {
  return {
    id: entry.id,
    label: ES_LABEL[entry.id] ?? entry.shortName ?? entry.name,
    overlay: entry.overlay,
  };
}

export const LCI_MENU_GROUPS: LciMenuGroup[] = [
  ...LCI_STANDARD_CATEGORIES.map((category) => ({
    id: category.id,
    label: category.label,
    family: (category.id === "Candlestick Patterns" ? "candlestick" : "standard") as LciFamily,
    items: indicatorRegistry
      .filter((entry) => entry.group !== "community" && entry.category === category.id)
      .map(menuItem),
  })),
  {
    id: "community",
    label: "Community",
    family: "community" as LciFamily,
    items: indicatorRegistry.filter((entry) => entry.group === "community").map(menuItem),
  },
].filter((group) => group.items.length > 0);

export const LCI_STANDARD_COUNT = indicatorRegistry.filter((entry) => entry.group !== "community").length;
export const LCI_COMMUNITY_COUNT = indicatorRegistry.filter((entry) => entry.group === "community").length;
export const LCI_TOTAL = indicatorRegistry.length;
