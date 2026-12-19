import type { AssetClass, UniverseAsset } from "@/lib/mockScreenerData";
import { computeAvizorInflectionScore } from "@/lib/screenerAvizorScore";

/** 40 pares forex líquidos (mayores, cruces G10 y exóticos líquidos). */
const FOREX_40: { ticker: string; name: string }[] = [
  { ticker: "EURUSD", name: "Euro / Dólar" },
  { ticker: "GBPUSD", name: "Libra / Dólar" },
  { ticker: "USDJPY", name: "Dólar / Yen" },
  { ticker: "AUDUSD", name: "Dólar australiano / Dólar" },
  { ticker: "USDCAD", name: "Dólar / Dólar canadiense" },
  { ticker: "USDCHF", name: "Dólar / Franco suizo" },
  { ticker: "NZDUSD", name: "Dólar neozelandés / Dólar" },
  { ticker: "EURGBP", name: "Euro / Libra" },
  { ticker: "EURJPY", name: "Euro / Yen" },
  { ticker: "EURAUD", name: "Euro / Dólar australiano" },
  { ticker: "EURCAD", name: "Euro / Dólar canadiense" },
  { ticker: "EURCHF", name: "Euro / Franco suizo" },
  { ticker: "EURNZD", name: "Euro / Dólar neozelandés" },
  { ticker: "GBPJPY", name: "Libra / Yen" },
  { ticker: "GBPAUD", name: "Libra / Dólar australiano" },
  { ticker: "GBPCAD", name: "Libra / Dólar canadiense" },
  { ticker: "GBPCHF", name: "Libra / Franco suizo" },
  { ticker: "GBPNZD", name: "Libra / Dólar neozelandés" },
  { ticker: "AUDJPY", name: "Dólar australiano / Yen" },
  { ticker: "AUDCAD", name: "Dólar australiano / Dólar canadiense" },
  { ticker: "AUDCHF", name: "Dólar australiano / Franco suizo" },
  { ticker: "AUDNZD", name: "Dólar australiano / Neozelandés" },
  { ticker: "CADJPY", name: "Dólar canadiense / Yen" },
  { ticker: "CADCHF", name: "Dólar canadiense / Franco suizo" },
  { ticker: "CHFJPY", name: "Franco suizo / Yen" },
  { ticker: "NZDJPY", name: "Dólar neozelandés / Yen" },
  { ticker: "NZDCAD", name: "Dólar neozelandés / Dólar canadiense" },
  { ticker: "NZDCHF", name: "Dólar neozelandés / Franco suizo" },
  { ticker: "USDMXN", name: "Dólar / Peso mexicano" },
  { ticker: "USDSEK", name: "Dólar / Corona sueca" },
  { ticker: "USDNOK", name: "Dólar / Corona noruega" },
  { ticker: "USDTRY", name: "Dólar / Lira turca" },
  { ticker: "USDZAR", name: "Dólar / Rand sudafricano" },
  { ticker: "USDPLN", name: "Dólar / Zloty polaco" },
  { ticker: "USDSGD", name: "Dólar / Dólar singapurense" },
  { ticker: "EURSEK", name: "Euro / Corona sueca" },
  { ticker: "EURNOK", name: "Euro / Corona noruega" },
  { ticker: "EURPLN", name: "Euro / Zloty polaco" },
  { ticker: "GBPSEK", name: "Libra / Corona sueca" },
];

const CRYPTO_10: { ticker: string; name: string }[] = [
  { ticker: "BTC-USD", name: "Bitcoin" },
  { ticker: "ETH-USD", name: "Ethereum" },
  { ticker: "SOL-USD", name: "Solana" },
  { ticker: "BNB-USD", name: "BNB" },
  { ticker: "XRP-USD", name: "XRP" },
  { ticker: "ADA-USD", name: "Cardano" },
  { ticker: "DOGE-USD", name: "Dogecoin" },
  { ticker: "AVAX-USD", name: "Avalanche" },
  { ticker: "LINK-USD", name: "Chainlink" },
  { ticker: "LTC-USD", name: "Litecoin" },
];

const INDICES: { ticker: string; name: string }[] = [
  { ticker: "ES", name: "S&P 500 E-mini" },
  { ticker: "NQ", name: "Nasdaq 100 E-mini" },
  { ticker: "YM", name: "Dow Jones E-mini" },
  { ticker: "RTY", name: "Russell 2000 E-mini" },
  { ticker: "DAX", name: "DAX (Alemania)" },
  { ticker: "FTSE", name: "FTSE 100" },
  { ticker: "CAC", name: "CAC 40" },
  { ticker: "NIKKEI", name: "Nikkei 225" },
  { ticker: "HSI", name: "Hang Seng" },
  { ticker: "STOXX50", name: "Euro Stoxx 50" },
];

const METALS: { ticker: string; name: string }[] = [
  { ticker: "XAUUSD", name: "Oro / Dólar" },
  { ticker: "XAGUSD", name: "Plata / Dólar" },
  { ticker: "XPTUSD", name: "Platino / Dólar" },
  { ticker: "XPDUSD", name: "Paladio / Dólar" },
  { ticker: "GC", name: "Oro (COMEX)" },
  { ticker: "SI", name: "Plata (COMEX)" },
];

