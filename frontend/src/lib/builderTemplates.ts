export type BuilderTemplateSection = "tendencia" | "volumetria" | "osciladores" | "momentum";

export interface BuilderTemplate {
  id: string;
  section: BuilderTemplateSection;
  label: string;
  name: string;
  source: string;
}

export const BUILDER_SECTIONS: { id: BuilderTemplateSection; label: string }[] = [
  { id: "tendencia", label: "Tendencia" },
  { id: "volumetria", label: "Volumetría" },
  { id: "osciladores", label: "Osciladores" },
  { id: "momentum", label: "Momentum" },
];

export const AVIZOR_CHART_DTS = `
declare module "@avizor/chart" {
  export const close: "close";
  export const open: "open";
  export const high: "high";
  export const low: "low";
  export const hl2: "hl2";
  export const hlc3: "hlc3";
  export const volume: "volume";
  export function ema(source: unknown, period: number): unknown;
  export function sma(source: unknown, period: number): unknown;
  export function rsi(source: unknown, period: number): unknown;
  export function atr(source: unknown, period: number): unknown;
  export function roc(source: unknown, period: number): unknown;
  export function stddev(source: unknown, period: number): unknown;
  export function bbUpper(source: unknown, period: number): unknown;
  export function bbLower(source: unknown, period: number): unknown;
  export function macd(source: unknown, period: number): unknown;
  export function macdSignal(source: unknown, period: number): unknown;
  export function macdHist(source: unknown, period: number): unknown;
  export function overlay(series: unknown, opts?: Record<string, unknown>): void;
  export function pane(series: unknown, opts?: Record<string, unknown>): void;
  export function signalBuy(spec: Record<string, unknown>, opts?: Record<string, unknown>): void;
  export function signalSell(spec: Record<string, unknown>, opts?: Record<string, unknown>): void;
  export function markLine(spec: { name?: string; y: number; color?: string; style?: string; pane?: string }): void;
  export function markArea(spec: { name?: string; y0: number; y1: number; color?: string; pane?: string }): void;
  export function label(spec: { name?: string; text?: string; color?: string }): void;
}
`;

