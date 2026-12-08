/**
 * IDs de indicadores nativos del Builder.
 * Archivo de constantes puras — no importa de builderMenuStaples ni builderNativeRuntime
 * para evitar dependencias circulares.
 */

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
