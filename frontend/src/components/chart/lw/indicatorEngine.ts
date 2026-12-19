import { CATALOG_BY_ID, type CatalogItem } from "@/components/chart/indicatorCatalog";

/** Añade transparencia a un color #rrggbb (o lo deja igual si no reconoce el formato). */
function withAlpha(hex: string, alpha: number): string {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return hex;
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Proxy de actividad para activos sin volumen real (forex/OTC): true range de
 * cada vela (igual que el usado por ATR), escalado ×10000 solo para que las
 * cifras se lean como números "de volumen" en vez de decimales diminutos.
 * No pretende ser volumen negociado ni pips exactos — es una aproximación.
 */
function syntheticActivity(bars: LwBar[]): number[] {
  return bars.map((bar, i) => {
    const prevClose = i > 0 ? bars[i - 1].close : bar.close;
    const trueRange = Math.max(
      bar.high - bar.low,
      Math.abs(bar.high - prevClose),
      Math.abs(bar.low - prevClose),
    );
    return Math.max(trueRange * 10000, 0);
  });
}
import { indicatorStyle, type IndicatorSettingsMap, type IndicatorStyle } from "@/components/chart/chartIndicatorSettings";
import type { IndicatorId } from "@/components/chart/chartTypes";
import type { ChartVisualTheme } from "@/components/chart/chartVisualTheme";
import type { LwBar } from "@/components/chart/lw/engine";
import {
  alma,
  change,
  dema,
  ema,
  hma,
  linreg,
  rma,
  sma,
  stdev,
  tema,
  vwap,
  vwma,
  wma,
  zlema,
} from "@/components/chart/lw/math";
import {
  adLineSeries,
  adxSeries,
  atrSeries,
  cciSeries,
  cmfSeries,
  donchian,
  keltner,
  macdSeries,
  mfiSeries,
  obvSeries,
  parabolicSar,
  rocSeries,
  rsiSeries,
  stochastic,
  stochRsiSeries,
  supertrendSeries,
  swingRange,
  williamsR,
  type OhlcBar,
} from "@/lib/chartMath";

export interface CatalogPlot {
  key: string;
  kind: "line" | "dots" | "hist";
  osc: boolean;
  color: string;
  width: number;
  line?: "solid" | "dashed" | "dotted";
  steps?: boolean;
  values: Array<number | null>;
  barColors?: Array<string | undefined>;
  scaleId?: string;
  label?: string;
  groupTitle?: string;
  guides?: number[];
}

/** Horizontal references from the oscillator’s value domain — not per-indicator switches. */
export function inferOscillatorGuides(series: Array<Array<number | null | undefined>>): number[] {
  const nums: number[] = [];
  for (const values of series) {
    for (const value of values) {
      if (value != null && Number.isFinite(value)) {
        nums.push(value);
      }
    }
  }
  if (nums.length < 12) {
    return [];
  }
  let min = Infinity;
  let max = -Infinity;
  for (const value of nums) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) {
    return [];
  }
  if (min >= -100.5 && max <= 0.5 && span > 15) {
    return [-80, -50, -20];
  }
  if (min >= -1 && max <= 100.5 && span > 15) {
    return max <= 55 ? [20, 40] : [30, 50, 70];
  }
  if (min < -50 && max > 50 && span > 80) {
    return [-100, 0, 100];
  }
  if (min < 0 && max > 0) {
    return [0];
  }
  return [];
}

function decorateOscillatorPlots(plots: CatalogPlot[]): CatalogPlot[] {
  const buckets = new Map<string, CatalogPlot[]>();
  for (const plot of plots) {
    if (!plot.osc) {
      continue;
    }
    const root = plot.key.split("-")[0] ?? plot.key;
    const list = buckets.get(root) ?? [];
    list.push(plot);
    buckets.set(root, list);
  }
  for (const [root, group] of Array.from(buckets.entries())) {
    const item = CATALOG_BY_ID.get(root);
    const guides = inferOscillatorGuides(group.map((plot) => plot.values));
    for (let index = 0; index < group.length; index += 1) {
      const plot = group[index];
      const part = plot.key === root ? "main" : plot.key.slice(root.length + 1);
      plot.label = plot.label ?? item?.strokes.find((stroke) => stroke.key === part)?.label ?? item?.label ?? root;
      plot.groupTitle = item?.label ?? root;
      if (index === 0) {
        plot.guides = guides;
      }
    }
  }
  return plots;
}

function typical(highs: number[], lows: number[], closes: number[], i: number): number {
  return (highs[i] + lows[i] + closes[i]) / 3;
}

function fillNull(series: Array<number | null>, fallback: number[]): number[] {
  return series.map((value, i) => value ?? fallback[i]);
}

function kama(values: number[], period: number, fast = 2, slow = 30): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  const fastSc = 2 / (fast + 1);
  const slowSc = 2 / (slow + 1);
  let prev = values[0];
  out[0] = prev;
  for (let i = 1; i < values.length; i += 1) {
    const start = Math.max(0, i - period);
    const changeAbs = Math.abs(values[i] - values[start]);
    let volatility = 0;
    for (let j = start + 1; j <= i; j += 1) {
      volatility += Math.abs(values[j] - values[j - 1]);
    }
    const er = volatility === 0 ? 0 : changeAbs / volatility;
    const sc = Math.pow(er * (fastSc - slowSc) + slowSc, 2);
    prev += sc * (values[i] - prev);
    out[i] = i >= period ? prev : null;
  }
  return out;
}

function t3(values: number[], period: number): Array<number | null> {
  const e1 = ema(values, period);
  const e2 = ema(fillNull(e1, values), period);
  const e3 = ema(fillNull(e2, values), period);
  const e4 = ema(fillNull(e3, values), period);
  const e5 = ema(fillNull(e4, values), period);
  const e6 = ema(fillNull(e5, values), period);
  const a = 0.7;
  const c1 = -a * a * a;
  const c2 = 3 * a * a + 3 * a * a * a;
  const c3 = -6 * a * a - 3 * a - 3 * a * a * a;
  const c4 = 1 + 3 * a + a * a * a + 3 * a * a;
  return values.map((_, i) => {
    if (e1[i] == null || e6[i] == null) {
      return null;
    }
    return c1 * (e6[i] as number) + c2 * (e5[i] as number) + c3 * (e4[i] as number) + c4 * (e3[i] as number);
  });
}

