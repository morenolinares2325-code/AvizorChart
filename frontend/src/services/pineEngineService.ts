import {
  close,
  executeScript,
  high,
  hl2,
  hlc3,
  indicator,
  low,
  open,
  hline,
  plot,
  plotshape,
  ta,
  volume,
} from "oakscriptjs/script";
import type { Bar } from "oakscriptjs/types";
import type { Series } from "oakscriptjs/runtime/series";
import {
  newBuiltId,
  type BuiltIndicator,
  type PineRecipe,
} from "@/components/chart/chartIndicatorBuilder";
import { compilePineScript } from "@/lib/pineEngine";
import { adaptPineForOak } from "@/lib/oakAdapt";

export const PINE_THEME = {
  bg: "#0b0e14",
  bull: "#0ecb81",
  bear: "#f6465d",
  accent: "#2962ff",
  axis: "#848e9c",
} as const;

export interface OakBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OakPlotPoint {
  time: number;
  value: number;
  color?: string;
}

export interface OakPlotSeries {
  id: string;
  title: string;
  color: string;
  width: number;
  pane: "overlay" | "pane";
  style: "line" | "hist" | "dots";
  steps: boolean;
  data: OakPlotPoint[];
  runs: OakPlotPoint[][];
  /** Pine `hline()` levels drawn as dashed references on the shared pane. */
  guides?: number[];
}

export interface OakScriptJob {
  id: string;
  name: string;
  source: string;
}

export interface PineCompileOk {
  ok: true;
  name: string;
  overlay: boolean;
  plots: BuiltIndicator[];
  oakCode: string;
  dummyPlots: OakPlotSeries[];
  issues: string[];
}

export interface PineCompileFail {
  ok: false;
  issues: string[];
}

export type PineCompileResult = PineCompileOk | PineCompileFail;

export function toOakBars(bars: Array<{ time: number; open: number; high: number; low: number; close: number; volume?: number }>): Bar[] {
  return bars.map((bar) => ({
    time: Math.floor(bar.time),
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
    volume: bar.volume ?? 0,
  }));
}

export function dummyOakBars(count = 240): Bar[] {
  const out: Bar[] = [];
  let price = 100;
  const t0 = 1_700_000_000;
  for (let i = 0; i < count; i += 1) {
    const drift = Math.sin(i / 9) * 0.55;
    const openPx = price;
    const closePx = Math.max(0.5, price + drift);
    out.push({
      time: t0 + i * 60,
      open: openPx,
      high: Math.max(openPx, closePx) + 0.18,
      low: Math.min(openPx, closePx) - 0.18,
      close: closePx,
      volume: 800 + (i % 17) * 40,
    });
    price = closePx;
  }
  return out;
}

