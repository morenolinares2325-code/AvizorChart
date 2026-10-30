"use client";

import { Bot } from "lucide-react";
import type { ArenaParticipant } from "@/lib/tradingLeagueTypes";

interface TradingArenaLeaderboardProps {
  rows: ArenaParticipant[];
  mounted: boolean;
}

function fmtPct(value: number, mounted: boolean): string {
  const sign = value >= 0 ? "+" : "";
  const body = mounted ? value.toFixed(1) : value.toFixed(1);
  return `${sign}${body}%`;
}

export function TradingArenaLeaderboard({ rows, mounted }: TradingArenaLeaderboardProps) {
  return (
    <aside className="flex w-[280px] shrink-0 flex-col border-l border-[#1F1F2E] bg-[#0A0A0F]">
      <div className="border-b border-[#1F1F2E] px-3 py-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Leaderboard en vivo</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-[#0A0A0F]">
            <tr className="text-[9px] uppercase tracking-wider text-zinc-600">
              <th className="px-3 py-2">#</th>
              <th className="py-2">Operador</th>
              <th className="px-3 py-2 text-right">PnL</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className={`border-t border-[#1F1F2E]/80 transition-colors ${row.isYou ? "bg-[#00FF66]/8" : ""}`}
              >
                <td className="px-3 py-2 font-mono text-zinc-500">{row.rank}</td>
                <td className="py-2 pr-1">
                  <span className="flex items-center gap-1.5 font-medium text-zinc-200">
                    {row.isBot ? <Bot className="h-3 w-3 text-sky-400" /> : null}
                    <span className="truncate max-w-[7rem]">{row.name}</span>
                  </span>
                  <span className="font-mono text-[9px] text-zinc-600">{row.trades} ops</span>
                </td>
                <td
                  className={`px-3 py-2 text-right font-mono font-semibold ${row.pnlPct >= 0 ? "text-bull" : "text-bear"}`}
                  suppressHydrationWarning
                >
                  {fmtPct(row.pnlPct, mounted)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </aside>
  );
}
