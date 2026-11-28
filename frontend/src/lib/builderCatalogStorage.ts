import {
  mergeIndicatorPatch,
  normalizeIndicatorSettings,
  type IndicatorSettingsMap,
  type IndicatorStyle,
} from "@/components/chart/chartIndicatorSettings";
import type { IndicatorId } from "@/components/chart/chartTypes";

const OVERRIDES_KEY = "avizor.builder.indicator-overrides.v1";
const PENDING_KEY = "avizor.chart.indicators.pending.v1";

export const BUILDER_CATALOG_EVENT = "avizor-builder-catalog";

export interface PendingIndicatorPack {
  indicators: IndicatorId[];
  indicatorSettings: IndicatorSettingsMap;
}

export function loadBuilderIndicatorOverrides(): IndicatorSettingsMap {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(OVERRIDES_KEY);
    if (!raw) {
      return {};
    }
    return normalizeIndicatorSettings(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveBuilderIndicatorOverrides(map: IndicatorSettingsMap): void {
  window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify(map));
  window.dispatchEvent(new Event(BUILDER_CATALOG_EVENT));
}

export function patchBuilderIndicatorOverride(
  id: IndicatorId,
  patch: Partial<IndicatorStyle>,
): IndicatorSettingsMap {
  const current = loadBuilderIndicatorOverrides();
  const next: IndicatorSettingsMap = {
    ...current,
    [id]: mergeIndicatorPatch(current[id], patch),
  };
  saveBuilderIndicatorOverrides(next);
  return next;
}

export function clearBuilderIndicatorOverride(id: IndicatorId): IndicatorSettingsMap {
  const current = { ...loadBuilderIndicatorOverrides() };
  delete current[id];
  saveBuilderIndicatorOverrides(current);
  return current;
}

export function queueIndicatorsOnChart(pack: PendingIndicatorPack): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(PENDING_KEY, JSON.stringify(pack));
  window.dispatchEvent(new Event(BUILDER_CATALOG_EVENT));
}

export function takePendingIndicatorsOnChart(): PendingIndicatorPack | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    window.localStorage.removeItem(PENDING_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const indicators = Array.isArray(parsed.indicators)
      ? parsed.indicators.map((id) => String(id) as IndicatorId)
      : [];
    if (indicators.length === 0) {
      return null;
    }
    return {
      indicators,
      indicatorSettings: normalizeIndicatorSettings(parsed.indicatorSettings),
    };
  } catch {
    return null;
  }
}
