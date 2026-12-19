"use client";

import { useEffect } from "react";
import Image from "next/image";
import { BTN_LEAGUE_START } from "@/lib/uiClasses";
import { getMkOpponentAfterCurrent } from "@/lib/mkLadderProgress";
import { useConfetti } from "@/hooks/useConfetti";

export function MkFightResultOverlay({
  outcome,
  rivalName,
  onReturnToTournament,
}: {
  outcome: "you-win" | "you-lose";
  rivalName: string;
  onReturnToTournament: () => void;
}) {
  const win = outcome === "you-win";
  const nextAfter = win ? getMkOpponentAfterCurrent() : null;
  const { fire } = useConfetti();

  useEffect(() => {
    if (win) {
      const t = setTimeout(() => fire("mk"), 300);
      const t2 = setTimeout(() => fire("mk"), 1500);
      return () => { clearTimeout(t); clearTimeout(t2); };
    }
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
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-zinc-300">
          {win ? "Fatality" : "Finish Him"}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          {win ? (
            <>
              <span className="font-semibold text-cyan-200">{rivalName}</span> ha quedado en{" "}
              <span className="text-rose-300">0 HP</span>. Sube en la torre
              {nextAfter
                ? `: siguiente #${nextAfter.rank} ${nextAfter.name}`
                : " · camino al jefe desbloqueado"}
              .
            </>
          ) : (
            <>
              Tu vitalidad llegó a <span className="text-rose-300">0</span>.{" "}
              <span className="font-semibold text-cyan-200">{rivalName}</span> gana el cruce.
              Vuelves al <span className="text-orange-300">inicio de la torre</span>.
            </>
          )}
        </p>
        <button
          type="button"
          onClick={onReturnToTournament}
          className={`${BTN_LEAGUE_START} mt-6 inline-flex min-w-[260px] items-center justify-center rounded-lg px-6 py-3 text-sm font-semibold`}
        >
          {win ? "Ver torneo · siguiente contrincante" : "Volver al torneo · reintentar"}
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
