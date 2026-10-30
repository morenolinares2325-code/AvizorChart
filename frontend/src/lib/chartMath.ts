export type OhlcBar = [number, number, number, number];

export function closes(values: OhlcBar[]): number[] {
  return values.map((bar) => bar[1]);
}

export function emaSeries(source: number[], period: number): (number | null)[] {
  const out: (number | null)[] = source.map(() => null);
  if (source.length < period) {
    return out;
  }
  const k = 2 / (period + 1);
  let acc = source.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  out[period - 1] = acc;
  for (let i = period; i < source.length; i += 1) {
    acc = source[i] * k + acc * (1 - k);
    out[i] = acc;
  }
  return out;
}

export function smaSeries(source: number[], period: number): (number | null)[] {
  const out: (number | null)[] = source.map(() => null);
  let acc = 0;
  for (let i = 0; i < source.length; i += 1) {
    acc += source[i];
    if (i >= period) {
      acc -= source[i - period];
    }
    if (i >= period - 1) {
      out[i] = acc / period;
    }
  }
  return out;
}

export function rsiSeries(source: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = source.map(() => null);
  if (source.length <= period) {
    return out;
  }
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = source[i] - source[i - 1];
    if (diff >= 0) {
      gain += diff;
    } else {
      loss -= diff;
    }
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < source.length; i += 1) {
    const diff = source[i] - source[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(diff, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-diff, 0)) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function macdSeries(
  source: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9,
): {
  macd: (number | null)[];
  signal: (number | null)[];
  hist: (number | null)[];
} {
  const fast = emaSeries(source, Math.max(1, fastPeriod));
  const slow = emaSeries(source, Math.max(1, slowPeriod));
  const macd = source.map((_, i) =>
    fast[i] !== null && slow[i] !== null ? (fast[i] as number) - (slow[i] as number) : null,
  );
  const signal: (number | null)[] = macd.map(() => null);
  const hist: (number | null)[] = macd.map(() => null);
  const first = macd.findIndex((value) => value != null);
  const seed = Math.max(1, signalPeriod);
  if (first >= 0 && first + seed - 1 < macd.length) {
    const seedEnd = first + seed - 1;
    let acc = 0;
    for (let i = first; i <= seedEnd; i += 1) {
      acc += macd[i] as number;
    }
    acc /= seed;
    signal[seedEnd] = acc;
    hist[seedEnd] = (macd[seedEnd] as number) - acc;
    const k = 2 / (seed + 1);
    for (let i = seedEnd + 1; i < macd.length; i += 1) {
      const value = macd[i];
      if (value == null) {
        continue;
      }
      acc = value * k + acc * (1 - k);
      signal[i] = acc;
      hist[i] = value - acc;
    }
  }
  return { macd, signal, hist };
}

export function bollinger(source: number[], period = 20, mult = 2): {
  mid: (number | null)[];
  upper: (number | null)[];
  lower: (number | null)[];
} {
  const mid = smaSeries(source, period);
  const upper: (number | null)[] = source.map(() => null);
  const lower: (number | null)[] = source.map(() => null);
  for (let i = period - 1; i < source.length; i += 1) {
    const window = source.slice(i - period + 1, i + 1);
    const mean = mid[i] as number;
    const variance = window.reduce((sum, value) => sum + (value - mean) ** 2, 0) / period;
    const std = Math.sqrt(variance);
    upper[i] = mean + mult * std;
    lower[i] = mean - mult * std;
  }
  return { mid, upper, lower };
}

export function atrSeries(values: OhlcBar[], period = 14): (number | null)[] {
  const out: (number | null)[] = values.map(() => null);
  if (values.length <= period) {
    return out;
  }
  const tr: number[] = values.map((bar, i) => {
    const high = bar[3];
    const low = bar[2];
    if (i === 0) {
      return high - low;
    }
    const prevClose = values[i - 1][1];
    return Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
  });
  let acc = tr.slice(1, period + 1).reduce((sum, value) => sum + value, 0) / period;
  out[period] = acc;
  for (let i = period + 1; i < tr.length; i += 1) {
    acc = (acc * (period - 1) + tr[i]) / period;
    out[i] = acc;
  }
  return out;
}

export function vwapSeries(values: OhlcBar[], volumes: number[], from = 0): (number | null)[] {
  let cv = 0;
  let vol = 0;
  return values.map((bar, i) => {
    if (i < from) {
      return null;
    }
    const typical = (bar[3] + bar[2] + bar[1]) / 3;
    const size = volumes[i] ?? 0;
    cv += typical * size;
    vol += size;
    return vol === 0 ? null : cv / vol;
  });
}

export function anchoredVwap(values: OhlcBar[], volumes: number[]): (number | null)[] {
  const look = Math.min(values.length, 80);
  const start = values.length - look;
  let minI = start;
  let min = values[start]?.[2] ?? 0;
  for (let i = start; i < values.length; i += 1) {
    if (values[i][2] < min) {
      min = values[i][2];
      minI = i;
    }
  }
  return vwapSeries(values, volumes, minI);
}

export function stdDevSeries(source: number[], period = 20): (number | null)[] {
  const out: (number | null)[] = source.map(() => null);
  for (let i = period - 1; i < source.length; i += 1) {
    const window = source.slice(i - period + 1, i + 1);
    const mean = window.reduce((sum, value) => sum + value, 0) / period;
    const variance = window.reduce((sum, value) => sum + (value - mean) ** 2, 0) / period;
    out[i] = Math.sqrt(variance);
  }
  return out;
}

export function keltner(values: OhlcBar[], period = 20, mult = 1.5): {
  mid: (number | null)[];
  upper: (number | null)[];
  lower: (number | null)[];
} {
  const mid = emaSeries(
    values.map((bar) => (bar[3] + bar[2] + bar[1]) / 3),
    period,
  );
  const atr = atrSeries(values, period);
  const upper = mid.map((value, i) => (value === null || atr[i] === null ? null : value + (atr[i] as number) * mult));
  const lower = mid.map((value, i) => (value === null || atr[i] === null ? null : value - (atr[i] as number) * mult));
  return { mid, upper, lower };
}

export function supertrendSeries(
  values: OhlcBar[],
  period = 10,
  mult = 3,
): { line: (number | null)[]; trend: (1 | -1 | null)[] } {
  const n = values.length;
  const atr = atrSeries(values, period);
  const line: (number | null)[] = values.map(() => null);
  const trend: (1 | -1 | null)[] = values.map(() => null);
  let finalUpper = 0;
  let finalLower = 0;
  let dir: 1 | -1 = 1;
  for (let i = 0; i < n; i += 1) {
    const hl2 = (values[i][3] + values[i][2]) / 2;
    const range = atr[i];
    if (range === null) {
      continue;
    }
    const upper = hl2 + mult * range;
    const lower = hl2 - mult * range;
    if (i === period) {
      finalUpper = upper;
      finalLower = lower;
      dir = values[i][1] >= hl2 ? 1 : -1;
      line[i] = dir === 1 ? finalLower : finalUpper;
      trend[i] = dir;
      continue;
    }
    if (i < period) {
      continue;
    }
    finalUpper = values[i - 1][1] <= finalUpper ? Math.min(upper, finalUpper) : upper;
    finalLower = values[i - 1][1] >= finalLower ? Math.max(lower, finalLower) : lower;
    if (dir === 1) {
      dir = values[i][1] < finalLower ? -1 : 1;
    } else {
      dir = values[i][1] > finalUpper ? 1 : -1;
    }
    line[i] = dir === 1 ? finalLower : finalUpper;
    trend[i] = dir;
  }
  return { line, trend };
}

export function parabolicSar(values: OhlcBar[], step = 0.02, max = 0.2): (number | null)[] {
  const n = values.length;
  const out: (number | null)[] = values.map(() => null);
  if (n < 3) {
    return out;
  }
  let long = values[1][1] >= values[0][1];
  let af = step;
  let ep = long ? values[0][3] : values[0][2];
  let sar = long ? values[0][2] : values[0][3];
  out[0] = sar;
  for (let i = 1; i < n; i += 1) {
    const high = values[i][3];
    const low = values[i][2];
    sar = sar + af * (ep - sar);
    if (long) {
      sar = Math.min(sar, values[i - 1][2], i > 1 ? values[i - 2][2] : values[i - 1][2]);
      if (low < sar) {
        long = false;
        sar = ep;
        ep = low;
        af = step;
      } else {
        if (high > ep) {
          ep = high;
          af = Math.min(max, af + step);
        }
      }
    } else {
      sar = Math.max(sar, values[i - 1][3], i > 1 ? values[i - 2][3] : values[i - 1][3]);
      if (high > sar) {
        long = true;
        sar = ep;
        ep = high;
        af = step;
      } else if (low < ep) {
        ep = low;
        af = Math.min(max, af + step);
      }
    }
    out[i] = sar;
  }
  return out;
}

export function stochastic(
  values: OhlcBar[],
  kPeriod = 14,
  dPeriod = 3,
): { k: (number | null)[]; d: (number | null)[] } {
  const kLen = Math.max(1, Math.round(kPeriod) || 14);
  const dLen = Math.max(1, Math.round(dPeriod) || 3);
  const k: (number | null)[] = values.map(() => null);
  for (let i = kLen - 1; i < values.length; i += 1) {
    const bar = values[i];
    if (!bar) {
      continue;
    }
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - kLen + 1; j <= i; j += 1) {
      const windowBar = values[j];
      if (!windowBar) {
        continue;
      }
      hh = Math.max(hh, windowBar[3]);
      ll = Math.min(ll, windowBar[2]);
    }
    k[i] = hh === ll ? 50 : ((bar[1] - ll) / (hh - ll)) * 100;
  }
  const numeric = k.map((value) => value ?? 0);
  const dRaw = smaSeries(numeric, dLen);
  const d = k.map((value, i) => (value === null ? null : dRaw[i]));
  return { k, d };
}

