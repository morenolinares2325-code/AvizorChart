import { compileBuilderTypeScript } from "@/lib/builderCompile";
import {
  loadCustomIndicators,
  patchCustomIndicatorScriptId,
  type CustomIndicatorRecord,
} from "@/lib/customIndicatorsLibrary";
import { applyBuilderScriptToChart } from "@/lib/builderChartRuntime";
import {
  loadSavedScripts,
  newScriptId,
  saveSavedScripts,
  type SavedScript,
} from "@/lib/scriptLibrary";

export const OAK_REPLAY_EVENT = "avizor-oak-replay";

export function customIndicatorScriptId(record: CustomIndicatorRecord): string {
  return record.scriptId ?? `ci-${record.fechaCreacion}`;
}

/** Asegura que cada indicador de avizor_custom_indicators aparezca en avizor.chart.scripts.v1 */
export function syncCustomIndicatorsToScriptLibrary(): SavedScript[] {
  const custom = loadCustomIndicators();
  let library = loadSavedScripts();
  if (custom.length === 0) {
    return library;
  }

  let changed = false;

  for (const item of custom) {
    const id = item.scriptId?.trim() || customIndicatorScriptId(item);
    const dsl = compileBuilderTypeScript(item.codigo, item.nombre);
    const byId = library.find((script) => script.id === id);
    const byName = library.find(
      (script) => script.name.trim().toLowerCase() === item.nombre.trim().toLowerCase(),
    );
    const existing = byId ?? byName;

    const nextScript: SavedScript = {
      id,
      name: item.nombre,
      language: "typescript",
      engine: "native",
      source: item.codigo,
      avizor: item.codigo,
      plots: dsl.ok ? dsl.plots : (existing?.plots ?? []),
      echarts: dsl.ok ? dsl.echarts : existing?.echarts,
      updatedAt: Math.max(item.fechaCreacion, existing?.updatedAt ?? 0),
    };

    if (
      !existing ||
      existing.id !== id ||
      existing.name !== nextScript.name ||
      existing.source !== nextScript.source ||
      existing.plots.length !== nextScript.plots.length
    ) {
      library = [nextScript, ...library.filter((row) => row.id !== id && row.id !== existing?.id)];
      changed = true;
    }

    if (!item.scriptId || item.scriptId !== id) {
      patchCustomIndicatorScriptId(item.fechaCreacion, item.nombre, id);
    }
  }

  if (changed) {
    saveSavedScripts(library);
  }
  return library;
}

export function enableBuilderScriptOnChart(script: SavedScript): void {
  if (!script.source.trim()) {
    return;
  }
  const result = applyBuilderScriptToChart(
    script.id,
    script.source,
    script.name,
    undefined,
    undefined,
    script.plots,
  );
  if (!result.ok && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OAK_REPLAY_EVENT, { detail: result.message }));
  } else if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OAK_REPLAY_EVENT));
  }
}