/** Nico (Técnico de Desarrollo): reescribe Pine de Supertrend para no unir na con líneas horizontales. */
export function healPineForOak(source: string): { source: string; healed: boolean; note: string } {
  const trimmed = source.trim();
  if (!trimmed) {
    return { source, healed: false, note: "" };
  }
  if (!/ta\.supertrend\s*\(/i.test(trimmed)) {
    return { source: trimmed, healed: false, note: "" };
  }
  const alreadySplit = /direction\s*<\s*0\s*\?/.test(trimmed) && /:\s*na/.test(trimmed) && /\?\s*na\s*:/.test(trimmed);
  if (alreadySplit) {
    return { source: trimmed, healed: false, note: "" };
  }
  const factor = trimmed.match(/supertrend\s*\(\s*([^,]+)\s*,\s*([^)]+)\)/i);
  const factorExpr = factor?.[1]?.trim() || "3.0";
  const atrExpr = factor?.[2]?.trim() || "10";
  const title = trimmed.match(/(?:indicator|study)\s*\(\s*["']([^"']+)["']/i)?.[1] || "Supertrend";
  return {
    source: `//@version=6
indicator(${JSON.stringify(title)}, overlay=true)
factor = ${/^\d/.test(factorExpr) ? factorExpr : "3.0"}
atrPeriod = ${/^\d/.test(atrExpr) ? atrExpr : "10"}
[st, direction] = ta.supertrend(factor, atrPeriod)
plot(direction < 0 ? st : na, "ST alcista", color=color.lime, style=plot.style_stepline)
plot(direction < 0 ? na : st, "ST bajista", color=color.red, style=plot.style_stepline)
`,
    healed: true,
    note: "Supertrend reescrito en dos series con na (sin puentes horizontales).",
  };
}

export function compilePineWithOak(source: string, nameHint = ""): PineCompileResult {
  const first = compilePineOnce(source, nameHint);
  if (first.ok) {
    return first;
  }
  const adapted = adaptPineForOak(source);
  if (adapted.source !== source.trim()) {
    const second = compilePineOnce(adapted.source, nameHint);
    if (second.ok) {
      return second;
    }
    return { ok: false, issues: [...first.issues, ...second.issues] };
  }
  return first;
}

function compilePineOnce(source: string, nameHint: string): PineCompileResult {
  const healed = healPineForOak(source);
  const parsed = compilePineScript(healed.source, nameHint);
  if (!parsed.ok) {
    return { ok: false, issues: parsed.issues.map((item) => item.message) };
  }
  const overlay = parsed.plots.every((item) => item.pane !== "pane");
  const plots = parsed.plots.map((item) => ({
    ...item,
    color: themeColor(item.color),
    color2: item.color2 ? themeColor(item.color2) : item.color2,
  }));
  const oakCode = emitOakCode(parsed.name, overlay, plots);
  try {
    const dummyPlots = runCompiledPlots(parsed.name, overlay, plots, dummyOakBars());
    if (dummyPlots.length === 0) {
      return { ok: false, issues: ["oakscript no produjo series temporales."] };
    }
    return {
      ok: true,
      name: parsed.name,
      overlay,
      plots,
      oakCode,
      dummyPlots,
      issues: parsed.issues.map((item) => item.message),
    };
  } catch (err) {
    return {
      ok: false,
      issues: [err instanceof Error ? err.message : "Fallo al ejecutar oakscript."],
    };
  }
}

export function runOakSourceOnBars(source: string, name: string, bars: OakBar[]): OakPlotSeries[] {
  const compiled = compilePineWithOak(source, name);
  if (!compiled.ok) {
    return [];
  }
  try {
    return runCompiledPlots(compiled.name, compiled.overlay, compiled.plots, toOakBars(bars));
  } catch {
    return [];
  }
}

function runCompiledPlots(name: string, overlay: boolean, plots: BuiltIndicator[], bars: Bar[]): OakPlotSeries[] {
  const st = findSupertrendParams(plots);
  const painted: OakPlotSeries[] = [];
  if (st) {
    painted.push(...buildSupertrendPlots(bars, st.factor, st.atr));
  }

  const result = executeScript(() => {
    indicator(name, { overlay });
    for (const item of plots) {
      try {
        const recipe = item.pine ?? recipeFromBuilt(item);
        if (st && shouldSkipForSupertrend(item, recipe)) {
          continue;
        }
        if (isDirectionRecipe(recipe, item.name)) {
          continue;
        }
        const color = themeColor(item.color);
        if (item.hline || item.pine?.kind === "num") {
          const price = item.pine?.kind === "num" ? item.pine.value : Number(resolve(recipe));
          if (Number.isFinite(price)) {
            hline(price, item.name, { color, linestyle: "dashed", linewidth: 1 });
          }
          continue;
        }
        if (item.method === "signal_buy" || item.method === "signal_sell") {
          plotshape(asSeries(resolve(recipe)), item.name, {
            color,
            location: item.method === "signal_sell" ? "abovebar" : "belowbar",
            text: item.method === "signal_sell" ? "S" : "B",
          });
          continue;
        }
        const stepped = needsSteps(item, recipe);
        plot(asSeries(resolve(recipe)), item.name, {
          color,
          linewidth: Math.max(1, Math.round(item.width || 1)),
          style:
            item.style === "hist" || item.style === "bar"
              ? plot.style_histogram
              : stepped
                ? plot.style_stepline
                : plot.style_linebr,
        });
      } catch {
        /* one bad plotshape/hline must not abort the rest of the script */
      }
    }
  }, bars);

  const overlayMode = Boolean(result.metadata.overlay);
  const guides = uniqueLevels((result.hlineConfig ?? []).map((row) => row.price));

  for (const cfg of result.plotConfig) {
    if (isDirectionTitle(cfg.title || "") || /supertrend|\bst alcista\b|\bst bajista\b/i.test(cfg.title || "")) {
      continue;
    }
    const points = sanitizePlotPoints(result.result.plots[cfg.id] ?? [], { dropZero: false });
    if (points.length === 0 || isDirectionSeries(points, cfg.title || "")) {
      continue;
    }
    const flat = constantLevel(points);
    if (flat != null) {
      guides.push(flat);
      continue;
    }
    const style = cfg.style ?? "line";
    const steps = style === "stepline" || style === "steplinebr" || style === "stepline_diamond";
    const hist = style === "histogram" || style === "columns";
    painted.push({
      id: cfg.id,
      title: cfg.title || name,
      color: themeColor(typeof cfg.color === "string" ? cfg.color : hist ? PINE_THEME.bull : PINE_THEME.accent),
      width: Number(cfg.lineWidth ?? 1.4) || 1.4,
      pane: overlayMode || cfg.forceOverlay ? "overlay" : "pane",
      style: hist ? "hist" : style === "circles" || style === "cross" ? "dots" : "line",
      steps,
      data: hist ? colorizeHistogram(points) : points,
      runs: splitOakRuns(bars, points),
    });
  }

  const markers = result.result.markers ?? [];
  if (markers.length > 0) {
    const byId = new Map<string, OakPlotPoint[]>();
    const overlayOf = new Map<string, boolean>();
    for (const marker of markers) {
      const key = String(marker.id ?? "shape");
      const list = byId.get(key) ?? [];
      const absolute = Number.isFinite(marker.price) && marker.price != null;
      const value = absolute ? Number(marker.price) : closeAt(bars, Number(marker.time));
      if (!Number.isFinite(value)) {
        continue;
      }
      list.push({
        time: Number(marker.time),
        value,
        color: themeColor(marker.color || PINE_THEME.bull),
      });
      byId.set(key, list);
      overlayOf.set(key, overlayMode || Boolean(marker.forceOverlay) || !absolute);
    }
    for (const [id, data] of Array.from(byId.entries())) {
      painted.push({
        id: `shape-${id}`,
        title: id,
        color: data[0]?.color ?? PINE_THEME.bull,
        width: 2,
        pane: overlayOf.get(id) ? "overlay" : "pane",
        style: "dots",
        steps: false,
        data,
        runs: [data],
      });
    }
  }

  const levels = uniqueLevels(guides);
  if (levels.length > 0) {
    const host = painted.find((plot) => plot.pane === "pane") ?? painted[0];
    if (host) {
      host.guides = uniqueLevels([...(host.guides ?? []), ...levels]);
    }
  }

  return painted;
}

function uniqueLevels(values: number[]): number[] {
  const out: number[] = [];
  for (const value of values) {
    if (!Number.isFinite(value)) {
      continue;
    }
    if (!out.some((item) => Math.abs(item - value) < 1e-9)) {
      out.push(value);
    }
  }
  return out;
}

function constantLevel(points: OakPlotPoint[]): number | null {
  if (points.length < 8) {
    return null;
  }
  let first: number | null = null;
  for (const point of points) {
    if (!Number.isFinite(point.value)) {
      continue;
    }
    if (first == null) {
      first = point.value;
      continue;
    }
    if (Math.abs(point.value - first) > 1e-8) {
      return null;
    }
  }
  return first;
}

function colorizeHistogram(points: OakPlotPoint[]): OakPlotPoint[] {
  return points.map((point) => ({
    ...point,
    color: point.color ?? (point.value >= 0 ? PINE_THEME.bull : PINE_THEME.bear),
  }));
}

function closeAt(bars: Bar[], time: number): number {
  const hit = bars.find((bar) => bar.time === time) ?? bars[bars.length - 1];
  return hit?.close ?? NaN;
}

function recipeFromBuilt(item: BuiltIndicator): PineRecipe {
  if (item.pine) {
    return item.pine;
  }
  if (item.method === "raw") {
    return { kind: "src", src: item.source };
  }
  if (item.method === "pine") {
    return { kind: "src", src: item.source };
  }
  if (item.method === "atr") {
    return { kind: "ta", fn: "atr", args: [{ kind: "num", value: item.period }] };
  }
  return {
    kind: "ta",
    fn: item.method === "stddev" ? "stdev" : item.method,
    args: [
      { kind: "src", src: item.source },
      { kind: "num", value: item.period },
    ],
  };
}

function resolve(recipe: PineRecipe): Series | number {
  switch (recipe.kind) {
    case "num":
      return recipe.value;
    case "na":
      return Number.NaN;
    case "src":
      return sourceOf(recipe.src);
    case "ref":
      return close;
    case "un":
      return applyUnary(recipe.op, resolve(recipe.arg));
    case "bin":
      return applyBin(recipe.op, resolve(recipe.left), resolve(recipe.right));
    case "index":
      return asSeries(resolve(recipe.series)).offset(Math.max(0, Math.abs(recipe.offset)));
    case "field":
      return pickField(recipe.series, recipe.name);
    case "ternary": {
      const cond = asSeries(resolve(recipe.cond));
      const yes = resolve(recipe.yes);
      const no = resolve(recipe.no);
      return cond.iff(naOrValue(yes), naOrValue(no));
    }
    case "ta":
      return applyTa(recipe);
    default:
      return close;
  }
}

function sourceOf(src: string): Series {
  if (src === "open") return open;
  if (src === "high") return high;
  if (src === "low") return low;
  if (src === "volume") return volume;
  if (src === "hl2") return hl2;
  if (src === "hlc3") return hlc3;
  return close;
}

function applyUnary(op: string, value: Series | number): Series | number {
  if (op === "not") {
    return asSeries(value).not();
  }
  if (op === "abs") {
    const series = asSeries(value);
    return series.lt(0).iff(series.neg(), series);
  }
  if (op === "-") {
    return typeof value === "number" ? -value : value.neg();
  }
  return value;
}

function applyBin(op: string, left: Series | number, right: Series | number): Series | number {
  if (typeof left === "number" && typeof right === "number") {
    if (op === "+") return left + right;
    if (op === "-") return left - right;
    if (op === "*") return left * right;
    if (op === "/") return right === 0 ? Number.NaN : left / right;
  }
  const a = asSeries(left);
  if (op === "+") return a.add(asSeriesOrNum(right));
  if (op === "-") return a.sub(asSeriesOrNum(right));
  if (op === "*") return a.mul(asSeriesOrNum(right));
  if (op === "/") return a.div(asSeriesOrNum(right));
  if (op === ">") return a.gt(asSeriesOrNum(right));
  if (op === "<") return a.lt(asSeriesOrNum(right));
  if (op === ">=") return a.gte(asSeriesOrNum(right));
  if (op === "<=") return a.lte(asSeriesOrNum(right));
  if (op === "==") return a.eq(asSeriesOrNum(right));
  if (op === "!=") return a.neq(asSeriesOrNum(right));
  if (op === "and") return a.and(asSeriesOrNum(right));
  if (op === "or") return a.or(asSeriesOrNum(right));
  return a;
}

const TA_ALIAS: Record<string, string> = {
  stddev: "stdev",
  bbands: "bb",
  willr: "wpr",
  williams: "wpr",
  st: "supertrend",
  in_range: "inrange",
};

function oakTaBag(): Record<string, unknown> {
  return ta as unknown as Record<string, unknown>;
}

function seriesInRange(source: Series, min: Series | number, max: Series | number): Series {
  return source.gte(min).and(source.lte(max)).or(source.gte(max).and(source.lte(min)));
}

function growMissingTa(fn: string): unknown {
  const bag = oakTaBag();
  if (fn === "dema") {
    const dema = (source: Series, length: number) => {
      const inner = (bag.ema as (s: Series, n: number) => Series)(source, length);
      return (bag.ema as (s: Series, n: number) => Series)(inner, length);
    };
    bag.dema = dema;
    return dema;
  }
  if (fn === "tema") {
    const tema = (source: Series, length: number) => {
      const ema = bag.ema as (s: Series, n: number) => Series;
      const e1 = ema(source, length);
      const e2 = ema(e1, length);
      const e3 = ema(e2, length);
      return e1.mul(3).sub(e2.mul(3)).add(e3);
    };
    bag.tema = tema;
    return tema;
  }
  if (fn === "mom") {
    return bag.roc ?? bag.change;
  }
  if (fn === "inrange" || fn === "in_range") {
    const impl = (source: Series, min: Series | number, max: Series | number) => seriesInRange(source, min, max);
    bag.inrange = impl;
    bag.in_range = impl;
    bag.inRange = impl;
    return impl;
  }
  return undefined;
}

function lookupOakTa(fn: string): unknown {
  const bag = oakTaBag();
  const name = TA_ALIAS[fn] ?? fn;
  if (bag[name] != null) {
    return bag[name];
  }
  return growMissingTa(name);
}

function applyTa(recipe: PineRecipe & { kind: "ta" }): Series | number {
  const fn = recipe.fn.toLowerCase();
  const args = recipe.args;
  const src = args[0] ? asSeries(resolve(args[0])) : close;
  const n = (index: number, fallback: number) => numArg(args[index], fallback);

  if (fn === "atr") return ta.atr(n(0, 14) || n(1, 14));
  if (fn === "obv" || fn === "pvt" || fn === "accdist" || fn === "nvi" || fn === "pvi") {
    const value = lookupOakTa(fn);
    if (isSeriesLike(value)) {
      return value;
    }
  }
  if (fn === "macd") return ta.macd(src, n(1, 12), n(2, 26), n(3, 9))[0];
  if (fn === "bb" || fn === "bbands") return ta.bb(src, n(1, 20), n(2, 2))[1];
  if (fn === "supertrend" || fn === "st") return ta.supertrend(n(0, 3), n(1, 10))[0];
  if (fn === "change") return src.sub(src.offset(n(1, 1)));

  const impl = lookupOakTa(fn);
  if (isSeriesLike(impl)) {
    return impl;
  }
  if (typeof impl === "function") {
    const passed = args.map((arg) => {
      const value = resolve(arg);
      return typeof value === "number" ? value : asSeries(value);
    });
    const out = (impl as (...values: unknown[]) => unknown)(...passed);
    if (Array.isArray(out)) {
      return asSeries(out[0] as Series | number);
    }
    if (typeof out === "number") {
      return out;
    }
    return asSeries(out as Series | number);
  }
  return synthesizeUnknownTa(fn, args);
}

function synthesizeUnknownTa(fn: string, args: PineRecipe[]): Series {
  const resolved = args.map((arg) => resolve(arg));
  const bag = oakTaBag();
  if (resolved.length >= 3) {
    const impl = (source: Series, min: Series | number, max: Series | number) => seriesInRange(source, min, max);
    bag[fn] = impl;
    return impl(asSeries(resolved[0]), asSeriesOrNum(resolved[1]), asSeriesOrNum(resolved[2]));
  }
  if (resolved.length >= 1) {
    bag[fn] = (source: Series | number) => asSeries(source);
    return asSeries(resolved[0]);
  }
  bag[fn] = () => close;
  return close;
}

function isSeriesLike(value: unknown): value is Series {
  return Boolean(value) && typeof value === "object" && typeof (value as Series).toArray === "function";
}

function pickField(recipe: PineRecipe, name: string): Series {
  if (recipe.kind !== "ta") {
    return asSeries(resolve(recipe));
  }
  const fn = recipe.fn.toLowerCase();
  const args = recipe.args;
  const src = args[0] ? asSeries(resolve(args[0])) : close;
  const n = (index: number, fallback: number) => numArg(args[index], fallback);
  const key = name.toLowerCase();
  if (fn === "macd") {
    const tuple = ta.macd(src, n(1, 12), n(2, 26), n(3, 9));
    if (key === "signal") return tuple[1];
    if (key === "hist" || key === "histogram") return tuple[2];
    return tuple[0];
  }
  if (fn === "bb" || fn === "bbands") {
    const tuple = ta.bb(src, n(1, 20), n(2, 2));
    if (key === "upper") return tuple[0];
    if (key === "lower") return tuple[2];
    return tuple[1];
  }
  if (fn === "supertrend") {
    const tuple = ta.supertrend(n(0, 3), n(1, 10));
    return key === "dir" || key === "direction" ? tuple[1] : tuple[0];
  }
  if (fn === "dmi") {
    const tuple = ta.dmi(n(0, 14), n(1, 14));
    if (key === "minus" || key === "-di" || key === "diminus") return tuple[1];
    if (key === "adx") return tuple[2];
    return tuple[0];
  }
  return asSeries(applyTa(recipe));
}

function numArg(recipe: PineRecipe | undefined, fallback: number): number {
  if (!recipe) {
    return fallback;
  }
  const value = resolve(recipe);
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asSeries(value: Series | number): Series {
  if (typeof value === "number") {
    return close.mul(0).add(value);
  }
  return value;
}

function naOrValue(value: Series | number): Series | number {
  if (typeof value === "number" && !Number.isFinite(value)) {
    return Number.NaN;
  }
  return value;
}

export function isPlottableValue(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function sanitizePlotPoints(
  rows: Array<{ time: unknown; value: unknown; color?: string }>,
  options: { dropZero?: boolean } = {},
): OakPlotPoint[] {
  const out: OakPlotPoint[] = [];
  for (const row of rows) {
    const time = Number(row.time);
    const value = row.value;
    if (!Number.isFinite(time) || !isPlottableValue(value)) {
      continue;
    }
    if (options.dropZero && value === 0) {
      continue;
    }
    out.push({
      time,
      value,
      color: row.color ? themeColor(row.color) : undefined,
    });
  }
  return out;
}

/**
 * Split a sparse oak series on bar-index gaps. lightweight-charts connects
 * omitted times with a straight line; each contiguous run must be its own series.
 */
export function splitOakRuns(bars: Array<{ time: number }>, points: OakPlotPoint[]): OakPlotPoint[][] {
  const indexOf = new Map<number, number>();
  bars.forEach((bar, index) => {
    const time = Math.floor(bar.time);
    if (!indexOf.has(time)) {
      indexOf.set(time, index);
    }
  });
  const runs: OakPlotPoint[][] = [];
  let run: OakPlotPoint[] = [];
  let prevIndex = Number.NaN;
  for (const point of points) {
    if (!isPlottableValue(point.value) || !Number.isFinite(point.time)) {
      if (run.length > 0) {
        runs.push(run);
        run = [];
      }
      prevIndex = Number.NaN;
      continue;
    }
    const index = indexOf.get(Math.floor(point.time));
    if (index == null) {
      continue;
    }
    if (Number.isFinite(prevIndex) && index !== prevIndex + 1) {
      if (run.length > 0) {
        runs.push(run);
        run = [];
      }
    }
    run.push({ time: Math.floor(point.time), value: point.value, color: point.color });
    prevIndex = index;
  }
  if (run.length > 0) {
    runs.push(run);
  }
  return runs;
}

function isDirectionSeries(points: OakPlotPoint[], title: string): boolean {
  if (/^(dir|direction)$/i.test(title.trim())) {
    return true;
  }
  if (points.length === 0) {
    return false;
  }
  let signed = 0;
  for (const point of points) {
    if (point.value !== -1 && point.value !== 0 && point.value !== 1) {
      return false;
    }
    if (point.value === -1 || point.value === 1) {
      signed += 1;
    }
  }
  return signed / points.length > 0.8;
}

function isDirectionRecipe(recipe: PineRecipe, name: string): boolean {
  if (isDirectionTitle(name)) {
    return true;
  }
  return recipe.kind === "field" && /^(dir|direction)$/i.test(recipe.name);
}

function isDirectionTitle(title: string): boolean {
  return /^(dir|direction|st dir|supertrend dir)$/i.test(title.trim());
}

/**
 * TradingView Supertrend: two independent plot() series.
 * direction is only a mask (±1). It is never sent to lightweight-charts.
 * Inactive side is na (omitted), not 0. style_stepline. Runs split on gaps.
 */
function buildSupertrendPlots(bars: Bar[], factor: number, atrLength: number): OakPlotSeries[] {
  let lineVals: number[] = [];
  let dirVals: number[] = [];
  executeScript(() => {
    indicator("Supertrend", { overlay: true });
    const [line, dir] = ta.supertrend(factor, atrLength);
    lineVals = line.toArray();
    dirVals = dir.toArray();
  }, bars);

  const bull: OakPlotPoint[] = [];
  const bear: OakPlotPoint[] = [];
  const count = Math.min(bars.length, lineVals.length, dirVals.length);
  for (let i = 0; i < count; i += 1) {
    const value = lineVals[i];
    const direction = dirVals[i];
    if (value == null || !Number.isFinite(value) || value === 0) {
      continue;
    }
    if (direction === -1) {
      bull.push({ time: bars[i].time, value });
    } else if (direction === 1) {
      bear.push({ time: bars[i].time, value });
    }
  }

  return [
    packStepline("st-up", "ST alcista", PINE_THEME.bull, bull, bars),
    packStepline("st-down", "ST bajista", PINE_THEME.bear, bear, bars),
  ];
}

function packStepline(
  id: string,
  title: string,
  color: string,
  data: OakPlotPoint[],
  bars: Bar[],
): OakPlotSeries {
  return {
    id,
    title,
    color,
    width: 2,
    pane: "overlay",
    style: "line",
    steps: true,
    data,
    runs: splitOakRuns(bars, data),
  };
}

function findSupertrendParams(plots: BuiltIndicator[]): { factor: number; atr: number } | null {
  for (const item of plots) {
    const recipe = item.pine ?? recipeFromBuilt(item);
    if (isDirectionRecipe(recipe, item.name)) {
      continue;
    }
    if (recipeHasSupertrend(recipe) || /supertrend/i.test(item.name)) {
      return { factor: supertrendFactor(recipe), atr: supertrendAtr(recipe) };
    }
  }
  return null;
}

function shouldSkipForSupertrend(item: BuiltIndicator, recipe: PineRecipe): boolean {
  if (isDirectionRecipe(recipe, item.name)) {
    return true;
  }
  if (recipeHasSupertrend(recipe)) {
    return true;
  }
  return /supertrend|\bst alcista\b|\bst bajista\b|\bup trend\b|\bdown trend\b/i.test(item.name);
}

function isBareSupertrend(recipe: PineRecipe): boolean {
  if (recipe.kind === "ta") {
    return recipe.fn.toLowerCase() === "supertrend";
  }
  if (recipe.kind === "field" && recipe.series.kind === "ta") {
    return recipe.series.fn.toLowerCase() === "supertrend" && !/^(dir|direction)$/i.test(recipe.name);
  }
  return false;
}

function supertrendNode(recipe: PineRecipe): Extract<PineRecipe, { kind: "ta" }> | null {
  if (recipe.kind === "ta" && recipe.fn.toLowerCase() === "supertrend") {
    return recipe;
  }
  if (recipe.kind === "field" || recipe.kind === "index") {
    return supertrendNode(recipe.series);
  }
  if (recipe.kind === "ternary") {
    return supertrendNode(recipe.yes) ?? supertrendNode(recipe.no) ?? supertrendNode(recipe.cond);
  }
  if (recipe.kind === "bin") {
    return supertrendNode(recipe.left) ?? supertrendNode(recipe.right);
  }
  if (recipe.kind === "un") {
    return supertrendNode(recipe.arg);
  }
  return null;
}

function supertrendFactor(recipe: PineRecipe): number {
  const node = supertrendNode(recipe);
  return node ? numArg(node.args[0], 3) : 3;
}

function supertrendAtr(recipe: PineRecipe): number {
  const node = supertrendNode(recipe);
  return node ? numArg(node.args[1], 10) : 10;
}

function recipeHasSupertrend(recipe: PineRecipe): boolean {
  if (isBareSupertrend(recipe)) {
    return true;
  }
  if (recipe.kind === "ternary") {
    return recipeHasSupertrend(recipe.cond) || recipeHasSupertrend(recipe.yes) || recipeHasSupertrend(recipe.no);
  }
  if (recipe.kind === "bin") {
    return recipeHasSupertrend(recipe.left) || recipeHasSupertrend(recipe.right);
  }
  if (recipe.kind === "field" || recipe.kind === "index") {
    return recipeHasSupertrend(recipe.series);
  }
  if (recipe.kind === "un") {
    return recipeHasSupertrend(recipe.arg);
  }
  return false;
}

function needsSteps(item: BuiltIndicator, recipe: PineRecipe): boolean {
  return (
    Boolean(item.steps) ||
    recipeHasSupertrend(recipe) ||
    /supertrend|donchian|keltner|pivot|step|linebr/i.test(`${item.name} ${item.style ?? ""}`)
  );
}

function asSeriesOrNum(value: Series | number): Series | number {
  return value;
}

export function themeColor(raw: string): string {
  const token = raw.trim().toLowerCase();
  if (!token) {
    return PINE_THEME.accent;
  }
  if (
    token.includes("0ecb81") ||
    token.includes("22c55e") ||
    token.includes("00ff66") ||
    token.includes("lime") ||
    token.includes("green") ||
    token.includes("teal")
  ) {
    return PINE_THEME.bull;
  }
  if (
    token.includes("f6465d") ||
    token.includes("ef4444") ||
    token.includes("ff073a") ||
    token.includes("red") ||
    token.includes("maroon")
  ) {
    return PINE_THEME.bear;
  }
  return raw;
}

function emitOakCode(name: string, overlay: boolean, plots: BuiltIndicator[]): string {
  const lines = [
    `import { indicator, plot, plotshape, hline, ta, close } from "oakscriptjs/script";`,
    ``,
    `indicator(${JSON.stringify(name)}, { overlay: ${overlay} });`,
  ];
  plots.forEach((item) => {
    const seriesExpr = item.pineExpr?.trim() || "close";
    if (item.hline || item.pine?.kind === "num") {
      const price = item.pine?.kind === "num" ? item.pine.value : seriesExpr;
      lines.push(
        `hline(${price}, ${JSON.stringify(item.name)}, { color: ${JSON.stringify(item.color)}, linestyle: hline.style_dashed });`,
      );
      return;
    }
    if (item.method === "signal_buy" || item.method === "signal_sell") {
      lines.push(
        `plotshape(${seriesExpr}, ${JSON.stringify(item.name)}, { color: ${JSON.stringify(item.color)}, location: ${item.method === "signal_sell" ? "location.abovebar" : "location.belowbar"} });`,
      );
      return;
    }
    const style = item.steps ? "plot.style_stepline" : item.style === "hist" ? "plot.style_histogram" : "plot.style_line";
    lines.push(
      `plot(${seriesExpr}, ${JSON.stringify(item.name)}, { color: ${JSON.stringify(item.color)}, style: ${style} });`,
    );
  });
  return lines.join("\n");
}

export function placeholderPlot(name: string): BuiltIndicator {
  return {
    id: newBuiltId(),
    name,
    enabled: true,
    source: "close",
    method: "pine",
    period: 14,
    color: PINE_THEME.accent,
    width: 1.4,
    pane: "overlay",
    steps: false,
  };
}
