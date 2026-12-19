import type { UniverseAsset } from "@/lib/mockScreenerData";
import type { QuickTradeSide } from "@/lib/screenerEngine";

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** Score de punto de inflexión (mock local alineado con backend). */
export function computeAvizorInflectionScore(
  asset: UniverseAsset,
  side: QuickTradeSide,
): number {
  let buy = 42;
  let sell = 42;

  const rsi = asset.rsi;
  const rsiDrift = asset.changePct > 0 ? 1 : asset.changePct < 0 ? -1 : 0;

  if (rsi <= 32 && rsiDrift >= 0) buy += 22;
  else if (rsi <= 48 && rsiDrift >= 0) buy += 14;
  else if (rsi < 25 && rsiDrift < 0) buy -= 18;
  else if (rsi > 68) buy -= 12;
  else if (rsi > 58 && asset.ema19Near && asset.changePct > 0.3) buy -= 16;

  if (rsi >= 68 && rsiDrift <= 0) sell += 22;
  else if (rsi >= 52 && rsiDrift <= 0) sell += 14;
  else if (rsi > 75 && rsiDrift > 0) sell -= 18;
  else if (rsi < 32) sell -= 12;
  else if (rsi < 42 && !asset.ema19Near && asset.changePct < -0.3) sell -= 16;

  if (asset.supertrend === "near-flip" || asset.supertrend === "flip") {
    buy += 14;
    sell += 14;
  } else if (asset.supertrend === "bull") {
    buy -= 6;
    sell += 10;
  } else if (asset.supertrend === "bear") {
    sell -= 6;
    buy += 10;
  }

  if (asset.squeeze === "ready") {
    buy += 10;
    sell += 10;
  }
  if (asset.squeeze === "expanding" && asset.changePct > 0) buy -= 10;
  if (asset.squeeze === "expanding" && asset.changePct < 0) sell -= 10;

  if (asset.keyLevelDistancePct < 2.5) {
    buy += 10;
    sell += 10;
  }

  if (asset.timing === "pre-break") {
    buy += 12;
    sell += 12;
  } else if (asset.timing === "exact-break") {
    buy += 4;
    sell += 4;
    if (asset.supertrend === "bull") buy -= 12;
    if (asset.supertrend === "bear") sell -= 12;
  }

  if (asset.rvol >= 1.15) {
    buy += 4;
    sell += 4;
  }

  const scoreBuy = clamp(buy);
  const scoreSell = clamp(sell);

  switch (side) {
    case "buy":
      return scoreBuy;
    case "sell":
      return scoreSell;
    case "both":
      return Math.max(scoreBuy, scoreSell);
    default:
      return clamp(Math.max(scoreBuy, scoreSell, (scoreBuy + scoreSell) / 2));
  }
}
