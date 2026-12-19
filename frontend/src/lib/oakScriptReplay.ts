import { getAvizorChart } from "@/lib/avizorChartBridge";
import { loadCustomIndicators } from "@/lib/customIndicatorsLibrary";
import { runIndicatorOnActiveChart } from "@/lib/oakScriptBuilderRuntime";

const PENDING_KEY = "avizor.oak.pendingRuns";

interface PendingOakRun {
  nombre: string;
  codigo: string;
  ts: number;
}

function loadPendingRuns(): PendingOakRun[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((item) => ({
        nombre: String(item.nombre ?? "Indicador"),
        codigo: String(item.codigo ?? ""),
        ts: Number(item.ts) || Date.now(),
      }))
      .filter((item) => item.codigo.trim().length > 0);
  } catch {
    return [];
  }
}

function savePendingRuns(runs: PendingOakRun[]): void {
  sessionStorage.setItem(PENDING_KEY, JSON.stringify(runs.slice(0, 32)));
}

export function queueOakScriptRun(nombre: string, codigo: string): void {
  const trimmed = codigo.trim();
  if (!trimmed) {
    return;
  }
  const next = [{ nombre, codigo: trimmed, ts: Date.now() }, ...loadPendingRuns()].filter(
    (item, index, list) => list.findIndex((row) => row.codigo === item.codigo && row.nombre === item.nombre) === index,
  );
  savePendingRuns(next);
}

/** Ejecuta scripts en cola y marcados activos cuando el Mega Gráfico ya tiene chart. */
export function applyQueuedOakScripts(): string[] {
  const bridge = getAvizorChart();
  if (!bridge?.chart) {
    return [];
  }

  const errors: string[] = [];
  const pending = loadPendingRuns();
  const active = loadCustomIndicators().filter((item) => item.activo);
  const merged = [...pending.map((p) => ({ nombre: p.nombre, codigo: p.codigo })), ...active.map((a) => ({ nombre: a.nombre, codigo: a.codigo }))];
  const seen = new Set<string>();

  for (const item of merged) {
    const key = `${item.nombre}::${item.codigo}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const result = runIndicatorOnActiveChart(item.codigo);
    if (!result.ok) {
      errors.push(`${item.nombre}: ${result.message}`);
    }
  }

  savePendingRuns([]);
  return errors;
}
