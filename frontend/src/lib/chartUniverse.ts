export type ChartAssetGroup = "nq100" | "sp500" | "nyse" | "index" | "metal" | "energy" | "forex" | "crypto";

export interface ChartSymbol {
  ticker: string;
  name: string;
  yahoo: string;
  group: ChartAssetGroup;
}

const NAMES: Record<string, string> = {
  AAPL: "Apple",
  MSFT: "Microsoft",
  NVDA: "NVIDIA",
  AMZN: "Amazon",
  META: "Meta",
  GOOGL: "Alphabet A",
  GOOG: "Alphabet C",
  TSLA: "Tesla",
  AVGO: "Broadcom",
  NFLX: "Netflix",
  AMD: "AMD",
  COST: "Costco",
  PLTR: "Palantir",
  ASML: "ASML",
  AZN: "AstraZeneca",
  LIN: "Linde",
  TMUS: "T-Mobile",
  CSCO: "Cisco",
  PEP: "PepsiCo",
  ADBE: "Adobe",
  INTU: "Intuit",
  AMGN: "Amgen",
  QCOM: "Qualcomm",
  TXN: "Texas Instruments",
  AMAT: "Applied Materials",
  HON: "Honeywell",
  ISRG: "Intuitive Surgical",
  BKNG: "Booking",
  ADP: "ADP",
  VRTX: "Vertex",
  GILD: "Gilead",
  SBUX: "Starbucks",
  PANW: "Palo Alto",
  MU: "Micron",
  LRCX: "Lam Research",
  ADI: "Analog Devices",
  INTC: "Intel",
  MELI: "MercadoLibre",
  CRWD: "CrowdStrike",
  KLAC: "KLA",
  SNPS: "Synopsys",
  CDNS: "Cadence",
  MSTR: "MicroStrategy",
  APP: "AppLovin",
  DASH: "DoorDash",
  PYPL: "PayPal",
  MRVL: "Marvell",
  CEG: "Constellation Energy",
  PDD: "PDD Holdings",
  JPM: "JPMorgan",
  "BRK-B": "Berkshire Hathaway",
  UNH: "UnitedHealth",
  XOM: "Exxon Mobil",
  JNJ: "Johnson & Johnson",
  V: "Visa",
  MA: "Mastercard",
  WMT: "Walmart",
  PG: "Procter & Gamble",
  LLY: "Eli Lilly",
  HD: "Home Depot",
  ABBV: "AbbVie",
  KO: "Coca-Cola",
  BAC: "Bank of America",
  ORCL: "Oracle",
  CVX: "Chevron",
  MRK: "Merck",
  WFC: "Wells Fargo",
  DIS: "Disney",
  MCD: "McDonald's",
  CSX: "CSX",
  IBM: "IBM",
  CAT: "Caterpillar",
  GE: "GE",
  RTX: "RTX",
  BA: "Boeing",
  GS: "Goldman Sachs",
  SPY: "SPDR S&P 500",
  QQQ: "Invesco QQQ",
  DIA: "SPDR Dow",
  IWM: "Russell 2000 ETF",
  VOO: "Vanguard S&P 500",
  GLD: "SPDR Gold",
  SLV: "iShares Silver",
  TLT: "iShares 20+ Treasury",
  SPX: "S&P 500",
  NDX: "Nasdaq 100",
  DJI: "Dow Jones",
  IXIC: "Nasdaq Composite",
  RUT: "Russell 2000",
  VIX: "VIX",
  DAX: "DAX",
  NKY: "Nikkei 225",
  STOXX: "Euro Stoxx 50",
  FTSE: "FTSE 100",
  CAC: "CAC 40",
  IBEX: "IBEX 35",
  HSI: "Hang Seng",
  EURUSD: "Euro / Dólar",
  GBPUSD: "Libra / Dólar",
  USDJPY: "Dólar / Yen",
  AUDUSD: "Aussie / Dólar",
  USDCAD: "Dólar / Cad",
  USDCHF: "Dólar / Franco",
  NZDUSD: "Kiwi / Dólar",
  EURGBP: "Euro / Libra",
  EURJPY: "Euro / Yen",
  GBPJPY: "Libra / Yen",
  BTC: "Bitcoin",
  ETH: "Ethereum",
  SOL: "Solana",
  XRP: "XRP",
  ADA: "Cardano",
  AVAX: "Avalanche",
  DOGE: "Dogecoin",
  BNB: "BNB",
  GC: "Oro",
  SI: "Plata",
  HG: "Cobre",
  PL: "Platino",
  PA: "Paladio",
  CL: "Crudo WTI",
  BZ: "Brent",
  NG: "Gas natural",
};

