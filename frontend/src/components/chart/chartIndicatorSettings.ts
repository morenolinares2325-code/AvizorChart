import {
  CATALOG_BY_ID,
  type CatalogStroke,
  type IndicatorId,
  type StrokeLine,
} from "@/components/chart/indicatorCatalog";

export interface StrokeStyle {
  color: string;
  width: number;
  line: StrokeLine;
  kind: CatalogStroke["kind"];
  label: string;
}

export interface IndicatorStyle {
  color: string;
  color2?: string;
  color3?: string;
  period?: number;
  period2?: number;
  period3?: number;
  mult?: number;
  step?: number;
  max?: number;
  width?: number;
  strokes: Record<string, StrokeStyle>;
}

export type IndicatorSettingsMap = Partial<Record<IndicatorId, Partial<IndicatorStyle>>>;

export type IndicatorNumKey = "period" | "period2" | "period3" | "mult" | "step" | "max" | "width";
export type IndicatorColorKey = "color" | "color2" | "color3";

export interface IndicatorNumField {
  key: IndicatorNumKey;
  label: string;
  min: number;
  max: number;
  step: number;
}

export interface IndicatorColorField {
  key: IndicatorColorKey;
  label: string;
}

export function indicatorStyle(id: IndicatorId, map?: IndicatorSettingsMap): IndicatorStyle {
  const item = CATALOG_BY_ID.get(id);
  const strokes: Record<string, StrokeStyle> = {};
  for (const stroke of item?.strokes ?? []) {
    const patch = map?.[id]?.strokes?.[stroke.key];
    strokes[stroke.key] = {
      label: stroke.label,
      kind: stroke.kind,
      color: patch?.color ?? stroke.color,
      width: patch?.width ?? stroke.width,
      line: patch?.line ?? stroke.line,
    };
  }
  const first = item?.strokes[0];
  const second = item?.strokes[1];
  const third = item?.strokes[2];
  const saved = map?.[id];
  return {
    color: strokes[first?.key ?? ""]?.color ?? item?.color ?? "#42A5F5",
    color2: strokes[second?.key ?? ""]?.color ?? item?.color2,
    color3: strokes[third?.key ?? ""]?.color ?? item?.color3,
    period: saved?.period ?? item?.period,
    period2: saved?.period2 ?? item?.period2,
    period3: saved?.period3 ?? item?.period3,
    mult: saved?.mult ?? item?.mult,
    step: saved?.step ?? item?.step,
    max: saved?.max ?? item?.max,
    width: strokes[first?.key ?? ""]?.width ?? item?.width ?? 1.4,
    strokes,
  };
}

export function mergeIndicatorPatch(
  current: Partial<IndicatorStyle> | undefined,
  patch: Partial<IndicatorStyle>,
): Partial<IndicatorStyle> {
  const strokes = { ...(current?.strokes ?? {}) };
  for (const [key, value] of Object.entries(patch.strokes ?? {})) {
    strokes[key] = { ...strokes[key], ...value };
  }
  return {
    ...current,
    ...patch,
    strokes: patch.strokes ? strokes : current?.strokes,
  };
}

export function indicatorNumFields(id: IndicatorId): IndicatorNumField[] {
  if (id === "supertrend-buy-sell") {
    return [];
  }
  if (id === "vol_hist") {
    return [
      {
        key: "mult",
        label: "Volume sensitivity %",
        min: 35,
        max: 1000,
        step: 5,
      },
    ];
  }
  const item = CATALOG_BY_ID.get(id);
  if (!item) {
    return [];
  }
  const fields: IndicatorNumField[] = [];
  if (item.period != null) {
    fields.push({ key: "period", label: "Periodo", min: 1, max: 400, step: 1 });
  }
  if (item.period2 != null) {
    fields.push({ key: "period2", label: "Periodo 2", min: 1, max: 400, step: 1 });
  }
  if (item.period3 != null) {
    fields.push({ key: "period3", label: "Periodo 3", min: 1, max: 400, step: 1 });
  }
  if (item.mult != null) {
    fields.push({ key: "mult", label: "Multiplicador", min: 0.1, max: 10, step: 0.1 });
  }
  if (item.step != null) {
    fields.push({ key: "step", label: "Paso AF", min: 0.005, max: 0.2, step: 0.005 });
  }
  if (item.max != null) {
    fields.push({ key: "max", label: "AF máx.", min: 0.05, max: 0.5, step: 0.01 });
  }
  return fields;
}

export function indicatorColorFields(id: IndicatorId): IndicatorColorField[] {
  const item = CATALOG_BY_ID.get(id);
  if (!item?.strokes.length) {
    return [{ key: "color", label: "Color" }];
  }
  return item.strokes.slice(0, 3).map((stroke, index) => ({
    key: (index === 0 ? "color" : index === 1 ? "color2" : "color3") as IndicatorColorKey,
    label: stroke.label,
  }));
}

export function indicatorStrokes(id: IndicatorId, map?: IndicatorSettingsMap): Array<StrokeStyle & { key: string }> {
  const row = CATALOG_BY_ID.get(id);
  const style = indicatorStyle(id, map);
  return (row?.strokes ?? []).map((stroke) => ({ key: stroke.key, ...style.strokes[stroke.key] }));
}

/** @deprecated use indicatorNumFields(id) */
export const INDICATOR_NUM_FIELDS: Record<string, IndicatorNumField[]> = new Proxy(
  {},
  { get: (_target, key) => indicatorNumFields(String(key)) },
);

/** @deprecated use indicatorColorFields(id) */
export const INDICATOR_COLOR_FIELDS: Record<string, IndicatorColorField[]> = new Proxy(
  {},
  { get: (_target, key) => indicatorColorFields(String(key)) },
);

export function normalizeIndicatorSettings(raw: unknown): IndicatorSettingsMap {
  if (!raw || typeof raw !== "object") {
    return {};
  }
  const next: IndicatorSettingsMap = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== "object") {
      continue;
    }
    next[id] = value as Partial<IndicatorStyle>;
  }
  return next;
}
