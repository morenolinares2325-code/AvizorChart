"use client";

import {
  getCurrentMkOpponent,
  getDefeatedRanks,
  isMkCampaignComplete,
  MK_LADDER_FIGHT_ORDER,
} from "@/lib/mkLadderProgress";
import { useEffect, useState } from "react";

export function MkLadderProgressRail({ compact }: { compact?: boolean }) {
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const bump = () => setRev((r) => r + 1);
    window.addEventListener("mk-ladder-updated", bump);
    return () => window.removeEventListener("mk-ladder-updated", bump);
  }, []);
  void rev;

  const defeated = getDefeatedRanks().length;
  const total = MK_LADDER_FIGHT_ORDER.length;
  const current = getCurrentMkOpponent();
  const done = isMkCampaignComplete();

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"}>
      {!compact ? (
        <p className="text-[10px] leading-relaxed text-red-100/65">
          Modo <span className="text-orange-300">torre del infierno</span>: {total} duelos hasta el jefe. Victorias:{" "}
          <span className="text-amber-300">{defeated}</span>.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-1 text-[10px]">
        {MK_LADDER_FIGHT_ORDER.map((f, i) => {
          const beat = getDefeatedRanks().includes(f.rank);
          const active = current?.rank === f.rank;
          return (
            <span key={f.rank} className="flex items-center gap-1">
              <span
                className={[
                  "rounded border px-1.5 py-0.5 font-mono font-semibold tabular-nums transition",
                  beat
                    ? "avizor-mk-rail-step--done line-through"
                    : active
                      ? "avizor-mk-rail-step--active"
                      : "border-red-950/50 bg-[#1a0808]/80 text-red-300/40",
                ].join(" ")}
              >
                #{f.rank}
              </span>
              {i < MK_LADDER_FIGHT_ORDER.length - 1 ? (
                <span className="text-red-900/80" aria-hidden>
                  →
                </span>
              ) : null}
            </span>
          );
        })}
      </div>
      <p className="font-mono text-[10px] text-orange-200/70">
        {done
          ? "Torre completada"
          : current
            ? `Ahora: ${current.name}`
            : "Sin rival"}
      </p>
    </div>
  );
}
