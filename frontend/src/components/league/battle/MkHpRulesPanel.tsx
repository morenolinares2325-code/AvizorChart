"use client";

import {
  MK_BURST_DAMAGE_TO_RIVAL,
  MK_DAMAGE_ON_HIT,
  MK_DAMAGE_ON_SELF_FAIL,
  MK_HEAL_ON_BIG_RUN,
  MK_RUN_MIN_BARS,
  MK_RUN_MIN_PNL_PCT,
  vitalityBarFillClass,
} from "@/lib/mkDuelCombat";
import { MK_STARTING_HP } from "@/lib/mortalKombatTradingBracket";
import { Heart, Skull } from "lucide-react";
import Image from "next/image";

const MK_ARCADE_HP_BAR = "/league/mk-duel-health-bar.jpg";

const BAR_W = 100;

export function MkHpRulesPanel({
  demoYouHp = MK_STARTING_HP,
  demoRivalHp = Math.round(MK_STARTING_HP * 0.62),
}: {
  demoYouHp?: number;
  demoRivalHp?: number;
}) {
  return (
    <section className="avizor-mk-panel overflow-hidden p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-orange-100">
        <Heart className="h-4 w-4 text-rose-400" aria-hidden />
        Modo vida · Fatality por trades
      </h3>
      <p className="mt-2 text-xs leading-relaxed text-red-100/70">
        Cada luchador entra con <span className="text-zinc-200">{MK_STARTING_HP} HP</span>. No gana el
        mejor PnL del bracket: gana quien deje al rival en{" "}
        <span className="text-rose-300">0 HP</span> antes de que cierre la ronda.
      </p>
      <ul className="mt-3 space-y-1.5 text-xs text-red-100/65">
        <li>
          <span className="text-emerald-300">Trade cerrado positivo</span> →{" "}
          <span className="text-zinc-200">−{MK_DAMAGE_ON_HIT} HP</span> al rival.
        </li>
        <li>
          <span className="text-rose-300">Trade fallado (negativo)</span> →{" "}
          <span className="text-zinc-200">−{MK_DAMAGE_ON_SELF_FAIL} HP</span> a ti mismo.
        </li>
        <li>
          <span className="text-amber-200">Racha ganadora ({MK_RUN_MIN_BARS}+ velas, ≥{MK_RUN_MIN_PNL_PCT}%)</span>{" "}
          → recuperas <span className="text-emerald-300">+{MK_HEAL_ON_BIG_RUN} HP</span> y el rival recibe{" "}
          <span className="text-rose-300">+{MK_BURST_DAMAGE_TO_RIVAL} HP</span> de daño extra (plus negativo).
        </li>
        <li className="flex items-center gap-1.5 text-red-200/55">
          <Skull className="h-3 w-3 shrink-0" aria-hidden />
          KO = victoria del duelo y pasas de fase en la torre.
        </li>
      </ul>
      <div className="mt-5 avizor-mk-arcade-hp--rules-demo">
        <MkArcadeVitalityHud
          youName="Tú (Liu Kang)"
          rivalName="Rival en cruce"
          youHp={demoYouHp}
          rivalHp={demoRivalHp}
        />
      </div>
      <p className="mt-3 text-center text-[10px] text-red-200/45">
        La misma barra del duelo: verde (tú) · emblema MK · rojo (rival). Ejemplo con rival a {demoRivalHp} HP.
      </p>
    </section>
  );
}

export function MkDuelVitalityBars({
  youName,
  rivalName,
  youHp,
  rivalHp,
  variant = "sidebar",
  className = "",
}: {
  youName: string;
  rivalName: string;
  youHp: number;
  rivalHp: number;
  variant?: "sidebar" | "hud";
  className?: string;
}) {
  if (variant === "hud") {
    return (
      <div
        className={`avizor-mk-arcade-hud pointer-events-none ${className}`}
        role="status"
        aria-label={`Duelo: ${youName} ${youHp} HP versus ${rivalName} ${rivalHp} HP`}
      >
        <MkArcadeVitalityHud
          youName={youName}
          rivalName={rivalName}
          youHp={youHp}
          rivalHp={rivalHp}
        />
      </div>
    );
  }

  return (
    <div className={`border-b border-orange-950/50 bg-[#1a0808]/90 px-3 py-2.5 ${className}`}>
      <p className="mb-2 text-center font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-orange-200/90">
        Vitalidad del duelo
      </p>
      <SidebarVitalityStack youName={youName} rivalName={rivalName} youHp={youHp} rivalHp={rivalHp} />
    </div>
  );
}

