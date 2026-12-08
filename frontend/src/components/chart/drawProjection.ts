import type { ChartEngine } from "@/components/chart/lw/engine";
import type { DrawPoint } from "@/components/chart/chartDrawTools";
import type { OhlcBar } from "@/lib/chartMath";

export function pointerOnChart(
  chart: ChartEngine | null,
  clientX: number,
  clientY: number,
  magnet: boolean,
  values?: OhlcBar[],
  dates?: string[],
): DrawPoint | null {
  if (!chart) {
    return null;
  }
  const dom = chart.getDom();
  const rect = dom.getBoundingClientRect();
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  return pixelToAnchor(chart, px, py, magnet, values, dates);
}

export function pixelToAnchor(
  chart: ChartEngine,
  px: number,
  py: number,
  magnet: boolean,
  values?: OhlcBar[],
  _dates?: string[],
): DrawPoint {
  const mapped = chart.convertFromPixel(px, py);
  if (!mapped) {
    // Pixel fuera del rango resoluble (p.ej. hueco futuro a la derecha de la última vela).
    // Normalizamos a escala 0-1000 para que projectPoint lo reproyecte en la MISMA posición
    // relativa (en vez de reinterpretar un píxel crudo como si ya viniera normalizado).
    const dom = chart.getDom();
    const rect = dom.getBoundingClientRect();
    const w = rect.width || 1;
    const h = rect.height || 1;
    return { x: (px / w) * 1000, y: (py / h) * 1000 };
  }
  let { cat, price } = mapped;
  if (magnet) {
    cat = Math.round(cat);
    if (values && values.length > 0) {
      price = snapOhlc(values, cat, price);
    }
  }
  return projectAnchor(chart, cat, price, px, py);
}

export function projectAnchor(chart: ChartEngine, cat: number, price: number, fallbackX: number, fallbackY: number): DrawPoint {
  const screen = chart.convertToPixel(cat, price);
  return {
    x: screen?.x ?? fallbackX,
    y: screen?.y ?? fallbackY,
    cat,
    price,
  };
}

export function projectPoint(
  chart: ChartEngine | null,
  point: DrawPoint,
  width: number,
  height: number,
  dates?: string[],
): DrawPoint {
  if (!chart) {
    return point;
  }
  if (typeof point.cat === "number" && typeof point.price === "number") {
    return projectAnchor(chart, point.cat, point.price, point.x, point.y);
  }
  const px = (point.x / 1000) * width;
  const py = (point.y / 1000) * height;
  return pixelToAnchor(chart, px, py, false, undefined, dates);
}

function snapOhlc(values: OhlcBar[], cat: number, price: number): number {
  const bar = values[Math.max(0, Math.min(values.length - 1, Math.round(cat)))];
  if (!bar) {
    return price;
  }
  const levels = [bar[0], bar[1], bar[2], bar[3]];
  return levels.reduce((best, value) => (Math.abs(value - price) < Math.abs(best - price) ? value : best));
}
