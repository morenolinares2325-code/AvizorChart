export interface CustomIndicatorRecord {
  nombre: string;
  codigo: string;
  fechaCreacion: number;
  activo: boolean;
  /** Enlace interno con avizor.chart.scripts.v1 */
  scriptId?: string;
}

const STORAGE_KEY = "avizor_custom_indicators";
export const CUSTOM_INDICATORS_EVENT = "avizor-custom-indicators";

export function loadCustomIndicators(): CustomIndicatorRecord[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((item) => ({
        nombre: String(item.nombre ?? "Indicador"),
        codigo: String(item.codigo ?? ""),
        fechaCreacion: Number(item.fechaCreacion) || Date.now(),
        activo: Boolean(item.activo),
        scriptId: typeof item.scriptId === "string" ? item.scriptId : undefined,
      }));
  } catch {
    return [];
  }
}

export function saveCustomIndicators(records: CustomIndicatorRecord[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  window.dispatchEvent(new Event(CUSTOM_INDICATORS_EVENT));
}

export function appendCustomIndicator(
  record: Omit<CustomIndicatorRecord, "fechaCreacion"> & { fechaCreacion?: number },
): CustomIndicatorRecord[] {
  const next: CustomIndicatorRecord = {
    nombre: record.nombre,
    codigo: record.codigo,
    fechaCreacion: record.fechaCreacion ?? Date.now(),
    activo: record.activo,
    scriptId: record.scriptId,
  };
  const library = [next, ...loadCustomIndicators()];
  saveCustomIndicators(library);
  return library;
}

export function removeCustomIndicator(fechaCreacion: number, nombre: string): CustomIndicatorRecord[] {
  const library = loadCustomIndicators().filter(
    (item) => !(item.fechaCreacion === fechaCreacion && item.nombre === nombre),
  );
  saveCustomIndicators(library);
  return library;
}

export function setCustomIndicatorActive(
  fechaCreacion: number,
  nombre: string,
  activo: boolean,
): CustomIndicatorRecord[] {
  const library = loadCustomIndicators().map((item) =>
    item.fechaCreacion === fechaCreacion && item.nombre === nombre ? { ...item, activo } : item,
  );
  saveCustomIndicators(library);
  return library;
}

export function patchCustomIndicatorScriptId(
  fechaCreacion: number,
  nombre: string,
  scriptId: string,
): CustomIndicatorRecord[] {
  const library = loadCustomIndicators().map((item) =>
    item.fechaCreacion === fechaCreacion && item.nombre === nombre ? { ...item, scriptId } : item,
  );
  saveCustomIndicators(library);
  return library;
}
