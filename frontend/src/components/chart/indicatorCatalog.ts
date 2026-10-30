import {
  LCI_CATALOG,
  LCI_CATALOG_BY_ID,
  LCI_MENU_GROUPS,
  LCI_TOTAL,
  catalogItemFromEntry,
  lciEntry,
} from "@/components/chart/lciMaster";

export const INDICATOR_GROUP_META = [
  { id: "trend", label: "Tendencia" },
  { id: "osc", label: "Osciladores" },
  { id: "vol", label: "Volatilidad" },
  { id: "flow", label: "Volumen" },
  { id: "sr", label: "Niveles" },
] as const;

export type IndicatorGroupId = (typeof INDICATOR_GROUP_META)[number]["id"];
export type IndicatorMethod = string;
export type IndicatorPane = "overlay" | "osc";
export type StrokeLine = "solid" | "dashed" | "dotted";
export type StrokeKind = "line" | "hist" | "area";

export interface CatalogStroke {
  key: string;
  label: string;
  color: string;
  width: number;
  line: StrokeLine;
  kind: StrokeKind;
}

export interface CatalogItem {
  id: string;
  label: string;
  group: IndicatorGroupId;
  method: IndicatorMethod;
  pane: IndicatorPane;
  steps?: boolean;
  dots?: boolean;
  period?: number;
  period2?: number;
  period3?: number;
  mult?: number;
  step?: number;
  max?: number;
  color: string;
  color2?: string;
  color3?: string;
  width?: number;
  strokes: CatalogStroke[];
}

export const INDICATOR_CATALOG: CatalogItem[] = LCI_CATALOG;
export type IndicatorId = string;
export const CATALOG_BY_ID = LCI_CATALOG_BY_ID;
export const INDICATOR_CATALOG_SIZE = LCI_TOTAL;

export const INDICATOR_GROUPS = LCI_MENU_GROUPS.map((group) => ({
  id: group.id,
  label: group.label,
  items: group.items.map((item) => ({ id: item.id as IndicatorId, label: item.label })),
}));

export function catalogItem(id: string): CatalogItem | undefined {
  return CATALOG_BY_ID.get(id) ?? (lciEntry(id) ? catalogItemFromEntry(lciEntry(id)!) : undefined);
}