function mcginley(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  let md = values[0];
  out[0] = md;
  for (let i = 1; i < values.length; i += 1) {
    const ratio = md === 0 ? 1 : values[i] / md;
    md += (values[i] - md) / (period * Math.pow(ratio, 4));
    out[i] = i >= period ? md : null;
  }
  return out;
}

function mom(values: number[], period: number): Array<number | null> {
  return change(values, period);
}

function hv(closes: number[], period: number): Array<number | null> {
  const logs = closes.map((value, i) => (i === 0 || closes[i - 1] === 0 ? 0 : Math.log(value / closes[i - 1])));
  const dev = stdev(logs, period);
  return dev.map((value) => (value == null ? null : value * Math.sqrt(252) * 100));
}

function massIndex(highs: number[], lows: number[], period: number): Array<number | null> {
  const range = highs.map((high, i) => high - lows[i]);
  const ema1 = ema(range, 9);
  const ema2 = ema(fillNull(ema1, range), 9);
  const ratio = ema1.map((value, i) => (value == null || !ema2[i] ? null : value / (ema2[i] as number)));
  const out: Array<number | null> = highs.map(() => null);
  for (let i = 0; i < ratio.length; i += 1) {
    if (i + 1 < period) {
      continue;
    }
    let sum = 0;
    let ok = true;
    for (let j = i - period + 1; j <= i; j += 1) {
      if (ratio[j] == null) {
        ok = false;
        break;
      }
      sum += ratio[j] as number;
    }
    out[i] = ok ? sum : null;
  }
  return out;
}

function chaikinVol(highs: number[], lows: number[], period: number): Array<number | null> {
  const range = ema(
    highs.map((high, i) => high - lows[i]),
    period,
  );
  return range.map((value, i) => {
    const prev = range[i - period];
    if (value == null || prev == null || prev === 0) {
      return null;
    }
    return ((value - prev) / prev) * 100;
  });
}

function ultimateOsc(highs: number[], lows: number[], closes: number[], p1: number, p2: number, p3: number): Array<number | null> {
  const bp = closes.map((close, i) => close - Math.min(lows[i], i ? closes[i - 1] : lows[i]));
  const tr = closes.map((close, i) => {
    const prev = i ? closes[i - 1] : close;
    return Math.max(highs[i], prev) - Math.min(lows[i], prev);
  });
  const avg = (len: number, i: number) => {
    if (i + 1 < len) {
      return null;
    }
    let a = 0;
    let b = 0;
    for (let j = i - len + 1; j <= i; j += 1) {
      a += bp[j];
      b += tr[j];
    }
    return b === 0 ? 0 : a / b;
  };
  return closes.map((_, i) => {
    const a = avg(p1, i);
    const b = avg(p2, i);
    const c = avg(p3, i);
    if (a == null || b == null || c == null) {
      return null;
    }
    return 100 * ((4 * a + 2 * b + c) / 7);
  });
}

function aroon(highs: number[], lows: number[], period: number): { up: Array<number | null>; down: Array<number | null> } {
  const up: Array<number | null> = highs.map(() => null);
  const down: Array<number | null> = lows.map(() => null);
  for (let i = period; i < highs.length; i += 1) {
    let hi = i;
    let lo = i;
    for (let j = i - period; j <= i; j += 1) {
      if (highs[j] >= highs[hi]) {
        hi = j;
      }
      if (lows[j] <= lows[lo]) {
        lo = j;
      }
    }
    up[i] = (100 * (period - (i - hi))) / period;
    down[i] = (100 * (period - (i - lo))) / period;
  }
  return { up, down };
}

function constantFrom(bars: LwBar[], value: number | null): Array<number | null> {
  return bars.map(() => (value == null || !Number.isFinite(value) ? null : value));
}

function volumeProfile(bars: LwBar[]): { poc: number; vah: number; val: number } | null {
  if (bars.length < 8) {
    return null;
  }
  const slice = bars.slice(-120);
  let lo = Infinity;
  let hi = -Infinity;
  for (const bar of slice) {
    lo = Math.min(lo, bar.low);
    hi = Math.max(hi, bar.high);
  }
  if (!Number.isFinite(lo) || hi <= lo) {
    return null;
  }
  const bins = 24;
  const step = (hi - lo) / bins;
  const vol = Array.from({ length: bins }, () => 0);
  for (const bar of slice) {
    const index = Math.min(bins - 1, Math.max(0, Math.floor((bar.close - lo) / step)));
    vol[index] += bar.volume;
  }
  const total = vol.reduce((a, b) => a + b, 0);
  let pocBin = 0;
  for (let i = 1; i < bins; i += 1) {
    if (vol[i] > vol[pocBin]) {
      pocBin = i;
    }
  }
  let acc = vol[pocBin];
  let left = pocBin;
  let right = pocBin;
  while (acc / total < 0.7 && (left > 0 || right < bins - 1)) {
    const l = left > 0 ? vol[left - 1] : -1;
    const r = right < bins - 1 ? vol[right + 1] : -1;
    if (l >= r) {
      left -= 1;
      acc += vol[left];
    } else {
      right += 1;
      acc += vol[right];
    }
  }
  return {
    poc: lo + (pocBin + 0.5) * step,
    val: lo + left * step,
    vah: lo + (right + 1) * step,
  };
}

