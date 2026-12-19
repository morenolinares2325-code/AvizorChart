"use client";

import { LeagueTraderCell } from "@/components/league/LeagueTraderCell";
import { MK_TOP_FIGHTERS } from "@/lib/mortalKombatTradingBracket";
import {
  getCurrentMkOpponent,
  getDefeatedRanks,
  isMkCampaignComplete,
  mkLadderNodeState,
  type MkLadderFighter,
} from "@/lib/mkLadderProgress";
import { Crown, Lock, Skull, Swords } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

/** Mismo orden que el póster de ranking: #1 arriba · #10 abajo. */
const RANKING_DISPLAY_ORDER = [...MK_TOP_FIGHTERS].sort((a, b) => a.rank - b.rank);

function useLadderRevision(): number {
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const bump = () => setRev((r) => r + 1);
    window.addEventListener("mk-ladder-updated", bump);
    return () => window.removeEventListener("mk-ladder-updated", bump);
  }, []);
  return rev;
}

export function MkTowerLadder() {
  useLadderRevision();
  const defeated = getDefeatedRanks();
  const current = getCurrentMkOpponent();
  const complete = isMkCampaignComplete();

  return (
    <section className="avizor-mk-tower-section overflow-hidden">
      <div className="border-b border-red-900/35 bg-gradient-to-b from-red-950/40 to-transparent px-4 py-4 text-center sm:px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-orange-200/90">
          Torre del infierno · ranking MK
        </p>
        <p className="mt-2 text-xs leading-relaxed text-red-100/60">
          Subes desde el <span className="text-orange-300">#10</span> hasta el jefe{" "}
          <span className="text-amber-300">#1 Shao Kahn</span>. Cada victoria desbloquea el siguiente rival;
          si pierdes, vuelves al <span className="text-rose-300">#10</span>.
        </p>
        <p className="mt-2 font-mono text-[11px] text-orange-200/90">
          {complete
            ? "Has completado la torre · JEFE DERROTADO"
            : current
              ? `Combate activo: #${current.rank} ${current.name}`
              : "—"}
        </p>
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(280px,360px)_1fr] lg:items-start">
        <div className="relative border-b border-red-900/30 bg-black/50 px-2 py-3 sm:px-3 lg:sticky lg:top-4 lg:self-start lg:border-b-0 lg:border-r lg:border-red-900/30 lg:px-4 lg:py-6">
          <div className="relative mx-auto aspect-[3/5] w-full max-w-[340px] sm:max-w-[380px] lg:mx-0 lg:aspect-auto lg:h-[34.75rem] lg:max-w-none">
            <Image
              src="/league/tournaments/mortal-kombat-ranking.jpg"
              alt="Ranking Mortal Kombat top 10"
              fill
              className="object-contain object-top p-0"
              sizes="(max-width: 1024px) 90vw, 360px"
              quality={92}
              priority={false}
            />
          </div>
          <p className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-[9px] font-medium uppercase tracking-wider text-red-300/40 lg:bottom-3">
            Referencia visual · top 10
          </p>
        </div>

        <div className="flex flex-col justify-center gap-1 p-4 sm:p-5 lg:py-6">
          <ol className="flex flex-col gap-1.5">
            {RANKING_DISPLAY_ORDER.map((fighter) => (
              <TowerRow
                key={fighter.rank}
                fighter={fighter}
                state={mkLadderNodeState(fighter)}
              />
            ))}
          </ol>
          <p className="mt-4 text-center text-[10px] text-red-200/45">
            Derrotados: {defeated.length} / {RANKING_DISPLAY_ORDER.length}
          </p>
        </div>
      </div>
    </section>
  );
}

function TowerRow({
  fighter,
  state,
}: {
  fighter: MkLadderFighter;
  state: ReturnType<typeof mkLadderNodeState>;
}) {
  const isBoss = fighter.rank === 1;
  const rowClass =
    state === "current"
      ? "avizor-mk-row--current"
      : state === "boss"
        ? "avizor-mk-row--boss"
        : state === "defeated"
          ? "avizor-mk-row--defeated"
          : "avizor-mk-row--locked";

  return (
    <li
      className={`flex min-h-[2.75rem] items-center gap-3 rounded-md border px-2.5 py-2 transition sm:min-h-[3rem] sm:px-3 hover:scale-[1.01] ${rowClass}`}
    >
      <span
        className={[
          "flex h-7 w-7 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold sm:h-8 sm:w-8",
          state === "current"
            ? "bg-orange-600/30 text-orange-50"
            : state === "boss"
              ? "bg-amber-600/35 text-amber-50"
              : state === "defeated"
                ? "bg-zinc-900/80 text-zinc-500"
                : "bg-red-950/60 text-red-300/50",
        ].join(" ")}
      >
        {fighter.rank}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {state !== "locked" || isBoss ? (
            <LeagueTraderCell name={fighter.name} country="US" gender={fighter.gender} compact />
          ) : (
            <span className="text-sm font-semibold text-zinc-600">{fighter.name}</span>
          )}
          {isBoss ? <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden /> : null}
        </div>
        <p className="mt-0.5 truncate text-[10px] text-zinc-500">{fighter.epithet}</p>
      </div>
      <StatusChip state={state} />
    </li>
  );
}

function StatusChip({ state }: { state: ReturnType<typeof mkLadderNodeState> }) {
  if (state === "defeated") {
    return (
      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase text-zinc-500">
        <Skull className="h-3 w-3" aria-hidden />
        KO
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase text-orange-200">
        <Swords className="h-3 w-3" aria-hidden />
        Activo
      </span>
    );
  }
  if (state === "boss") {
    return (
      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase text-amber-200">
        <Crown className="h-3 w-3" aria-hidden />
        Jefe
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase text-zinc-600">
      <Lock className="h-3 w-3" aria-hidden />
    </span>
  );
}
