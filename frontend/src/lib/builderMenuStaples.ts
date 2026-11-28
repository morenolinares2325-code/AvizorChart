import { loadChartProfiles } from "@/components/chart/chartProfiles";
import { NATIVE_BY_ID } from "@/lib/builderNativeIndicators";
import {
  isArenaNativeSessionActive,
  loadNativeQueue,
  queueNativeInstance,
} from "@/lib/builderNativeRuntime";

/** Nativos que suelen figurar en «Indicadores Builder» si la cola se vació. */
export const BUILDER_STAPLE_NATIVE_IDS = [
  "supertrend_buysell",
  "volume_profile",
] as const;

/** Nativos que no deben cargarse solos sin perfil de gráfico guardado. */
export const BUILDER_AUTO_NATIVE_IDS = [
  "lucky_trend_meter",
  ...BUILDER_STAPLE_NATIVE_IDS,
] as const;

function defaultParamsFor(indicatorId: string): Record<string, number> {
  const def = NATIVE_BY_ID[indicatorId];
  if (!def) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(def.defaultParams).map(([key, param]) => [key, param.value]),
  );
}

/** Repone en la cola los nativos «fijados» que falten (solo si el usuario tiene perfiles). */
export function ensureBuilderStapleNatives(): boolean {
  if (loadChartProfiles().length === 0) {
    return false;
  }
  if (typeof window === "undefined") {
    return false;
  }
  if (isArenaNativeSessionActive()) {
    return false;
  }
  const queue = loadNativeQueue();
  let changed = false;
  for (const indicatorId of BUILDER_STAPLE_NATIVE_IDS) {
    if (queue.some((row) => row.indicatorId === indicatorId)) {
      continue;
    }
    queueNativeInstance({
      instanceId: `staple-${indicatorId}`,
      indicatorId,
      params: defaultParamsFor(indicatorId),
      active: true,
    });
    changed = true;
  }
  return changed;
}
