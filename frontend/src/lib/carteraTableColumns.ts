export type CarteraTableColumnId =
  | "symbol"
  | "sector"
  | "price"
  | "changePct"
  | "volume"
  | "rvol"
  | "score"
  | "rsi"
  | "pe"
  | "forwardPe"
  | "peg"
  | "epsGrowth"
  | "marketCap"
  | "daysToEarnings"
  | "setupRR"
  | "atrPct"
  | "adrPct"
  | "keyLevel"
  | "supertrend"
  | "pattern"
  | "timing"
  | "priceTarget"
  | "mesaSignal"
  | "mesaRec"
  | "actions"
  | "alerts"
  | "remove";

export type CarteraTableColumnsPrefs = Record<CarteraTableColumnId, boolean>;

export type CarteraColumnGroup = "precio" | "tecnico" | "fundamental" | "mesa" | "operativa";

export interface CarteraColumnMeta {
  id: CarteraTableColumnId;
  label: string;
  group: CarteraColumnGroup;
  locked?: boolean;
}

export const CARTERA_COLUMN_CATALOG: CarteraColumnMeta[] = [
  { id: "symbol", label: "Símbolo", group: "operativa", locked: true },
  { id: "sector", label: "Sector", group: "fundamental" },
  { id: "price", label: "Precio", group: "precio", locked: true },
  { id: "changePct", label: "Cambio %", group: "precio" },
  { id: "volume", label: "Volumen", group: "precio" },
  { id: "rvol", label: "RVOL", group: "precio" },
  { id: "priceTarget", label: "Precio objetivo", group: "precio" },
  { id: "score", label: "Score Avizor", group: "tecnico" },
  { id: "rsi", label: "RSI", group: "tecnico" },
  { id: "atrPct", label: "ATR %", group: "tecnico" },
  { id: "adrPct", label: "ADR %", group: "tecnico" },
  { id: "setupRR", label: "R:R", group: "tecnico" },
  { id: "keyLevel", label: "Dist. S/R", group: "tecnico" },
  { id: "supertrend", label: "Supertrend", group: "tecnico" },
  { id: "pattern", label: "Patrón", group: "tecnico" },
  { id: "timing", label: "Timing", group: "tecnico" },
  { id: "pe", label: "PER", group: "fundamental" },
  { id: "forwardPe", label: "PER forward", group: "fundamental" },
  { id: "peg", label: "PEG", group: "fundamental" },
  { id: "epsGrowth", label: "Crec. EPS", group: "fundamental" },
  { id: "marketCap", label: "Capitalización", group: "fundamental" },
  { id: "daysToEarnings", label: "Días a earnings", group: "fundamental" },
  { id: "mesaSignal", label: "Señal", group: "mesa" },
  { id: "mesaRec", label: "Mesa", group: "mesa" },
  { id: "actions", label: "Acciones", group: "operativa", locked: true },
  { id: "alerts", label: "Alertas", group: "operativa" },
  { id: "remove", label: "Quitar", group: "operativa" },
];

const GROUP_LABEL: Record<CarteraColumnGroup, string> = {
  precio: "Precio y mercado",
  tecnico: "Indicadores técnicos",
  fundamental: "Fundamentales",
  mesa: "Mesa y señales",
  operativa: "Operativa",
};

export function carteraColumnGroupLabel(group: CarteraColumnGroup): string {
  return GROUP_LABEL[group];
}

const STORAGE_KEY = "avizor.cartera.table.columns.v2";

export const DEFAULT_CARTERA_TABLE_COLUMNS: CarteraTableColumnsPrefs = {
  symbol: true,
  sector: true,
  price: true,
  changePct: true,
  volume: true,
  rvol: true,
  score: true,
  rsi: true,
  pe: true,
  forwardPe: false,
  peg: false,
  epsGrowth: false,
  marketCap: true,
  daysToEarnings: false,
  setupRR: true,
  atrPct: true,
  adrPct: false,
  keyLevel: false,
  supertrend: false,
  pattern: false,
  timing: false,
  priceTarget: false,
  mesaSignal: true,
  mesaRec: true,
  actions: true,
  alerts: true,
  remove: true,
};

function mergeColumns(partial: Partial<CarteraTableColumnsPrefs>): CarteraTableColumnsPrefs {
  const next = { ...DEFAULT_CARTERA_TABLE_COLUMNS };
  for (const meta of CARTERA_COLUMN_CATALOG) {
    if (meta.locked) {
      next[meta.id] = true;
      continue;
    }
    if (typeof partial[meta.id] === "boolean") {
      next[meta.id] = partial[meta.id]!;
    }
  }
  return next;
}

export function loadCarteraTableColumns(): CarteraTableColumnsPrefs {
  if (typeof window === "undefined") {
    return DEFAULT_CARTERA_TABLE_COLUMNS;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_CARTERA_TABLE_COLUMNS;
    }
    return mergeColumns(JSON.parse(raw) as Partial<CarteraTableColumnsPrefs>);
  } catch {
    return DEFAULT_CARTERA_TABLE_COLUMNS;
  }
}

export function saveCarteraTableColumns(prefs: CarteraTableColumnsPrefs): void {
  const normalized = mergeColumns(prefs);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
}

export function visibleCarteraColumnOrder(prefs: CarteraTableColumnsPrefs): CarteraTableColumnId[] {
  return CARTERA_COLUMN_CATALOG.filter((col) => prefs[col.id]).map((col) => col.id);
}