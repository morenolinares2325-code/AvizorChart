export type ChartChromeFrameId = "classic" | "gold" | "metal" | "emerald";

const STORAGE_KEY = "avizor.chart.chrome-frame.v1";

export const CHROME_FRAME_PRESETS: ReadonlyArray<{
  id: ChartChromeFrameId;
  label: string;
  hint: string;
  swatches: readonly [string, string, string];
}> = [
  {
    id: "classic",
    label: "Clásico",
    hint: "Barra y laterales Avizor (original)",
    swatches: ["#2e2e48", "#3a3a5c", "#6e6ea8"],
  },
  {
    id: "gold",
    label: "Oro",
    hint: "Dorado claro · iconos oscuros",
    swatches: ["#fff9ee", "#f5dc7a", "#d4b048"],
  },
  {
    id: "metal",
    label: "Cromo",
    hint: "Metal plateado · acabado frío",
    swatches: ["#f4f4f5", "#b8b8c8", "#787888"],
  },
  {
    id: "emerald",
    label: "Esmeralda",
    hint: "Verde trading · contraste alto",
    swatches: ["#ecfdf5", "#34d399", "#047857"],
  },
];

const VALID: readonly ChartChromeFrameId[] = ["classic", "gold", "metal", "emerald"];

export function isChartChromeFrameId(value: string): value is ChartChromeFrameId {
  return (VALID as readonly string[]).includes(value);
}

export function loadChartChromeFrame(): ChartChromeFrameId {
  if (typeof window === "undefined") {
    return "classic";
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw && isChartChromeFrameId(raw)) {
      return raw;
    }
  } catch {
    /* ignore */
  }
  return "classic";
}

export function saveChartChromeFrame(id: ChartChromeFrameId): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}