function maOf(method: CatalogItem["method"], closes: number[], volumes: number[], period: number): Array<number | null> {
  if (method === "ema") return ema(closes, period);
  if (method === "wma") return wma(closes, period);
  if (method === "hma") return hma(closes, period);
  if (method === "tema") return tema(closes, period);
  if (method === "dema") return dema(closes, period);
  if (method === "rma") return rma(closes, period);
  if (method === "vwma") return vwma(closes, volumes, period);
  if (method === "alma") return alma(closes, period);
  if (method === "zlema") return zlema(closes, period);
  if (method === "kama") return kama(closes, period);
  if (method === "t3") return t3(closes, period);
  if (method === "linreg") return linreg(closes, period);
  if (method === "mcginley") return mcginley(closes, period);
  return sma(closes, period);
}

let activeStyle: IndicatorStyle | undefined;

function paintOf(item: CatalogItem, style: IndicatorStyle, key: string, color: string, width: number) {
  const part = key === item.id ? "main" : key.startsWith(`${item.id}-`) ? key.slice(item.id.length + 1) : "main";
  const stroke = style.strokes[part] ?? style.strokes.main;
  return {
    color: stroke?.color ?? color,
    width: stroke?.width ?? width,
    line: stroke?.line ?? "solid",
  };
}

function pushLine(
  plots: CatalogPlot[],
  key: string,
  values: Array<number | null>,
  color: string,
  width: number,
  item: CatalogItem,
  style?: IndicatorStyle,
): void {
  const paint = activeStyle ? paintOf(item, activeStyle, key, color, width) : { color, width, line: "solid" as const };
  plots.push({
    key,
    kind: item.dots ? "dots" : "line",
    osc: item.pane === "osc",
    color: paint.color,
    width: paint.width,
    line: paint.line,
    steps:
      item.steps ||
      item.method === "supertrend" ||
      item.method === "keltner" ||
      item.method === "donchian" ||
      item.method === "bb" ||
      item.method === "envelope" ||
      item.method === "pivots" ||
      item.method === "camarilla" ||
      item.method === "woodie" ||
      item.method === "demark" ||
      item.method === "fib_auto" ||
      item.method === "prev_hl" ||
      item.method === "vol_profile",
    values,
  });
}