export function cciSeries(values: OhlcBar[], period = 20): (number | null)[] {
  const tp = values.map((bar) => (bar[3] + bar[2] + bar[1]) / 3);
  const sma = smaSeries(tp, period);
  const out: (number | null)[] = values.map(() => null);
  for (let i = period - 1; i < values.length; i += 1) {
    const mean = sma[i];
    if (mean === null) {
      continue;
    }
    let dev = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      dev += Math.abs(tp[j] - mean);
    }
    const md = dev / period || 1e-9;
    out[i] = (tp[i] - mean) / (0.015 * md);
  }
  return out;
}

export function rocSeries(source: number[], period = 12): (number | null)[] {
  return source.map((value, i) => {
    if (i < period || source[i - period] === 0) {
      return null;
    }
    return ((value - source[i - period]) / source[i - period]) * 100;
  });
}

export function williamsR(values: OhlcBar[], period = 14): (number | null)[] {
  const out: (number | null)[] = values.map(() => null);
  for (let i = period - 1; i < values.length; i += 1) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j += 1) {
      hh = Math.max(hh, values[j][3]);
      ll = Math.min(ll, values[j][2]);
    }
    out[i] = hh === ll ? -50 : ((hh - values[i][1]) / (hh - ll)) * -100;
  }
  return out;
}

