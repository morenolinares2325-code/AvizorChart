"use client";

import { useEffect, useMemo } from "react";
import Image from "next/image";
import { useConfetti } from "@/hooks/useConfetti";
import { ArrowDownRight, ArrowUpRight, Medal, Trophy } from "lucide-react";
import type { TradeChartMarker } from "@/components/chart/lw/trade";
import type { ArenaParticipant } from "@/lib/tradingLeagueTypes";
import type { ActiveTournament } from "@/lib/tradingLeagueData";

interface TradeSummaryRow {
  idx: number;
  side: "buy" | "sell";
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  win: boolean;
}

function buildTrades(markers: TradeChartMarker[]): TradeSummaryRow[] {
  const rows: TradeSummaryRow[] = [];
  let pending: TradeChartMarker | null = null;
  for (const m of markers) {
    if (m.kind === "entry") {
      pending = m;
    } else if (m.kind === "exit" && pending) {
      const dir = pending.side === "buy" ? 1 : -1;
      const pnl = (m.price - pending.price) * dir;
      rows.push({ idx: rows.length + 1, side: pending.side, entryPrice: pending.price, exitPrice: m.price, pnl, win: m.win ?? pnl >= 0 });
      pending = null;
    }
  }
  return rows;
}

function medalColor(rank: number) {
  if (rank === 1) return "text-yellow-400";
  if (rank === 2) return "text-zinc-300";
  if (rank === 3) return "text-orange-400";
  return "text-zinc-500";
}

