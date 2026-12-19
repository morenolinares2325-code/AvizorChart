export function sma(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  if (period < 2) {
    return values.map((value) => value);
  }
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) {
      sum -= values[i - period];
    }
    if (i >= period - 1) {
      out[i] = sum / period;
    }
  }
  return out;
}

export function ema(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  if (values.length === 0 || period < 1) {
    return out;
  }
  const k = 2 / (period + 1);
  let prev = values[0];
  out[0] = prev;
  for (let i = 1; i < values.length; i += 1) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function stdev(values: number[], period: number): Array<number | null> {
  const means = sma(values, period);
  const out: Array<number | null> = values.map(() => null);
  for (let i = period - 1; i < values.length; i += 1) {
    const mean = means[i];
    if (mean == null) {
      continue;
    }
    let acc = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const delta = values[j] - mean;
      acc += delta * delta;
    }
    out[i] = Math.sqrt(acc / period);
  }
  return out;
}

export function wma(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < values.length; i += 1) {
    let acc = 0;
    for (let j = 0; j < period; j += 1) {
      acc += values[i - period + 1 + j] * (j + 1);
    }
    out[i] = acc / denom;
  }
  return out;
}

export function rma(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  if (period < 1 || values.length === 0) {
    return out;
  }
  let prev = values[0];
  out[0] = prev;
  const alpha = 1 / period;
  for (let i = 1; i < values.length; i += 1) {
    prev = alpha * values[i] + (1 - alpha) * prev;
    out[i] = i >= period - 1 ? prev : null;
  }
  return out;
}

export function hma(values: number[], period: number): Array<number | null> {
  const half = Math.max(1, Math.round(period / 2));
  const sqrt = Math.max(1, Math.round(Math.sqrt(period)));
  const wmaHalf = wma(values, half);
  const wmaFull = wma(values, period);
  const raw = values.map((_, i) => {
    const a = wmaHalf[i];
    const b = wmaFull[i];
    return a == null || b == null ? null : 2 * a - b;
  });
  const numeric = raw.map((value, i) => value ?? values[i]);
  const smoothed = wma(numeric, sqrt);
  return smoothed.map((value, i) => (raw[i] == null ? null : value));
}

export function dema(values: number[], period: number): Array<number | null> {
  const first = ema(values, period);
  const second = ema(
    first.map((value, i) => value ?? values[i]),
    period,
  );
  return first.map((value, i) => (value == null || second[i] == null ? null : 2 * value - (second[i] as number)));
}

export function tema(values: number[], period: number): Array<number | null> {
  const e1 = ema(values, period);
  const e2 = ema(
    e1.map((value, i) => value ?? values[i]),
    period,
  );
  const e3 = ema(
    e2.map((value, i) => value ?? values[i]),
    period,
  );
  return e1.map((a, i) => {
    const b = e2[i];
    const c = e3[i];
    if (a == null || b == null || c == null) {
      return null;
    }
    return 3 * a - 3 * b + c;
  });
}

export function vwma(closes: number[], volumes: number[], period: number): Array<number | null> {
  const out: Array<number | null> = closes.map(() => null);
  let pv = 0;
  let vol = 0;
  for (let i = 0; i < closes.length; i += 1) {
    pv += closes[i] * volumes[i];
    vol += volumes[i];
    if (i >= period) {
      pv -= closes[i - period] * volumes[i - period];
      vol -= volumes[i - period];
    }
    if (i >= period - 1 && vol > 0) {
      out[i] = pv / vol;
    }
  }
  return out;
}

export function alma(values: number[], period: number, offset = 0.85, sigma = 6): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  const m = offset * (period - 1);
  const s = period / sigma;
  const weights: number[] = [];
  let sum = 0;
  for (let i = 0; i < period; i += 1) {
    const w = Math.exp(-((i - m) * (i - m)) / (2 * s * s));
    weights.push(w);
    sum += w;
  }
  for (let i = period - 1; i < values.length; i += 1) {
    let acc = 0;
    for (let j = 0; j < period; j += 1) {
      acc += values[i - period + 1 + j] * weights[j];
    }
    out[i] = acc / sum;
  }
  return out;
}

export function zlema(values: number[], period: number): Array<number | null> {
  const lag = Math.max(0, Math.floor((period - 1) / 2));
  const data = values.map((value, i) => value + (value - values[Math.max(0, i - lag)]));
  return ema(data, period);
}

export function linreg(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = values.map(() => null);
  const xMean = (period - 1) / 2;
  for (let i = period - 1; i < values.length; i += 1) {
    let yMean = 0;
    for (let j = 0; j < period; j += 1) {
      yMean += values[i - period + 1 + j];
    }
    yMean /= period;
    let num = 0;
    let den = 0;
    for (let j = 0; j < period; j += 1) {
      const dx = j - xMean;
      num += dx * (values[i - period + 1 + j] - yMean);
      den += dx * dx;
    }
    const slope = den === 0 ? 0 : num / den;
    out[i] = yMean + slope * (period - 1 - xMean);
  }
  return out;
}

export function change(values: number[], period: number): Array<number | null> {
  return values.map((value, i) => (i < period ? null : value - values[i - period]));
}

export function vwap(highs: number[], lows: number[], closes: number[], volumes: number[]): Array<number | null> {
  const out: Array<number | null> = closes.map(() => null);
  let pv = 0;
  let vol = 0;
  for (let i = 0; i < closes.length; i += 1) {
    const typical = (highs[i] + lows[i] + closes[i]) / 3;
    const size = Math.max(0, volumes[i] ?? 0);
    pv += typical * size;
    vol += size;
    out[i] = vol > 0 ? pv / vol : typical;
  }
  return out;
}
