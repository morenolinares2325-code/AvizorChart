import {
  CATALOG_BY_ID,
  type CatalogItem,
  type IndicatorId,
  type StrokeLine,
} from "@/components/chart/indicatorCatalog";
import { indicatorStyle, type IndicatorSettingsMap, type StrokeStyle } from "@/components/chart/chartIndicatorSettings";

function pineColor(value: string): string {
  if (value.startsWith("#") && (value.length === 7 || value.length === 9)) {
    return value.slice(0, 7);
  }
  return "#2962ff";
}

function lineWidth(stroke?: StrokeStyle): number {
  return Math.max(1, Math.min(4, Math.round(stroke?.width ?? 2)));
}

function lineStyle(line?: StrokeLine): string {
  if (line === "dashed") {
    return "plot.linestyle_dashed";
  }
  if (line === "dotted") {
    return "plot.linestyle_dotted";
  }
  return "plot.linestyle_solid";
}

function plotCall(
  expr: string,
  title: string,
  stroke: StrokeStyle | undefined,
  style = "plot.style_line",
): string {
  const color = pineColor(stroke?.color ?? "#2962ff");
  return `plot(${expr}, "${title.replace(/"/g, "")}", color=${color}, linewidth=${lineWidth(stroke)}, style=${style}, linestyle=${lineStyle(stroke?.line)})`;
}

function header(item: CatalogItem): string {
  const overlay = item.pane !== "osc";
  return `//@version=6
indicator("${item.label}", overlay=${overlay ? "true" : "false"})`;
}

export function pineFromCatalog(id: IndicatorId, settings?: IndicatorSettingsMap): string | null {
  const item = CATALOG_BY_ID.get(id);
  if (!item) {
    return null;
  }
  const style = indicatorStyle(id, settings);
  const p = Math.max(1, Math.round(style.period ?? item.period ?? 14));
  const p2 = Math.max(1, Math.round(style.period2 ?? item.period2 ?? 26));
  const p3 = Math.max(1, Math.round(style.period3 ?? item.period3 ?? 9));
  const mult = style.mult ?? item.mult ?? 2;
  const step = style.step ?? item.step ?? 0.02;
  const afMax = style.max ?? item.max ?? 0.2;
  const s = style.strokes;
  const body = pineBody(item, { p, p2, p3, mult, step, afMax, s });
  return `${header(item)}\n${body}\n`;
}

