import type { OrderSide } from "@/lib/replayEngine";

export function fmtArenaPrice(value: number): string {
  if (!Number.isFinite(value)) return "";
  const digits = value < 1 ? 4 : value < 10 ? 3 : 2;
  return value.toFixed(digits);
}

export function parseArenaPriceInput(raw: string): number | null {
  const v = raw.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function defaultArenaSlTp(side: OrderSide, entry: number): { sl: number; tp: number } {
  if (side === "buy") {
    return { sl: entry * 0.98, tp: entry * 1.04 };
  }
  return { sl: entry * 1.02, tp: entry * 0.96 };
}
