import type { AgentBrief } from "@/components/chart/chartAutoPatterns";
import type { OhlcBar } from "@/lib/chartMath";

export interface SenseiMarketHints {
  trend?: string;
  volumeNote?: string;
  patternNote?: string;
  support?: number | null;
  resistance?: number | null;
}

export function buildSenseiMarketContext(
  brief: AgentBrief | null,
  values: OhlcBar[],
  volumes: number[],
): SenseiMarketHints {
  if (!values.length) {
    return {};
  }
  const window = values.slice(-36);
  const lows = window.map((b) => b[2]);
  const highs = window.map((b) => b[1]);
  const support = Math.min(...lows);
  const resistance = Math.max(...highs);
  const look = volumes.slice(-20);
  const avgVol = look.reduce((s, v) => s + v, 0) / Math.max(look.length, 1);
  const lastVol = volumes[volumes.length - 1] ?? 0;
  const volumeNote =
    lastVol >= avgVol * 1.15
      ? "volumen por encima de la media — acción con fuel"
      : lastVol <= avgVol * 0.85
        ? "volumen pobre — sospecha de trampa o rango"
        : "volumen neutro vs media corta";
  const patternNote =
    brief?.notes.find((n) => n.includes("Patrones")) ??
    brief?.notes.find((n) => n.includes("patrón")) ??
    brief?.notes[2] ??
    "sin patrón destacado en pivotes";

  return {
    trend: brief?.trend ?? "—",
    volumeNote,
    patternNote: patternNote.replace(/^Patrones confirmados: /, "").slice(0, 120),
    support,
    resistance,
  };
}