export function obvSeries(values: OhlcBar[], volumes: number[]): (number | null)[] {
  let acc = 0;
  return values.map((bar, i) => {
    if (i === 0) {
      acc = volumes[i] ?? 0;
      return acc;
    }
    const prev = values[i - 1][1];
    if (bar[1] > prev) {
      acc += volumes[i] ?? 0;
    } else if (bar[1] < prev) {
      acc -= volumes[i] ?? 0;
    }
    return acc;
  });
}

export function mfiSeries(values: OhlcBar[], volumes: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = values.map(() => null);
  const rawFlow = values.map((bar, i) => {
    const tp = (bar[3] + bar[2] + bar[1]) / 3;
    const prev = i === 0 ? tp : (values[i - 1][3] + values[i - 1][2] + values[i - 1][1]) / 3;
    const flow = tp * (volumes[i] ?? 0);
    return { pos: tp > prev ? flow : 0, neg: tp < prev ? flow : 0 };
  });
  for (let i = period; i < values.length; i += 1) {
    let pos = 0;
    let neg = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      pos += rawFlow[j].pos;
      neg += rawFlow[j].neg;
    }
    out[i] = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
  }
  return out;
}

export function donchian(values: OhlcBar[], period = 20): {
  upper: (number | null)[];
  lower: (number | null)[];
  mid: (number | null)[];
} {
  const upper: (number | null)[] = values.map(() => null);
  const lower: (number | null)[] = values.map(() => null);
  const mid: (number | null)[] = values.map(() => null);
  const len = Math.max(1, period);
  for (let i = len - 1; i < values.length; i += 1) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - len + 1; j <= i; j += 1) {
      const bar = values[j];
      if (!bar) {
        continue;
      }
      hi = Math.max(hi, bar[3]);
      lo = Math.min(lo, bar[2]);
    }
    if (!Number.isFinite(hi) || !Number.isFinite(lo)) {
      continue;
    }
    upper[i] = hi;
    lower[i] = lo;
    mid[i] = (hi + lo) / 2;
  }
  return { upper, lower, mid };
}