const YAHOO: Record<string, string> = {
  SPX: "^GSPC",
  SP500: "^GSPC",
  US500: "^GSPC",
  NDX: "^NDX",
  NQ100: "^NDX",
  NASDAQ100: "^NDX",
  US100: "^NDX",
  DJI: "^DJI",
  DJIA: "^DJI",
  US30: "^DJI",
  IXIC: "^IXIC",
  NASDAQ: "^IXIC",
  RUT: "^RUT",
  US2000: "^RUT",
  VIX: "^VIX",
  DAX: "^GDAXI",
  GER40: "^GDAXI",
  NKY: "^N225",
  N225: "^N225",
  JPN225: "^N225",
  STOXX: "^STOXX50E",
  SX5E: "^STOXX50E",
  EU50: "^STOXX50E",
  FTSE: "^FTSE",
  UK100: "^FTSE",
  CAC: "^FCHI",
  FRA40: "^FCHI",
  IBEX: "^IBEX",
  HSI: "^HSI",
  ES: "ES=F",
  NQ: "NQ=F",
  YM: "YM=F",
  RTY: "RTY=F",
  GC: "GC=F",
  GOLD: "GC=F",
  XAU: "GC=F",
  XAUUSD: "GC=F",
  SI: "SI=F",
  SILVER: "SI=F",
  XAG: "SI=F",
  XAGUSD: "SI=F",
  HG: "HG=F",
  COPPER: "HG=F",
  PL: "PL=F",
  PLATINUM: "PL=F",
  PA: "PA=F",
  CL: "CL=F",
  WTI: "CL=F",
  OIL: "CL=F",
  BZ: "BZ=F",
  BRENT: "BZ=F",
  NG: "NG=F",
  NATGAS: "NG=F",
  BTC: "BTC-USD",
  ETH: "ETH-USD",
  SOL: "SOL-USD",
  XRP: "XRP-USD",
  ADA: "ADA-USD",
  AVAX: "AVAX-USD",
  DOGE: "DOGE-USD",
  DOT: "DOT-USD",
  LINK: "LINK-USD",
  BNB: "BNB-USD",
  LTC: "LTC-USD",
  BCH: "BCH-USD",
  UNI: "UNI-USD",
  ATOM: "ATOM-USD",
  NEAR: "NEAR-USD",
  APT: "APT-USD",
  ARB: "ARB-USD",
  SUI: "SUI-USD",
  SHIB: "SHIB-USD",
  TON: "TON-USD",
  TRX: "TRX-USD",
  MATIC: "MATIC-USD",
};

const CRYPTO = ["BTC", "ETH", "SOL", "XRP", "ADA", "AVAX", "DOGE", "DOT", "LINK", "BNB", "LTC", "ATOM", "NEAR", "SUI", "SHIB", "TON", "TRX"];

const FOREX = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "USDCHF",
  "NZDUSD",
  "EURGBP",
  "EURJPY",
  "GBPJPY",
  "AUDJPY",
  "EURCHF",
  "EURAUD",
  "EURCAD",
  "GBPAUD",
  "AUDNZD",
  "USDSEK",
  "USDNOK",
  "USDMXN",
  "USDZAR",
  "USDCNH",
];

const NQ100 = [
  "AAPL", "ABNB", "ADBE", "ADI", "ADP", "ADSK", "AEP", "AMAT", "AMD", "AMGN",
  "AMZN", "APP", "ARM", "ASML", "AVGO", "AZN", "BIIB", "BKNG", "BKR", "CCEP",
  "CDNS", "CEG", "CHTR", "CMCSA", "COST", "CPRT", "CRWD", "CSCO", "CSGP", "CSX",
  "CTAS", "CTSH", "DASH", "DDOG", "DXCM", "EA", "EXC", "FANG", "FAST", "FTNT",
  "GEHC", "GILD", "GOOG", "GOOGL", "HON", "IDXX", "INTC", "INTU", "ISRG", "KDP",
  "KHC", "KLAC", "LIN", "LRCX", "LULU", "MAR", "MCHP", "MDLZ", "MELI", "META",
  "MNST", "MRVL", "MSFT", "MSTR", "MU", "NFLX", "NVDA", "NXPI", "ODFL", "ON",
  "ORLY", "PANW", "PAYX", "PCAR", "PDD", "PEP", "PLTR", "PYPL", "QCOM", "REGN",
  "ROP", "ROST", "SBUX", "SNPS", "TEAM", "TMUS", "TSLA", "TTD", "TTWO", "TXN",
  "VRSK", "VRTX", "WBD", "WDAY", "XEL", "ZS",
];

