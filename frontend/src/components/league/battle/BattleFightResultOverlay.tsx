"use client";

import { useEffect } from "react";
import Image from "next/image";
import { BTN_LEAGUE_START } from "@/lib/uiClasses";
import {
  BRACKET_ROUND_LABELS,
  type BracketRound,
} from "@/lib/tradingBattleBracket";
import { nextBattleRoundAfterVictory } from "@/lib/tradingBattleProgress";
import { useConfetti } from "@/hooks/useConfetti";

export function BattleFightResultOverlay({
  outcome,
  rivalName,
  round,
  onReturnToTournament,
}: {
  outcome: "you-win" | "you-lose";
  rivalName: string;
  round: BracketRound;
  onReturnToTournament: () => void;
}) {
  const win = outcome === "you-win";
  const nextRound = win ? nextBattleRoundAfterVictory() : null;
  const roundLabel = BRACKET_ROUND_LABELS[round];
  const { fire } = useConfetti();

  useEffect(() => {
    if (!win) return;
    const t1 = setTimeout(() => fire("gold"), 300);
    const t2 = setTimeout(() => fire("victory"), 1400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [win, fire]);

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-[120] flex flex-col items-center justify-center gap-6 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal
      aria-label={win ? "Victoria" : "Derrota"}
    >
      {/* Imagen YOU WIN / YOU LOSE */}
      <div className="relative w-[min(90vw,520px)] animate-[fadeInScale_0.4s_ease-out]">
        <Image
          src={win ? "/league/battle-fx/you-win.png" : "/league/battle-fx/you-lose.png"}
          alt={win ? "YOU WIN" : "YOU LOSE"}
          width={1392}
          height={784}
          className="w-full object-contain" style={{ filter: "drop-shadow(0 0 18px rgba(255,200,50,0.7)) drop-shadow(0 0 6px rgba(255,100,0,0.5)) brightness(1.35)" }}
          priority
        />
      </div>

      {/* Texto de apoyo */}
      <div className="mx-4 max-w-md text-center">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-sky-200/90">
          {win ? "Clasificado" : "Eliminado del cuadro"}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-sky-100/75">
          {win ? (
            <>
              Mejor PnL % en los 5 min ante{" "}
              <span className="font-semibold text-cyan-100">{rivalName}</span>.
              {nextRound ? (
                <> Avanzas a <span className="text-emerald-200">{BRACKET_ROUND_LABELS[nextRound]}</span>.</>
              ) : (
                <> Has ganado la copa — campeón del bracket.</>
              )}
            </>
          ) : (
            <>
              <span className="font-semibold text-cyan-100">{rivalName}</span> superó tu PnL.
              Vuelves a <span className="text-rose-200">{BRACKET_ROUND_LABELS.r32}</span> desde el inicio.
            </>
          )}
        </p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-cyan-300/50">
          Duelo: {roundLabel}
        </p>
        <button
          type="button"
          onClick={onReturnToTournament}
          className={`${BTN_LEAGUE_START} mt-6 inline-flex min-w-[260px] items-center justify-center rounded-lg px-6 py-3 text-sm font-semibold`}
        >
          {win ? "Ver bracket · siguiente fase" : "Volver al bracket · reintentar"}
        </button>
      </div>

      <style>{`
        @keyframes fadeInScale {
          from { opacity: 0; transform: scale(0.7); }
          to   { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
