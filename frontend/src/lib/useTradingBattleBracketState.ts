"use client";

import { useEffect, useMemo, useState } from "react";
import { loadTradingBattleState, type TradingBattleState } from "@/lib/tradingBattleBracket";

export function useTradingBattleBracketState(): TradingBattleState {
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const bump = () => setRev((r) => r + 1);
    window.addEventListener("battle-bracket-updated", bump);
    return () => window.removeEventListener("battle-bracket-updated", bump);
  }, []);
  return useMemo(() => loadTradingBattleState(), [rev]);
}