const SP500_EXTRA = [
  "A", "AAPL", "ABBV", "ABT", "ACN", "ADM", "AEE", "AFL", "AIG", "AIZ",
  "AJG", "AKAM", "ALB", "ALGN", "ALL", "ALLE", "AMCR", "AME", "AMP", "AMT",
  "ANET", "AON", "AOS", "APA", "APD", "APH", "APO", "APTV", "ARE", "ATO",
  "AVB", "AVY", "AWK", "AXON", "AXP", "BA", "BAC", "BALL", "BAX", "BBWI",
  "BBY", "BDX", "BEN", "BF-B", "BG", "BIIB", "BK", "BLK", "BLDR", "BMY",
  "BR", "BRK-B", "BRO", "BSX", "BWA", "BX", "BXP", "C", "CAG", "CAH",
  "CARR", "CAT", "CB", "CBOE", "CBRE", "CCI", "CCL", "CDW", "CE", "CF",
  "CFG", "CHD", "CHRW", "CI", "CINF", "CL", "CLX", "CMA", "CMCSA", "CME",
  "CMG", "CMI", "CMS", "CNC", "CNP", "COF", "COIN", "COO", "COP", "COR",
  "CPB", "CPAY", "CPT", "CRL", "CRM", "CRWD", "CSX", "CTRA", "CTVA", "CVS",
  "CVX", "D", "DAL", "DAY", "DD", "DE", "DECK", "DELL", "DFS", "DG",
  "DGX", "DHI", "DHR", "DIS", "DLR", "DLTR", "DOC", "DOV", "DOW", "DPZ",
  "DRI", "DTE", "DUK", "DVA", "DVN", "DXC", "EA", "EBAY", "ECL", "ED",
  "EFX", "EG", "EIX", "EL", "ELV", "EMN", "EMR", "ENPH", "EOG", "EPAM",
  "EQIX", "EQR", "EQT", "ES", "ESS", "ETN", "ETR", "EVRG", "EW", "EXC",
  "EXPD", "EXPE", "EXR", "F", "FDS", "FDX", "FE", "FFIV", "FI", "FICO",
  "FIS", "FITB", "FMC", "FOX", "FOXA", "FRT", "FSLR", "FTV", "GD", "GE",
  "GEN", "GEV", "GPC", "GPN", "GRMN", "GS", "GWW", "HAL", "HAS", "HBAN",
  "HCA", "HD", "HES", "HIG", "HII", "HLT", "HOLX", "HPE", "HPQ", "HRL",
  "HSIC", "HST", "HSY", "HUBB", "HUM", "HWM", "IBM", "ICE", "IFF", "INCY",
  "IP", "IPG", "IQV", "IR", "IRM", "IT", "ITW", "IVZ", "J", "JBHT",
  "JBL", "JCI", "JKHY", "JNJ", "JNPR", "JPM", "JPM", "K", "KEY", "KEYS",
  "KIM", "KKR", "KLAC", "KMB", "KMI", "KO", "KR", "KVUE", "L", "LDOS",
  "LEN", "LH", "LHX", "LLY", "LMT", "LNT", "LOW", "LUV", "LVS", "LW",
  "LYB", "LYV", "MA", "MAA", "MAR", "MAS", "MCD", "MCK", "MCO", "MDT",
  "MET", "MGM", "MHK", "MKC", "MKTX", "MLM", "MMC", "MMM", "MNST", "MO",
  "MOH", "MOS", "MPC", "MPWR", "MRK", "MS", "MSCI", "MSI", "MTB", "MTCH",
  "MTD", "NCLH", "NDAQ", "NDSN", "NEE", "NEM", "NFLX", "NI", "NKE", "NOC",
  "NOW", "NRG", "NSC", "NTAP", "NTRS", "NUE", "NVDA", "NVR", "NWS", "NWSA",
  "NXPI", "O", "ODFL", "OKE", "OMC", "ORCL", "ORLY", "OTIS", "OXY", "PANW",
  "PARA", "PAYC", "PAYX", "PCAR", "PCG", "PEG", "PFE", "PFG", "PG", "PGR",
  "PH", "PHM", "PKG", "PLD", "PM", "PNC", "PNR", "PNW", "PODD", "POOL",
  "PPG", "PPL", "PRU", "PSA", "PSX", "PTC", "PWR", "PXD", "PYPL", "QCOM",
  "RCL", "REG", "RF", "RJF", "RL", "RMD", "ROK", "ROL", "ROP", "ROST",
  "RSG", "RTX", "RVTY", "SBAC", "SBUX", "SCHW", "SHW", "SJM", "SLB", "SMCI",
  "SNA", "SNPS", "SO", "SOLV", "SPG", "SPGI", "SRE", "STE", "STLD", "STT",
  "STX", "STZ", "SW", "SWK", "SWKS", "SYF", "SYK", "SYY", "T", "TAP",
  "TDG", "TDY", "TECH", "TEL", "TER", "TFC", "TFX", "TGT", "TJX", "TMO",
  "TMUS", "TPR", "TRGP", "TRMB", "TROW", "TRV", "TSCO", "TSLA", "TSN", "TT",
  "TTWO", "TXN", "TXT", "TYL", "UAL", "UBER", "UDR", "UHS", "ULTA", "UNH",
  "UNP", "UPS", "URI", "USB", "V", "VICI", "VLO", "VLTO", "VMC", "VRSK",
  "VRSN", "VRTX", "VST", "VTR", "VTRS", "VZ", "WAB", "WAT", "WBA", "WBD",
  "WDC", "WEC", "WELL", "WFC", "WM", "WMB", "WMT", "WRB", "WST", "WTW",
  "WY", "WYNN", "XEL", "XOM", "XYL", "YUM", "ZBH", "ZBRA", "ZTS",
];

