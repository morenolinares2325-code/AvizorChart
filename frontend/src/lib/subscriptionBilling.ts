export type SubscriptionStatus = "active" | "trial" | "paused" | "cancelled" | "pending";

/** Una sola suscripción: acceso completo a la plataforma. */
export const PLATFORM_PLAN_NAME = "AvizorChart · Plataforma";
export const PLATFORM_MONTHLY_EUR = 29;

export interface DiscountCodeDef {
  /** Descuento porcentual sobre la tarifa base (0–100). */
  pct?: number;
  /** Precio mensual fijo en EUR (tiene prioridad sobre `pct`). */
  fixedEur?: number;
  /** Días de acceso gratuito (prueba). Si se define, es un trial, no descuento mensual. */
  trialDays?: number;
  /** Si true, el acceso gratuito es indefinido. */
  freeForever?: boolean;
  label: string;
  /** Descripción visible al usuario tras aplicar el código. */
  benefit: string;
}

/** Códigos promocionales y de prueba. */
export const DISCOUNT_CODES: Record<string, DiscountCodeDef> = {
  // ── Descuentos porcentuales ────────────────────────────────────────────
  WELCOME20:  { pct: 20, label: "Alta bienvenida −20%",        benefit: "20% de descuento en tu suscripción mensual" },
  PARTNER50:  { pct: 50, label: "Partner −50%",                benefit: "50% de descuento en tu suscripción mensual" },
  FUNDADOR10: { pct: 10, label: "Fundador −10%",               benefit: "10% de descuento en tu suscripción mensual" },
  MESA30:     { pct: 30, label: "Mesa profesional −30%",       benefit: "30% de descuento en tu suscripción mensual" },
  // ── Precio fijo ───────────────────────────────────────────────────────
  AVIZOR1999: { fixedEur: 19.99, label: "Tarifa promocional 19,99 €",   benefit: "Tarifa especial de 19,99 €/mes (precio bloqueado)" },
  PRO1999:    { fixedEur: 19.99, label: "Plan Pro promocional 19,99 €", benefit: "Tarifa especial de 19,99 €/mes (precio bloqueado)" },
  // ── Prueba gratuita temporal ──────────────────────────────────────────
  PRUEBA7:    { trialDays: 7,  pct: 100, label: "Prueba gratuita 7 días",  benefit: "7 días de acceso gratuito completo" },
  TRIAL7:     { trialDays: 7,  pct: 100, label: "Trial 7 días",            benefit: "7 días de acceso gratuito completo" },
  TRIAL14:    { trialDays: 14, pct: 100, label: "Prueba gratuita 14 días", benefit: "14 días de acceso gratuito completo" },
  PRUEBA30:   { trialDays: 30, pct: 100, label: "Prueba gratuita 30 días", benefit: "30 días de acceso gratuito completo" },
  // ── Acceso gratuito indefinido ────────────────────────────────────────
  AVIZORFREE: { freeForever: true, pct: 100, label: "Acceso gratuito indefinido", benefit: "Acceso completo gratuito sin límite de tiempo" },
  GRATIS100:  { freeForever: true, pct: 100, label: "Suscripción gratuita (admin)", benefit: "Acceso completo gratuito sin límite de tiempo" },
  EMBAJADOR:  { freeForever: true, pct: 100, label: "Embajador Avizor", benefit: "Acceso completo gratuito como embajador de la plataforma" },
};

export function normalizeDiscountCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function lookupDiscountCode(raw: string): { code: string; def: DiscountCodeDef } | null {
  const code = normalizeDiscountCode(raw);
  if (!code) {
    return null;
  }
  const def = DISCOUNT_CODES[code];
  if (!def) {
    return null;
  }
  return { code, def };
}

export function defaultRenewalDate(from = new Date()): string {
  const next = new Date(from);
  next.setMonth(next.getMonth() + 1);
  return next.toISOString().slice(0, 10);
}

export function effectiveDiscountPctForCode(def: DiscountCodeDef): number {
  if (typeof def.fixedEur === "number" && PLATFORM_MONTHLY_EUR > 0) {
    const ratio = 1 - def.fixedEur / PLATFORM_MONTHLY_EUR;
    return Math.max(0, Math.min(100, Math.round(ratio * 100)));
  }
  if (typeof def.pct === "number") {
    return Math.max(0, Math.min(100, def.pct));
  }
  return 0;
}

export function monthlyPlatformCharge(
  discountPct: number,
  appliedPromoCode = "",
): {
  base: number;
  final: number;
  discountPct: number;
  fixedPrice: boolean;
} {
  const base = PLATFORM_MONTHLY_EUR;
  const hit = appliedPromoCode ? lookupDiscountCode(appliedPromoCode) : null;
  const def = hit?.def;

  if (def && typeof def.fixedEur === "number") {
    const final = Math.max(0, Math.round(def.fixedEur * 100) / 100);
    const pct = effectiveDiscountPctForCode(def);
    return { base, final, discountPct: pct, fixedPrice: true };
  }

  const pct = def?.pct ?? (Number.isFinite(discountPct) ? discountPct : 0);
  const clamped = Math.max(0, Math.min(100, pct));
  const final = Math.round(base * (1 - clamped / 100) * 100) / 100;
  return {
    base,
    final: Number.isFinite(final) ? final : base,
    discountPct: clamped,
    fixedPrice: false,
  };
}

export function formatEurMonth(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return "0 €/mes";
  }
  return `${value.toLocaleString("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} €/mes`;
}

export function formatRenewalDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return "—";
  }
  return parsed.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function statusLabel(status: SubscriptionStatus): string {
  switch (status) {
    case "active":
      return "Activa";
    case "trial":
      return "Prueba";
    case "paused":
      return "Pausada";
    case "cancelled":
      return "Cancelada";
    case "pending":
      return "Pendiente de alta";
    default:
      return "Activa";
  }
}