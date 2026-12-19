import { MK_TOP_FIGHTERS } from "@/lib/mortalKombatTradingBracket";
import type { LeagueGender } from "@/lib/tradingLeaguePlayers";

const STORAGE_KEY = "avizor_mk_ladder_v1";

/** Orden de combate: del #10 al #1 (jefe Shao Kahn). */
export const MK_LADDER_FIGHT_ORDER = [...MK_TOP_FIGHTERS].sort((a, b) => b.rank - a.rank);

const MK_COUNTRY: Record<string, string> = {
  "Shao Kahn": "US",
  "Liu Kang": "CN",
  Raiden: "JP",
  "Shang Tsung": "CN",
  Sindel: "US",
  Kintaro: "US",
  Goro: "US",
  Motaro: "US",
  Scorpion: "JP",
  "Sub-Zero": "CN",
};

export type MkLadderFighter = (typeof MK_TOP_FIGHTERS)[number];

function readDefeated(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { defeatedRanks?: number[] };
    return Array.isArray(parsed.defeatedRanks) ? parsed.defeatedRanks : [];
  } catch {
    return [];
  }
}

function writeDefeated(defeatedRanks: number[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ defeatedRanks }));
    window.dispatchEvent(new Event("mk-ladder-updated"));
  } catch {
    /* ignore */
  }
}

export function resetMkLadderProgress() {
  writeDefeated([]);
}

export function getDefeatedRanks(): number[] {
  return readDefeated();
}

/** Siguiente oponente activo en la torre (el más bajo en el ranking aún no derrotado). */
export function getCurrentMkOpponent(): MkLadderFighter | null {
  const defeated = new Set(readDefeated());
  for (const fighter of MK_LADDER_FIGHT_ORDER) {
    if (!defeated.has(fighter.rank)) return fighter;
  }
  return null;
}

export function getMkOpponentAfterCurrent(): MkLadderFighter | null {
  const current = getCurrentMkOpponent();
  if (!current) return null;
  const idx = MK_LADDER_FIGHT_ORDER.findIndex((f) => f.rank === current.rank);
  if (idx < 0 || idx >= MK_LADDER_FIGHT_ORDER.length - 1) return null;
  return MK_LADDER_FIGHT_ORDER[idx + 1] ?? null;
}

export function isMkCampaignComplete(): boolean {
  return getCurrentMkOpponent() === null;
}

export function recordMkLadderVictory(defeatedRank: number) {
  const defeated = new Set(readDefeated());
  defeated.add(defeatedRank);
  writeDefeated(Array.from(defeated).sort((a, b) => b - a));
}

/** Derrota en duelo: vuelves al combate #10 (progreso a cero). */
export function recordMkLadderDefeat() {
  resetMkLadderProgress();
}

export function mkLadderStatusLabel(): string {
  const defeated = readDefeated().length;
  const total = MK_LADDER_FIGHT_ORDER.length;
  const next = getCurrentMkOpponent();
  if (!next) return `Campeón del torneo · ${total}/${total} derrotados`;
  return `Combate ${defeated + 1}/${total} · rival: #${next.rank} ${next.name}`;
}

export function mkArenaOpponentProfile(): {
  name: string;
  country: string;
  gender: LeagueGender;
  rank: number;
} {
  const opp = getCurrentMkOpponent();
  if (!opp) {
    return { name: "Shao Kahn", country: "US", gender: "m", rank: 1 };
  }
  return {
    name: opp.name,
    country: MK_COUNTRY[opp.name] ?? "US",
    gender: opp.gender,
    rank: opp.rank,
  };
}

export type MkLadderNodeState = "boss" | "current" | "defeated" | "locked";

export function mkLadderNodeState(fighter: MkLadderFighter): MkLadderNodeState {
  const defeated = new Set(readDefeated());
  if (defeated.has(fighter.rank)) return "defeated";
  const current = getCurrentMkOpponent();
  if (current?.rank === fighter.rank) {
    return fighter.rank === 1 ? "boss" : "current";
  }
  return "locked";
}