const NYSE_EXTRA = [
  "BABA", "NIO", "SHOP", "SE", "PBR", "VALE", "RIO", "SHEL", "BP", "TSM",
  "SAP", "SONY", "TM", "HMC", "UL", "DEO", "NVO", "GSK", "SNY", "BTI",
  "RIO", "BHP", "NGG", "TEVA", "INFY", "WIT", "IBN", "HDB", "NU", "MELI",
];

const INDICES: ChartSymbol[] = [
  item("SPX", "index"),
  item("NDX", "index"),
  item("DJI", "index"),
  item("IXIC", "index"),
  item("RUT", "index"),
  item("VIX", "index"),
  item("DAX", "index"),
  item("NKY", "index"),
  item("STOXX", "index"),
  item("FTSE", "index"),
  item("CAC", "index"),
  item("IBEX", "index"),
  item("HSI", "index"),
  item("SPY", "index"),
  item("QQQ", "index"),
  item("DIA", "index"),
  item("IWM", "index"),
  item("VOO", "index"),
  item("ES", "index", "S&P 500 futuro"),
  item("NQ", "index", "Nasdaq 100 futuro"),
];

const METALS: ChartSymbol[] = [
  item("GC", "metal"),
  item("SI", "metal"),
  item("HG", "metal"),
  item("PL", "metal"),
  item("PA", "metal"),
  item("GLD", "metal"),
  item("SLV", "metal"),
];

const ENERGY: ChartSymbol[] = [
  item("CL", "energy"),
  item("BZ", "energy"),
  item("NG", "energy"),
];

const GROUP_QUERY: Record<string, ChartAssetGroup> = {
  NQ100: "nq100",
  NASDAQ100: "nq100",
  NASDAQ: "nq100",
  US100: "nq100",
  SP500: "sp500",
  SNP500: "sp500",
  US500: "sp500",
  NYSE: "nyse",
  INDICE: "index",
  INDICES: "index",
  INDEX: "index",
  METAL: "metal",
  METALES: "metal",
  FOREX: "forex",
  FX: "forex",
  DIVISAS: "forex",
  CRIPTO: "crypto",
  CRYPTO: "crypto",
  ENERGIA: "energy",
  ENERGY: "energy",
};

function item(ticker: string, group: ChartAssetGroup, name?: string): ChartSymbol {
  const yahoo = yahooOf(ticker);
  return { ticker, name: name ?? NAMES[ticker] ?? ticker, yahoo, group };
}

function yahooOf(ticker: string): string {
  const upper = ticker.toUpperCase();
  if (YAHOO[upper]) return YAHOO[upper];
  if (FOREX.includes(upper)) return `${upper}=X`;
  if (CRYPTO.includes(upper)) return `${upper}-USD`;
  return upper;
}

