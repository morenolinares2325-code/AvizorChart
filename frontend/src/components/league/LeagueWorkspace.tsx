"use client";

import { TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Trophy, Users, Zap } from "lucide-react";
import { TradingLeagueDashboard } from "@/components/home/TradingLeagueDashboard";
import { LeagueLobbyCommentator } from "@/components/league/LeagueLobbyCommentator";
import { MatchBriefing } from "@/components/league/MatchBriefing";
import { TradingArenaLayout } from "@/components/league/TradingArenaLayout";
import { ACTIVE_TOURNAMENTS, findTournament } from "@/lib/tradingLeagueData";
import { MORTAL_KOMBAT_TOURNAMENT_ID } from "@/lib/mortalKombatTradingBracket";
import { TRADING_BATTLE_TOURNAMENT_ID } from "@/lib/tradingBattleBracket";
import {
  getCurrentMkOpponent,
  recordMkLadderVictory,
  resetMkLadderProgress,
} from "@/lib/mkLadderProgress";
import { recordBattleDefeat, recordBattleVictory } from "@/lib/tradingBattleProgress";
import type { ArenaMatchRoll } from "@/lib/tradingLeagueTypes";

type LeaguePhase = "lobby" | "briefing" | "arena";

export type ArenaExitOptions = {
  returnMkTournament?: boolean;
  returnBattleTournament?: boolean;
  mkVictory?: boolean;
  battleVictory?: boolean;
};

const liveCount = ACTIVE_TOURNAMENTS.filter((t) => t.status === "live").length;

export function LeagueWorkspace() {
  const [phase, setPhase] = useState<LeaguePhase>("lobby");
  const [tournamentId, setTournamentId] = useState<string | null>(null);
  const [match, setMatch] = useState<ArenaMatchRoll | null>(null);
  const [attemptNonce, setAttemptNonce] = useState("init");
  const [lobbyMkTab, setLobbyMkTab] = useState(false);
  const [lobbyBattleTab, setLobbyBattleTab] = useState(false);

  const tournament = useMemo(
    () => (tournamentId ? findTournament(tournamentId) : undefined),
    [tournamentId],
  );

  function startCombat(id: string) {
    setTournamentId(id);
    setAttemptNonce(`${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setPhase("briefing");
  }

  function exitArena(options?: ArenaExitOptions) {
    if (tournamentId === MORTAL_KOMBAT_TOURNAMENT_ID) {
      if (options?.mkVictory) {
        const beaten = getCurrentMkOpponent();
        if (beaten) recordMkLadderVictory(beaten.rank);
      } else if (options?.mkVictory === false) {
        resetMkLadderProgress();
      }
    }
    if (tournamentId === TRADING_BATTLE_TOURNAMENT_ID) {
      if (options?.battleVictory) {
        recordBattleVictory();
      } else if (options?.battleVictory === false) {
        recordBattleDefeat();
      }
    }
    setPhase("lobby");
    setMatch(null);
    setTournamentId(null);
    setLobbyMkTab(Boolean(options?.returnMkTournament));
    setLobbyBattleTab(Boolean(options?.returnBattleTournament));
  }

  if (phase === "arena" && tournament && match) {
    return (
      <div
        className={[
          "fixed inset-0 z-[60] flex h-full w-full flex-col overflow-hidden",
          tournament.id === MORTAL_KOMBAT_TOURNAMENT_ID
            ? "avizor-mk-arena-shell bg-black"
            : "bg-[var(--panel)]",
        ].join(" ")}
      >
        <TradingArenaLayout tournament={tournament} match={match} onExit={exitArena} />
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-3.5rem)]">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-[var(--panel)] via-[var(--panel)]/40 to-transparent"
        aria-hidden
      />
      <div className="relative mx-auto max-w-[1600px] px-4 pb-20 pt-6 md:px-6 md:pt-10">
        {phase === "briefing" && tournament ? (
          <MatchBriefing
            tournament={tournament}
            attemptNonce={attemptNonce}
            onReady={(rolled) => {
              setMatch(rolled);
              setPhase("arena");
            }}
            onCancel={() => exitArena()}
          />
        ) : (
          <>
            <header className="avizor-league-hero p-5 md:p-7 lg:p-8">
              <div className="flex flex-col gap-6 lg:gap-8">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 max-w-3xl">
                    <p className="avizor-league-hero-kicker" suppressHydrationWarning>
                      <Trophy className="h-3 w-3 text-amber-600" aria-hidden />
                      Trading League
                    </p>
                    <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#2a2418] md:text-[2.35rem] md:leading-tight">
                      Arena de combate cuantitativa
                    </h1>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#8a7a60] md:text-[15px]">
                      Torneos con capital simulado, escenarios aleatorios y rivales internacionales. Opera con topes de riesgo mientras
                      el leaderboard y la narración marcan el ritmo del combate.
                    </p>
                  </div>
                  <div className="grid w-full grid-cols-3 gap-2 sm:gap-3 lg:w-auto lg:min-w-[18rem]">
                    {[
                      { label: "Torneos", value: String(ACTIVE_TOURNAMENTS.length), icon: Trophy },
                      { label: "En vivo", value: String(liveCount), icon: Zap },
                      { label: "Jugadores", value: "12+", icon: Users },
                    ].map((stat) => (
                      <div key={stat.label} className="avizor-league-stat px-2.5 py-3 text-center sm:px-3">
                        <stat.icon className="mx-auto h-4 w-4 text-emerald-600" aria-hidden />
                        <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-[#2a2418]">{stat.value}</p>
                        <p className="mt-0.5 text-[8px] font-medium uppercase tracking-wider text-zinc-500 sm:text-[9px]">
                          {stat.label}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <LeagueLobbyCommentator variant="banner" />
              </div>
            </header>

            <div className="avizor-league-lobby-panel mt-6 p-4 md:mt-8 md:p-6 lg:p-8">
              <TradingLeagueDashboard
                onStartCombat={startCombat}
                openMkTab={lobbyMkTab}
                onMkTabOpened={() => setLobbyMkTab(false)}
                openBattleTab={lobbyBattleTab}
                onBattleTabOpened={() => setLobbyBattleTab(false)}
              />
            </div>

            <p className="mt-6 text-center text-xs text-[#8a7a60] md:mt-8" suppressHydrationWarning>
              ¿Primera vez?{" "}
              <Link href="/academia" className={`font-medium text-[var(--accent)] ${TEXT_GOLD_HOVER}`} suppressHydrationWarning>
                Practica en Academia
              </Link>{" "}
              antes de la arena.
              <Link
                href="/grafico"
                className={`ml-2 inline-flex items-center gap-1 font-medium text-[#8a7a60] ${TEXT_GOLD_HOVER}`}
                suppressHydrationWarning
              >
                Mega Gráfico
                <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
