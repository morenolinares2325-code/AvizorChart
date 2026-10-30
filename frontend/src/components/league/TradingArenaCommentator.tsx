"use client";

import { Mic2 } from "lucide-react";
import type { NarratorLine } from "@/lib/tradingLeagueTypes";

interface TradingArenaCommentatorProps {
  lines: NarratorLine[];
}

export function TradingArenaCommentator({ lines }: TradingArenaCommentatorProps) {
  const recent = lines.slice(-4).reverse();

  return (
    <div className="pointer-events-none absolute right-3 top-3 z-[20] w-[min(22rem,42vw)]">
      <div className="pointer-events-auto rounded-lg border border-[#1F1F2E] bg-[#050508]/92 p-3 shadow-terminal backdrop-blur-md">
        <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-bull">
          <Mic2 className="h-3.5 w-3.5" aria-hidden />
          Comentarista · En directo
        </p>
        <ul className="mt-2 max-h-32 space-y-2 overflow-y-auto text-xs font-medium leading-relaxed text-zinc-300">
          {recent.length === 0 ? (
            <li className="font-normal text-zinc-500">El estadio espera la primera jugada…</li>
          ) : (
            recent.map((line) => (
              <li
                key={line.id}
                className={
                  line.tone === "hype"
                    ? "text-emerald-300"
                    : line.tone === "warning"
                      ? "text-amber-300"
                      : "text-zinc-300"
                }
              >
                {line.text}
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