export const BUILDER_TEMPLATES: BuilderTemplate[] = [
  {
    id: "ema-ribbon",
    section: "tendencia",
    label: "EMA Ribbon",
    name: "EMA Ribbon",
    source: `import { overlay, ema, close } from "@avizor/chart";

export const name = "EMA Ribbon";

overlay(ema(close, 8), { color: "#2962FF", width: 1.1, title: "EMA 8" });
overlay(ema(close, 21), { color: "#26A69A", width: 1.3, title: "EMA 21" });
overlay(ema(close, 55), { color: "#FF6D00", width: 1.6, title: "EMA 55" });

export default { name };
`,
  },
  {
    id: "ema-cross",
    section: "tendencia",
    label: "Cruces EMA",
    name: "Cruces EMA 9/21",
    source: `import { overlay, ema, close, signalBuy, signalSell } from "@avizor/chart";

export const name = "Cruces EMA 9/21";

overlay(ema(close, 9), { color: "#2962FF", width: 1.2, title: "EMA 9" });
overlay(ema(close, 21), { color: "#FF6D00", width: 1.5, title: "EMA 21" });

signalBuy(
  { side: "buy", crossMethod: "ema", crossFast: 9, crossSlow: 21 },
  { color: "#26A69A", title: "BUY" },
);
signalSell(
  { side: "sell", crossMethod: "ema", crossFast: 9, crossSlow: 21 },
  { color: "#EF5350", title: "SELL" },
);

export default { name };
`,
  },
  {
    id: "bollinger",
    section: "tendencia",
    label: "Bollinger",
    name: "Bandas de Bollinger",
    source: `import { overlay, sma, bbUpper, bbLower, close } from "@avizor/chart";

export const name = "Bandas de Bollinger";

overlay(bbUpper(close, 20), { color: "#26C6DA", width: 1, title: "BB Upper", fill: "rgba(38,198,218,0.08)" });
overlay(sma(close, 20), { color: "#42A5F5", width: 1.3, title: "BB Mid" });
overlay(bbLower(close, 20), { color: "#26C6DA", width: 1, title: "BB Lower" });

export default { name };
`,
  },
  {
    id: "sma-trend",
    section: "tendencia",
    label: "SMA 50/200",
    name: "SMA 50/200",
    source: `import { overlay, sma, close, signalBuy, signalSell } from "@avizor/chart";

export const name = "SMA 50/200";

overlay(sma(close, 50), { color: "#AB47BC", width: 1.3, title: "SMA 50" });
overlay(sma(close, 200), { color: "#FFCA28", width: 1.7, title: "SMA 200" });

signalBuy(
  { side: "buy", crossMethod: "sma", crossFast: 50, crossSlow: 200 },
  { color: "#26A69A", title: "BUY" },
);
signalSell(
  { side: "sell", crossMethod: "sma", crossFast: 50, crossSlow: 200 },
  { color: "#EF5350", title: "SELL" },
);

export default { name };
`,
  },
  {
    id: "volume-flow",
    section: "volumetria",
    label: "Volumen",
    name: "Volumen + Media",
    source: `import { pane, sma, volume } from "@avizor/chart";

export const name = "Volumen + Media";

pane(volume, { color: "#26A69A", color2: "#EF5350", style: "bar", title: "Volumen", group: "vol" });
pane(sma(volume, 20), { color: "#FFCA28", width: 1.2, title: "SMA Vol 20", group: "vol" });

export default { name };
`,
  },
  {
    id: "vwap-proxy",
    section: "volumetria",
    label: "VWAP HL2",
    name: "VWAP aproximado",
    source: `import { overlay, pane, sma, hl2, volume } from "@avizor/chart";

export const name = "VWAP aproximado";

overlay(sma(hl2, 20), { color: "#2962FF", width: 1.4, title: "VWAP HL2" });
pane(volume, { color: "#546E7A", color2: "#90A4AE", style: "bar", title: "Volumen", group: "vol" });

export default { name };
`,
  },
  {
    id: "vol-buysell",
    section: "volumetria",
    label: "Vol Buy/Sell",
    name: "Volumen Buy/Sell + SMA",
    source: `// 24H Vol — AvizorChart Builder
// Histograma Buy/Sell con intensidad dinámica + SMA(20) volumen

// Compatibilidad dual: en contexto de registro solo existen chart y data.
// Si volume no está disponible, salimos limpio sin romper el registro.
if (typeof volume === 'undefined' || !volume || !volume.length) return;

const len = data.length;
const smaPeriod = 20;

// SMA(20) del volumen
const volSma = new Array(len).fill(0);
for (let i = smaPeriod - 1; i < len; i++) {
  let sum = 0;
  for (let j = i - smaPeriod + 1; j <= i; j++) sum += (volume[j] || 0);
  volSma[i] = sum / smaPeriod;
}

// Histograma con color Buy (verde) / Sell (rojo) e intensidad por volumen relativo
const HS = typeof HistogramSeries !== 'undefined' ? HistogramSeries : 'histogram';
const volSeries = chart.addSeries(HS, {
  priceLineVisible: false,
  lastValueVisible: false,
  title: 'Volumen',
}, 1);

const volData = [];
for (let i = 0; i < len; i++) {
  const isBull = data[i].close >= data[i].open;
  const avg     = volSma[i] || 1;
  const rel     = Math.min(volume[i] / avg, 2.5);
  const alpha   = Math.min(Math.round(70 + rel * 70), 230);
  const hex     = alpha.toString(16).padStart(2, '0');
  volData.push({
    time : data[i].time,
    value: volume[i] || 0,
    color: isBull ? '#0ecb81' + hex : '#f6465d' + hex,
  });
}
volSeries.setData(volData);

// Línea SMA(20) del volumen
const LS = typeof LineSeries !== 'undefined' ? LineSeries : 'line';
const smaSeries = chart.addSeries(LS, {
  color          : '#FFCA28',
  lineWidth      : 1,
  priceLineVisible: false,
  lastValueVisible: false,
  title          : 'Vol SMA 20',
}, 1);

const smaData = [];
for (let i = smaPeriod - 1; i < len; i++) {
  smaData.push({ time: data[i].time, value: volSma[i] });
}
smaSeries.setData(smaData);
`,
  },
  {
    id: "supertrend-buysell",
    section: "tendencia",
    label: "ST Buy/Sell",
    name: "SuperTrend Buy/Sell",
    source: `// SuperTrend Buy/Sell — AvizorChart Builder
// Etiquetas BUY / SELL en el gráfico principal
// Parámetros: 14 períodos · 1.4 multiplicador

const period = 14;
const mult   = 1.4;
const len    = data.length;

// ── 1. ATR (suavizado Wilder) ──────────────────────
const tr  = new Array(len).fill(0);
const atr = new Array(len).fill(0);
tr[0]  = data[0].high - data[0].low;
atr[0] = tr[0];
for (let i = 1; i < len; i++) {
  tr[i] = Math.max(
    data[i].high - data[i].low,
    Math.abs(data[i].high - data[i - 1].close),
    Math.abs(data[i].low  - data[i - 1].close),
  );
  atr[i] = (atr[i - 1] * (period - 1) + tr[i]) / period;
}

// ── 2. Bandas y dirección ─────────────────────────
const upper = new Array(len).fill(0);
const lower = new Array(len).fill(0);
const dir   = new Array(len).fill(-1);

for (let i = 0; i < len; i++) {
  const m = (data[i].high + data[i].low) / 2;
  upper[i] = m + mult * atr[i];
  lower[i] = m - mult * atr[i];
}

dir[0] = data[0].close > upper[0] ? 1 : -1;

for (let i = 1; i < len; i++) {
  const pc = data[i - 1].close;
  lower[i] = (lower[i] > lower[i - 1] || pc < lower[i - 1]) ? lower[i] : lower[i - 1];
  upper[i] = (upper[i] < upper[i - 1] || pc > upper[i - 1]) ? upper[i] : upper[i - 1];
  if (dir[i - 1] === 1) {
    dir[i] = data[i].close < lower[i] ? -1 : 1;
  } else {
    dir[i] = data[i].close > upper[i] ? 1 : -1;
  }
}

// ── 3. Serie invisible + etiquetas BUY / SELL ────
const LS  = typeof LineSeries !== 'undefined' ? LineSeries : 'line';
const ser = chart.addSeries(LS, {
  priceLineVisible : false,
  lastValueVisible : false,
  color            : 'rgba(0,0,0,0)',
  lineWidth        : 1,
  crosshairMarkerVisible: false,
  title            : '',
}, 0);

const pts     = [];
const markers = [];
for (let i = 0; i < len; i++) {
  pts.push({ time: data[i].time, value: data[i].close });
  if (i > 0 && dir[i] === 1 && dir[i - 1] === -1) {
    markers.push({ time: data[i].time, position: 'belowBar', color: '#26A69A', shape: 'arrowUp',   text: 'BUY'  });
  }
  if (i > 0 && dir[i] === -1 && dir[i - 1] === 1) {
    markers.push({ time: data[i].time, position: 'aboveBar', color: '#EF5350', shape: 'arrowDown', text: 'SELL' });
  }
}
ser.setData(pts);
createSeriesMarkers(ser, markers);
`,
  },
  {
    id: "rsi-zones",
    section: "osciladores",
    label: "RSI zonas",
    name: "RSI 14 Zonas",
    source: `import { pane, rsi, close, markArea, markLine, signalBuy, signalSell } from "@avizor/chart";

export const name = "RSI 14 Zonas";

pane(rsi(close, 14), { color: "#7E57C2", width: 1.4, title: "RSI 14", group: "rsi" });
markArea({ name: "Sobrecompra", y0: 70, y1: 100, color: "rgba(239,83,80,0.12)", pane: "pane" });
markArea({ name: "Sobreventa", y0: 0, y1: 30, color: "rgba(38,166,154,0.12)", pane: "pane" });
markLine({ name: "70", y: 70, color: "#EF5350", style: "dashed", pane: "pane" });
markLine({ name: "30", y: 30, color: "#26A69A", style: "dashed", pane: "pane" });

signalBuy(
  { side: "buy", rsiPeriod: 14, rsiOp: "<", rsiValue: 30 },
  { color: "#26A69A", title: "BUY" },
);
signalSell(
  { side: "sell", rsiPeriod: 14, rsiOp: ">", rsiValue: 70 },
  { color: "#EF5350", title: "SELL" },
);

export default { name };
`,
  },
  {
    id: "stoch",
    section: "osciladores",
    label: "Estocástico",
    name: "Estocástico",
    source: `import { pane, rsi, close, markArea, signalBuy, signalSell } from "@avizor/chart";

export const name = "Estocástico";

pane(rsi(close, 14), { color: "#42A5F5", width: 1.3, title: "Stoch %K", group: "stoch" });
pane(rsi(close, 5), { color: "#FF6D00", width: 1.1, title: "Stoch %D", group: "stoch" });
markArea({ name: "Extremo alto", y0: 80, y1: 100, color: "rgba(239,83,80,0.10)", pane: "pane" });
markArea({ name: "Extremo bajo", y0: 0, y1: 20, color: "rgba(38,166,154,0.10)", pane: "pane" });

signalBuy(
  { side: "buy", stochPeriod: 14, stochOp: "<", stochValue: 20 },
  { color: "#26A69A", title: "BUY" },
);
signalSell(
  { side: "sell", stochPeriod: 14, stochOp: ">", stochValue: 80 },
  { color: "#EF5350", title: "SELL" },
);

export default { name };
`,
  },
  {
    id: "bb-rsi-stoch",
    section: "osciladores",
    label: "Confluencia",
    name: "Confluencia BB RSI Stoch",
    source: `import { overlay, pane, sma, bbUpper, bbLower, rsi, close, signalBuy, signalSell } from "@avizor/chart";

export const name = "Confluencia BB RSI Stoch";

overlay(bbUpper(close, 20), { color: "#26C6DA", width: 1, title: "BB Upper" });
overlay(sma(close, 20), { color: "#42A5F5", width: 1.2, title: "BB Mid" });
overlay(bbLower(close, 20), { color: "#26C6DA", width: 1, title: "BB Lower" });
pane(rsi(close, 14), { color: "#7E57C2", width: 1.3, title: "RSI 14", group: "osc" });

signalBuy(
  { side: "buy", bb: "lower", bbPeriod: 20, bbMult: 2, rsiPeriod: 14, rsiOp: "<", rsiValue: 30, stochPeriod: 5, stochOp: "<", stochValue: 20 },
  { color: "#26A69A", title: "BUY" },
);
signalSell(
  { side: "sell", bb: "upper", bbPeriod: 20, bbMult: 2, rsiPeriod: 14, rsiOp: ">", rsiValue: 70, stochPeriod: 5, stochOp: ">", stochValue: 80 },
  { color: "#EF5350", title: "SELL" },
);

export default { name };
`,
  },
  {
    id: "macd-hist",
    section: "momentum",
    label: "MACD Hist",
    name: "MACD Histograma",
    source: `import { pane, macd, macdSignal, macdHist, close, signalBuy, signalSell } from "@avizor/chart";

export const name = "MACD Histograma";

pane(macdHist(close, 12), { color: "#26A69A", color2: "#EF5350", style: "hist", title: "Histograma", group: "macd" });
pane(macd(close, 12), { color: "#2962FF", width: 1.3, title: "MACD", group: "macd" });
pane(macdSignal(close, 12), { color: "#FF6D00", width: 1.2, title: "Señal", group: "macd" });

signalBuy(
  { side: "buy", crossMethod: "ema", crossFast: 12, crossSlow: 26 },
  { color: "#26A69A", title: "BUY" },
);
signalSell(
  { side: "sell", crossMethod: "ema", crossFast: 12, crossSlow: 26 },
  { color: "#EF5350", title: "SELL" },
);

export default { name };
`,
  },
  {
    id: "roc-momentum",
    section: "momentum",
    label: "ROC",
    name: "ROC Momentum",
    source: `import { pane, roc, close, markLine, signalBuy, signalSell } from "@avizor/chart";

export const name = "ROC Momentum";

pane(roc(close, 12), { color: "#AB47BC", width: 1.4, title: "ROC 12", group: "roc" });
markLine({ name: "Cero", y: 0, color: "#78909C", style: "dashed", pane: "pane" });

signalBuy(
  { side: "buy", rsiPeriod: 14, rsiOp: "<", rsiValue: 45 },
  { color: "#26A69A", title: "BUY" },
);
signalSell(
  { side: "sell", rsiPeriod: 14, rsiOp: ">", rsiValue: 55 },
  { color: "#EF5350", title: "SELL" },
);

export default { name };
`,
  },
  {
    id: "macd-volume",
    section: "momentum",
    label: "MACD + Vol",
    name: "MACD Volumen",
    source: `import { pane, macd, macdHist, volume, close } from "@avizor/chart";

export const name = "MACD Volumen";

pane(macdHist(close, 12), { color: "#26A69A", color2: "#EF5350", style: "hist", title: "MACD Hist", group: "macd" });
pane(macd(close, 12), { color: "#2962FF", width: 1.2, title: "MACD", group: "macd" });
pane(volume, { color: "#546E7A", color2: "#90A4AE", style: "bar", title: "Volumen", group: "vol" });

export default { name };
`,
  },
];

export const DEFAULT_BUILDER_SOURCE = BUILDER_TEMPLATES.find((item) => item.id === "ema-cross")?.source ?? BUILDER_TEMPLATES[0].source;
export const DEFAULT_BUILDER_NAME = "Cruces EMA 9/21";
