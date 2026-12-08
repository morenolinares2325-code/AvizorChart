"use client";

import {
  FILTER_CELL_ACTIVE,
  FILTER_CELL_IDLE,
  inputClass,
} from "@/components/screener/filters/filterUi";

export const PRICE_SLIDER_MIN = 0;
export const PRICE_SLIDER_MAX = 2000;
export const DEFAULT_PRICE_MIN_USD = 100;
export const DEFAULT_PRICE_MAX_USD = 500;

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

function parseBound(raw: string, fallback: number): number {
  const t = raw.trim();
  if (t === "") return fallback;
  const n = Number(t);
  if (!Number.isFinite(n)) return fallback;
  return clamp(Math.round(n), PRICE_SLIDER_MIN, PRICE_SLIDER_MAX);
}

function isPriceEngaged(minPrice: string, maxPrice: string): boolean {
  return minPrice.trim() !== "" || maxPrice.trim() !== "";
}

interface PriceUsdRangeSliderProps {
  minPrice: string;
  maxPrice: string;
  onChange: (min: string, max: string) => void;
  className?: string;
}

export function PriceUsdRangeSlider({
  minPrice,
  maxPrice,
  onChange,
  className = "",
}: PriceUsdRangeSliderProps) {
  const engaged = isPriceEngaged(minPrice, maxPrice);
  const hasMin = minPrice.trim() !== "";
  const hasMax = maxPrice.trim() !== "";

  const lo = hasMin ? parseBound(minPrice, DEFAULT_PRICE_MIN_USD) : PRICE_SLIDER_MIN;
  const hi = hasMax ? parseBound(maxPrice, DEFAULT_PRICE_MAX_USD) : PRICE_SLIDER_MAX;
  const sliderLo = hasMin && hasMax ? Math.min(lo, hi) : lo;
  const sliderHi = hasMin && hasMax ? Math.max(lo, hi) : hi;

  const span = PRICE_SLIDER_MAX - PRICE_SLIDER_MIN;
  const leftPct = ((sliderLo - PRICE_SLIDER_MIN) / span) * 100;
  const widthPct = ((sliderHi - sliderLo) / span) * 100;

  const thumbAccent = engaged
    ? "[&::-webkit-slider-thumb]:bg-emerald-600 [&::-moz-range-thumb]:bg-emerald-600"
    : "[&::-webkit-slider-thumb]:bg-accent-400 [&::-moz-range-thumb]:bg-accent-400";

  const rangeInputClass = [
    "pointer-events-none absolute inset-0 z-20 h-4 w-full appearance-none bg-transparent",
    "[&::-webkit-slider-runnable-track]:h-0",
    "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:relative [&::-webkit-slider-thumb]:z-30",
    "[&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:cursor-grab",
    "[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full",
    "[&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-emerald-700",
    "[&::-webkit-slider-thumb]:active:cursor-grabbing",
    "[&::-moz-range-track]:h-0",
    "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:relative [&::-moz-range-thumb]:z-30",
    "[&::-moz-range-thumb]:h-2.5 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:cursor-grab",
    "[&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-emerald-700",
    "[&::-moz-range-thumb]:active:cursor-grabbing",
    thumbAccent,
  ].join(" ");

  function commitRange(nextLo: number, nextHi: number) {
    const a = Math.min(nextLo, nextHi);
    const b = Math.max(nextLo, nextHi);
    onChange(String(a), String(b));
  }

  function setMinThumb(next: number) {
    const v = clamp(Math.round(next), PRICE_SLIDER_MIN, PRICE_SLIDER_MAX);
    const currentHi = hasMax ? sliderHi : v;
    commitRange(v, Math.max(v, currentHi));
  }

  function setMaxThumb(next: number) {
    const v = clamp(Math.round(next), PRICE_SLIDER_MIN, PRICE_SLIDER_MAX);
    const currentLo = hasMin ? sliderLo : v;
    commitRange(Math.min(v, currentLo), v);
  }

  function onMinInput(raw: string) {
    onChange(raw, maxPrice);
  }

  function onMaxInput(raw: string) {
    onChange(minPrice, raw);
  }

  function normalizeMin() {
    const t = minPrice.trim();
    if (t === "") {
      onChange("", maxPrice);
      return;
    }
    const n = parseBound(minPrice, DEFAULT_PRICE_MIN_USD);
    const mx = hasMax ? parseBound(maxPrice, DEFAULT_PRICE_MAX_USD) : n;
    commitRange(n, Math.max(n, mx));
  }

  function normalizeMax() {
    const t = maxPrice.trim();
    if (t === "") {
      onChange(minPrice, "");
      return;
    }
    const n = parseBound(maxPrice, DEFAULT_PRICE_MAX_USD);
    const mn = hasMin ? parseBound(minPrice, DEFAULT_PRICE_MIN_USD) : n;
    commitRange(Math.min(n, mn), n);
  }

  const numberInputClass = `${inputClass} h-8 w-[4.25rem] shrink-0 px-1.5 py-0 text-[11px]`;

  return (
    <div
      className={`flex min-h-[42px] flex-col justify-center gap-1 rounded border px-2 py-1.5 transition-colors ${
        engaged ? FILTER_CELL_ACTIVE : FILTER_CELL_IDLE
      } ${className}`}
    >
      <div className="flex items-center gap-2">
        <div className="flex shrink-0 items-center gap-0.5">
          <span className="text-[10px] text-zinc-500">$</span>
          <input
            type="number"
            min={PRICE_SLIDER_MIN}
            max={PRICE_SLIDER_MAX}
            step={1}
            value={minPrice}
            placeholder="Mín"
            onChange={(e) => onMinInput(e.target.value)}
            onBlur={normalizeMin}
            className={numberInputClass}
            aria-label="Precio mínimo USD"
          />
        </div>

        <div className="relative min-w-[4rem] flex-1">
          <div className="absolute left-0 right-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-[#ddd8c4]" />
          <div
            className={`absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full ${
              engaged ? "bg-emerald-600/75" : "bg-accent-500/60"
            }`}
            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
          />
          <input
            type="range"
            min={PRICE_SLIDER_MIN}
            max={PRICE_SLIDER_MAX}
            step={1}
            value={sliderLo}
            onChange={(e) => setMinThumb(Number(e.target.value))}
            className={`${rangeInputClass} z-[21]`}
            aria-label="Precio mínimo deslizador"
          />
          <input
            type="range"
            min={PRICE_SLIDER_MIN}
            max={PRICE_SLIDER_MAX}
            step={1}
            value={sliderHi}
            onChange={(e) => setMaxThumb(Number(e.target.value))}
            className={`${rangeInputClass} z-[22]`}
            aria-label="Precio máximo deslizador"
          />
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <span className="text-[10px] text-zinc-500">$</span>
          <input
            type="number"
            min={PRICE_SLIDER_MIN}
            max={PRICE_SLIDER_MAX}
            step={1}
            value={maxPrice}
            placeholder="Máx"
            onChange={(e) => onMaxInput(e.target.value)}
            onBlur={normalizeMax}
            className={numberInputClass}
            aria-label="Precio máximo USD"
          />
        </div>

        {engaged ? (
          <button
            type="button"
            title="Quitar filtro de precio"
            onClick={() => onChange("", "")}
            className="shrink-0 rounded px-1.5 text-[10px] text-[#8a7a60] hover:bg-[var(--border)] hover:text-[#2a2418]"
          >
            ×
          </button>
        ) : null}
      </div>
    </div>
  );
}
