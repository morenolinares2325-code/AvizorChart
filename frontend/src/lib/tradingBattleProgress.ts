import type { BracketRound } from "@/lib/tradingBattleBracket";

const STORAGE_KEY = "avizor.trading_battle_progress.v1";

const ROUND_ORDER: BracketRound[] = ["r32", "r16", "qf", "sf", "final"];

export const TRADING_BATTLE_DUEL_MS = 2.5 * 60 * 1000; // 2.5 minutos (antes: 5 min)

interface BattleProgressSave {
  currentRound: BracketRound;
  campaignComplete: boolean;
}

function defaultSave(): BattleProgressSave {
  return { currentRound: "r32", campaignComplete: false };
}

function readSave(): BattleProgressSave {
  if (typeof window === "undefined") return defaultSave();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<BattleProgressSave>;
    const round = ROUND_ORDER.includes(parsed.currentRound as BracketRound)
      ? (parsed.currentRound as BracketRound)
      : "r32";
    return { currentRound: round, campaignComplete: Boolean(parsed.campaignComplete) };
  } catch {
    return defaultSave();
  }
}

function writeSave(save: BattleProgressSave) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    window.dispatchEvent(new Event("battle-bracket-updated"));
  } catch {
    /* ignore */
  }
}

export function getBattleCurrentRound(): BracketRound {
  return readSave().currentRound;
}

export function isBattleCampaignComplete(): boolean {
  return readSave().campaignComplete;
}

export function resetTradingBattleProgress() {
  writeSave(defaultSave());
}

export function recordBattleVictory(): BracketRound {
  const save = readSave();
  if (save.campaignComplete) {
    return save.currentRound;
  }
  const idx = ROUND_ORDER.indexOf(save.currentRound);
  if (idx < 0 || idx >= ROUND_ORDER.length - 1) {
    writeSave({ currentRound: "final", campaignComplete: true });
    return "final";
  }
  const next = ROUND_ORDER[idx + 1]!;
  writeSave({ currentRound: next, campaignComplete: false });
  return next;
}

export function recordBattleDefeat() {
  resetTradingBattleProgress();
}

export function nextBattleRoundAfterVictory(): BracketRound | null {
  const save = readSave();
  const idx = ROUND_ORDER.indexOf(save.currentRound);
  if (save.campaignComplete || idx < 0 || idx >= ROUND_ORDER.length - 1) {
    return null;
  }
  return ROUND_ORDER[idx + 1] ?? null;
}