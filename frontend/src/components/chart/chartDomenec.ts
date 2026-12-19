import type { OhlcBar } from "@/lib/chartMath";
import { williamsR } from "@/lib/chartMath";

export const DOMENEC_DEFAULT = "#808080";

export const DOMENEC_LEGEND = [
  { color: "#00ff00", label: "Verde: rebote en zona bajista" },
  { color: "#78b946", label: "Verde claro: impulso alcista" },
  { color: "#466446", label: "Verde oscuro: tendencia alcista" },
  { color: "#fffa00", label: "Amarillo: debilitamiento alcista" },
  { color: "#fa8c00", label: "Naranja: debilitamiento bajista" },
  { color: "#ff0000", label: "Rojo: presión vendedora" },
  { color: "#d23c82", label: "Rosa: retroceso bajista" },
  { color: "#642832", label: "Marrón: bajista fuerte" },
  { color: "#00ffff", label: "Cian: rebote alcista débil" },
  { color: "#1eb4e6", label: "Azul claro: rebote bajista débil" },
  { color: "#ff00ff", label: "Cruce bajista del %R −50" },
  { color: "#000096", label: "Cruce alcista del %R −50" },
] as const;

const WPR_LEN = 40;
const ADX_LEN = 7;

let cachedKey = "";
let cachedColors: string[] = [];

function rmaPine(values: Array<number | null>, period: number): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  let seed = 0;
  let count = 0;
  let prev: number | null = null;
  for (let i = 0; i < values.length; i += 1) {
    const value = values[i];
    if (value == null || !Number.isFinite(value)) {
      out[i] = prev;
      continue;
    }
    if (prev == null) {
      seed += value;
      count += 1;
      if (count === period) {
        prev = seed / period;
        out[i] = prev;
      }
      continue;
    }
    prev = (prev * (period - 1) + value) / period;
    out[i] = prev;
  }
  return out;
}

function dirmovAdx(values: OhlcBar[], period: number): Array<number | null> {
  const tr: Array<number | null> = values.map(() => null);
  const plusDm: Array<number | null> = values.map(() => null);
  const minusDm: Array<number | null> = values.map(() => null);
  for (let i = 1; i < values.length; i += 1) {
    const high = values[i][3];
    const low = values[i][2];
    const prevHigh = values[i - 1][3];
    const prevLow = values[i - 1][2];
    const prevClose = values[i - 1][1];
    const up = high - prevHigh;
    const down = prevLow - low;
    tr[i] = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
    plusDm[i] = up > down && up > 0 ? up : 0;
    minusDm[i] = down > up && down > 0 ? down : 0;
  }
  const atr = rmaPine(tr, period);
  const plusSmooth = rmaPine(plusDm, period);
  const minusSmooth = rmaPine(minusDm, period);
  const dx: Array<number | null> = values.map(() => null);
  for (let i = 0; i < values.length; i += 1) {
    const range = atr[i];
    const plus = plusSmooth[i];
    const minus = minusSmooth[i];
    if (range == null || plus == null || minus == null || range === 0) {
      continue;
    }
    const plusDi = (100 * plus) / range;
    const minusDi = (100 * minus) / range;
    const sum = plusDi + minusDi;
    dx[i] = 100 * (Math.abs(plusDi - minusDi) / (sum === 0 ? 1 : sum));
  }
  return rmaPine(dx, period);
}

function colorOf(wpr: number, prevWpr: number, adx: number, prevAdx: number): string {
  let color = DOMENEC_DEFAULT;
  if (wpr < -50 && adx >= prevAdx && wpr > prevWpr) {
    color = "#00ff00";
  }
  if (wpr > -50 && wpr < -27 && adx >= prevAdx && wpr > prevWpr) {
    color = "#78b946";
  }
  if (wpr > -27 && adx >= prevAdx && wpr > prevWpr) {
    color = "#466446";
  }
  if (wpr > -50 && adx <= prevAdx && wpr < prevWpr) {
    color = "#fffa00";
  }
  if (wpr < -50 && adx <= prevAdx && wpr < prevWpr) {
    color = "#fa8c00";
  }
  if (wpr > -50 && adx >= prevAdx && wpr < prevWpr) {
    color = "#ff0000";
  }
  if (wpr < -50 && wpr > -72 && adx >= prevAdx && wpr < prevWpr) {
    color = "#d23c82";
  }
  if (wpr < -72 && adx >= prevAdx && wpr < prevWpr) {
    color = "#642832";
  }
  if (wpr < -50 && adx <= prevAdx && wpr > prevWpr) {
    color = "#00ffff";
  }
  if (wpr > -50 && adx <= prevAdx && wpr > prevWpr) {
    color = "#1eb4e6";
  }
  if (prevWpr > -50 && wpr < -50) {
    color = "#ff00ff";
  }
  if (prevWpr < -50 && wpr > -50) {
    color = "#000096";
  }
  return color;
}

export function domenecCandleColors(values: OhlcBar[]): string[] {
  const last = values[values.length - 1];
  const key = `${values.length}:${values[0]?.[1] ?? 0}:${last?.[0] ?? 0}:${last?.[1] ?? 0}:${last?.[3] ?? 0}`;
  if (key === cachedKey) {
    return cachedColors;
  }
  const wpr = williamsR(values, WPR_LEN);
  const adx = dirmovAdx(values, ADX_LEN);
  const colors = values.map((_, i) => {
    const now = wpr[i];
    const prevWpr = wpr[i - 1];
    const nowAdx = adx[i];
    const prevAdx = adx[i - 1];
    if (
      now == null ||
      prevWpr == null ||
      nowAdx == null ||
      prevAdx == null ||
      !Number.isFinite(now) ||
      !Number.isFinite(prevWpr) ||
      !Number.isFinite(nowAdx) ||
      !Number.isFinite(prevAdx)
    ) {
      return DOMENEC_DEFAULT;
    }
    return colorOf(now, prevWpr, nowAdx, prevAdx);
  });
  cachedKey = key;
  cachedColors = colors;
  return colors;
}
