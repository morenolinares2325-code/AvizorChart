/**
 * Motor nativo de indicadores para el Builder.
 * Define indicadores como funciones puras sobre arrays OHLCV.
 * No requiere compilación Pine ni TypeScript — se ejecutan directamente.
 */

export type NativePlotKind = "line" | "hist" | "profile" | "signal_buy" | "signal_sell";
export type NativePane = "overlay" | "pane";

export interface NativePlot {
  key: string;
  title: string;
  kind: NativePlotKind;
  pane: NativePane;
  values: Array<number | null>;
  barColors?: Array<string | undefined>;
  color: string;
  width: number;
  guides?: number[];
  /** Para kind=signal_buy/signal_sell: forma del marcador */
  markerShape?: "arrowUp" | "arrowDown" | "circle" | "square";
  /** Para kind=signal_buy/signal_sell: tamaño del marcador (1–4) */
  markerSize?: number;
  /** Solo para kind="profile": datos raw para el renderer canvas */
  profileRaw?: {
    high: number[];
    low: number[];
    volume: number[];
    bins: number;
    maxWidthPct: number;
    opacity: number;
  };
}

export interface NativeParam {
  kind?: "slider";
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
}

export interface NativeSelectParam {
  kind: "select";
  label: string;
  value: number;
  options: { label: string; value: number }[];
}

export type AnyNativeParam = NativeParam | NativeSelectParam;

export interface NativeIndicatorDef {
  id: string;
  label: string;
  section: "tendencia" | "osciladores" | "volatilidad" | "volumen" | "confluencia";
  description: string;
  defaultParams: Record<string, AnyNativeParam>;
  compute(
    ohlc: { open: number[]; high: number[]; low: number[]; close: number[]; volume: number[] },
    params: Record<string, number>,
  ): NativePlot[];
}

// ─── helpers ────────────────────────────────────────────────────────────────

function ema(src: number[], period: number): Array<number | null> {
  const k = 2 / (period + 1);
  const out: Array<number | null> = new Array(src.length).fill(null);
  let prev: number | null = null;
  for (let i = 0; i < src.length; i++) {
    if (prev === null) {
      prev = src[i];
      out[i] = prev;
    } else {
      prev = src[i] * k + prev * (1 - k);
      out[i] = prev;
    }
  }
  return out;
}

function sma(src: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(src.length).fill(null);
  for (let i = period - 1; i < src.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) sum += src[i - j];
    out[i] = sum / period;
  }
  return out;
}