function unique(rows: ChartSymbol[]): ChartSymbol[] {
  const seen = new Set<string>();
  const out: ChartSymbol[] = [];
  for (const row of rows) {
    const key = `${row.group}:${row.ticker}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

const NQ100_SET = new Set(NQ100);

export const CHART_UNIVERSE: ChartSymbol[] = unique([
  ...NQ100.map((ticker) => item(ticker, "nq100")),
  ...SP500_EXTRA.filter((ticker) => !NQ100_SET.has(ticker)).map((ticker) =>
    item(ticker, ticker.includes("-") || ["JPM", "XOM", "JNJ", "WMT", "V", "MA", "UNH", "HD", "PG", "KO", "BAC", "CVX", "DIS", "MCD", "BA", "GE", "CAT", "IBM", "GS", "WFC"].includes(ticker) ? "nyse" : "sp500"),
  ),
  ...SP500_EXTRA.map((ticker) => item(ticker, "sp500")),
  ...NYSE_EXTRA.map((ticker) => item(ticker, "nyse")),
  ...INDICES,
  ...METALS,
  ...ENERGY,
  ...FOREX.map((ticker) => item(ticker, "forex")),
  ...CRYPTO.map((ticker) => item(ticker, "crypto")),
]);

const BY_TICKER = new Map<string, ChartSymbol>();
for (const row of CHART_UNIVERSE) {
  if (!BY_TICKER.has(row.ticker)) {
    BY_TICKER.set(row.ticker, row);
  }
  BY_TICKER.set(row.yahoo, row);
}

const TICKER_TYPOS: Record<string, string> = {
  USAJPY: "USDJPY",
};

export function resolveYahooSymbol(raw: string): string {
  let ticker = raw.trim().toUpperCase().replace(/\s+/g, "").replace(/\./g, "-");
  ticker = TICKER_TYPOS[ticker] ?? ticker;
  if (ticker === "S&P500" || ticker === "S&P") return "^GSPC";
  const hit = BY_TICKER.get(ticker);
  if (hit) return hit.yahoo;
  return yahooOf(ticker);
}

export function findChartSymbol(ticker: string): ChartSymbol | undefined {
  let key = ticker.trim().toUpperCase().replace(/\s+/g, "").replace(/\./g, "-");
  key = TICKER_TYPOS[key] ?? key;
  return BY_TICKER.get(key);
}

const FEATURED: ChartSymbol[] = [
  item("NVDA", "nq100"),
  item("AAPL", "nq100"),
  item("SPX", "index"),
  item("NDX", "index"),
  item("SPY", "index"),
  item("QQQ", "index"),
  item("EURUSD", "forex"),
  item("BTC", "crypto"),
  item("GC", "metal"),
  item("JPM", "nyse"),
];

export function searchChartUniverse(query: string): ChartSymbol[] {
  const needle = query.trim().toUpperCase();
  if (!needle) {
    return FEATURED;
  }
  const group = GROUP_QUERY[needle.replace(/[\s&]/g, "")];
  if (group) {
    return CHART_UNIVERSE.filter((item) => item.group === group).slice(0, 16);
  }
  const hits = CHART_UNIVERSE.filter(
    (item) =>
      item.ticker.includes(needle) ||
      item.name.toUpperCase().includes(needle) ||
      item.yahoo.toUpperCase().includes(needle),
  );
  const seen = new Set<string>();
  const ranked = hits.sort((a, b) => {
    const aExact = a.ticker === needle ? 0 : a.ticker.startsWith(needle) ? 1 : 2;
    const bExact = b.ticker === needle ? 0 : b.ticker.startsWith(needle) ? 1 : 2;
    return aExact - bExact || a.ticker.localeCompare(b.ticker);
  });
  const out: ChartSymbol[] = [];
  for (const row of ranked) {
    if (seen.has(row.ticker)) continue;
    seen.add(row.ticker);
    out.push(row);
    if (out.length >= 16) break;
  }
  return out;
}

export type UsEquityListing = "nasdaq" | "sp500" | "nyse";

/** Mercado USA del ticker para ojeador (Nasdaq · S&P 500 · NYSE). */
export function resolveUsEquityListing(ticker: string): UsEquityListing {
  const row = BY_TICKER.get(ticker.trim().toUpperCase());
  if (row?.group === "nq100") return "nasdaq";
  if (row?.group === "nyse") return "nyse";
  if (row?.group === "sp500") return "sp500";
  return "sp500";
}

export function groupLabel(group: ChartAssetGroup): string {
  if (group === "nq100") return "Nasdaq";
  if (group === "sp500") return "S&P 500";
  if (group === "nyse") return "NYSE";
  if (group === "index") return "Índice";
  if (group === "metal") return "Metal";
  if (group === "energy") return "Energía";
  if (group === "forex") return "Forex";
  return "Cripto";
}
