declare module "oakscriptjs/script" {
  export class Series {
    add(other: Series | number): Series;
    sub(other: Series | number): Series;
    mul(other: Series | number): Series;
    div(other: Series | number): Series;
    neg(): Series;
    gt(other: Series | number): Series;
    gte(other: Series | number): Series;
    lt(other: Series | number): Series;
    lte(other: Series | number): Series;
    eq(other: Series | number): Series;
    neq(other: Series | number): Series;
    and(other: Series | number): Series;
    or(other: Series | number): Series;
    not(): Series;
    iff(trueValue: Series | number, falseValue: Series | number): Series;
    offset(offset: number): Series;
    toArray(): number[];
  }

  export const open: Series;
  export const high: Series;
  export const low: Series;
  export const close: Series;
  export const volume: Series;
  export const hl2: Series;
  export const hlc3: Series;

  export const plot: ((
    series: Series,
    title?: string,
    options?: { color?: string; linewidth?: number; style?: string },
  ) => void) & {
    style_line: string;
    style_linebr: string;
    style_stepline: string;
    style_steplinebr: string;
    style_histogram: string;
  };

  export function plotshape(
    condition: Series,
    title?: string,
    options?: { color?: string; location?: string; style?: string; text?: string },
  ): void;

  export const hline: ((
    price: number,
    title?: string,
    options?: { color?: string; linestyle?: "solid" | "dashed" | "dotted"; linewidth?: number },
  ) => { id: string }) & {
    style_solid: string;
    style_dotted: string;
    style_dashed: string;
  };

  export function indicator(name: string, options?: { overlay?: boolean }): void;

  export const ta: {
    ema(source: Series, length: number): Series;
    sma(source: Series, length: number): Series;
    wma(source: Series, length: number): Series;
    rma(source: Series, length: number): Series;
    hma(source: Series, length: number): Series;
    alma(source: Series, length?: number, offset?: number, sigma?: number): Series;
    rsi(source: Series, length: number): Series;
    roc(source: Series, length: number): Series;
    cci(source: Series, length: number): Series;
    stdev(source: Series, length: number): Series;
    atr(length: number): Series;
    obv: Series;
    vwma(source: Series, length: number, volume: Series): Series;
    vwap(source: Series, volume: Series): Series;
    highest(source: Series, length: number): Series;
    lowest(source: Series, length: number): Series;
    highestbars(source: Series | number, length?: number): Series;
    lowestbars(source: Series | number, length?: number): Series;
    pivothigh(source: Series | number, left: number, right?: number): Series;
    pivotlow(source: Series | number, left: number, right?: number): Series;
    valuewhen(condition: Series, source: Series, occurrence: number): Series;
    barssince(condition: Series): Series;
    crossover(a: Series, b: Series): Series;
    crossunder(a: Series, b: Series): Series;
    macd(source: Series, fast: number, slow: number, signal: number): [Series, Series, Series];
    bb(source: Series, length: number, mult: number): [Series, Series, Series];
    supertrend(factor: number, atrLength: number): [Series, Series];
    dmi(diLength: number, adxSmoothing: number): [Series, Series, Series];
    dema(source: Series, length: number): Series;
    tema(source: Series, length: number): Series;
    inrange(source: Series, min: Series | number, max: Series | number): Series;
    [name: string]: unknown;
  };

  export interface ScriptRunResult {
    metadata: { title?: string; overlay?: boolean };
    plotConfig: Array<{
      id: string;
      title?: string;
      color?: string;
      lineWidth?: number;
      style?: string;
      forceOverlay?: boolean;
    }>;
    hlineConfig?: Array<{
      id: string;
      price: number;
      title?: string;
      color?: string;
      linestyle?: "solid" | "dashed" | "dotted";
      linewidth?: number;
    }>;
    result: {
      plots: Record<string, Array<{ time: number; value: number; color?: string }>>;
      markers?: Array<{
        id?: string;
        time: number;
        price?: number;
        color?: string;
        forceOverlay?: boolean;
        text?: string;
      }>;
    };
  }

  export function executeScript(
    body: () => void,
    bars: Array<{ time: number; open: number; high: number; low: number; close: number; volume?: number }>,
  ): ScriptRunResult;
}

declare module "oakscriptjs/runtime/series" {
  export { Series } from "oakscriptjs/script";
}

declare module "oakscriptjs/types" {
  export interface Bar {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
  }
}
