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


/** Chroma marfil/ivory del terminal de League fuera del modo Mortal Kombat
 * (lobby de torneos y Trading Battle Arena), para que coincida con el resto
 * de la web (ver globals.css .avizor-league-* / .avizor-battle-*). */
export function applyLeagueIvoryChrome(base: ChartVisualTheme): ChartVisualTheme {
  return {
    ...base,
    scheme: "light",
    background: "#fdf9f3",
    backgroundTo: "#f3f0e6",
    backgroundMode: "vertical",
    grid: "rgba(138, 122, 96, 0.16)",
    axis: "#8a7a60",
    uiText: "#2a2418",
    uiMuted: "#8a7a60",
    uiAccent: "#c8972a",
    chromeTop: "#faf8f2",
    chromePanel: "#f3f0e6",
    chromeBorder: "#ddd8c4",
    chromeMenu: "#fdf9f3",
    crosshairColor: "rgba(200, 151, 42, 0.5)",
  };
}

/** Alias genérico: el chroma marfil de applyLeagueIvoryChrome se reutiliza
 * en cualquier pantalla de terminal (.avizor-terminal) que deba coincidir
 * con el tema marfil del resto de la web (Academia, etc.). */
export const applyIvoryChrome = applyLeagueIvoryChrome;