function rsi(close: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(close.length).fill(null);
  if (close.length < period + 1) return out;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = close[i] - close[i - 1];
    if (diff > 0) avgGain += diff;
    else avgLoss += Math.abs(diff);
  }
  avgGain /= period;
  avgLoss /= period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < close.length; i++) {
    const diff = close[i] - close[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

function atr(high: number[], low: number[], close: number[], period: number): Array<number | null> {
  const tr: number[] = new Array(high.length).fill(0);
  for (let i = 1; i < high.length; i++) {
    tr[i] = Math.max(high[i] - low[i], Math.abs(high[i] - close[i - 1]), Math.abs(low[i] - close[i - 1]));
  }
  return sma(tr, period);
}

function stdev(src: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(src.length).fill(null);
  for (let i = period - 1; i < src.length; i++) {
    let mean = 0;
    for (let j = 0; j < period; j++) mean += src[i - j];
    mean /= period;
    let variance = 0;
    for (let j = 0; j < period; j++) variance += (src[i - j] - mean) ** 2;
    out[i] = Math.sqrt(variance / period);
  }
  return out;
}

function macd(close: number[], fast: number, slow: number, signal: number): {
  macdLine: Array<number | null>;
  signalLine: Array<number | null>;
  histogram: Array<number | null>;
} {
  const fastEma = ema(close, fast);
  const slowEma = ema(close, slow);
  const macdLine: Array<number | null> = fastEma.map((f, i) => {
    const s = slowEma[i];
    return f != null && s != null ? f - s : null;
  });
  const macdDense = macdLine.map((v) => v ?? 0);
  const signalLine = ema(macdDense, signal);
  const histogram: Array<number | null> = macdLine.map((m, i) => {
    const s = signalLine[i];
    return m != null && s != null ? m - s : null;
  });
  return { macdLine, signalLine, histogram };
}

const NATIVE_PREVIEW_OHLC = {
  open: [100, 101, 102, 103, 104, 105, 106, 107],
  high: [101, 102, 103, 104, 105, 106, 107, 108],
  low: [99, 100, 101, 102, 103, 104, 105, 106],
  close: [100.5, 101.5, 102.5, 103.5, 104.5, 105.5, 106.5, 107.5],
  volume: [1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700],
};

/** Vista previa de trazos (colores por defecto) para el panel de edición en el gráfico. */
export function previewNativePlots(def: NativeIndicatorDef, params: Record<string, number>): NativePlot[] {
  try {
    return def.compute(NATIVE_PREVIEW_OHLC, params);
  } catch {
    return [];
  }
}

// ─── CATÁLOGO DE INDICADORES NATIVOS ────────────────────────────────────────

export const NATIVE_INDICATORS: NativeIndicatorDef[] = [
  // ── CONFLUENCIA ────────────────────────────────────────────────────────────
  {
    id: "lucky_trend_meter",
    label: "Lucky Trend Meter",
    section: "tendencia",
    description: "Confluencia de 3 EMAs vs precio. Barras a altura fija; el color indica el sesgo.",
    defaultParams: {
      emaFast:  { label: "EMA Rápida",  value: 7,  min: 1,  max: 50  },
      emaMed:   { label: "EMA Media",   value: 14, min: 2,  max: 100 },
      emaSlow:  { label: "EMA Lenta",   value: 21, min: 3,  max: 200 },
    },
    compute({ close }, { emaFast, emaMed, emaSlow }) {
      const f = ema(close, emaFast);
      const m = ema(close, emaMed);
      const s = ema(close, emaSlow);
      const C3 = "#00e676"; // 3 EMAs bajo precio → compra fuerte
      const C2 = "#00bcd4"; // 2 EMAs → compra débil
      const C1 = "#ff9800"; // 1 EMA  → venta débil
      const C0 = "#f6465d"; // ninguna → venta fuerte
      const LTM_BAR = 1;
      const score: Array<number | null> = close.map((c, i) => {
        if (f[i] == null || m[i] == null || s[i] == null) return null;
        return (
          ((f[i] as number) < c ? 1 : 0) +
          ((m[i] as number) < c ? 1 : 0) +
          ((s[i] as number) < c ? 1 : 0)
        );
      });
      const barColors = score.map((v) =>
        v == null ? undefined : v === 3 ? C3 : v === 2 ? C2 : v === 1 ? C1 : C0,
      );
      return [{
        key: "ltm",
        title: "Lucky Trend Meter",
        kind: "hist",
        pane: "pane",
        values: score.map((v) => (v == null ? null : LTM_BAR)),
        barColors,
        color: C3,
        width: 2,
        guides: [0, LTM_BAR],
      }];
    },
  },

  // ── TENDENCIA ──────────────────────────────────────────────────────────────
  {
    id: "ema_ribbon",
    label: "EMA Ribbon",
    section: "tendencia",
    description: "Cinturón de 3 EMAs de diferente velocidad sobre el precio.",
    defaultParams: {
      p1: { label: "EMA Rápida",  value: 8,  min: 1, max: 50 },
      p2: { label: "EMA Media",   value: 21, min: 2, max: 100 },
      p3: { label: "EMA Lenta",   value: 55, min: 3, max: 200 },
    },
    compute({ close }, { p1, p2, p3 }) {
      return [
        { key: "e1", title: `EMA ${p1}`,  kind: "line", pane: "overlay", values: ema(close, p1), color: "#2962ff", width: 1.1 },
        { key: "e2", title: `EMA ${p2}`,  kind: "line", pane: "overlay", values: ema(close, p2), color: "#26a69a", width: 1.3 },
        { key: "e3", title: `EMA ${p3}`,  kind: "line", pane: "overlay", values: ema(close, p3), color: "#ff6d00", width: 1.6 },
      ];
    },
  },

  {
    id: "sma_200",
    label: "SMA 50 / 200",
    section: "tendencia",
    description: "Media simple de largo plazo. La SMA 200 es referencia institucional clave.",
    defaultParams: {
      p1: { label: "SMA Rápida", value: 50,  min: 5,  max: 200 },
      p2: { label: "SMA Lenta",  value: 200, min: 20, max: 500 },
    },
    compute({ close }, { p1, p2 }) {
      return [
        { key: "s1", title: `SMA ${p1}`,  kind: "line", pane: "overlay", values: sma(close, p1), color: "#ab47bc", width: 1.3 },
        { key: "s2", title: `SMA ${p2}`,  kind: "line", pane: "overlay", values: sma(close, p2), color: "#ffca28", width: 1.7 },
      ];
    },
  },

  // ── OSCILADORES ───────────────────────────────────────────────────────────
  {
    id: "rsi_zones",
    label: "RSI Zonas",
    section: "osciladores",
    description: "RSI con zonas de sobrecompra (>70) y sobreventa (<30) resaltadas.",
    defaultParams: {
      period: { label: "Periodo RSI", value: 14, min: 2, max: 50 },
      ob:     { label: "Sobrecompra", value: 70, min: 50, max: 90 },
      os:     { label: "Sobreventa",  value: 30, min: 10, max: 50 },
    },
    compute({ close }, { period, ob, os }) {
      const vals = rsi(close, period);
      const colBull = "#00e676";
      const colBear = "#f6465d";
      const colNeu  = "#7e57c2";
      const barColors = vals.map((v) =>
        v == null ? undefined : v > ob ? colBear : v < os ? colBull : colNeu,
      );
      return [{
        key: "rsi",
        title: `RSI ${period}`,
        kind: "line",
        pane: "pane",
        values: vals,
        barColors,
        color: colNeu,
        width: 1.4,
        guides: [os, ob],
      }];
    },
  },

  // ── VOLATILIDAD ───────────────────────────────────────────────────────────
  {
    id: "bollinger_bands",
    label: "Bollinger Bands",
    section: "volatilidad",
    description: "Bandas de Bollinger (SMA ± N desviaciones típicas).",
    defaultParams: {
      period: { label: "Periodo",      value: 20, min: 5,   max: 100 },
      mult:   { label: "Desviaciones", value: 2,  min: 0.5, max: 4, step: 0.1 },
    },
    compute({ close }, { period, mult }) {
      const mid = sma(close, period);
      const dev = stdev(close, period);
      const upper: Array<number | null> = mid.map((m, i) => m != null && dev[i] != null ? m + (dev[i] as number) * mult : null);
      const lower: Array<number | null> = mid.map((m, i) => m != null && dev[i] != null ? m - (dev[i] as number) * mult : null);
      return [
        { key: "bbu", title: "BB Upper", kind: "line", pane: "overlay", values: upper, color: "#26c6da", width: 1 },
        { key: "bbm", title: "BB Mid",   kind: "line", pane: "overlay", values: mid,   color: "#42a5f5", width: 1.3 },
        { key: "bbl", title: "BB Lower", kind: "line", pane: "overlay", values: lower, color: "#26c6da", width: 1 },
      ];
    },
  },

  {
    id: "atr_line",
    label: "ATR Volatilidad",
    section: "volatilidad",
    description: "Average True Range: mide la volatilidad del mercado.",
    defaultParams: {
      period: { label: "Periodo ATR", value: 14, min: 2, max: 50 },
    },
    compute({ high, low, close }, { period }) {
      return [{
        key: "atr",
        title: `ATR ${period}`,
        kind: "line",
        pane: "pane",
        values: atr(high, low, close, period),
        color: "#ff9800",
        width: 1.4,
      }];
    },
  },

  // ── VOLUMEN ───────────────────────────────────────────────────────────────
  {
    id: "volume_hist",
    label: "Volumen + Media",
    section: "volumen",
    description: "Histograma de volumen con SMA para detectar explosiones de volumen.",
    defaultParams: {
      period: { label: "Media Volumen", value: 20, min: 2, max: 100 },
    },
    compute({ close, volume }, { period }) {
      const volColors = close.map((c, i) =>
        i === 0 ? "#26a69a" : c >= close[i - 1] ? "#26a69a" : "#ef5350",
      );
      return [
        {
          key: "vol",
          title: "Volumen",
          kind: "hist",
          pane: "pane",
          values: volume.map((v) => v),
          barColors: volColors,
          color: "#26a69a",
          width: 2,
        },
        {
          key: "vol_sma",
          title: `SMA Vol ${period}`,
          kind: "line",
          pane: "pane",
          values: sma(volume, period),
          color: "#ffca28",
          width: 1.3,
        },
      ];
    },
  },

  // ── MACD ─────────────────────────────────────────────────────────────────
  {
    id: "macd_full",
    label: "MACD Completo",
    section: "osciladores",
    description: "MACD con histograma coloreado, línea MACD y línea señal.",
    defaultParams: {
      fast:   { label: "EMA Rápida", value: 12, min: 2,  max: 50 },
      slow:   { label: "EMA Lenta",  value: 26, min: 5,  max: 100 },
      signal: { label: "Señal",      value: 9,  min: 2,  max: 30 },
    },
    compute({ close }, { fast, slow, signal }) {
      const { macdLine, signalLine, histogram } = macd(close, fast, slow, signal);
      const histColors = histogram.map((v) =>
        v == null ? undefined : v >= 0 ? "#26a69a" : "#ef5350",
      );
      return [
        { key: "hist",   title: "Histograma", kind: "hist", pane: "pane", values: histogram, barColors: histColors, color: "#26a69a", width: 2 },
        { key: "macd",   title: "MACD",       kind: "line", pane: "pane", values: macdLine,  color: "#2962ff",  width: 1.3 },
        { key: "signal", title: "Señal",      kind: "line", pane: "pane", values: signalLine, color: "#ff6d00", width: 1.1 },
      ];
    },
  },
  // ── VOLUME PROFILE ────────────────────────────────────────────────────────
  {
    id: "volume_profile",
    label: "Volume Profile",
    section: "volumen",
    description: "Perfil de volumen a la izquierda. POC amarillo, Value Area azul-gris translúcido.",
    defaultParams: {
      bins:     { label: "Niveles",   value: 60, min: 20, max: 200 },
      maxWidth: { label: "Ancho %",   value: 18, min: 5,  max: 40  },
      opacity:  { label: "Opacidad",  value: 35, min: 10, max: 80  },
    },
    compute({ high, low, volume }, { bins, maxWidth, opacity }) {
      return [{
        key:        "vp",
        title:      "Volume Profile",
        kind:       "profile" as NativePlotKind,
        pane:       "overlay",
        values:     [],
        color:      "#2962ff",
        width:      1,
        profileRaw: { high, low, volume, bins, maxWidthPct: maxWidth, opacity },
      }];
    },
  },
  // ── SUPERTREND BUY/SELL ───────────────────────────────────────────────────
  {
    id: "supertrend_buysell",
    label: "SuperTrend Buy/Sell",
    section: "tendencia",
    description: "SuperTrend con señales BUY/SELL en el gráfico. ATR Wilder. Solo etiquetas visibles.",
    defaultParams: {
      period:    { label: "Períodos ATR",  value: 14,  min: 1,   max: 100, step: 1   },
      mult:      { label: "Multiplicador", value: 1.4, min: 0.1, max: 10,  step: 0.1 },
      buyShape:  { kind: "select" as const, label: "Icono BUY",  value: 0, options: [
        { label: "↑ Flecha",  value: 0 },
        { label: "● Círculo", value: 1 },
        { label: "■ Cuadrado", value: 2 },
      ]},
      sellShape: { kind: "select" as const, label: "Icono SELL", value: 0, options: [
        { label: "↓ Flecha",  value: 0 },
        { label: "● Círculo", value: 1 },
        { label: "■ Cuadrado", value: 2 },
      ]},
      markerSize: { label: "Tamaño",       value: 1,   min: 1,   max: 4,   step: 1   },
    },
    compute({ high, low, close }, { period, mult, buyShape, sellShape, markerSize }) {
      const len = close.length;
      if (len < period + 2) return [];

      // ── ATR Wilder (RMA) ────────────────────────────────────────────────
      const tr: number[] = new Array(len).fill(0);
      for (let i = 1; i < len; i++) {
        tr[i] = Math.max(
          high[i] - low[i],
          Math.abs(high[i] - close[i - 1]),
          Math.abs(low[i] - close[i - 1]),
        );
      }
      const atrArr: Array<number | null> = new Array(len).fill(null);
      let sum = 0;
      for (let i = 1; i <= period; i++) sum += tr[i];
      atrArr[period] = sum / period;
      for (let i = period + 1; i < len; i++) {
        atrArr[i] = ((atrArr[i - 1] as number) * (period - 1) + tr[i]) / period;
      }

      // ── Bandas SuperTrend ────────────────────────────────────────────────
      const finalUp: number[] = new Array(len).fill(0);
      const finalDn: number[] = new Array(len).fill(0);
      const trend:   number[] = new Array(len).fill(1);

      for (let i = period; i < len; i++) {
        const a = atrArr[i] as number;
        const hl2 = (high[i] + low[i]) / 2;
        const upBasic = hl2 + mult * a;
        const dnBasic = hl2 - mult * a;

        if (i === period) {
          finalUp[i] = upBasic;
          finalDn[i] = dnBasic;
          trend[i]   = 1;
        } else {
          finalUp[i] = (upBasic < finalUp[i - 1] || close[i - 1] > finalUp[i - 1])
            ? upBasic : finalUp[i - 1];
          finalDn[i] = (dnBasic > finalDn[i - 1] || close[i - 1] < finalDn[i - 1])
            ? dnBasic : finalDn[i - 1];

          if      (close[i] > finalUp[i - 1]) trend[i] = 1;
          else if (close[i] < finalDn[i - 1]) trend[i] = -1;
          else                                 trend[i] = trend[i - 1];
        }
      }

      // ── Señales de cambio de tendencia ────────────────────────────────────
      const buyVals:  Array<number | null> = new Array(len).fill(null);
      const sellVals: Array<number | null> = new Array(len).fill(null);

      for (let i = period + 1; i < len; i++) {
        if (trend[i] === 1 && trend[i - 1] === -1) buyVals[i]  = low[i];
        if (trend[i] === -1 && trend[i - 1] === 1)  sellVals[i] = high[i];
      }

      const BUY_SHAPES  = ["arrowUp",   "circle", "square"] as const;
      const SELL_SHAPES = ["arrowDown", "circle", "square"] as const;
      const bShape = BUY_SHAPES[Math.round(buyShape)   ?? 0] ?? "arrowUp";
      const sShape = SELL_SHAPES[Math.round(sellShape) ?? 0] ?? "arrowDown";
      const mSize  = Math.min(4, Math.max(1, Math.round(markerSize ?? 1)));

      return [
        {
          key:         "st_buy",
          title:       "ST BUY",
          kind:        "signal_buy" as NativePlotKind,
          pane:        "overlay",
          values:      buyVals,
          color:       "#00e676",
          width:       1,
          markerShape: bShape,
          markerSize:  mSize,
        },
        {
          key:         "st_sell",
          title:       "ST SELL",
          kind:        "signal_sell" as NativePlotKind,
          pane:        "overlay",
          values:      sellVals,
          color:       "#f6465d",
          width:       1,
          markerShape: sShape,
          markerSize:  mSize,
        },
      ];
    },
  },
];

export const NATIVE_BY_ID: Record<string, NativeIndicatorDef> = Object.fromEntries(
  NATIVE_INDICATORS.map((ind) => [ind.id, ind]),
);

export const NATIVE_SECTIONS: { id: string; label: string }[] = [
  { id: "confluencia", label: "Confluencia" },
  { id: "tendencia",   label: "Tendencia" },
  { id: "osciladores", label: "Osciladores" },
  { id: "volatilidad", label: "Volatilidad" },
  { id: "volumen",     label: "Volumen" },
];