export function plotsForSelection(
  bars: LwBar[],
  indicators: Set<IndicatorId>,
  settings: IndicatorSettingsMap,
  look: ChartVisualTheme,
): CatalogPlot[] {
  const plots: CatalogPlot[] = [];
  if (bars.length === 0 || indicators.size === 0) {
    return plots;
  }
  const ohlc: OhlcBar[] = bars.map((bar) => [bar.open, bar.close, bar.low, bar.high]);
  const closes = bars.map((bar) => bar.close);
  const highs = bars.map((bar) => bar.high);
  const lows = bars.map((bar) => bar.low);
  const volumes = bars.map((bar) => bar.volume);
  const hl2 = highs.map((high, i) => (high + lows[i]) / 2);

  for (const id of Array.from(indicators)) {
    const item = CATALOG_BY_ID.get(id);
    if (!item) {
      continue;
    }
    const style = indicatorStyle(id, settings);
    activeStyle = style;
    const period = Math.max(1, Math.round(style.period ?? item.period ?? 14));
    const period2 = Math.max(1, Math.round(style.period2 ?? item.period2 ?? 26));
    const period3 = Math.max(1, Math.round(style.period3 ?? item.period3 ?? 9));
    const mult = style.mult ?? item.mult ?? 2;
    const width = style.width ?? item.width ?? 1.3;
    const color = style.color;
    const color2 = style.color2 ?? color;
    const color3 = style.color3 ?? color2;

    switch (item.method) {
      case "sma":
      case "ema":
      case "wma":
      case "hma":
      case "tema":
      case "dema":
      case "rma":
      case "vwma":
      case "alma":
      case "zlema":
      case "kama":
      case "t3":
      case "linreg":
      case "mcginley":
        pushLine(plots, id, maOf(item.method, closes, volumes, period), color, width, item);
        break;
      case "supertrend": {
        const trend = supertrendSeries(ohlc, period, mult);
        pushLine(
          plots,
          `${id}-up`,
          trend.line.map((value, i) => (trend.trend[i] === 1 ? value : null)),
          color,
          width,
          item,
        );
        pushLine(
          plots,
          `${id}-down`,
          trend.line.map((value, i) => (trend.trend[i] === -1 ? value : null)),
          color2,
          width,
          item,
        );
        break;
      }
      case "psar":
        pushLine(plots, id, parabolicSar(ohlc, style.step ?? 0.02, style.max ?? 0.2), color, width, item);
        break;
      case "keltner": {
        const bands = keltner(ohlc, period, mult);
        if (item.pane === "osc") {
          pushLine(
            plots,
            id,
            bands.upper.map((up, i) => (up == null || bands.lower[i] == null ? null : up - (bands.lower[i] as number))),
            color,
            width,
            item,
          );
          break;
        }
        pushLine(plots, `${id}-mid`, bands.mid, color, width, item);
        pushLine(plots, `${id}-up`, bands.upper, color2, width, item);
        pushLine(plots, `${id}-dn`, bands.lower, color3, width, item);
        break;
      }
      case "donchian": {
        const bands = donchian(ohlc, period);
        if (item.pane === "osc") {
          pushLine(
            plots,
            id,
            bands.upper.map((up, i) => (up == null || bands.lower[i] == null ? null : up - (bands.lower[i] as number))),
            color,
            width,
            item,
          );
          break;
        }
        pushLine(plots, `${id}-mid`, bands.mid, color, width, item);
        pushLine(plots, `${id}-up`, bands.upper, color2, width, item);
        pushLine(plots, `${id}-dn`, bands.lower, color3, width, item);
        break;
      }
      case "bb": {
        const mid = sma(closes, period);
        const dev = stdev(closes, period);
        const up = mid.map((value, i) => (value == null || dev[i] == null ? null : value + (dev[i] as number) * mult));
        const dn = mid.map((value, i) => (value == null || dev[i] == null ? null : value - (dev[i] as number) * mult));
        pushLine(plots, `${id}-mid`, mid, color, width, item);
        pushLine(plots, `${id}-up`, up, color2, width, item);
        pushLine(plots, `${id}-dn`, dn, color3, width, item);
        break;
      }
      case "bbw":
      case "bbp": {
        const mid = sma(closes, period);
        const dev = stdev(closes, period);
        const up = mid.map((value, i) => (value == null || dev[i] == null ? null : value + (dev[i] as number) * mult));
        const dn = mid.map((value, i) => (value == null || dev[i] == null ? null : value - (dev[i] as number) * mult));
        if (item.method === "bbw") {
          pushLine(
            plots,
            id,
            up.map((value, i) => (value == null || dn[i] == null || !mid[i] ? null : (value - (dn[i] as number)) / (mid[i] as number))),
            color,
            width,
            item,
          );
        } else {
          pushLine(
            plots,
            id,
            closes.map((close, i) =>
              up[i] == null || dn[i] == null || up[i] === dn[i] ? null : (close - (dn[i] as number)) / ((up[i] as number) - (dn[i] as number)),
            ),
            color,
            width,
            item,
          );
        }
        break;
      }
      case "envelope": {
        const mid = sma(closes, period);
        const pct = mult / 100;
        pushLine(plots, `${id}-mid`, mid, color, width, item);
        pushLine(plots, `${id}-up`, mid.map((value) => (value == null ? null : value * (1 + pct))), color2, width, item);
        pushLine(plots, `${id}-dn`, mid.map((value) => (value == null ? null : value * (1 - pct))), color3, width, item);
        break;
      }
      case "ichimoku": {
        const tenkanP = period;
        const kijunP = period2;
        const senkouP = period3;
        const midHL = (len: number) =>
          closes.map((_, i) => {
            if (i + 1 < len) {
              return null;
            }
            let hi = -Infinity;
            let lo = Infinity;
            for (let j = i - len + 1; j <= i; j += 1) {
              hi = Math.max(hi, highs[j]);
              lo = Math.min(lo, lows[j]);
            }
            return (hi + lo) / 2;
          });
        const tenkan = midHL(tenkanP);
        const kijun = midHL(kijunP);
        const spanA = tenkan.map((value, i) => (value == null || kijun[i] == null ? null : ((value as number) + (kijun[i] as number)) / 2));
        const spanB = midHL(senkouP);
        pushLine(plots, `${id}-tenkan`, tenkan, color, width, item);
        pushLine(plots, `${id}-kijun`, kijun, color2, width, item);
        pushLine(plots, `${id}-a`, spanA, color3, 1, item);
        pushLine(plots, `${id}-b`, spanB, color2, 1, item);
        break;
      }
      case "alligator": {
        pushLine(plots, `${id}-jaw`, sma(hl2, period), color, width, item);
        pushLine(plots, `${id}-teeth`, sma(hl2, period2), color2, width, item);
        pushLine(plots, `${id}-lips`, sma(hl2, period3), color3, width, item);
        break;
      }
      case "rsi":
        pushLine(plots, id, rsiSeries(closes, period), color, width, item);
        break;
      case "macd": {
        const macd = macdSeries(closes, period, period2, period3);
        pushLine(plots, `${id}-macd`, macd.macd, color, width, item);
        pushLine(plots, `${id}-sig`, macd.signal, color2, width, item);
        const histUp = style.strokes.hist?.color ?? look.bull;
        const histDn = style.strokes.histDn?.color ?? look.bear;
        plots.push({
          key: `${id}-hist`,
          kind: "hist",
          osc: true,
          color: histUp,
          width: style.strokes.hist?.width ?? 1,
          values: macd.hist,
          barColors: macd.hist.map((value) => (value == null ? undefined : value >= 0 ? histUp : histDn)),
        });
        break;
      }
      case "stoch": {
        const stoch = stochastic(ohlc, period, period2);
        pushLine(plots, `${id}-k`, stoch.k, color, width, item);
        pushLine(plots, `${id}-d`, stoch.d, color2, width, item);
        break;
      }
      case "stoch_rsi":
        pushLine(plots, id, stochRsiSeries(closes, period, period2), color, width, item);
        break;
      case "cci":
        pushLine(plots, id, cciSeries(ohlc, period), color, width, item);
        break;
      case "roc":
        pushLine(plots, id, rocSeries(closes, period), color, width, item);
        break;
      case "mom":
        pushLine(plots, id, mom(closes, period), color, width, item);
        break;
      case "willr":
        pushLine(plots, id, williamsR(ohlc, period), color, width, item);
        break;
      case "uo":
        pushLine(plots, id, ultimateOsc(highs, lows, closes, period, period2, period3), color, width, item);
        break;
      case "trix": {
        const e1 = ema(closes, period);
        const e2 = ema(fillNull(e1, closes), period);
        const e3 = ema(fillNull(e2, closes), period);
        pushLine(
          plots,
          id,
          e3.map((value, i) => {
            const prev = e3[i - 1];
            if (value == null || prev == null || prev === 0) {
              return null;
            }
            return 100 * ((value - prev) / prev);
          }),
          color,
          width,
          item,
        );
        break;
      }
      case "tsi": {
        const diff = change(closes, 1).map((value) => value ?? 0);
        const abs = diff.map((value) => Math.abs(value));
        const num = ema(fillNull(ema(diff, period), diff), period2);
        const den = ema(fillNull(ema(abs, period), abs), period2);
        pushLine(
          plots,
          id,
          num.map((value, i) => (value == null || !den[i] ? null : 100 * (value / (den[i] as number)))),
          color,
          width,
          item,
        );
        break;
      }
      case "adx": {
        const adx = adxSeries(ohlc, period);
        pushLine(plots, `${id}-adx`, adx.adx, color, width, item);
        pushLine(plots, `${id}-plus`, adx.plus, color2, width, item);
        pushLine(plots, `${id}-minus`, adx.minus, color3, width, item);
        break;
      }
      case "ao": {
        const fast = sma(hl2, period);
        const slow = sma(hl2, period2);
        const ao = fast.map((value, i) => (value == null || slow[i] == null ? null : value - (slow[i] as number)));
        const aoUp = style.strokes.up?.color ?? look.bull;
        const aoDn = style.strokes.dn?.color ?? look.bear;
        plots.push({
          key: id,
          kind: "hist",
          osc: true,
          color: aoUp,
          width: 1,
          values: ao,
          barColors: ao.map((value, i) => {
            if (value == null) {
              return undefined;
            }
            const prev = ao[i - 1] ?? value;
            return value >= (prev ?? 0) ? aoUp : aoDn;
          }),
        });
        break;
      }
      case "ac": {
        const fast = sma(hl2, 5);
        const slow = sma(hl2, 34);
        const ao = fast.map((value, i) => (value == null || slow[i] == null ? null : value - (slow[i] as number)));
        const aoFill = fillNull(ao, hl2);
        const signal = sma(aoFill, period);
        pushLine(
          plots,
          id,
          ao.map((value, i) => (value == null || signal[i] == null ? null : value - (signal[i] as number))),
          color,
          width,
          item,
        );
        break;
      }
      case "cmo": {
        const out: Array<number | null> = closes.map(() => null);
        for (let i = period; i < closes.length; i += 1) {
          let up = 0;
          let down = 0;
          for (let j = i - period + 1; j <= i; j += 1) {
            const delta = closes[j] - closes[j - 1];
            if (delta > 0) up += delta;
            else down -= delta;
          }
          out[i] = up + down === 0 ? 0 : 100 * ((up - down) / (up + down));
        }
        pushLine(plots, id, out, color, width, item);
        break;
      }
      case "dpo":
        pushLine(
          plots,
          id,
          closes.map((close, i) => {
            const shift = Math.floor(period / 2) + 1;
            const mean = sma(closes, period)[i];
            const ref = closes[i - shift];
            if (mean == null || ref == null) {
              return null;
            }
            return ref - mean;
          }),
          color,
          width,
          item,
        );
        break;
      case "aroon": {
        const series = aroon(highs, lows, period);
        pushLine(plots, `${id}-up`, series.up, color, width, item);
        pushLine(plots, `${id}-dn`, series.down, color2, width, item);
        break;
      }
      case "chop": {
        const atr = atrSeries(ohlc, 1);
        const out: Array<number | null> = closes.map(() => null);
        for (let i = period; i < closes.length; i += 1) {
          let sum = 0;
          let hi = -Infinity;
          let lo = Infinity;
          for (let j = i - period + 1; j <= i; j += 1) {
            sum += atr[j] ?? 0;
            hi = Math.max(hi, highs[j]);
            lo = Math.min(lo, lows[j]);
          }
          const range = hi - lo;
          out[i] = range <= 0 ? 50 : (100 * Math.log10(sum / range)) / Math.log10(period);
        }
        pushLine(plots, id, out, color, width, item);
        break;
      }
      case "bop":
        pushLine(
          plots,
          id,
          closes.map((close, i) => {
            const range = highs[i] - lows[i];
            return range === 0 ? 0 : (close - bars[i].open) / range;
          }),
          color,
          width,
          item,
        );
        break;
      case "coppock": {
        const r11 = rocSeries(closes, period2);
        const r14 = rocSeries(closes, period);
        const sum = r11.map((value, i) => (value == null || r14[i] == null ? null : value + (r14[i] as number)));
        pushLine(plots, id, wma(fillNull(sum, closes), period3), color, width, item);
        break;
      }
      case "atr":
        pushLine(plots, id, atrSeries(ohlc, period), color, width, item);
        break;
      case "natr": {
        const atr = atrSeries(ohlc, period);
        pushLine(
          plots,
          id,
          atr.map((value, i) => (value == null || closes[i] === 0 ? null : (100 * value) / closes[i])),
          color,
          width,
          item,
        );
        break;
      }
      case "stddev":
        pushLine(plots, id, stdev(closes, period), color, width, item);
        break;
      case "hv":
        pushLine(plots, id, hv(closes, period), color, width, item);
        break;
      case "chaikin_vol":
        pushLine(plots, id, chaikinVol(highs, lows, period), color, width, item);
        break;
      case "mass":
        pushLine(plots, id, massIndex(highs, lows, period), color, width, item);
        break;
      case "ulcer": {
        const out: Array<number | null> = closes.map(() => null);
        for (let i = period - 1; i < closes.length; i += 1) {
          let peak = closes[i - period + 1];
          let acc = 0;
          for (let j = i - period + 1; j <= i; j += 1) {
            peak = Math.max(peak, closes[j]);
            const dd = peak === 0 ? 0 : (100 * (closes[j] - peak)) / peak;
            acc += dd * dd;
          }
          out[i] = Math.sqrt(acc / period);
        }
        pushLine(plots, id, out, color, width, item);
        break;
      }
      case "squeeze": {
        const mid = sma(closes, period);
        const dev = stdev(closes, period);
        const kc = keltner(ohlc, period, 1.5);
        const sq = mid.map((value, i) => {
          if (value == null || dev[i] == null || kc.upper[i] == null || kc.lower[i] == null) {
            return null;
          }
          const bbw = 2 * (dev[i] as number) * mult;
          const kcw = (kc.upper[i] as number) - (kc.lower[i] as number);
          return bbw < kcw ? 1 : 0;
        });
        plots.push({
          key: id,
          kind: "hist",
          osc: true,
          color,
          width: 1,
          values: sq,
          barColors: sq.map((value) => (value === 1 ? style.strokes.main?.color ?? color : style.strokes.dn?.color ?? color2)),
        });
        break;
      }
      case "obv":
        pushLine(plots, id, obvSeries(ohlc, volumes), color, width, item);
        break;
      case "vwap":
      case "avwap": {
        const line = vwap(highs, lows, closes, volumes);
        pushLine(plots, id, line, color, width, item);
        if (item.id === "vwap_bands") {
          const dev = stdev(
            line.map((value, i) => value ?? typical(highs, lows, closes, i)),
            20,
          );
          pushLine(
            plots,
            `${id}-up`,
            line.map((value, i) => (value == null || dev[i] == null ? null : value + (dev[i] as number))),
            color2,
            1,
            item,
          );
          pushLine(
            plots,
            `${id}-dn`,
            line.map((value, i) => (value == null || dev[i] == null ? null : value - (dev[i] as number))),
            color2,
            1,
            item,
          );
        }
        break;
      }
      case "cmf":
        pushLine(plots, id, cmfSeries(ohlc, volumes, period), color, width, item);
        break;
      case "mfi":
        pushLine(plots, id, mfiSeries(ohlc, volumes, period), color, width, item);
        break;
      case "ad":
        pushLine(plots, id, adLineSeries(ohlc, volumes), color, width, item);
        break;
      case "adosc": {
        const ad = adLineSeries(ohlc, volumes).map((value) => value ?? 0);
        const fast = ema(ad, period);
        const slow = ema(ad, period2);
        pushLine(
          plots,
          id,
          fast.map((value, i) => (value == null || slow[i] == null ? null : value - (slow[i] as number))),
          color,
          width,
          item,
        );
        break;
      }
      case "force":
        pushLine(
          plots,
          id,
          ema(
            closes.map((close, i) => (i === 0 ? 0 : (close - closes[i - 1]) * volumes[i])),
            period,
          ),
          color,
          width,
          item,
        );
        break;
      case "emv": {
        const raw = closes.map((_, i) => {
          if (i === 0) {
            return 0;
          }
          const dist = (highs[i] + lows[i]) / 2 - (highs[i - 1] + lows[i - 1]) / 2;
          const box = volumes[i] === 0 || highs[i] === lows[i] ? 0 : volumes[i] / (highs[i] - lows[i]);
          return box === 0 ? 0 : dist / box;
        });
        pushLine(plots, id, sma(raw, period), color, width, item);
        break;
      }
      case "nvi":
      case "pvi": {
        const out: Array<number | null> = closes.map(() => 1000);
        for (let i = 1; i < closes.length; i += 1) {
          const prev = out[i - 1] ?? 1000;
          const volUp = volumes[i] > volumes[i - 1];
          const take = item.method === "pvi" ? volUp : !volUp;
          const chg = closes[i - 1] === 0 ? 0 : (closes[i] - closes[i - 1]) / closes[i - 1];
          out[i] = take ? prev * (1 + chg) : prev;
        }
        pushLine(plots, id, out, color, width, item);
        break;
      }
      case "vroc":
        pushLine(plots, id, rocSeries(volumes, period), color, width, item);
        break;
      case "pvt": {
        const out: Array<number | null> = closes.map(() => 0);
        for (let i = 1; i < closes.length; i += 1) {
          const chg = closes[i - 1] === 0 ? 0 : (closes[i] - closes[i - 1]) / closes[i - 1];
          out[i] = (out[i - 1] ?? 0) + volumes[i] * chg;
        }
        pushLine(plots, id, out, color, width, item);
        break;
      }
      case "vol_osc": {
        const fast = sma(volumes, period);
        const slow = sma(volumes, period2);
        pushLine(
          plots,
          id,
          fast.map((value, i) => (value == null || !slow[i] ? null : 100 * ((value - (slow[i] as number)) / (slow[i] as number)))),
          color,
          width,
          item,
        );
        break;
      }
      case "klinger": {
        const signed = closes.map((close, i) => {
          const trend = typical(highs, lows, closes, i) >= (i ? typical(highs, lows, closes, i - 1) : typical(highs, lows, closes, i));
          return (trend ? 1 : -1) * volumes[i];
        });
        const fast = ema(signed, period);
        const slow = ema(signed, period2);
        pushLine(
          plots,
          id,
          fast.map((value, i) => (value == null || slow[i] == null ? null : value - (slow[i] as number))),
          color,
          width,
          item,
        );
        break;
      }
      case "supertrend_buy_sell":
        break;
      case "vol_hist": {
        // Barras semitransparentes, igual que en TradingView: se leen bien bajo las velas
        // sin dominar el panel principal.
        const volUp = withAlpha(style.strokes.up?.color ?? look.bull, 0.5);
        const volDn = withAlpha(style.strokes.dn?.color ?? look.bear, 0.5);
        // Forex/OTC: la fuente no reporta volumen real (volume=0 en todas las barras).
        // En vez de dejar el panel vacío, aproximamos la actividad con el rango real
        // (true range) de cada vela — es una práctica habitual en terminales de forex
        // cuando no hay tick volume disponible. Se etiqueta como "Actividad", nunca
        // como "Volumen", para no confundirlo con volumen negociado real.
        const hasRealVolume = volumes.some((value) => value > 0);
        const volumeValues = hasRealVolume ? volumes : syntheticActivity(bars);
        plots.push({
          key: id,
          kind: "hist",
          osc: false,
          color: volUp,
          width: 1,
          scaleId: "volume",
          label: hasRealVolume ? "Volumen" : "Actividad (estimada)",
          groupTitle: hasRealVolume ? "Volumen" : "Actividad (estimada)",
          values: volumeValues,
          barColors: bars.map((bar) => (bar.close >= bar.open ? volUp : volDn)),
        });
        break;
      }
      case "vol_profile": {
        const profile = volumeProfile(bars);
        if (profile) {
          pushLine(plots, `${id}-poc`, constantFrom(bars, profile.poc), color, width, item);
          pushLine(plots, `${id}-vah`, constantFrom(bars, profile.vah), color2, 1, item);
          pushLine(plots, `${id}-val`, constantFrom(bars, profile.val), color3, 1, item);
        }
        break;
      }
      case "pivots":
      case "camarilla":
      case "woodie":
      case "demark": {
        const prev = bars[bars.length - 2] ?? bars[bars.length - 1];
        const h = prev.high;
        const l = prev.low;
        const c = prev.close;
        const o = prev.open;
        let p = (h + l + c) / 3;
        let r1 = 2 * p - l;
        let s1 = 2 * p - h;
        let r2 = p + (h - l);
        let s2 = p - (h - l);
        if (item.method === "woodie") {
          p = (h + l + 2 * o) / 4;
          r1 = 2 * p - l;
          s1 = 2 * p - h;
        }
        if (item.method === "camarilla") {
          const range = h - l;
          r1 = c + range * 1.1 / 12;
          s1 = c - range * 1.1 / 12;
          r2 = c + range * 1.1 / 6;
          s2 = c - range * 1.1 / 6;
          p = c;
        }
        if (item.method === "demark") {
          const x = c < o ? h + 2 * l + c : c > o ? 2 * h + l + c : h + l + 2 * c;
          p = x / 4;
          r1 = x / 2 - l;
          s1 = x / 2 - h;
        }
        if (item.id === "pivots_fib") {
          const range = h - l;
          r1 = p + 0.382 * range;
          s1 = p - 0.382 * range;
          r2 = p + 0.618 * range;
          s2 = p - 0.618 * range;
        }
        pushLine(plots, `${id}-p`, constantFrom(bars, p), color, width, item);
        pushLine(plots, `${id}-r1`, constantFrom(bars, r1), color2, 1, item);
        pushLine(plots, `${id}-s1`, constantFrom(bars, s1), color3, 1, item);
        pushLine(plots, `${id}-r2`, constantFrom(bars, r2), color2, 1, item);
        pushLine(plots, `${id}-s2`, constantFrom(bars, s2), color3, 1, item);
        break;
      }
      case "fib_auto": {
        const swing = swingRange(ohlc, 80);
        const span = swing.high - swing.low;
        const extra = mult > 1 ? [mult] : [];
        const levels = extra.length ? [0, 0.5, 1, ...extra] : [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
        levels.forEach((level, index) => {
          pushLine(plots, `${id}-${level}`, constantFrom(bars, swing.high - span * level), index === 0 ? color : color2, 1, item);
        });
        break;
      }
      case "prev_hl": {
        if (id === "round_lvl") {
          const last = closes[closes.length - 1];
          const mag = last >= 1 ? 10 ** Math.floor(Math.log10(last)) : 1;
          const base = Math.round(last / mag) * mag;
          pushLine(plots, `${id}-0`, constantFrom(bars, base), color, 1, item);
          pushLine(plots, `${id}-up`, constantFrom(bars, base + mag), color2, 1, item);
          pushLine(plots, `${id}-dn`, constantFrom(bars, base - mag), color3, 1, item);
          break;
        }
        pushLine(plots, `${id}-h`, constantFrom(bars, bars[bars.length - 2]?.high ?? null), color, 1, item);
        pushLine(plots, `${id}-l`, constantFrom(bars, bars[bars.length - 2]?.low ?? null), color2, 1, item);
        break;
      }
      case "fractals": {
        const up: Array<number | null> = closes.map(() => null);
        const down: Array<number | null> = closes.map(() => null);
        for (let i = 2; i < highs.length - 2; i += 1) {
          if (highs[i] > highs[i - 1] && highs[i] > highs[i - 2] && highs[i] > highs[i + 1] && highs[i] > highs[i + 2]) {
            up[i] = highs[i];
          }
          if (lows[i] < lows[i - 1] && lows[i] < lows[i - 2] && lows[i] < lows[i + 1] && lows[i] < lows[i + 2]) {
            down[i] = lows[i];
          }
        }
        pushLine(plots, `${id}-up`, up, color, 1, item);
        pushLine(plots, `${id}-dn`, down, color2, 1, item);
        break;
      }
      case "fisher": {
        const out: Array<number | null> = closes.map(() => null);
        let prev = 0;
        for (let i = period; i < closes.length; i += 1) {
          let hi = -Infinity;
          let lo = Infinity;
          for (let j = i - period + 1; j <= i; j += 1) {
            hi = Math.max(hi, highs[j]);
            lo = Math.min(lo, lows[j]);
          }
          const range = hi - lo || 1;
          const value = 0.33 * 2 * ((hl2[i] - lo) / range - 0.5) + 0.67 * prev;
          prev = Math.max(-0.999, Math.min(0.999, value));
          out[i] = 0.5 * Math.log((1 + prev) / (1 - prev));
        }
        pushLine(plots, id, out, color, width, item);
        pushLine(plots, `${id}-sig`, [null, ...out.slice(0, -1)], color2, width, item);
        break;
      }
      case "connors": {
        const rsi3 = rsiSeries(closes, period);
        const streak: number[] = closes.map(() => 0);
        for (let i = 1; i < closes.length; i += 1) {
          if (closes[i] > closes[i - 1]) {
            streak[i] = Math.max(1, streak[i - 1]) + (streak[i - 1] > 0 ? 0 : 0);
            streak[i] = streak[i - 1] >= 0 ? streak[i - 1] + 1 : 1;
          } else if (closes[i] < closes[i - 1]) {
            streak[i] = streak[i - 1] <= 0 ? streak[i - 1] - 1 : -1;
          }
        }
        const rsiStreak = rsiSeries(streak, period2);
        const rank: Array<number | null> = closes.map(() => null);
        for (let i = period3; i < closes.length; i += 1) {
          let count = 0;
          const win = period3;
          for (let j = i - win + 1; j <= i; j += 1) {
            if (closes[j] <= closes[i]) {
              count += 1;
            }
          }
          rank[i] = (100 * count) / win;
        }
        pushLine(
          plots,
          id,
          rsi3.map((value, i) =>
            value == null || rsiStreak[i] == null || rank[i] == null ? null : (value + (rsiStreak[i] as number) + (rank[i] as number)) / 3,
          ),
          color,
          width,
          item,
        );
        break;
      }
      case "vortex": {
        const plus: number[] = [];
        const minus: number[] = [];
        for (let i = 0; i < closes.length; i += 1) {
          if (i === 0) {
            plus.push(0);
            minus.push(0);
            continue;
          }
          plus.push(Math.abs(highs[i] - lows[i - 1]));
          minus.push(Math.abs(lows[i] - highs[i - 1]));
        }
        const atr = atrSeries(ohlc, period);
        const sum = (arr: number[], i: number) => {
          let acc = 0;
          for (let j = i - period + 1; j <= i; j += 1) {
            acc += arr[j] ?? 0;
          }
          return acc;
        };
        const vip: Array<number | null> = closes.map(() => null);
        const vim: Array<number | null> = closes.map(() => null);
        for (let i = period; i < closes.length; i += 1) {
          let tr = 0;
          for (let j = i - period + 1; j <= i; j += 1) {
            tr += atr[j] ?? 0;
          }
          vip[i] = tr === 0 ? 0 : sum(plus, i) / tr;
          vim[i] = tr === 0 ? 0 : sum(minus, i) / tr;
        }
        pushLine(plots, `${id}-plus`, vip, color, width, item);
        pushLine(plots, `${id}-minus`, vim, color2, width, item);
        break;
      }
      case "kst": {
        const r1 = rocSeries(closes, 10);
        const r2 = rocSeries(closes, 15);
        const r3 = rocSeries(closes, 20);
        const r4 = rocSeries(closes, 30);
        const kst = sma(fillNull(r1, closes), 10).map((a, i) => {
          const b = sma(fillNull(r2, closes), 10)[i];
          const c = sma(fillNull(r3, closes), 10)[i];
          const d = sma(fillNull(r4, closes), 15)[i];
          if (a == null || b == null || c == null || d == null) {
            return null;
          }
          return a + 2 * b + 3 * c + 4 * d;
        });
        pushLine(plots, id, kst, color, width, item);
        pushLine(plots, `${id}-sig`, sma(fillNull(kst, closes), 9), color2, width, item);
        break;
      }
      case "rvi": {
        const num = closes.map((close, i) => close - bars[i].open);
        const den = highs.map((high, i) => high - lows[i] || 1);
        const n = sma(num, period);
        const d = sma(den, period);
        pushLine(
          plots,
          id,
          n.map((value, i) => (value == null || !d[i] ? null : value / (d[i] as number))),
          color,
          width,
          item,
        );
        break;
      }
      case "smi": {
        const stoch = stochastic(ohlc, period, period2);
        const mid = stoch.k.map((value) => (value == null ? null : value - 50));
        pushLine(plots, id, mid, color, width, item);
        pushLine(plots, `${id}-d`, stoch.d.map((value) => (value == null ? null : value - 50)), color2, width, item);
        break;
      }
      case "ppo": {
        const fast = ema(closes, period);
        const slow = ema(closes, period2);
        const ppo = fast.map((value, i) =>
          value == null || !slow[i] ? null : (100 * (value - (slow[i] as number))) / (slow[i] as number),
        );
        pushLine(plots, id, ppo, color, width, item);
        pushLine(plots, `${id}-sig`, ema(fillNull(ppo, closes), period3), color2, width, item);
        break;
      }
      case "pvo": {
        const fast = ema(volumes, period);
        const slow = ema(volumes, period2);
        pushLine(
          plots,
          id,
          fast.map((value, i) =>
            value == null || !slow[i] ? null : (100 * (value - (slow[i] as number))) / (slow[i] as number),
          ),
          color,
          width,
          item,
        );
        break;
      }
      case "schaff": {
        const macd = macdSeries(closes, period2, period3, period);
        const stoch = macd.macd.map((value, i, arr) => {
          if (value == null || i < period) {
            return null;
          }
          let hi = -Infinity;
          let lo = Infinity;
          for (let j = i - period + 1; j <= i; j += 1) {
            const cur = arr[j];
            if (cur == null) {
              continue;
            }
            hi = Math.max(hi, cur);
            lo = Math.min(lo, cur);
          }
          return hi === lo ? 50 : (100 * (value - lo)) / (hi - lo);
        });
        pushLine(plots, id, ema(fillNull(stoch, closes), period), color, width, item);
        break;
      }
      case "elder": {
        const basis = ema(closes, period);
        if (id.includes("bear")) {
          pushLine(
            plots,
            id,
            lows.map((low, i) => (basis[i] == null ? null : low - (basis[i] as number))),
            color,
            width,
            item,
          );
        } else {
          pushLine(
            plots,
            id,
            highs.map((high, i) => (basis[i] == null ? null : high - (basis[i] as number))),
            color,
            width,
            item,
          );
        }
        break;
      }
      case "trend_meter": {
        // Lucky Trend Meter: confluencia de 3 EMAs vs precio actual
        // period=EMA rápida(7), period2=EMA media(14), period3=EMA lenta(21)
        const emaFast = ema(closes, period);
        const emaMed  = ema(closes, period2);
        const emaSlow = ema(closes, period3);
        const C_STRONG_BUY  = style.strokes.strong_buy?.color  ?? "#00e676";
        const C_WEAK_BUY    = style.strokes.weak_buy?.color    ?? "#00bcd4";
        const C_WEAK_SELL   = style.strokes.weak_sell?.color   ?? "#ff9800";
        const C_STRONG_SELL = style.strokes.strong_sell?.color ?? "#f6465d";
        const LTM_BAR = 1;
        const score: Array<number | null> = closes.map((close, i) => {
          if (emaFast[i] == null || emaMed[i] == null || emaSlow[i] == null) return null;
          return (
            ((emaFast[i] as number) < close ? 1 : 0) +
            ((emaMed[i] as number) < close ? 1 : 0) +
            ((emaSlow[i] as number) < close ? 1 : 0)
          );
        });
        plots.push({
          key: id,
          kind: "hist",
          osc: true,
          color: C_STRONG_BUY,
          width: style.width ?? 2,
          values: score.map((v) => (v == null ? null : LTM_BAR)),
          barColors: score.map((v) =>
            v == null ? undefined : v === 3 ? C_STRONG_BUY : v === 2 ? C_WEAK_BUY : v === 1 ? C_WEAK_SELL : C_STRONG_SELL,
          ),
          guides: [0, LTM_BAR],
        });
        break;
      }
      default:
        pushLine(
          plots,
          id,
          item.pane === "osc" ? rsiSeries(closes, period) : maOf(item.method, closes, volumes, period),
          color,
          width,
          item,
        );
        break;
    }
  }

  return decorateOscillatorPlots(plots);
}
