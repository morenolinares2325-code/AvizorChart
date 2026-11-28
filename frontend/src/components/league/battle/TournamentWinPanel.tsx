"use client";

import { useEffect } from "react";
import Image from "next/image";
import { useConfetti } from "@/hooks/useConfetti";
import { Trophy, ArrowUpRight, ArrowDownRight, X } from "lucide-react";
import type { TradeChartMarker } from "@/components/chart/lw/trade";

interface TradeSummary {
  idx: number;
  side: "buy" | "sell";
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  win: boolean;
}

export interface TournamentWinPanelProps {
  tournamentName: string;
  rivalName: string;
  finalPnlPct: number;
  finalPnlCash: number;
  markers: TradeChartMarker[];
  onClose: () => void;
  style?: "battle" | "mk";
}

function buildTradeSummaries(markers: TradeChartMarker[]): TradeSummary[] {
  const trades: TradeSummary[] = [];
  let pendingEntry: TradeChartMarker | null = null;
  for (const m of markers) {
    if (m.kind === "entry") {
      pendingEntry = m;
    } else if (m.kind === "exit" && pendingEntry) {
      const ep = pendingEntry.price;
      const xp = m.price;
      const dir = pendingEntry.side === "buy" ? 1 : -1;
      const rawPnl = (xp - ep) * dir;
      trades.push({ idx: trades.length + 1, side: pendingEntry.side, entryPrice: ep, exitPrice: xp, pnl: rawPnl, win: m.win ?? rawPnl >= 0 });
      pendingEntry = null;
    }
  }
  return trades;
}

function StatCell({ label, value, color = "text-zinc-100" }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col items-center py-3">
      <span className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</span>
      <span className={`mt-0.5 text-xl font-black tabular-nums ${color}`}>{value}</span>
    </div>
  );
}

export function TournamentWinPanel({ tournamentName, rivalName, finalPnlPct, finalPnlCash, markers, onClose, style = "battle" }: TournamentWinPanelProps) {
  const { fire } = useConfetti();
  const isMk = style === "mk";

  useEffect(() => {
    const cs = isMk ? "mk" : "gold";
    const t1 = setTimeout(() => fire(cs), 200);
    const t2 = setTimeout(() => fire(cs), 1000);
    const t3 = setTimeout(() => fire("victory"), 1800);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [fire, isMk]);

  const trades = buildTradeSummaries(markers);
  const wins = trades.filter((t) => t.win).length;
  const losses = trades.length - wins;

  return (
    <div className="pointer-events-auto fixed inset-0 z-[200] flex items-center justify-center bg-black/85 backdrop-blur-md p-4" role="dialog" aria-modal aria-label="Panel de Victoria">
      <style>{`
        @keyframes winPop {
          from { opacity: 0; transform: scale(0.6) rotate(-4deg); }
          to   { opacity: 1; transform: scale(1) rotate(0deg); }
        }
      `}</style>

      <div className={`relative mx-auto w-full max-w-xl rounded-2xl border overflow-hidden ${isMk ? "border-rose-500/40 bg-zinc-950 shadow-[0_0_60px_rgba(239,68,68,0.35)]" : "border-amber-500/40 bg-zinc-950 shadow-[0_0_60px_rgba(245,158,11,0.35)]"}`}>
        <button type="button" onClick={onClose} className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-zinc-400 transition hover:text-zinc-100 hover:bg-zinc-800" aria-label="Cerrar">
          <X className="h-4 w-4" />
        </button>

        {/* Header con imágenes */}
        <div className={`flex flex-col items-center px-6 pb-4 pt-6 text-center ${isMk ? "bg-gradient-to-b from-rose-950/60 to-transparent" : "bg-gradient-to-b from-amber-950/60 to-transparent"}`}>
          <div className="relative w-[min(85vw,380px)] animate-[winPop_0.45s_cubic-bezier(0.34,1.56,0.64,1)]">
            <Image src="/league/battle-fx/you-win.png" alt="YOU WIN" width={1392} height={784} className="w-full object-contain" style={{ filter: "drop-shadow(0 0 18px rgba(255,200,50,0.7)) drop-shadow(0 0 6px rgba(255,100,0,0.5)) brightness(1.35)" }} priority />
          </div>
          <div className="relative w-[min(85vw,360px)] -mt-3 animate-[winPop_0.5s_0.15s_cubic-bezier(0.34,1.56,0.64,1)_both]">
            <Image src="/league/battle-fx/congratulations.png" alt="CONGRATULATIONS TRADERS" width={1392} height={784} className="w-full object-contain" style={{ filter: "drop-shadow(0 0 18px rgba(255,200,50,0.7)) drop-shadow(0 0 6px rgba(255,100,0,0.5)) brightness(1.35)" }} priority />
          </div>

          <p className={`mt-1 font-mono text-xs font-semibold uppercase tracking-[0.25em] ${isMk ? "text-rose-300/80" : "text-amber-300/80"}`}>{tournamentName}</p>
          <p className="mt-1 text-sm text-zinc-400">Superaste a <span className={`font-semibold ${isMk ? "text-rose-200" : "text-amber-200"}`}>{rivalName}</span></p>

          <div className="mt-3">
            <span className={`text-4xl font-black tabular-nums ${finalPnlPct >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
              {finalPnlPct >= 0 ? "+" : ""}{finalPnlPct.toFixed(2)}%
            </span>
          </div>
          <p className="font-mono text-sm text-zinc-400">{finalPnlCash >= 0 ? "+" : ""}{finalPnlCash.toFixed(2)} USD · PnL final</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 divide-x divide-zinc-800 border-y border-zinc-800 bg-zinc-900/50">
          <StatCell label="Trades" value={String(trades.length)} />
          <StatCell label="Victorias" value={String(wins)} color="text-emerald-300" />
          <StatCell label="Pérdidas" value={String(losses)} color="text-rose-300" />
        </div>

        {/* Tabla trades */}
        <div className="max-h-[220px] overflow-y-auto px-4 py-4">
          {trades.length === 0 ? (
            <p className="text-center text-sm text-zinc-500">No se registraron trades en esta sesión.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-500">
                  <th className="pb-2 text-left">#</th>
                  <th className="pb-2 text-left">Dir.</th>
                  <th className="pb-2 text-right">Entrada</th>
                  <th className="pb-2 text-right">Salida</th>
                  <th className="pb-2 text-right">PnL pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {trades.map((t) => (
                  <tr key={t.idx}>
                    <td className="py-2 font-mono text-zinc-500">{t.idx}</td>
                    <td className="py-2">
                      <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold ${t.side === "buy" ? "bg-emerald-900/40 text-emerald-300" : "bg-rose-900/40 text-rose-300"}`}>
                        {t.side === "buy" ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                        {t.side === "buy" ? "Largo" : "Corto"}
                      </span>
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-zinc-300">{t.entryPrice.toFixed(2)}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-zinc-300">{t.exitPrice.toFixed(2)}</td>
                    <td className={`py-2 text-right font-mono font-semibold tabular-nums ${t.win ? "text-emerald-300" : "text-rose-300"}`}>
                      {t.pnl >= 0 ? "+" : ""}{t.pnl.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-zinc-800 px-4 pb-5 pt-4 text-center">
          <button type="button" onClick={onClose} className={`inline-flex min-w-[220px] items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold uppercase tracking-wide transition ${isMk ? "bg-rose-700 text-white hover:bg-rose-600" : "bg-amber-500 text-zinc-950 hover:bg-amber-400"}`}>
            <Trophy className="h-4 w-4" aria-hidden />
            Continuar al bracket
          </button>
        </div>
      </div>
    </div>
  );
}
