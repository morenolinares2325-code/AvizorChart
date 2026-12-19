import type { LeagueGender } from "@/lib/tradingLeaguePlayers";
import {
  buildBracketTournamentState,
  type BattleParticipant,
  type TradingBattleState,
} from "@/lib/tradingBattleBracket";

export const MORTAL_KOMBAT_TOURNAMENT_ID = "mortal-kombat-trading";

export const MK_STARTING_HP = 100;

export const MK_TOP_FIGHTERS: {
  rank: number;
  name: string;
  epithet: string;
  gender: LeagueGender;
}[] = [
  { rank: 1, name: "Shao Kahn", epithet: "Emperador de Outworld", gender: "m" },
  { rank: 2, name: "Liu Kang", epithet: "Campeón del Earthrealm", gender: "m" },
  { rank: 3, name: "Raiden", epithet: "Dios del Trueno", gender: "m" },
  { rank: 4, name: "Shang Tsung", epithet: "Hechicero de almas", gender: "m" },
  { rank: 5, name: "Sindel", epithet: "Reina del grito mortal", gender: "f" },
  { rank: 6, name: "Kintaro", epithet: "Shokan supremo", gender: "m" },
  { rank: 7, name: "Goro", epithet: "Príncipe invicto 500 años", gender: "m" },
  { rank: 8, name: "Motaro", epithet: "General centauro", gender: "m" },
  { rank: 9, name: "Scorpion", epithet: "Espectro del infierno", gender: "m" },
  { rank: 10, name: "Sub-Zero", epithet: "Criomante Lin Kuei", gender: "m" },
];

const MK_ROSTER_32: { name: string; country: string; gender: LeagueGender }[] = [
  { name: "Scorpion", country: "JP", gender: "m" },
  { name: "Sub-Zero", country: "CN", gender: "m" },
  { name: "Raiden", country: "JP", gender: "m" },
  { name: "Liu Kang", country: "CN", gender: "m" },
  { name: "Sonya Blade", country: "US", gender: "f" },
  { name: "Johnny Cage", country: "US", gender: "m" },
  { name: "Kitana", country: "US", gender: "f" },
  { name: "Mileena", country: "US", gender: "f" },
  { name: "Kung Lao", country: "CN", gender: "m" },
  { name: "Jax Briggs", country: "US", gender: "m" },
  { name: "Goro", country: "US", gender: "m" },
  { name: "Kintaro", country: "US", gender: "m" },
  { name: "Shang Tsung", country: "CN", gender: "m" },
  { name: "Sindel", country: "US", gender: "f" },
  { name: "Shao Kahn", country: "US", gender: "m" },
  { name: "Motaro", country: "US", gender: "m" },
  { name: "Baraka", country: "US", gender: "m" },
  { name: "Reptile", country: "US", gender: "m" },
  { name: "Ermac", country: "US", gender: "m" },
  { name: "Smoke", country: "US", gender: "m" },
  { name: "Cyrax", country: "US", gender: "m" },
  { name: "Sektor", country: "US", gender: "m" },
  { name: "Nightwolf", country: "US", gender: "m" },
  { name: "Kabal", country: "US", gender: "m" },
  { name: "Skarlet", country: "US", gender: "f" },
  { name: "Kano", country: "AU", gender: "m" },
  { name: "Noob Saibot", country: "US", gender: "m" },
  { name: "Jade", country: "US", gender: "f" },
  { name: "Sheeva", country: "US", gender: "f" },
  { name: "Fujin", country: "JP", gender: "m" },
  { name: "Tremor", country: "US", gender: "m" },
  { name: "Stryker", country: "US", gender: "m" },
];

function buildMkParticipants(): BattleParticipant[] {
  const seeds = [...MK_ROSTER_32];
  seeds[3] = { name: "Tú", country: "ES", gender: "m" };

  return seeds.map((s, i) => ({
    id: `mk-${i}`,
    nickname: s.name,
    country: s.country,
    gender: s.gender,
    isYou: s.name === "Tú",
  }));
}

export const MORTAL_KOMBAT_MOCK: TradingBattleState = buildBracketTournamentState(
  buildMkParticipants(),
  {
    title: "Mortal Kombat Trading",
    edition: "Torneo de vida · 32 luchadores",
    coverImage: "/league/tournaments/mortal-kombat-trading-banner.jpg",
    prizePoolUsd: 96_000,
    participantsTotal: 32,
  },
);