function MkArcadeVitalityHud({
  youName,
  rivalName,
  youHp,
  rivalHp,
}: {
  youName: string;
  rivalName: string;
  youHp: number;
  rivalHp: number;
}) {
  const youPct = Math.max(0, Math.min(100, (youHp / MK_STARTING_HP) * 100));
  const rivalPct = Math.max(0, Math.min(100, (rivalHp / MK_STARTING_HP) * 100));
  const youLow = youPct < 40;
  const rivalLow = rivalPct < 40;

  return (
    <div className="avizor-mk-arcade-hp">
      <div className="avizor-mk-arcade-hp__bar">
        <div className="avizor-mk-arcade-hp__segment avizor-mk-arcade-hp__segment--you">
          <div className="avizor-mk-arcade-hp__track">
            <div
              className={[
                "avizor-mk-arcade-hp__fill avizor-mk-arcade-hp__fill--you",
                youLow ? "avizor-mk-arcade-hp__fill--pulse" : "",
              ].join(" ")}
              style={{ width: `${youPct}%` }}
            />
          </div>
        </div>
        <div className="avizor-mk-arcade-hp__emblem" aria-hidden>
          <Image
            src={MK_ARCADE_HP_BAR}
            alt=""
            width={1200}
            height={120}
            className="avizor-mk-arcade-hp__emblem-slice"
            priority
          />
        </div>
        <div className="avizor-mk-arcade-hp__segment avizor-mk-arcade-hp__segment--rival">
          <div className="avizor-mk-arcade-hp__track">
            <div
              className={[
                "avizor-mk-arcade-hp__fill avizor-mk-arcade-hp__fill--rival",
                rivalLow ? "avizor-mk-arcade-hp__fill--pulse" : "",
              ].join(" ")}
              style={{ width: `${rivalPct}%` }}
            />
          </div>
        </div>
      </div>
      <div className="avizor-mk-arcade-hp__labels">
        <span className="avizor-mk-arcade-hp__label avizor-mk-arcade-hp__label--you">
          <span className="truncate">{youName}</span>
          <span className="font-mono tabular-nums">{youHp}</span>
        </span>
        <span className="avizor-mk-arcade-hp__label avizor-mk-arcade-hp__label--rival">
          <span className="font-mono tabular-nums">{rivalHp}</span>
          <span className="truncate">{rivalName}</span>
        </span>
      </div>
    </div>
  );
}

function SidebarVitalityStack(props: {
  youName: string;
  rivalName: string;
  youHp: number;
  rivalHp: number;
}) {
  return (
    <div className="space-y-2">
      <MiniHp name={props.youName} hp={props.youHp} align="left" />
      <div className="text-center font-mono text-[8px] text-red-500">VS</div>
      <MiniHp name={props.rivalName} hp={props.rivalHp} align="right" />
    </div>
  );
}

function MiniHp({ name, hp, align }: { name: string; hp: number; align: "left" | "right" }) {
  const pct = Math.max(0, Math.min(BAR_W, (hp / MK_STARTING_HP) * BAR_W));
  const fillClass = vitalityBarFillClass(pct);
  return (
    <div>
      <div className={`mb-0.5 flex items-center justify-between text-[10px] ${align === "right" ? "flex-row-reverse" : ""}`}>
        <span className="truncate font-semibold text-zinc-200">{name}</span>
        <span className="font-mono tabular-nums text-zinc-400">{hp}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-sm border border-red-950/40 bg-black/45">
        <div className={`h-full transition-all duration-500 ${fillClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export { computeFighterHp as hpFromTradeRecord } from "@/lib/mkDuelCombat";
