import {
  createTechnical,
  type ScreenerFilters,
  type TechnicalKind,
  type TechnicalModule,
} from "@/lib/screenerEngine";

export function getTechnicalByKind(filters: ScreenerFilters, kind: TechnicalKind): TechnicalModule | null {
  return filters.technicals.find((item) => item.kind === kind) ?? null;
}

export function ensureTechnicalModule(filters: ScreenerFilters, kind: TechnicalKind): TechnicalModule {
  return getTechnicalByKind(filters, kind) ?? createTechnical(kind);
}

/** Texto breve para la galleta del filtro cuando hay módulo técnico personalizado. */
export function formatTechnicalModuleSubtitle(module: TechnicalModule): string {
  switch (module.kind) {
    case "rsi":
      return `P${module.period} · ${module.oversold}/${module.overbought}`;
    case "supertrend":
      return `ATR ${module.atrPeriod} · ×${module.multiplier}`;
    case "macd":
      return `${module.fast}/${module.slow}/${module.signal}`;
    case "bollinger":
      return `L${module.length} · σ${module.deviation}`;
    case "ma-cross":
      return `${module.type} ${module.fast}/${module.slow}`;
    case "stoch":
      return `%K ≤ ${module.maxK}`;
    case "williams":
      return `%R ≤ ${module.maxR}`;
    case "cci":
      return `|CCI| ≥ ${module.min}`;
    case "adx":
      return `ADX ≥ ${module.min}`;
    case "atr":
      return `P${module.period} · ≥${module.minPct}%`;
    case "squeeze":
      return `L${module.length} · σ${module.deviation}`;
    default:
      return "Parámetros";
  }
}

export function patchTechnicalModule(
  filters: ScreenerFilters,
  module: TechnicalModule,
): Partial<ScreenerFilters> {
  const idx = filters.technicals.findIndex((item) => item.kind === module.kind);
  if (idx >= 0) {
    const technicals = [...filters.technicals];
    technicals[idx] = module;
    return { technicals };
  }
  return { technicals: [...filters.technicals, module] };
}
