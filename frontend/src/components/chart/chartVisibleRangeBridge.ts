/**
 * Puente minúsculo para que el panel de "Descargar datos (CSV)" pueda leer el rango de
 * fechas visible en pantalla del Mega Gráfico, sin acoplar el panel al motor de gráfico.
 * ChartPane.tsx escribe aquí en cada cambio de rango visible; ChartExportPanel.tsx solo lee.
 */

export interface ChartVisibleRangeSnapshot {
  ticker: string;
  interval: string;
  /** Epoch en segundos (UTCTimestamp de lightweight-charts), igual que data.candles[].time. */
  fromSec: number;
  toSec: number;
}

let current: ChartVisibleRangeSnapshot | null = null;

export function setChartVisibleRange(snapshot: ChartVisibleRangeSnapshot | null): void {
  current = snapshot;
}

export function getChartVisibleRange(ticker: string, interval: string): ChartVisibleRangeSnapshot | null {
  if (!current || current.ticker !== ticker || current.interval !== interval) {
    return null;
  }
  return current;
}