export function ArenaSummaryOverlay({
  tournament,
  ticker,
  interval,
  startBalance,
  finalEquity,
  markers,
  ranked,
  onExit,
}: {
  tournament: ActiveTournament;
  ticker: string;
  interval: string;
  startBalance: number;
  finalEquity: number;
  markers: TradeChartMarker[];
  ranked: ArenaParticipant[];
  onExit: () => void;
}) {
  const { fire } = useConfetti();

  const pnlCash = finalEquity - startBalance;
  const pnlPct = startBalance > 0 ? (pnlCash / startBalance) * 100 : 0;
  const isWin = pnlCash > 0;

  const userRank = useMemo(() => {
    const idx = ranked.findIndex((p) => p.isYou);
    return idx >= 0 ? idx + 1 : ranked.length;
  }, [ranked]);

  const trades = useMemo(() => buildTrades(markers), [markers]);
  const wins = trades.filter((t) => t.win).length;
  const losses = trades.length - wins;

  /* Confetti only when profitable */
  useEffect(() => {
    if (!isWin) return;
    const t1 = setTimeout(() => fire("gold"), 150);
    const t2 = setTimeout(() => fire("victory"), 900);
    const t3 = setTimeout(() => fire("gold"), 2000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [isWin, fire]);

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-[150] flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal
      aria-label="Resumen de partida"
    >
      <style>{`
        @keyframes summaryIn {
          from { opacity: 0; transform: translateY(28px) scale(0.95); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes congIn {
          from { opacity: 0; transform: scale(0.5) rotate(-6deg); }
          to   { opacity: 1; transform: scale(1) rotate(0deg); }
        }
      `}</style>

      <div
        className="relative mx-auto w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-[0_0_80px_rgba(0,0,0,0.9)]"
        style={{ animation: "summaryIn 0.42s cubic-bezier(0.34,1.4,0.64,1) forwards" }}
      >
        {/* Top glow */}
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background: isWin
              ? "linear-gradient(90deg, transparent, #fbbf24, #a855f7, #fbbf24, transparent)"
              : "linear-gradient(90deg, transparent, #6366f1, transparent)",
          }}
        />

        {/* Header */}
        <div
          className="flex flex-col items-center px-6 pb-5 pt-7 text-center"
          style={{
            background: isWin
              ? "linear-gradient(to bottom, rgba(120,80,0,0.35), transparent)"
              : "linear-gradient(to bottom, rgba(60,60,100,0.35), transparent)",
          }}
        >
          {isWin ? (
            <>
              <div
                className="relative w-[min(85vw,340px)]"
                style={{ animation: "congIn 0.5s 0.1s cubic-bezier(0.34,1.56,0.64,1) both" }}
              >
                <Image
                  src="/league/battle-fx/congratulations.png"
                  alt="CONGRATULATIONS TRADER"
                  width={1392}
                  height={784}
                  className="w-full object-contain"
                  style={{ filter: "drop-shadow(0 0 18px rgba(255,200,50,0.75)) brightness(1.3)" }}
                  priority
                />
              </div>
              <p className="mt-1 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-yellow-400/80">
                ¡Sesión rentable!
              </p>
            </>
          ) : (
            <>
              <div className="mb-2 flex h-14 w-14 items-center justify-center rounded-full border border-indigo-500/40 bg-indigo-900/30">
                <Medal className="h-7 w-7 text-indigo-300" aria-hidden />
              </div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-indigo-300/80">
                Fin de partida
              </p>
            </>
          )}

          <p className="mt-1 text-xs text-zinc-500">
            {tournament.title} · {ticker} {interval}
          </p>

          {/* PnL hero */}
          <div className="mt-3">
            <span className={`text-5xl font-black tabular-nums ${isWin ? "text-emerald-300" : "text-rose-300"}`}>
              {pnlPct >= 0 ? "+" : ""}{pnlPct.toFixed(2)}%
            </span>
          </div>
          <p className="mt-0.5 font-mono text-sm text-zinc-400">
            {pnlCash >= 0 ? "+" : ""}{pnlCash.toFixed(2)} USD · Balance final:{" "}
            <span className="text-zinc-200">{finalEquity.toFixed(2)}</span>
          </p>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-4 divide-x divide-zinc-800 border-y border-zinc-800 bg-zinc-900/50">
          <div className="flex flex-col items-center py-3">
            <span className="text-[9px] uppercase tracking-wider text-zinc-500">Posición</span>
            <span className={`mt-0.5 text-xl font-black tabular-nums ${medalColor(userRank)}`}>
              #{userRank}
            </span>
            <span className="text-[9px] text-zinc-600">de {ranked.length}</span>
          </div>
          <div className="flex flex-col items-center py-3">
            <span className="text-[9px] uppercase tracking-wider text-zinc-500">Trades</span>
            <span className="mt-0.5 text-xl font-black tabular-nums text-zinc-100">{trades.length}</span>
          </div>
          <div className="flex flex-col items-center py-3">
            <span className="text-[9px] uppercase tracking-wider text-zinc-500">Ganadas</span>
            <span className="mt-0.5 text-xl font-black tabular-nums text-emerald-300">{wins}</span>
          </div>
          <div className="flex flex-col items-center py-3">
            <span className="text-[9px] uppercase tracking-wider text-zinc-500">Perdidas</span>
            <span className="mt-0.5 text-xl font-black tabular-nums text-rose-300">{losses}</span>
          </div>
        </div>

        {/* Top 5 leaderboard mini */}
        <div className="border-b border-zinc-800 px-4 py-3">
          <p className="mb-2 font-mono text-[9px] font-semibold uppercase tracking-widest text-zinc-500">
            Clasificación del torneo
          </p>
          <div className="space-y-1">
            {ranked.slice(0, 5).map((p) => (
              <div
                key={p.id}
                className={[
                  "flex items-center gap-2 rounded-md px-2 py-1 text-xs",
                  p.isYou ? (isWin ? "bg-yellow-500/10 ring-1 ring-yellow-500/30" : "bg-indigo-500/10 ring-1 ring-indigo-500/30") : "",
                ].join(" ")}
              >
                <span className={`w-5 text-center font-mono font-bold ${medalColor(p.rank)}`}>
                  {p.rank}
                </span>
                <span className={`flex-1 truncate ${p.isYou ? "font-semibold text-zinc-100" : "text-zinc-400"}`}>
                  {p.name}{p.isYou ? " (tú)" : ""}
                </span>
                <span className={`font-mono font-semibold tabular-nums ${p.pnlPct >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                  {p.pnlPct >= 0 ? "+" : ""}{p.pnlPct.toFixed(2)}%
                </span>
              </div>
            ))}
            {/* Show user rank if outside top 5 */}
            {userRank > 5 && (() => {
              const you = ranked.find((p) => p.isYou);
              return you ? (
                <>
                  <div className="flex items-center gap-2 px-2 py-0.5">
                    <span className="w-5 text-center font-mono text-zinc-700">…</span>
                  </div>
                  <div className={[
                    "flex items-center gap-2 rounded-md px-2 py-1 text-xs",
                    isWin ? "bg-yellow-500/10 ring-1 ring-yellow-500/30" : "bg-indigo-500/10 ring-1 ring-indigo-500/30"
                  ].join(" ")}>
                    <span className={`w-5 text-center font-mono font-bold ${medalColor(you.rank)}`}>{you.rank}</span>
                    <span className="flex-1 truncate font-semibold text-zinc-100">{you.name} (tú)</span>
                    <span className={`font-mono font-semibold tabular-nums ${you.pnlPct >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                      {you.pnlPct >= 0 ? "+" : ""}{you.pnlPct.toFixed(2)}%
                    </span>
                  </div>
                </>
              ) : null;
            })()}
          </div>
        </div>

        {/* Trade list */}
        <div className="max-h-[160px] overflow-y-auto px-4 py-3">
          {trades.length === 0 ? (
            <p className="text-center text-xs text-zinc-600">No se abrieron operaciones en esta sesión.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-[9px] uppercase tracking-wider text-zinc-600">
                  <th className="pb-1.5 text-left">#</th>
                  <th className="pb-1.5 text-left">Dir.</th>
                  <th className="pb-1.5 text-right">Entrada</th>
                  <th className="pb-1.5 text-right">Salida</th>
                  <th className="pb-1.5 text-right">PnL pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {trades.map((t) => (
                  <tr key={t.idx}>
                    <td className="py-1.5 font-mono text-zinc-600">{t.idx}</td>
                    <td className="py-1.5">
                      <span className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-semibold ${t.side === "buy" ? "bg-emerald-900/40 text-emerald-300" : "bg-rose-900/40 text-rose-300"}`}>
                        {t.side === "buy" ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
                        {t.side === "buy" ? "L" : "S"}
                      </span>
                    </td>
                    <td className="py-1.5 text-right font-mono tabular-nums text-zinc-400">{t.entryPrice.toFixed(2)}</td>
                    <td className="py-1.5 text-right font-mono tabular-nums text-zinc-400">{t.exitPrice.toFixed(2)}</td>
                    <td className={`py-1.5 text-right font-mono font-semibold tabular-nums ${t.win ? "text-emerald-300" : "text-rose-300"}`}>
                      {t.pnl >= 0 ? "+" : ""}{t.pnl.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer CTA */}
        <div className="border-t border-zinc-800 px-5 pb-6 pt-4 text-center">
          <button
            type="button"
            onClick={onExit}
            className={[
              "inline-flex min-w-[220px] items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold uppercase tracking-wide transition",
              isWin
                ? "bg-gradient-to-r from-yellow-400 to-amber-500 text-zinc-950 shadow-[0_0_20px_rgba(251,191,36,0.4)] hover:brightness-110"
                : "bg-indigo-700 text-white hover:bg-indigo-600",
            ].join(" ")}
          >
            <Trophy className="h-4 w-4" aria-hidden />
            {isWin ? "¡Ir al lobby!" : "Volver al lobby"}
          </button>
        </div>

        {/* Bottom glow */}
        <div
          className="absolute inset-x-0 bottom-0 h-px"
          style={{
            background: isWin
              ? "linear-gradient(90deg, transparent, #fbbf24, transparent)"
              : "linear-gradient(90deg, transparent, #6366f1, transparent)",
          }}
        />
      </div>
    </div>
  );
}
