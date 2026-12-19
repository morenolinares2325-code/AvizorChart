export { INDICATOR_GROUPS, type IndicatorId } from "@/components/chart/indicatorCatalog";

export const DRAWING_TOOLS = [
  { id: "channel", label: "Canales" },
  { id: "triangle", label: "Triángulos de compresión" },
  { id: "sr", label: "Soporte / Resistencia" },
  { id: "fibonacci", label: "Fibonacci" },
] as const;

export type DrawingId = (typeof DRAWING_TOOLS)[number]["id"];

export const QUICK_TICKERS = ["NVDA", "AAPL", "MSFT", "SPX", "NDX", "SPY", "QQQ", "EURUSD", "BTC", "GC"] as const;

export const INTERVALS = [
  { id: "1m", label: "1 min" },
  { id: "2m", label: "2 min" },
  { id: "3m", label: "3 min" },
  { id: "5m", label: "5 min" },
  { id: "10m", label: "10 min" },
  { id: "15m", label: "15 min" },
  { id: "30m", label: "30 min" },
  { id: "45m", label: "45 min" },
  { id: "1h", label: "1 h" },
  { id: "2h", label: "2 h" },
  { id: "3h", label: "3 h" },
  { id: "4h", label: "4 h" },
  { id: "6h", label: "6 h" },
  { id: "8h", label: "8 h" },
  { id: "12h", label: "12 h" },
  { id: "1d", label: "1 día" },
  { id: "1w", label: "1 sem" },
] as const;

/** Atajos visibles en la barra del Mega Gráfico (sustituyen OHLC). */
export const QUICK_CHART_INTERVALS = ["5m", "15m", "1h", "4h", "1d", "1w"] as const;

export const TIMEFRAME_MENU_SECTIONS = [
  { title: "Intradía", ids: ["1m", "2m", "3m", "5m", "10m", "15m", "30m", "45m"] },
  { title: "Horas", ids: ["1h", "2h", "3h", "4h", "6h", "8h", "12h"] },
  { title: "Diario y semanal", ids: ["1d", "1w"] },
] as const;

export const WATCHLISTS = [
  { id: "core", name: "Cartera Core", tickers: ["NVDA", "AAPL", "MSFT", "TSLA"] },
  { id: "nq100", name: "Nasdaq 100", tickers: ["QQQ", "NVDA", "AAPL", "MSFT", "AMZN", "META", "AVGO", "GOOGL", "TSLA", "NFLX"] },
  { id: "sp500", name: "S&P 500", tickers: ["SPY", "SPX", "AAPL", "MSFT", "NVDA", "AMZN", "BRK-B", "JPM", "LLY", "UNH"] },
  { id: "nyse", name: "NYSE", tickers: ["JPM", "JNJ", "XOM", "WMT", "V", "MA", "UNH", "HD", "PG", "KO"] },
  { id: "index", name: "Índices", tickers: ["SPX", "NDX", "DJI", "DAX", "NKY", "VIX", "SPY", "QQQ"] },
  { id: "metal", name: "Metales", tickers: ["GC", "SI", "HG", "PL", "GLD"] },
  { id: "forex", name: "Forex", tickers: ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF"] },
  { id: "crypto", name: "Cripto", tickers: ["BTC", "ETH", "SOL", "XRP", "BNB"] },
  { id: "watch", name: "Lista de vigilancia", tickers: ["NVDA", "AMD", "AVGO", "META"] },
] as const;

export type WatchlistId = (typeof WATCHLISTS)[number]["id"];

export const RANGE_PRESETS = [
  { id: "1d", label: "1D", period: "1d" },
  { id: "5d", label: "5D", period: "5d" },
  { id: "1mo", label: "1M", period: "1mo" },
  { id: "3mo", label: "3M", period: "3mo" },
  { id: "6mo", label: "6M", period: "6mo" },
  { id: "ytd", label: "YTD", period: "ytd" },
  { id: "1y", label: "1A", period: "1y" },
  { id: "5y", label: "5A", period: "5y" },
  { id: "10y", label: "10A", period: "10y" },
  { id: "max", label: "Histórico", period: "max" },
] as const;

export type RangePresetId = (typeof RANGE_PRESETS)[number]["id"];

export const RIGHT_UTIL_TOOLS = [
  { id: "carteras", label: "Carteras" },
  { id: "news", label: "Noticias/TV" },
  { id: "editor", label: "Editor de gráfico" },
  { id: "profiles", label: "Perfiles de gráfico" },
  { id: "alerts", label: "Alertas" },
  { id: "fundamentals", label: "Radar de activo" },
  { id: "orders", label: "Historial de órdenes" },
  { id: "settings", label: "Configuración" },
  { id: "mt5", label: "MT5 Bridge" },
  { id: "export", label: "Descargar datos (CSV)" },
] as const;

export type SplitMode = 1 | 2 | 4;

export type RightUtilId = (typeof RIGHT_UTIL_TOOLS)[number]["id"];