export function adxSeries(
  values: OhlcBar[],
  period = 14,
): { adx: (number | null)[]; plus: (number | null)[]; minus: (number | null)[] } {
  const adx: (number | null)[] = values.map(() => null);
  const plus: (number | null)[] = values.map(() => null);
  const minus: (number | null)[] = values.map(() => null);
  if (values.length < period + 2) {
    return { adx, plus, minus };
  }
  const tr: number[] = values.map(() => 0);
  const pdm: number[] = values.map(() => 0);
  const mdm: number[] = values.map(() => 0);
  for (let i = 1; i < values.length; i += 1) {
    const high = values[i][3];
    const low = values[i][2];
    const prevClose = values[i - 1][1];
    const prevHigh = values[i - 1][3];
    const prevLow = values[i - 1][2];
    tr[i] = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
    const up = high - prevHigh;
    const down = prevLow - low;
    pdm[i] = up > down && up > 0 ? up : 0;
    mdm[i] = down > up && down > 0 ? down : 0;
  }
  let str = 0;
  let sp = 0;
  let sm = 0;
  for (let i = 1; i <= period; i += 1) {
    str += tr[i];
    sp += pdm[i];
    sm += mdm[i];
  }
  const dx: number[] = values.map(() => 0);
  for (let i = period; i < values.length; i += 1) {
    if (i > period) {
      str = str - str / period + tr[i];
      sp = sp - sp / period + pdm[i];
      sm = sm - sm / period + mdm[i];
    }
    const pdi = str ? (100 * sp) / str : 0;
    const mdi = str ? (100 * sm) / str : 0;
    plus[i] = pdi;
    minus[i] = mdi;
    const den = pdi + mdi;
    dx[i] = den ? (100 * Math.abs(pdi - mdi)) / den : 0;
  }
  let acc = 0;
  let count = 0;
  for (let i = period; i < values.length; i += 1) {
    acc += dx[i];
    count += 1;
    if (count === period) {
      adx[i] = acc / period;
    } else if (count > period) {
      adx[i] = (((adx[i - 1] as number) * (period - 1)) + dx[i]) / period;
    }
  }
  return { adx, plus, minus };
}

export function stochRsiSeries(source: number[], rsiPeriod = 14, stochPeriod = 14): (number | null)[] {
  const rsi = rsiSeries(source, rsiPeriod);
  const out: (number | null)[] = source.map(() => null);
  const len = Math.max(1, stochPeriod);
  for (let i = 0; i < rsi.length; i += 1) {
    if (i < rsiPeriod + len - 1) {
      continue;
    }
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - len + 1; j <= i; j += 1) {
      const value = rsi[j];
      if (value == null) {
        continue;
      }
      hi = Math.max(hi, value);
      lo = Math.min(lo, value);
    }
    const now = rsi[i];
    if (now == null || !Number.isFinite(hi) || !Number.isFinite(lo)) {
      continue;
    }
    out[i] = hi === lo ? 50 : ((now - lo) / (hi - lo)) * 100;
  }
  return out;
}

export function cmfSeries(values: OhlcBar[], volumes: number[], period = 20): (number | null)[] {
  const out: (number | null)[] = values.map(() => null);
  const flow = values.map((bar, i) => {
    const high = bar[3];
    const low = bar[2];
    const close = bar[1];
    const span = high - low;
    const vol = volumes[i] ?? 0;
    const mfm = span === 0 ? 0 : ((close - low) - (high - close)) / span;
    return { mfv: mfm * vol, vol };
  });
  const len = Math.max(1, period);
  for (let i = len - 1; i < values.length; i += 1) {
    let mfv = 0;
    let vol = 0;
    for (let j = i - len + 1; j <= i; j += 1) {
      mfv += flow[j].mfv;
      vol += flow[j].vol;
    }
    out[i] = vol === 0 ? 0 : mfv / vol;
  }
  return out;
}

export function adLineSeries(values: OhlcBar[], volumes: number[]): (number | null)[] {
  const out: (number | null)[] = values.map(() => null);
  let acc = 0;
  for (let i = 0; i < values.length; i += 1) {
    const high = values[i][3];
    const low = values[i][2];
    const close = values[i][1];
    const span = high - low;
    const mfm = span === 0 ? 0 : ((close - low) - (high - close)) / span;
    acc += mfm * (volumes[i] ?? 0);
    out[i] = acc;
  }
  return out;
}

export function volumePressure(values: OhlcBar[], volumes: number[], period = 14): (number | null)[] {
  const signed = values.map((bar, i) => ((bar[1] >= bar[0] ? 1 : -1) * (volumes[i] ?? 0)));
  const num = smaSeries(signed, period);
  const den = smaSeries(volumes, period);
  return num.map((value, i) => {
    if (value === null || den[i] === null || den[i] === 0) {
      return null;
    }
    return (value / (den[i] as number)) * 100;
  });
}

export interface AutoSRLevel {
  price: number;
  kind: "support" | "resistance";
  label: string;
}

export interface AutoSRWindow {
  start: number;
  end: number;
  /** Visible bars without padding (for pivot scaling). */
  visible?: number;
}

