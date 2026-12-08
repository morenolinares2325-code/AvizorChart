"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

/**
 * GO! splash al iniciar un duelo/torneo — se muestra 2.6 s y desaparece solo.
 * FINISH! splash cuando quedan ≤ 3 s en el duelo Battle.
 * Funciona en todos los torneos (Battle + MK).
 */
export function BattleGoSplash({
  msLeft,
  isBattleDuel = false,
  arenaFinished = false,
}: {
  msLeft?: number | null;
  isBattleDuel?: boolean;
  arenaFinished?: boolean;
}) {
  const [showGo, setShowGo] = useState(true);
  const [showFinish, setShowFinish] = useState(false);

  /* GO! desaparece a los 2.6 s */
  useEffect(() => {
    const t = setTimeout(() => setShowGo(false), 2600);
    return () => clearTimeout(t);
  }, []);

  /* FINISH! cuando quedan ≤ 3 s (Battle duel) o cuando arena llega a fin */
  useEffect(() => {
    if (isBattleDuel && msLeft !== null && msLeft !== undefined && msLeft <= 3000 && msLeft > 0) {
      setShowFinish(true);
    }
  }, [isBattleDuel, msLeft]);

  useEffect(() => {
    if (arenaFinished) setShowFinish(true);
  }, [arenaFinished]);

  return (
    <>
      {/* GO! */}
      {showGo && (
        <div className="pointer-events-none absolute inset-0 z-[70] flex items-center justify-center">
          <div
            className="relative w-[min(80vw,440px)]"
            style={{ animation: "goSplash 2.6s ease-out forwards" }}
          >
            <Image
              src="/league/battle-fx/go.png"
              alt="GO!"
              width={1392}
              height={784}
              className="w-full object-contain" style={{ filter: "drop-shadow(0 0 18px rgba(255,200,50,0.7)) drop-shadow(0 0 6px rgba(255,100,0,0.5)) brightness(1.35)" }}
              priority
            />
          </div>
        </div>
      )}

      {/* FINISH! */}
      {showFinish && (
        <div className="pointer-events-none absolute inset-0 z-[70] flex items-center justify-center">
          <div
            className="relative w-[min(80vw,440px)]"
            style={{ animation: "finishSplash 0.5s ease-out forwards" }}
          >
            <Image
              src="/league/battle-fx/finish.png"
              alt="FINISH!"
              width={1392}
              height={784}
              className="w-full object-contain" style={{ filter: "drop-shadow(0 0 18px rgba(255,200,50,0.7)) drop-shadow(0 0 6px rgba(255,100,0,0.5)) brightness(1.35)" }}
              priority
            />
          </div>
        </div>
      )}

      <style>{`
        @keyframes goSplash {
          0%   { opacity: 0; transform: scale(0.4); }
          18%  { opacity: 1; transform: scale(1.1); }
          30%  { transform: scale(1); }
          72%  { opacity: 1; }
          100% { opacity: 0; transform: scale(1.08); }
        }
        @keyframes finishSplash {
          0%   { opacity: 0; transform: scale(0.5) rotate(-4deg); }
          50%  { opacity: 1; transform: scale(1.06) rotate(0deg); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </>
  );
}
