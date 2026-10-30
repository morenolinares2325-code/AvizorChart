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
  { id: "1m", label: "1m" },
  { id: "5m", label: "5m" },
  { id: "15m", label: "15m" },
  { id: "30m", label: "30m" },
  { id: "1h", label: "1h" },
  { id: "4h", label: "4h" },
  { id: "1d", label: "1d" },
  { id: "1s", label: "1s" },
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
  { id: "watchlist", label: "Lista de vigilancia" },
  { id: "news", label: "Noticias/TV" },
  { id: "editor", label: "Editor de gráfico" },
  { id: "profiles", label: "Perfiles de gráfico" },
  { id: "alerts", label: "Alertas" },
  { id: "fundamentals", label: "Radar de activo" },
  { id: "chat", label: "Chat de analistas" },
  { id: "orders", label: "Historial de órdenes" },
  { id: "settings", label: "Configuración" },
] as const;

export type SplitMode = 1 | 2 | 4;

export type RightUtilId = (typeof RIGHT_UTIL_TOOLS)[number]["id"];