function sliceWindow(values: OhlcBar[], volumes: number[], window?: AutoSRWindow) {
  const n = values.length;
  const start = Math.max(0, window?.start ?? 0);
  const end = Math.min(n - 1, window?.end ?? n - 1);
  if (end <= start) {
    return { values, volumes, start: 0, end: n - 1, m: n };
  }
  return {
    values: values.slice(start, end + 1),
    volumes: volumes.slice(start, end + 1),
    start,
    end,
    m: end - start + 1,
  };
}

function referencePrice(values: OhlcBar[], m: number): number {
  const closes = values.slice(0, m).map((bar) => bar[1]).filter((v) => Number.isFinite(v) && v > 0);
  const last = Math.abs(values[m - 1]?.[1] ?? 0);
  const med = closes.length ? median(closes) : last;
  const { high, low } = swingRange(values, Math.min(m, 120));
  const span = high - low;
  return Math.max(med, last, span * 0.5, 1e-12);
}

function bandTolerance(values: OhlcBar[], m: number): number {
  const { high, low } = swingRange(values, Math.min(m, 120));
  const ref = referencePrice(values, m);
  const span = Math.max(high - low, ref * 0.008);
  return Math.max(span * 0.016, ref * 0.0018);
}

export function detectAutoSR(
  values: OhlcBar[],
  volumes: number[],
  options?: { count?: number; window?: AutoSRWindow },
): AutoSRLevel[] {
  const n = values.length;
  if (n < 24) {
    return [];
  }
  const { values: slice, volumes: volSlice, start, end, m } = sliceWindow(values, volumes, options?.window);
  const visible = options?.window?.visible ?? m;
  if (m < 20) {
    return [];
  }
  const pivotWindow = Math.max(2, Math.min(14, Math.round(visible / 22)));
  const levelCount = options?.count ?? Math.max(4, Math.min(10, Math.round(visible / 32)));
  const avgVol = volSlice.reduce((sum, value) => sum + value, 0) / Math.max(volSlice.length, 1);
  const pivots: { price: number; weight: number; kind: "high" | "low" }[] = [];

  for (let i = pivotWindow; i < m - pivotWindow; i += 1) {
    const high = slice[i][3];
    const low = slice[i][2];
    const volW = 1 + (volSlice[i] ?? 0) / (avgVol || 1);
    let isHigh = true;
    let isLow = true;
    for (let k = 1; k <= pivotWindow; k += 1) {
      if (slice[i - k][3] >= high || slice[i + k][3] >= high) {
        isHigh = false;
      }
      if (slice[i - k][2] <= low || slice[i + k][2] <= low) {
        isLow = false;
      }
    }
    if (isHigh) {
      pivots.push({ price: high, weight: volW, kind: "high" });
    }
    if (isLow) {
      pivots.push({ price: low, weight: volW, kind: "low" });
    }
  }

  const last = slice[m - 1][1];
  const swingLooks = [0.22, 0.42, 0.68, 1]
    .map((ratio) => Math.max(12, Math.round(m * ratio)))
    .filter((look, index, list) => index === 0 || look > list[index - 1]);
  for (const look of swingLooks) {
    const { high, low } = swingRange(slice, look);
    pivots.push({ price: high, weight: 2 + look / 35, kind: "high" });
    pivots.push({ price: low, weight: 2 + look / 35, kind: "low" });
  }
  const tol = bandTolerance(slice, m);
  const clusters: { price: number; weight: number }[] = [];
  const ranked = [...pivots].sort((a, b) => b.weight - a.weight);
  for (const pivot of ranked) {
    const hit = clusters.find((cluster) => Math.abs(cluster.price - pivot.price) <= tol);
    if (hit) {
      const total = hit.weight + pivot.weight;
      hit.price = (hit.price * hit.weight + pivot.price * pivot.weight) / total;
      hit.weight = total;
    } else {
      clusters.push({ price: pivot.price, weight: pivot.weight });
    }
  }

  const { high: bandHigh, low: bandLow } = swingRange(slice, Math.min(m, 160));
  const bandPad = (bandHigh - bandLow) * 0.12;

  return clusters
    .sort((a, b) => b.weight - a.weight)
    .filter((cluster) => cluster.price >= bandLow - bandPad && cluster.price <= bandHigh + bandPad)
    .slice(0, levelCount)
    .map((cluster) => {
      const kind: AutoSRLevel["kind"] = cluster.price >= last ? "resistance" : "support";
      const price = Number(cluster.price.toFixed(2));
      return {
        price: cluster.price,
        kind,
        label: kind === "resistance" ? `Resistencia Clave: ${price}` : `Soporte Clave: ${price}`,
      };
    })
    .sort((a, b) => b.price - a.price);
}