function hashTicker(ticker: string): number {
  let h = 0;
  for (let i = 0; i < ticker.length; i += 1) {
    h = (h * 31 + ticker.charCodeAt(i)) >>> 0;
  }
  return h;
}

function basePrice(assetClass: AssetClass, h: number): number {
  if (assetClass === "forex") return 0.5 + (h % 200) / 100;
  if (assetClass === "crypto") return 20 + (h % 900);
  if (assetClass === "index") return 4000 + (h % 12000);
  if (assetClass === "metal") return 18 + (h % 2800);
  return 100;
}

function buildAsset(ticker: string, name: string, assetClass: AssetClass): UniverseAsset {
  const h = hashTicker(ticker);
  const changePct = ((h % 41) - 20) / 10;
  const rvol = 0.8 + (h % 15) / 10;
  const rsi = 32 + (h % 38);
  const macdHist = ((h % 20) - 10) / 3;
  const spreadBps =
    assetClass === "forex" ? 0.6 + (h % 8) / 10 : assetClass === "crypto" ? 2 + (h % 6) : 1.2;
  const session =
    assetClass === "forex" || assetClass === "index"
      ? { ny: h % 3 !== 0, london: h % 2 === 0, asia: h % 5 !== 0 }
      : undefined;

  const asset: UniverseAsset = {
    ticker,
    name,
    assetClass,
    last: basePrice(assetClass, h),
    changePct,
    volume: 0,
    rvol,
    score: 0,
    squeeze: h % 5 === 0 ? "ready" : h % 7 === 0 ? "expanding" : "none",
    emaCross: h % 4 === 0 ? "9/21" : h % 6 === 0 ? "50/200" : "none",
    vertexDistancePct: (h % 20) / 10,
    session,
    spreadBps,
    regime: changePct > 0.2 ? "risk-on" : changePct < -0.2 ? "risk-off" : "neutral",
    volatilityPct: 8 + (h % 45),
    adrPct: 0.8 + (h % 30) / 10,
    atrPct: 0.5 + (h % 25) / 10,
    keyLevelDistancePct: (h % 18) / 10,
    supertrend: h % 3 === 0 ? "bull" : h % 5 === 0 ? "bear" : "near-flip",
    supertrendPreset: "14/2",
    ema19Near: h % 2 === 0,
    rsi,
    macdHist,
    volumePressure: macdHist > 0 ? "buy" : macdHist < 0 ? "sell" : "balanced",
    epsAccelerating: false,
    daysToEarnings: 365,
    pattern: "none",
    timing: "idle",
    setupRR: 1.8 + (h % 12) / 10,
    hoursToHighImpactNews: assetClass === "forex" ? (h % 48) + 1 : null,
    compatibleRiskPct: assetClass === "crypto" ? 1.5 : 1,
    maxDrawdownOk: 5 + (h % 6),
    profitTargetLoadPct: h % 9,
    btcCorrelation: assetClass === "crypto" ? 0.55 + (h % 30) / 100 : ((h % 20) - 10) / 100,
    pe: 0,
    forwardPe: 0,
    peg: 0,
    epsGrowthYoy: 0,
    salesGrowthYoy: 0,
    debtEquity: 0,
    fcfPositive: false,
    operatingMargin: 0,
    stochK: 20 + (h % 60),
    williamsR: -80 + (h % 60),
    cci: -120 + (h % 240),
    adx: 15 + (h % 30),
    vwapDistancePct: ((h % 30) - 15) / 10,
    obvAccumulating: macdHist > 0,
    barsSinceMaCross: (h % 8) + 1,
    maProximityPct: (h % 25) / 10,
    setupTimeframe: "1D",
    bbPctB: 30 + (h % 50),
    hvolPct: 10 + (h % 40),
    ichimokuSignal: "neutro",
    ichimokuCloud: "inside",
    ichimokuTk: "neutro",
    marketStructure: "lateral",
  };

  asset.score = computeAvizorInflectionScore(asset, "any");
  return asset;
}

export function buildMultiScreenerUniverse(): UniverseAsset[] {
  const rows: { ticker: string; name: string; assetClass: AssetClass }[] = [
    ...FOREX_40.map((r) => ({ ...r, assetClass: "forex" as const })),
    ...CRYPTO_10.map((r) => ({ ...r, assetClass: "crypto" as const })),
    ...INDICES.map((r) => ({ ...r, assetClass: "index" as const })),
    ...METALS.map((r) => ({ ...r, assetClass: "metal" as const })),
  ];
  return rows.map((r) => buildAsset(r.ticker, r.name, r.assetClass));
}

export const MULTI_CATALOG_STATS = {
  forex: FOREX_40.length,
  crypto: CRYPTO_10.length,
  indices: INDICES.length,
  metals: METALS.length,
  total: FOREX_40.length + CRYPTO_10.length + INDICES.length + METALS.length,
} as const;