export type BrokerVendorId = "ibkr" | "alpaca" | "tradestation" | "degiro" | "xtb" | "binance";
export type TradingEnvironment = "paper" | "live";

export const BROKER_OPTIONS: { id: BrokerVendorId; label: string }[] = [
  { id: "ibkr", label: "Interactive Brokers (IBKR)" },
  { id: "alpaca", label: "Alpaca Markets" },
  { id: "tradestation", label: "TradeStation" },
  { id: "degiro", label: "DEGIRO (vía API partner)" },
  { id: "xtb", label: "XTB (xAPI)" },
  { id: "binance", label: "Binance (Crypto)" },
];

export function defaultIbPort(env: TradingEnvironment): string {
  return env === "paper" ? "7497" : "7496";
}

export const MQL5_BRIDGE_DOWNLOAD = "/downloads/AvizorBridge.ex5";
