export type PortfolioKind = "acciones" | "multiactivos";

export type ListCategory =
  | "acciones"
  | "forex"
  | "metales"
  | "cripto"
  | "indices"
  | "energia"
  | "mixto";

export interface ListCategoryMeta {
  id: ListCategory;
  label: string;
  hint: string;
}

export const LIST_CATEGORIES: readonly ListCategoryMeta[] = [
  { id: "acciones", label: "Acciones", hint: "Equities US / EU" },
  { id: "forex", label: "Forex", hint: "Pares FX mayor / menor" },
  { id: "metales", label: "Metales", hint: "Oro, plata, PGM" },
  { id: "cripto", label: "Cripto", hint: "Spot y majors" },
  { id: "indices", label: "Índices", hint: "Índices y ETFs macro" },
  { id: "energia", label: "Energía", hint: "Petróleo, gas, softs" },
  { id: "mixto", label: "Mixto", hint: "Multiactivo libre" },
] as const;

export interface UserPortfolio {
  id: string;
  name: string;
  kind: PortfolioKind;
  category: ListCategory;
  tickers: string[];
}

const KEY = "avizor.private.portfolios.v1";

export const DEFAULT_PORTFOLIOS: UserPortfolio[] = [
  {
    id: "core",
    name: "Acciones Core",
    kind: "acciones",
    category: "acciones",
    tickers: ["NVDA", "AAPL", "MSFT", "TSLA"],
  },
  {
    id: "forex",
    name: "Forex",
    kind: "multiactivos",
    category: "forex",
    tickers: ["EURUSD", "GBPUSD", "USDJPY"],
  },
  {
    id: "metal",
    name: "Metales",
    kind: "multiactivos",
    category: "metales",
    tickers: ["XAUUSD", "XAGUSD"],
  },
  {
    id: "crypto",
    name: "Cripto",
    kind: "multiactivos",
    category: "cripto",
    tickers: ["BTC-USD", "ETH-USD"],
  },
];

export function loadUserPortfolios(): UserPortfolio[] {
  if (typeof window === "undefined") {
    return DEFAULT_PORTFOLIOS;
  }
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      return DEFAULT_PORTFOLIOS;
    }
    const parsed = JSON.parse(raw) as unknown;
    return normalizePortfoliosArray(parsed);
  } catch {
    return DEFAULT_PORTFOLIOS;
  }
}

/** Normaliza un array crudo (del servidor o de localStorage) a UserPortfolio[]. */
export function normalizePortfoliosArray(parsed: unknown): UserPortfolio[] {
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return DEFAULT_PORTFOLIOS;
  }
  const out = parsed
    .map((item) => normalizePortfolio(item))
    .filter((item): item is UserPortfolio => item != null);
  return out.length > 0 ? out : DEFAULT_PORTFOLIOS;
}

export function saveUserPortfolios(portfolios: UserPortfolio[]): void {
  window.localStorage.setItem(KEY, JSON.stringify(portfolios));
}

export const USER_PORTFOLIOS_EVENT = "avizor.private.portfolios";

/** Añade el símbolo a la lista «Acciones Core» (o la primera lista de acciones). */
export function appendTickerToDefaultWatchlist(ticker: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const sym = ticker.trim().toUpperCase();
  if (!sym) {
    return false;
  }
  const portfolios = loadUserPortfolios();
  const idx =
    portfolios.findIndex((p) => p.id === "core") >= 0
      ? portfolios.findIndex((p) => p.id === "core")
      : portfolios.findIndex((p) => p.kind === "acciones");
  if (idx < 0) {
    return false;
  }
  const list = portfolios[idx];
  if (list.tickers.includes(sym)) {
    return false;
  }
  const next = portfolios.map((item, i) =>
    i === idx ? { ...item, tickers: [...item.tickers, sym] } : item,
  );
  saveUserPortfolios(next);
  window.dispatchEvent(new Event(USER_PORTFOLIOS_EVENT));
  return true;
}

export function newPortfolio(category: ListCategory = "acciones"): UserPortfolio {
  const meta = LIST_CATEGORIES.find((item) => item.id === category);
  const kind: PortfolioKind =
    category === "acciones" ? "acciones" : "multiactivos";
  return {
    id: `p-${Date.now()}`,
    name: meta ? meta.label : "Nueva lista",
    kind,
    category,
    tickers: [],
  };
}

function normalizePortfolio(value: unknown): UserPortfolio | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const item = value as Partial<UserPortfolio>;
  if (typeof item.id !== "string" || typeof item.name !== "string") {
    return null;
  }
  const tickers = Array.isArray(item.tickers)
    ? item.tickers.filter((ticker): ticker is string => typeof ticker === "string" && ticker.trim().length > 0)
    : [];
  const kind = item.kind === "multiactivos" ? "multiactivos" : "acciones";
  const category = normalizeCategory(item.category, kind);
  return {
    id: item.id,
    name: item.name,
    kind,
    category,
    tickers: Array.from(new Set(tickers.map((ticker) => ticker.trim().toUpperCase()))),
  };
}

function normalizeCategory(raw: unknown, kind: PortfolioKind): ListCategory {
  const ids = LIST_CATEGORIES.map((item) => item.id);
  if (typeof raw === "string" && ids.includes(raw as ListCategory)) {
    return raw as ListCategory;
  }
  return kind === "acciones" ? "acciones" : "mixto";
}