function pineBody(
  item: CatalogItem,
  ctx: {
    p: number;
    p2: number;
    p3: number;
    mult: number;
    step: number;
    afMax: number;
    s: Record<string, StrokeStyle>;
  },
): string {
  const { p, p2, p3, mult, step, afMax, s } = ctx;
  switch (item.method) {
    case "ema":
      return plotCall(`ta.ema(close, ${p})`, item.label, s.main);
    case "sma":
      return plotCall(`ta.sma(close, ${p})`, item.label, s.main);
    case "hma":
      return plotCall(`ta.hma(close, ${p})`, item.label, s.main);
    case "vwma":
      return plotCall(`ta.vwma(close, ${p})`, item.label, s.main);
    case "vwap":
      return plotCall("ta.vwap(hlc3)", "VWAP", s.main);
    case "supertrend":
      return `[st, dir] = ta.supertrend(${mult}, ${p})
${plotCall("dir < 0 ? st : na", "ST alcista", s.up, "plot.style_stepline")}
${plotCall("dir > 0 ? st : na", "ST bajista", s.down, "plot.style_stepline")}`;
    case "ichimoku":
      return `tenkan = ta.sma(hl2, ${p})
kijun = ta.sma(hl2, ${p2})
spanA = (tenkan + kijun) / 2
spanB = ta.sma(hl2, ${p3})
${plotCall("tenkan", "Tenkan", s.tenkan)}
${plotCall("kijun", "Kijun", s.kijun)}
${plotCall("spanA", "Span A", s.a)}
${plotCall("spanB", "Span B", s.b)}`;
    case "psar":
      return plotCall(`ta.sar(${step}, ${step}, ${afMax})`, "SAR", s.main, "plot.style_circles");
    case "alligator":
      return `${plotCall(`ta.sma(hl2, ${p})`, "Jaw", s.jaw)}
${plotCall(`ta.sma(hl2, ${p2})`, "Teeth", s.teeth)}
${plotCall(`ta.sma(hl2, ${p3})`, "Lips", s.lips)}`;
    case "bb":
      return `[mid, up, dn] = ta.bb(close, ${p}, ${mult})
${plotCall("mid", "Media", s.mid)}
${plotCall("up", "Superior", s.up)}
${plotCall("dn", "Inferior", s.dn)}`;
    case "keltner":
      return `mid = ta.ema(close, ${p})
rng = ta.atr(${p}) * ${mult}
${plotCall("mid", "Media", s.mid)}
${plotCall("mid + rng", "Superior", s.up)}
${plotCall("mid - rng", "Inferior", s.dn)}`;
    case "donchian":
      return `up = ta.highest(high, ${p})
dn = ta.lowest(low, ${p})
${plotCall("(up + dn) / 2", "Media", s.mid)}
${plotCall("up", "Superior", s.up)}
${plotCall("dn", "Inferior", s.dn)}`;
    case "envelope":
      return `mid = ta.sma(close, ${p})
pct = ${mult} / 100
${plotCall("mid", "Media", s.mid)}
${plotCall("mid * (1 + pct)", "Superior", s.up)}
${plotCall("mid * (1 - pct)", "Inferior", s.dn)}`;
    case "atr":
      return plotCall(`ta.atr(${p})`, "ATR", s.main);
    case "rsi":
      return plotCall(`ta.rsi(close, ${p})`, "RSI", s.main);
    case "stoch":
      return `[k, d] = ta.stoch(high, low, close, ${p})
${plotCall("k", "%K", s.k)}
${plotCall(`ta.sma(k, ${p2})`, "%D", s.d)}`;
    case "macd":
      return `[macdLine, signal, hist] = ta.macd(close, ${p}, ${p2}, ${p3})
${plotCall("macdLine", "MACD", s.macd)}
${plotCall("signal", "Señal", s.sig)}
${plotCall("hist", "Histograma", s.hist, "plot.style_histogram")}`;
    case "cci":
      return plotCall(`ta.cci(close, ${p})`, "CCI", s.main);
    case "roc":
      return plotCall(`ta.roc(close, ${p})`, "ROC", s.main);
    case "willr":
      return plotCall(`ta.wpr(${p})`, "%R", s.main);
    case "adx":
      return `[diplus, diminus, adx] = ta.dmi(${p}, ${p})
${plotCall("adx", "ADX", s.adx)}
${plotCall("diplus", "+DI", s.plus)}
${plotCall("diminus", "−DI", s.minus)}`;
    case "ao":
      return `ao = ta.sma(hl2, ${p}) - ta.sma(hl2, ${p2})
${plotCall("ao", "AO", s.up, "plot.style_histogram")}`;
    case "tsi":
      return plotCall(`ta.tsi(close, ${p}, ${p2})`, "TSI", s.main);
    case "uo":
      return plotCall(`ta.uo(${p}, ${p2}, ${p3})`, "UO", s.main);
    case "stoch_rsi":
      return plotCall(`ta.stoch(ta.rsi(close, ${p}), ta.rsi(close, ${p}), ta.rsi(close, ${p}), ${p2})`, "Stoch RSI", s.main);
    case "obv":
      return plotCall("ta.obv", "OBV", s.main);
    case "mfi":
      return plotCall(`ta.mfi(hlc3, ${p})`, "MFI", s.main);
    case "cmf":
      return plotCall(`ta.cmf(${p})`, "CMF", s.main);
    case "ad":
      return plotCall("ta.accdist", "A/D", s.main);
    case "vol_hist":
      return plotCall("volume", "Volumen", s.up, "plot.style_histogram");
    case "vol_profile":
      return `poc = ta.sma(close, 20)
${plotCall("poc", "POC", s.poc)}
${plotCall("ta.highest(high, 20)", "VAH", s.vah)}
${plotCall("ta.lowest(low, 20)", "VAL", s.val)}`;
    case "pivots":
      return `p = (high[1] + low[1] + close[1]) / 3
${plotCall("p", "P", s.p, "plot.style_stepline")}
${plotCall("2 * p - low[1]", "R1", s.r1, "plot.style_stepline")}
${plotCall("p + (high[1] - low[1])", "R2", s.r2, "plot.style_stepline")}
${plotCall("2 * p - high[1]", "S1", s.s1, "plot.style_stepline")}
${plotCall("p - (high[1] - low[1])", "S2", s.s2, "plot.style_stepline")}`;
    case "fib_auto":
      return `hi = ta.highest(high, 50)
lo = ta.lowest(low, 50)
rng = hi - lo
${plotCall("lo", "0", s["0"])}
${plotCall("hi - rng * 0.382", "0.382", s["0.382"])}
${plotCall("hi - rng * 0.5", "0.5", s["0.5"])}
${plotCall("hi - rng * 0.618", "0.618", s["0.618"])}
${plotCall("hi", "1", s["1"])}`;
    case "prev_hl":
      return `${plotCall("high[1]", "Máximo", s.h, "plot.style_stepline")}
${plotCall("low[1]", "Mínimo", s.l, "plot.style_stepline")}`;
    case "fractals":
      return `${plotCall("ta.pivothigh(high, 2, 2)", "Alto", s.up, "plot.style_circles")}
${plotCall("ta.pivotlow(low, 2, 2)", "Bajo", s.dn, "plot.style_circles")}`;
    case "trend_meter": {
      const cStrongBuy  = pineColor(s.strong_buy?.color  ?? "#00e676");
      const cWeakBuy    = pineColor(s.weak_buy?.color    ?? "#00bcd4");
      const cWeakSell   = pineColor(s.weak_sell?.color   ?? "#ff9800");
      const cStrongSell = pineColor(s.strong_sell?.color ?? "#f6465d");
      const w = lineWidth(s.strong_buy);
      return `// Lucky Trend Meter – confluencia de ${p} EMAs vs precio
emaFast = ta.ema(close, ${p})
emaMed  = ta.ema(close, ${p2})
emaSlow = ta.ema(close, ${p3})
bullCount = (emaFast < close ? 1 : 0) + (emaMed < close ? 1 : 0) + (emaSlow < close ? 1 : 0)
barCol = bullCount == 3 ? color.new(color.rgb(${parseInt(cStrongBuy.slice(1,3),16)}, ${parseInt(cStrongBuy.slice(3,5),16)}, ${parseInt(cStrongBuy.slice(5,7),16)}), 0) : bullCount == 2 ? color.new(color.rgb(${parseInt(cWeakBuy.slice(1,3),16)}, ${parseInt(cWeakBuy.slice(3,5),16)}, ${parseInt(cWeakBuy.slice(5,7),16)}), 0) : bullCount == 1 ? color.new(color.rgb(${parseInt(cWeakSell.slice(1,3),16)}, ${parseInt(cWeakSell.slice(3,5),16)}, ${parseInt(cWeakSell.slice(5,7),16)}), 0) : color.new(color.rgb(${parseInt(cStrongSell.slice(1,3),16)}, ${parseInt(cStrongSell.slice(3,5),16)}, ${parseInt(cStrongSell.slice(5,7),16)}), 0)
plot(na(bullCount) ? na : 1, "Lucky Trend Meter", barCol, ${w}, plot.style_histogram)
hline(0, "Base", color.gray, hline.style_dotted)
hline(1, "Nivel", color.gray, hline.style_dotted)`;
    }
    default:
      return plotCall(`ta.ema(close, ${p})`, item.label, s.main ?? Object.values(s)[0]);
  }
}
