import type { ChartVisualTheme } from "@/components/chart/chartVisualTheme";

/** Tema infierno / Netherrealm para la arena Mortal Kombat. */
export function applyMkArenaChartTheme(base: ChartVisualTheme): ChartVisualTheme {
  return {
    ...base,
    background: "rgba(0, 0, 0, 0.18)",
    backgroundTo: "rgba(0, 0, 0, 0.32)",
    backgroundMode: "vertical",
    grid: "rgba(148, 163, 184, 0.22)",
    axis: "#c4a090",
    uiText: "#fde8d8",
    uiMuted: "#b07a6a",
    uiAccent: "#f97316",
    chromeTop: "#1a0708",
    chromePanel: "#140506",
    chromeBorder: "#7c2d12",
    chromeMenu: "#0f0304",
    crosshairColor: "rgba(251, 146, 60, 0.55)",
    volumeBull: "rgba(251, 191, 36, 0.28)",
    volumeBear: "rgba(220, 38, 38, 0.42)",
    bull: "#fbbf24",
    bear: "#ef4444",
    outlineBull: "#fbbf24",
    outlineBear: "#dc2626",
    wickBull: "#f59e0b",
    wickBear: "#b91c1c",
    ema20: "#fb923c",
    ema50: "#fbbf24",
    ema200: "#991b1b",
    paletteId: "cyberpunk",
  };
}