export interface AutoSRDiagonal {
  kind: "support" | "resistance";
  label: string;
  a: { i: number; price: number };
  b: { i: number; price: number };
  extendTo: number;
}

export interface SwingPivot {
  i: number;
  price: number;
  kind: "h" | "l";
}

function median(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function trueRanges(values: OhlcBar[]): number[] {
  return values.map((bar, i) => {
    if (i === 0) {
      return bar[3] - bar[2];
    }
    const prev = values[i - 1][1];
    return Math.max(bar[3] - bar[2], Math.abs(bar[3] - prev), Math.abs(bar[2] - prev));
  });
}

function zigzagThreshold(values: OhlcBar[], k: number): number {
  const n = values.length;
  const tr = trueRanges(values);
  const sample = tr.slice(-Math.min(n, Math.max(24, Math.round(n * 0.65))));
  const atr = median(sample.filter((v) => Number.isFinite(v) && v > 0));
  const ref = referencePrice(values, n);
  const pct = ref * (0.001 + Math.min(0.012, 0.004 / Math.sqrt(Math.max(n / 80, 0.35))));
  return Math.max(atr * k, pct);
}

/** Pivotes estructurales (zigzag) — umbral ATR + suelo relativo al precio (universal). */
export function detectSwingPivots(values: OhlcBar[], k = 1.6): SwingPivot[] {
  const n = values.length;
  if (n < 8) {
    return [];
  }
  const thr = zigzagThreshold(values, k);
  const pivots: SwingPivot[] = [];

  let dir: -1 | 0 | 1 = 0;
  let peakI = 0;
  let peak = values[0][3];
  let valleyI = 0;
  let valley = values[0][2];

  for (let i = 1; i < n; i += 1) {
    const high = values[i][3];
    const low = values[i][2];

    if (dir >= 0) {
      if (high >= peak) {
        peak = high;
        peakI = i;
      }
      if (peak - low >= thr && peakI !== valleyI) {
        if (dir === 1 || pivots.length === 0) {
          pivots.push({ i: peakI, price: peak, kind: "h" });
        } else if (pivots[pivots.length - 1].kind !== "h") {
          pivots.push({ i: peakI, price: peak, kind: "h" });
        } else if (peak > pivots[pivots.length - 1].price) {
          pivots[pivots.length - 1] = { i: peakI, price: peak, kind: "h" };
        }
        dir = -1;
        valley = low;
        valleyI = i;
        continue;
      }
    }

    if (dir <= 0) {
      if (low <= valley) {
        valley = low;
        valleyI = i;
      }
      if (high - valley >= thr && valleyI !== peakI) {
        if (dir === -1 || pivots.length === 0) {
          pivots.push({ i: valleyI, price: valley, kind: "l" });
        } else if (pivots[pivots.length - 1].kind !== "l") {
          pivots.push({ i: valleyI, price: valley, kind: "l" });
        } else if (valley < pivots[pivots.length - 1].price) {
          pivots[pivots.length - 1] = { i: valleyI, price: valley, kind: "l" };
        }
        dir = 1;
        peak = high;
        peakI = i;
      }
    }
  }

  const cleaned: SwingPivot[] = [];
  for (const pivot of pivots) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev) {
      cleaned.push(pivot);
      continue;
    }
    if (prev.kind === pivot.kind) {
      const keep = pivot.kind === "h" ? pivot.price >= prev.price : pivot.price <= prev.price;
      if (keep) {
        cleaned[cleaned.length - 1] = pivot;
      }
      continue;
    }
    if (pivot.i === prev.i) {
      continue;
    }
    cleaned.push(pivot);
  }
  return cleaned;
}

type PivotPoint = { i: number; price: number };

function snapPivotToBar(values: OhlcBar[], pivot: SwingPivot): PivotPoint {
  const bar = values[pivot.i];
  if (!bar) {
    return { i: pivot.i, price: pivot.price };
  }
  return {
    i: pivot.i,
    price: pivot.kind === "h" ? bar[3] : bar[2],
  };
}

function adaptivePivotPool(pivots: PivotPoint[], visible: number): PivotPoint[] {
  const cap = Math.max(10, Math.min(24, Math.round(visible / 8)));
  return pivots.length > cap ? pivots.slice(-cap) : pivots;
}

