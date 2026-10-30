export type SubscriptionStatus = "active" | "trial" | "paused" | "cancelled" | "pending";

/** Una sola suscripción: acceso completo a la plataforma. */
export const PLATFORM_PLAN_NAME = "AvizorChart · Plataforma";
export const PLATFORM_MONTHLY_EUR = 39;

export interface DiscountCodeDef {
  pct: number;
  label: string;
}

/** Códigos para alta / apertura de cuenta (demo local). */
export const DISCOUNT_CODES: Record<string, DiscountCodeDef> = {
  WELCOME20: { pct: 20, label: "Alta bienvenida −20%" },
  PARTNER50: { pct: 50, label: "Partner −50%" },
  FUNDADOR10: { pct: 10, label: "Fundador −10%" },
  MESA30: { pct: 30, label: "Mesa profesional −30%" },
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

export function monthlyPlatformCharge(discountPct: number): {
  base: number;
  final: number;
  discountPct: number;
} {
  const base = PLATFORM_MONTHLY_EUR;
  const pct = Number.isFinite(discountPct) ? Math.max(0, Math.min(100, discountPct)) : 0;
  const final = Math.round(base * (1 - pct / 100) * 100) / 100;
  return { base, final: Number.isFinite(final) ? final : base, discountPct: pct };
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
