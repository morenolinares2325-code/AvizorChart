"use client";

import { BTN_LEAGUE_START, TEXT_GOLD_METAL, TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import { TradingBattleBracketSchematic } from "@/components/league/battle/TradingBattleBracketSchematic";
import Image from "next/image";
import { useState } from "react";
import { type BattleMatch } from "@/lib/tradingBattleBracket";
import { useTradingBattleBracketState } from "@/lib/useTradingBattleBracketState";
import { TradingBattleClassificacion } from "@/components/league/battle/TradingBattleClassificacion";
import { TradingBattleMatchModal } from "@/components/league/battle/TradingBattleMatchModal";
import { BracketProgressRail } from "@/components/league/battle/BracketProgressRail";
import { ArrowLeft, Swords } from "lucide-react";

type BattleViewTab = "bracket" | "standings";

export function TradingBattleTournament({
  onBack,
  onStartCombat,
}: {
  onBack?: () => void;
  onStartCombat?: () => void;
}) {
  const state = useTradingBattleBracketState();
  const { meta } = state;
  const [tab, setTab] = useState<BattleViewTab>("bracket");
  const [selected, setSelected] = useState<BattleMatch | null>(null);

  return (
    <div className="space-y-6">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className={`avizor-league-stat inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-zinc-300 ${TEXT_GOLD_HOVER}`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Volver a torneos
        </button>
      ) : null}

      <header className="avizor-battle-hero avizor-card-gold-metal">
        <div className="relative min-h-[260px] w-full sm:min-h-[300px]">
          <Image
            src={meta.coverImage}
            alt="Trading Battle Arena — copa del campeonato"
            fill
            className="object-cover object-[50%_42%] saturate-[1.12] contrast-[1.06]"
            sizes="(max-width: 1024px) 100vw, 1200px"
            priority
          />
          <div className="avizor-battle-hero__shade-edge pointer-events-none absolute inset-0" aria-hidden />
          <div className="avizor-battle-hero__shade-left pointer-events-none absolute inset-0" aria-hidden />
          <div className="avizor-battle-hero__shade-bottom pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative z-[3] flex min-h-[260px] flex-col justify-end p-5 sm:min-h-[300px] sm:p-7">
            <div className="max-w-lg">
              <p className={`text-[11px] font-semibold uppercase tracking-[0.22em] ${TEXT_GOLD_METAL}`}>
                Trading Battle Tournament
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-zinc-50 drop-shadow-md sm:text-3xl">
                {meta.title}
              </h2>
              <p className="mt-1 text-sm text-zinc-300/90 drop-shadow">
                {meta.edition} · duelos aislados · gana uno y avanza
              </p>
              <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#00ff87]/40 bg-[#00ff87]/12 px-3 py-1 text-xs font-semibold text-[#9dffd0] shadow-[0_0_16px_rgba(0,255,135,0.15)]">
                <Swords className="h-3.5 w-3.5" aria-hidden />
                {meta.statusLabel}
              </p>
            </div>
          </div>
        </div>
      </header>

      <section className="avizor-league-lobby-panel px-4 py-3">
        <BracketProgressRail state={state} />
      </section>

      {onStartCombat ? (
        <button
          type="button"
          onClick={onStartCombat}
          className={`${BTN_LEAGUE_START} inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm sm:w-auto sm:min-w-[240px]`}
        >
          <Swords className="h-4 w-4" aria-hidden />
          Entrar a tu duelo
        </button>
      ) : null}

      <div className="flex flex-wrap items-end gap-3 border-b border-amber-900/25 pb-0">
        <button
          type="button"
          onClick={() => setTab("bracket")}
          data-active={tab === "bracket" ? "true" : "false"}
          className="avizor-league-lobby-tab"
        >
          Bracket
        </button>
        <button
          type="button"
          onClick={() => setTab("standings")}
          data-active={tab === "standings" ? "true" : "false"}
          className="avizor-league-lobby-tab"
        >
          Standings
        </button>
      </div>

      {tab === "bracket" ? (
        <TradingBattleBracketSchematic onSelect={setSelected} state={state} />
      ) : (
        <TradingBattleClassificacion onSelect={setSelected} state={state} />
      )}

      <section className="avizor-league-lobby-panel border-amber-500/15 p-5 text-xs leading-relaxed text-zinc-400">
        <p className="font-semibold text-amber-100/90">Reglas del bracket</p>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>32 plazas · 16 cruces por llave convergiendo a la copa central.</li>
          <li>Cada duelo es una arena paper aparte: solo dos traders, un ganador.</li>
          <li>Duelo de 5:00 en el gráfico: gana quien tenga mejor PnL % al pitido final.</li>
        </ul>
      </section>

      {selected ? <TradingBattleMatchModal match={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}