function pickSwingTrendline(
  pivots: PivotPoint[],
  touchPool: PivotPoint[],
  minSpan: number,
  tol: number,
  slopeFilter: "rising" | "falling" | "any",
  poolLimit = 16,
): [PivotPoint, PivotPoint] | null {
  if (pivots.length < 2) {
    return null;
  }
  const pool = pivots.length > poolLimit ? pivots.slice(-poolLimit) : pivots;
  let best: [PivotPoint, PivotPoint] | null = null;
  let bestScore = -1;
  for (let a = 0; a < pool.length - 1; a += 1) {
    for (let b = a + 1; b < pool.length; b += 1) {
      const p0 = pool[a];
      const p1 = pool[b];
      if (p1.i <= p0.i) {
        continue;
      }
      const span = p1.i - p0.i;
      if (span < minSpan) {
        continue;
      }
      const slope = (p1.price - p0.price) / span;
      if (slopeFilter === "rising" && slope <= 0) {
        continue;
      }
      if (slopeFilter === "falling" && slope >= 0) {
        continue;
      }
      const intercept = p0.price - slope * p0.i;
      let touches = 0;
      for (const p of touchPool) {
        const expected = intercept + slope * p.i;
        if (Math.abs(p.price - expected) <= tol) {
          touches += 1;
        }
      }
      const score = touches * 24 + span * 1.4 + p1.i * 0.05;
      if (score > bestScore) {
        bestScore = score;
        best = [p0, p1];
      }
    }
  }
  return best;
}

function pickSwingTrendlineAdaptive(
  pivots: PivotPoint[],
  touchPool: PivotPoint[],
  baseMinSpan: number,
  baseTol: number,
  prefer: "rising" | "falling",
  visible: number,
): [PivotPoint, PivotPoint] | null {
  const filters: Array<"rising" | "falling" | "any"> = [prefer, "any"];
  const spanFactors = [1, 0.72, 0.5, 0.32];
  const tolFactors = [1, 1.4, 1.9, 2.6];
  const poolLimit = Math.max(12, Math.min(28, Math.round(visible / 6)));
  for (const filter of filters) {
    for (const spanFactor of spanFactors) {
      for (const tolFactor of tolFactors) {
        const hit = pickSwingTrendline(
          pivots,
          touchPool,
          Math.max(3, Math.round(baseMinSpan * spanFactor)),
          baseTol * tolFactor,
          filter,
          poolLimit,
        );
        if (hit) {
          return hit;
        }
      }
    }
  }
  return null;
}

function fractalSwingPivots(values: OhlcBar[], window: number, kind: "h" | "l"): PivotPoint[] {
  const n = values.length;
  const w = Math.max(2, Math.min(window, Math.floor(n / 5)));
  const out: PivotPoint[] = [];
  for (let i = w; i < n - w; i += 1) {
    let ok = true;
    for (let k = 1; k <= w; k += 1) {
      if (kind === "h") {
        if (values[i - k][3] >= values[i][3] || values[i + k][3] >= values[i][3]) {
          ok = false;
        }
      } else if (values[i - k][2] <= values[i][2] || values[i + k][2] <= values[i][2]) {
        ok = false;
      }
    }
    if (ok) {
      out.push({ i, price: kind === "h" ? values[i][3] : values[i][2] });
    }
  }
  return out;
}

function mergePivotPoints(primary: PivotPoint[], extra: PivotPoint[]): PivotPoint[] {
  const merged = [...primary];
  for (const p of extra) {
    const dup = merged.find((hit) => hit.i === p.i || Math.abs(hit.price - p.price) < 1e-9);
    if (!dup) {
      merged.push(p);
    }
  }
  merged.sort((a, b) => a.i - b.i);
  return merged;
}

function adaptiveSwingPivots(
  slice: OhlcBar[],
  visible: number,
): { highs: PivotPoint[]; lows: PivotPoint[] } {
  const m = slice.length;
  const baseK = Math.max(0.95, Math.min(2.35, 1.15 + visible / 160));
  const kLadder = [baseK, baseK * 0.82, baseK * 0.68, baseK * 0.55, 1.0, 0.82];
  const need = Math.max(2, Math.min(5, Math.round(visible / 55)));
  let swings: SwingPivot[] = [];
  for (const k of kLadder) {
    const next = detectSwingPivots(slice, k);
    if (next.length > swings.length) {
      swings = next;
    }
    const h = next.filter((p) => p.kind === "h").length;
    const l = next.filter((p) => p.kind === "l").length;
    if (h >= need && l >= need) {
      swings = next;
      break;
    }
  }
  let highs = swings.filter((p) => p.kind === "h").map((p) => snapPivotToBar(slice, p));
  let lows = swings.filter((p) => p.kind === "l").map((p) => snapPivotToBar(slice, p));
  const fractalW = Math.max(2, Math.min(12, Math.round(visible / 26)));
  if (highs.length < 2) {
    highs = mergePivotPoints(highs, fractalSwingPivots(slice, fractalW, "h"));
  }
  if (lows.length < 2) {
    lows = mergePivotPoints(lows, fractalSwingPivots(slice, fractalW, "l"));
  }
  if (highs.length < 2 || lows.length < 2) {
    const softW = Math.max(2, fractalW - 1);
    if (highs.length < 2) {
      highs = mergePivotPoints(highs, fractalSwingPivots(slice, softW, "h"));
    }
    if (lows.length < 2) {
      lows = mergePivotPoints(lows, fractalSwingPivots(slice, softW, "l"));
    }
  }
  return { highs, lows };
}

