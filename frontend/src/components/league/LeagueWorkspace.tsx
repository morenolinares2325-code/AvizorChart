"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Bot, Trophy, Zap } from "lucide-react";
import { TradingLeagueDashboard } from "@/components/home/TradingLeagueDashboard";
import { MatchBriefing } from "@/components/league/MatchBriefing";
import { TradingArenaLayout } from "@/components/league/TradingArenaLayout";
import { ACTIVE_TOURNAMENTS, findTournament } from "@/lib/tradingLeagueData";
import type { ArenaMatchRoll } from "@/lib/tradingLeagueTypes";

type LeaguePhase = "lobby" | "briefing" | "arena";

const liveCount = ACTIVE_TOURNAMENTS.filter((t) => t.status === "live").length;

export function LeagueWorkspace() {
  const [phase, setPhase] = useState<LeaguePhase>("lobby");
  const [tournamentId, setTournamentId] = useState<string | null>(null);
  const [match, setMatch] = useState<ArenaMatchRoll | null>(null);
  const [attemptNonce, setAttemptNonce] = useState(() => String(Date.now()));

  const tournament = useMemo(
    () => (tournamentId ? findTournament(tournamentId) : undefined),
    [tournamentId],
  );

  function startCombat(id: string) {
    setTournamentId(id);
    setAttemptNonce(`${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setPhase("briefing");
  }

  function exitArena() {
    setPhase("lobby");
    setMatch(null);
    setTournamentId(null);
  }

  if (phase === "arena" && tournament && match) {
    return <TradingArenaLayout tournament={tournament} match={match} onExit={exitArena} />;
  }

  return (
    <div className="relative min-h-[calc(100vh-3.5rem)]">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-emerald-950/35 via-zinc-950/20 to-transparent"
        aria-hidden
      />
      <div className="relative mx-auto max-w-[1600px] px-4 pb-20 pt-8 md:px-6 md:pt-12">
        {phase === "briefing" && tournament ? (
          <MatchBriefing
            tournament={tournament}
            attemptNonce={attemptNonce}
            onReady={(rolled) => {
              setMatch(rolled);
              setPhase("arena");
            }}
            onCancel={exitArena}
          />
        ) : (
          <>
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-bull">Trading League</p>
                <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
                  Arena de combate cuantitativa
                </h1>
                <p className="mt-4 text-sm leading-relaxed text-zinc-400 md:text-[15px]">
                  Torneos con capital simulado, escenarios aleatorios y bots rivales. El comentarista IA narra el
                  pulso del leaderboard mientras operas con topes estrictos de riesgo.
                </p>
              </div>
              <div className="grid shrink-0 grid-cols-3 gap-2 sm:gap-3">
                {[
                  { label: "Torneos activos", value: String(ACTIVE_TOURNAMENTS.length), icon: Trophy },
                  { label: "En vivo ahora", value: String(liveCount), icon: Zap },
                  { label: "Oponentes IA", value: "12+", icon: Bot },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-zinc-800/90 bg-zinc-950/80 px-3 py-3 text-center shadow-terminal sm:min-w-[6.5rem] sm:px-4"
                  >
                    <stat.icon className="mx-auto h-4 w-4 text-bull" aria-hidden />
                    <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-zinc-50">{stat.value}</p>
                    <p className="mt-0.5 text-[9px] uppercase tracking-wider text-zinc-500">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 rounded-2xl border border-zinc-800/90 bg-zinc-950/60 p-4 shadow-terminal backdrop-blur-sm md:p-6 lg:p-8">
              <TradingLeagueDashboard onStartCombat={startCombat} />
            </div>

            <p className="mt-8 text-center text-xs text-zinc-500">
              ¿Primera vez?{" "}
              <Link href="/academia" className="font-medium text-bull hover:underline">
                Practica en Academia
              </Link>{" "}
              antes de la arena.
              <Link
                href="/grafico"
                className="ml-2 inline-flex items-center gap-1 font-medium text-zinc-400 hover:text-zinc-200"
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
