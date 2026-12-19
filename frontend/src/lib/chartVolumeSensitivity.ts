import { indicatorStyle, type IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";

export const VOLUME_SENSITIVITY_MIN = 0.35;
export const VOLUME_SENSITIVITY_MAX = 10;

export function clampVolumeSensitivity(value: number): number {
  return Math.min(VOLUME_SENSITIVITY_MAX, Math.max(VOLUME_SENSITIVITY_MIN, value));
}

/** `mult` en ajustes de vol_hist = porcentaje (100 = 1×, 1000 = 10×). */
export function volumeSensitivityFromSettings(settings?: IndicatorSettingsMap): number {
  const pct = indicatorStyle("vol_hist", settings).mult ?? 100;
  if (!Number.isFinite(pct) || pct <= 0) {
    return 1;
  }
  return clampVolumeSensitivity(pct / 100);
}