function structuralFallbackPair(values: OhlcBar[], kind: "h" | "l"): [PivotPoint, PivotPoint] | null {
  const n = values.length;
  if (n < 6) {
    return null;
  }
  const split = Math.max(3, Math.floor(n * 0.38));
  const pick = (from: number, to: number): PivotPoint | null => {
    let best: PivotPoint | null = null;
    for (let i = from; i < to; i += 1) {
      const price = kind === "h" ? values[i][3] : values[i][2];
      if (!Number.isFinite(price)) {
        continue;
      }
      if (!best) {
        best = { i, price };
        continue;
      }
      if (kind === "h" ? price >= best.price : price <= best.price) {
        best = { i, price };
      }
    }
    return best;
  };
  const a = pick(0, split);
  const b = pick(split, n);
  if (!a || !b || b.i <= a.i) {
    return null;
  }
  return [a, b];
}

function lastTwoSwingPivots(pivots: PivotPoint[]): [PivotPoint, PivotPoint] | null {
  if (pivots.length < 2) {
    return null;
  }
  const a = pivots[pivots.length - 2];
  const b = pivots[pivots.length - 1];
  if (b.i <= a.i) {
    return null;
  }
  return [a, b];
}

function pushDiagonal(
  out: AutoSRDiagonal[],
  kind: AutoSRDiagonal["kind"],
  pair: [PivotPoint, PivotPoint],
  start: number,
  extendTo: number,
  label: string,
): void {
  const p0 = pair[0].i <= pair[1].i ? pair[0] : pair[1];
  const p1 = pair[0].i <= pair[1].i ? pair[1] : pair[0];
  out.push({
    kind,
    label,
    a: { i: p0.i + start, price: p0.price },
    b: { i: p1.i + start, price: p1.price },
    extendTo,
  });
}

function resolveDiagonalPair(
  pivots: PivotPoint[],
  touchPool: PivotPoint[],
  slice: OhlcBar[],
  prefer: "rising" | "falling",
  minSpan: number,
  tol: number,
  visible: number,
  fractalKind: "h" | "l",
): [PivotPoint, PivotPoint] | null {
  const pool = adaptivePivotPool(pivots, visible);
  const touch = touchPool.length > 0 ? touchPool : pool;
  return (
    pickSwingTrendlineAdaptive(pool, touch, minSpan, tol, prefer, visible) ??
    lastTwoSwingPivots(pool) ??
    structuralFallbackPair(slice, fractalKind)
  );
}

export function detectAutoDiagonals(values: OhlcBar[], options?: { window?: AutoSRWindow }): AutoSRDiagonal[] {
  const n = values.length;
  if (n < 16) {
    return [];
  }
  const { values: slice, start, m } = sliceWindow(values, values.map(() => 0), options?.window);
  const visible = options?.window?.visible ?? m;
  if (m < 12) {
    return [];
  }
  const minSpan = Math.max(4, Math.round(visible * 0.09));
  const tol = bandTolerance(slice, m);
  const extendTo = n - 1;

  const { highs, lows } = adaptiveSwingPivots(slice, visible);

  const out: AutoSRDiagonal[] = [];
  const resist = resolveDiagonalPair(highs, highs, slice, "falling", minSpan, tol, visible, "h");
  if (resist) {
    pushDiagonal(out, "resistance", resist, start, extendTo, "Directriz resistencia");
  }
  const support = resolveDiagonalPair(lows, lows, slice, "rising", minSpan, tol, visible, "l");
  if (support) {
    pushDiagonal(out, "support", support, start, extendTo, "Directriz soporte");
  }
  return out;
}

export function swingRange(values: OhlcBar[], lookback = 80): { high: number; low: number } {
  const slice = values.slice(-lookback);
  let high = -Infinity;
  let low = Infinity;
  for (const bar of slice) {
    high = Math.max(high, bar[3]);
    low = Math.min(low, bar[2]);
  }
  return { high, low };
}
