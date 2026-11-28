"use client";

import { LeagueTraderCell } from "@/components/league/LeagueTraderCell";
import { TradingArenaBracketFeed } from "@/components/league/battle/TradingArenaBracketFeed";
import { MORTAL_KOMBAT_TOURNAMENT_ID } from "@/lib/mortalKombatTradingBracket";
import { isBracketDuelTournament } from "@/lib/bracketTournaments";
import type { ArenaParticipant } from "@/lib/tradingLeagueTypes";
import { useState } from "react";

interface TradingArenaLeaderboardProps {
  rows: ArenaParticipant[];
  mounted: boolean;
  rosterCap?: number;
  tournamentId?: string;
  className?: string;
}

type PanelTab = "duel" | "bracket";

function fmtCash(value: number, mounted: boolean, trades: number, isYou?: boolean): string {
  if (!mounted) return "$0";
  const eps = isYou ? 0.25 : 1;
  if (trades < 1 && Math.abs(value) < eps) return "$0";
  if (Math.abs(value) < eps) return "$0";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 10_000) {
    return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs).toLocaleString("es-ES")}`;
  }
  const digits = isYou && abs < 50 ? 2 : 0;
  return `${sign}$${abs.toFixed(digits)}`;
}

export function TradingArenaLeaderboard({
  rows,
  mounted,
  rosterCap,
  tournamentId,
  className = "",
}: TradingArenaLeaderboardProps) {
  const isBattle = tournamentId ? isBracketDuelTournament(tournamentId) : false;
  const isMk = tournamentId === MORTAL_KOMBAT_TOURNAMENT_ID;
  const [tab, setTab] = useState<PanelTab>("duel");
  const activeRivals = rows.filter((r) => !r.isYou && r.trades > 0).length;
  const rival = rows.find((r) => !r.isYou);
  const you = rows.find((r) => r.isYou);

  return (
    <aside
      className={[
        "avizor-arena-leaderboard flex h-full w-full min-w-0 flex-col border-l shadow-[-12px_0_32px_rgba(0,0,0,0.35)]",
        isMk
          ? "border-orange-950/50 bg-gradient-to-b from-[#2a0c0c] via-[#1a0708] to-[#0f0304]"
          : "border-[#6e6ea8]/35 bg-gradient-to-b from-[#32324f] via-[#2a2a42] to-[#222238]",
        className,
      ].join(" ")}
    >
      <div
        className={`flex items-center justify-between border-b px-3 py-3 ${
          isMk
            ? "border-orange-950/60 bg-gradient-to-r from-[#3d1010]/90 to-[#1a0608]/95"
            : "border-[#6e6ea8]/30 bg-[#1c1c2c]/90"
        }`}
      >
        <p
          className={`font-mono text-[11px] font-semibold uppercase tracking-[0.16em] ${
            isMk ? "text-amber-200/95" : "text-[#d0d4f8]"
          }`}
        >
          {isMk ? "Mortal Kombat · 1 vs 1" : isBattle ? "Duelo 1 vs 1" : "Clasificación en vivo"}
        </p>
        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-zinc-300">
          {rows.length}
          {rosterCap != null ? ` / ${rosterCap}` : ""}
        </span>
      </div>

      {isBattle ? (
        <div className={`flex border-b ${isMk ? "border-orange-950/50" : "border-[#6e6ea8]/25"}`}>
          <TabChip active={tab === "duel"} onClick={() => setTab("duel")}>
            Tu cruce
          </TabChip>
          <TabChip active={tab === "bracket"} onClick={() => setTab("bracket")}>
            Resto del cuadro
          </TabChip>
        </div>
      ) : null}

      {isBattle ? (
        <RivalHintBattle
          mounted={mounted}
          rivalName={rival?.name}
          active={activeRivals > 0}
          mkMode={isMk}
        />
      ) : (
        <RivalHintMass active={activeRivals} mounted={mounted} />
      )}

      {isBattle && tab === "bracket" ? (
        <TradingArenaBracketFeed arenaDuelists={rows} tournamentId={tournamentId} />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#252538]/95 backdrop-blur-sm">
              <tr className="border-b border-[#6e6ea8]/25 text-[10px] uppercase tracking-wider text-zinc-400">
                <th className="w-8 px-2 py-2.5">#</th>
                <th className="py-2.5">{isBattle ? "Duelista" : "Trader"}</th>
                <th className="min-w-[4.5rem] px-1 py-2.5 text-center">W · L</th>
                <th className="px-2 py-2.5 text-right">$ PnL</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const displayCash =
                  row.isYou || row.trades >= 1
                    ? row.pnlCash
                    : Math.abs(row.pnlCash) < 1
                      ? 0
                      : row.pnlCash;
                const isUp = displayCash > 0;
                const isDown = displayCash < 0;
                const flat = !isUp && !isDown;
                const inArena =
                  row.isYou || row.trades > 0 || row.wins > 0 || row.losses > 0;
                return (
                  <tr
                    key={row.id}
                    className={[
                      "border-t border-white/[0.06] transition-colors",
                      index % 2 === 1 && !row.isYou ? "bg-black/[0.12]" : "bg-transparent",
                      row.isYou
                        ? "avizor-league-you-row bg-amber-500/[0.08] hover:bg-amber-500/[0.12]"
                        : inArena
                          ? "bg-emerald-500/[0.06] hover:bg-emerald-500/[0.1]"
                          : "hover:bg-white/[0.04]",
                    ].join(" ")}
                  >
                    <td className="px-2 py-2.5">
                      <span
                        className={[
                          "font-mono text-[12px] font-bold tabular-nums",
                          row.rank === 1
                            ? "text-amber-300"
                            : row.rank === 2
                              ? "text-zinc-200"
                              : "text-zinc-400",
                        ].join(" ")}
                      >
                        {row.rank}
                      </span>
                    </td>

                    <td className="max-w-[8.5rem] py-2.5 pr-1">
                      <LeagueTraderCell
                        name={row.name}
                        country={row.country}
                        gender={row.gender}
                        isYou={row.isYou}
                        compact
                        highContrast
                      />
                    </td>

                    <td className="px-1 py-2.5">
                      <WinLossBadges wins={row.wins} losses={row.losses} active={inArena} />
                    </td>

                    <td
                      className={[
                        "px-2 py-2.5 text-right font-mono text-[13px] font-bold tabular-nums",
                        isUp
                          ? "text-emerald-300"
                          : isDown
                            ? "text-rose-300"
                            : flat
                              ? "text-zinc-400"
                              : "text-zinc-400",
                      ].join(" ")}
                      suppressHydrationWarning
                    >
                      {fmtCash(displayCash, mounted, row.trades, row.isYou)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div
        className={`border-t px-3 py-2.5 ${
          isMk ? "border-orange-950/50 bg-[#140506]/95" : "border-[#6e6ea8]/30 bg-[#1c1c2c]/80"
        }`}
      >
        <p className="text-center font-mono text-[10px] leading-relaxed text-zinc-400">
          {isMk ? (
            <>
              Trades <span className="text-emerald-300">+</span> dañan al rival; trades{" "}
              <span className="text-rose-300">−</span> te quitan vida. KO = pasas de fase.
            </>
          ) : isBattle ? (
            <>
              Solo <span className="text-amber-200">tú y tu rival</span> operan aquí. El ganador pasa
              de fase; el resto del cuadro combate en paralelo.
            </>
          ) : (
            <>
              Pulsa <span className="text-bull">Play</span> o avanza velas: los rivales operan con cada
              cierre.
            </>
          )}
        </p>
      </div>
    </aside>
  );
}

function TabChip({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex-1 px-2 py-2 font-mono text-[10px] font-semibold uppercase tracking-wide transition",
        active
          ? "border-b-2 border-amber-400/80 bg-amber-500/[0.08] text-amber-100"
          : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-300",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function WinLossBadges({
  wins,
  losses,
  active,
}: {
  wins: number;
  losses: number;
  active: boolean;
}) {
  if (!active && wins === 0 && losses === 0) {
    return (
      <div className="flex justify-center gap-0.5">
        <span className="inline-flex min-w-[1.5rem] justify-center rounded-md border border-emerald-400/20 bg-emerald-500/[0.08] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-emerald-200/50">
          0
        </span>
        <span className="inline-flex min-w-[1.5rem] justify-center rounded-md border border-rose-400/25 bg-rose-500/[0.08] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-rose-200/50">
          0
        </span>
      </div>
    );
  }
  return (
    <div className="flex justify-center gap-0.5">
      <span
        className="inline-flex min-w-[1.5rem] justify-center rounded-md border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-emerald-200"
        title="Trades acertados"
      >
        {wins}
      </span>
      <span
        className="inline-flex min-w-[1.5rem] justify-center rounded-md border border-rose-400/40 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-rose-200"
        title="Trades fallados"
      >
        {losses}
      </span>
    </div>
  );
}

function RivalHintMass({ active, mounted }: { active: number; mounted: boolean }) {
  if (!mounted || active === 0) {
    return (
      <p className="border-b border-[#6e6ea8]/20 px-3 py-2 font-mono text-[10px] text-zinc-500">
        Nadie en mercado aún
      </p>
    );
  }
  return (
    <p className="border-b border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 font-mono text-[10px] text-emerald-200/90">
      <span className="font-bold text-emerald-300">{active}</span> rivales operando ahora
    </p>
  );
}

function RivalHintBattle({
  mounted,
  rivalName,
  active,
  mkMode,
}: {
  mounted: boolean;
  rivalName?: string;
  active: boolean;
  mkMode?: boolean;
}) {
  if (!mounted) return null;
  const border = mkMode ? "border-cyan-500/25 bg-cyan-500/[0.08]" : "border-amber-500/20 bg-amber-500/[0.06]";
  const accent = mkMode ? "text-cyan-200" : "text-amber-200";
  return (
    <p className={`border-b px-3 py-2 font-mono text-[10px] text-amber-100/90 ${border}`}>
      {active ? (
        <>
          <span className={`font-bold ${accent}`}>{rivalName ?? "Tu rival"}</span>{" "}
          {mkMode
            ? "en su arena · cada trade cerrado mueve la vida"
            : "operando en su arena · mejor PnL gana el cruce"}
        </>
      ) : (
        <>
          Esperando primer cierre con{" "}
          <span className={accent}>{rivalName ?? "rival"}</span>
        </>
      )}
    </p>
  );
}
