"use client";

import { TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import { useEffect, useState } from "react";
import type { ActiveTournament } from "@/lib/tradingLeagueData";
import { rollArenaMatch } from "@/lib/tradingLeagueMatch";
import type { ArenaMatchRoll } from "@/lib/tradingLeagueTypes";
import { Loader2, Swords } from "lucide-react";

const PREFIGHT_SECONDS = 5;

interface MatchBriefingProps {
  tournament: ActiveTournament;
  attemptNonce: string;
  onReady: (match: ArenaMatchRoll) => void;
  onCancel: () => void;
}

export function MatchBriefing({ tournament, attemptNonce, onReady, onCancel }: MatchBriefingProps) {
  const [seconds, setSeconds] = useState(PREFIGHT_SECONDS);
  const [phase, setPhase] = useState<"countdown" | "rolling" | "reveal">("countdown");
  const [match, setMatch] = useState<ArenaMatchRoll | null>(null);

  useEffect(() => {
    if (phase !== "countdown") {
      return;
    }
    if (seconds <= 0) {
      setPhase("rolling");
      return;
    }
    const id = window.setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [seconds, phase]);

  useEffect(() => {
    if (phase !== "rolling") {
      return;
    }
    const id = window.setTimeout(() => {
      const rolled = rollArenaMatch(tournament.id, attemptNonce);
      setMatch(rolled);
      setPhase("reveal");
    }, 900);
    return () => window.clearTimeout(id);
  }, [phase, tournament.id, attemptNonce]);

  useEffect(() => {
    if (phase !== "reveal" || !match) {
      return;
    }
    const id = window.setTimeout(() => onReady(match), 1600);
    return () => window.clearTimeout(id);
  }, [phase, match, onReady]);

  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-[#2e2e48]/85 p-8 text-center">
      <Swords className="h-10 w-10 text-bull" aria-hidden />
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">Sala de espera</p>
      <h2 className="mt-2 text-2xl font-semibold text-zinc-50">{tournament.title}</h2>
      <p className="mt-2 max-w-md text-sm text-zinc-400">
        Asignación aleatoria de activo y temporalidad al iniciar el combate. Cada intento es único.
      </p>

      {phase === "countdown" ? (
        <p className="mt-10 font-mono text-6xl font-bold tabular-nums text-bull" suppressHydrationWarning>
          {seconds}
        </p>
      ) : null}

      {phase === "rolling" ? (
        <div className="mt-10 flex items-center gap-2 text-sm text-zinc-300">
          <Loader2 className="h-5 w-5 animate-spin text-bull" aria-hidden />
          Generando escenario de combate…
        </div>
      ) : null}

      {phase === "reveal" && match ? (
        <div className="mt-10 rounded-xl border border-bull/30 bg-bull/5 px-6 py-4">
          <p className="text-[10px] uppercase tracking-wider text-bull/80">Escenario asignado</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white">
            {match.ticker} · {match.interval}
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-500">seed {match.seed}</p>
        </div>
      ) : null}

      <button
        type="button"
        onClick={onCancel}
        className="mt-10 text-sm text-zinc-500 hover:text-zinc-300"
      >
        Cancelar y volver al lobby
      </button>
    </div>
  );
}
