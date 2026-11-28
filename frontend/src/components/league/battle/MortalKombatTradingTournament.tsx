"use client";

import { BTN_LEAGUE_START, TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import { MkHpRulesPanel } from "@/components/league/battle/MkHpRulesPanel";
import { MkLadderProgressRail } from "@/components/league/battle/MkLadderProgressRail";
import { MkTowerLadder } from "@/components/league/battle/MkTowerLadder";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  getCurrentMkOpponent,
  isMkCampaignComplete,
  mkLadderStatusLabel,
  MK_LADDER_FIGHT_ORDER,
} from "@/lib/mkLadderProgress";
import { ArrowLeft, Flame, Skull, Swords, Trophy } from "lucide-react";

function useLadderTick(): number {
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const bump = () => setRev((r) => r + 1);
    window.addEventListener("mk-ladder-updated", bump);
    return () => window.removeEventListener("mk-ladder-updated", bump);
  }, []);
  return rev;
}

export function MortalKombatTradingTournament({
  onBack,
  onStartCombat,
}: {
  onBack?: () => void;
  onStartCombat?: () => void;
}) {
  useLadderTick();
  const current = getCurrentMkOpponent();
  const complete = isMkCampaignComplete();
  const status = mkLadderStatusLabel();

  return (
    <div className="space-y-6">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className={`avizor-mk-stat inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-red-100/90 ${TEXT_GOLD_HOVER}`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Volver a torneos
        </button>
      ) : null}

      <header className="avizor-mk-inferno-frame overflow-hidden rounded-xl">
        <div className="relative aspect-[16/10] w-full bg-[#050203] sm:aspect-[21/9]">
          <Image
            src="/league/tournaments/mortal-kombat-trading-banner.jpg"
            alt="Mortal Kombat Trading — Bull vs Bear"
            fill
            className="object-contain object-center"
            sizes="(max-width: 1200px) 100vw, 1200px"
            priority
          />
        </div>
        <div className="avizor-mk-hero flex flex-col gap-4 border-t border-red-900/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-5">
          <div className="max-w-xl">
            <p className="avizor-mk-kicker">
              <Flame className="h-3 w-3 text-orange-400" aria-hidden />
              Netherrealm · Torre lineal
            </p>
            <h2 className="avizor-mk-title-glow mt-2 text-xl font-bold tracking-tight text-orange-50 sm:text-2xl">
              {MK_LADDER_FIGHT_ORDER.length} duelos · Sub-Zero → Shao Kahn
            </h2>
            <p className="avizor-mk-chip-live mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold">
              <Swords className="h-3.5 w-3.5 text-orange-300" aria-hidden />
              {status}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <div className="avizor-mk-stat px-3 py-2 text-left sm:min-w-[8.5rem]">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-red-200/70">
                <Swords className="h-3.5 w-3.5 text-orange-400" aria-hidden />
                Duelos
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-orange-50">
                {MK_LADDER_FIGHT_ORDER.length}
              </p>
            </div>
            <div className="avizor-mk-stat px-3 py-2 text-left sm:min-w-[8.5rem]">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-red-200/70">
                <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden />
                Jefe final
              </p>
              <p className="mt-1 text-sm font-semibold text-amber-100">Shao Kahn</p>
            </div>
          </div>
        </div>
      </header>

      <MkHpRulesPanel />

      <section className="avizor-mk-panel px-4 py-3">
        <MkLadderProgressRail />
      </section>

      {onStartCombat && !complete ? (
        <button
          type="button"
          onClick={onStartCombat}
          className={`${BTN_LEAGUE_START} inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm shadow-[0_0_28px_rgba(239,68,68,0.25)] sm:w-auto sm:min-w-[280px]`}
        >
          <Swords className="h-4 w-4" aria-hidden />
          Fight vs {current?.name ?? "—"}
        </button>
      ) : complete ? (
        <p className="avizor-mk-panel border-amber-500/35 px-4 py-3 text-center text-sm font-semibold text-amber-100">
          Torre completada · has derrotado a Shao Kahn
        </p>
      ) : null}

      <MkTowerLadder />

      <section className="avizor-mk-panel p-5 text-xs leading-relaxed text-red-100/65">
        <p className="flex items-center gap-2 font-semibold text-orange-100">
          <Skull className="h-4 w-4 text-red-400" aria-hidden />
          Reglas Mortal Kombat Trading
        </p>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>Ascenso lineal por el top 10: empiezas contra el #10 y subes hasta el #1.</li>
          <li>Cada victoria desbloquea al siguiente luchador en la torre; una derrota te devuelve al #10.</li>
          <li>Victoria por KO: el rival llega a 0 HP antes que tú.</li>
          <li>Trade ganador −10 HP rival; trade fallado −5 HP propio. A 0 HP = KO.</li>
        </ul>
      </section>
    </div>
  );
}
