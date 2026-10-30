"use client";

import { ChevronDown, Pause, Play, SkipForward, TrendingDown, TrendingUp } from "lucide-react";
import type { ArenaRiskCaps } from "@/lib/tradingLeagueTypes";
import type { ReplaySpeed } from "@/lib/replayEngine";
import { REPLAY_SPEEDS } from "@/lib/replayEngine";

interface TradingArenaBottomBarProps {
  barOpen: boolean;
  onToggleBar: () => void;
  playing: boolean;
  onPlayToggle: () => void;
  onStep: () => void;
  speed: ReplaySpeed;
  onSpeed: (speed: ReplaySpeed) => void;
  cursor: number;
  total: number;
  canTrade: boolean;
  hasPosition: boolean;
  onBuy: () => void;
  onSell: () => void;
  onClose: () => void;
  qty: number;
  onQty: (qty: number) => void;
  riskCaps: ArenaRiskCaps;
  riskBlocked?: string | null;
}

export function TradingArenaBottomBar({
  barOpen,
  onToggleBar,
  playing,
  onPlayToggle,
  onStep,
  speed,
  onSpeed,
  cursor,
  total,
  canTrade,
  hasPosition,
  onBuy,
  onSell,
  onClose,
  qty,
  onQty,
  riskCaps,
  riskBlocked,
}: TradingArenaBottomBarProps) {
  return (
    <div className="shrink-0 border-t border-[#1F1F2E] bg-[#0A0A0F]">
      <button
        type="button"
        onClick={onToggleBar}
        className="flex h-7 w-full items-center justify-center gap-1 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500 hover:text-zinc-300"
      >
        Replay & ejecución
        <ChevronDown className={`h-3 w-3 transition ${barOpen ? "rotate-180" : ""}`} />
      </button>
      {barOpen ? (
        <div className="space-y-2 px-3 pb-3">
          <div className="flex h-12 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPlayToggle}
              disabled={total < 1}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#1F1F2E] text-[#00FF66] disabled:opacity-40"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onStep}
              disabled={playing || total < 1}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#1F1F2E] text-zinc-300 disabled:opacity-40"
            >
              <SkipForward className="h-4 w-4" />
            </button>
            <div className="flex rounded-md border border-[#1F1F2E] p-0.5">
              {REPLAY_SPEEDS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => onSpeed(item)}
                  className={`h-8 px-2 font-mono text-[11px] ${
                    speed === item ? "rounded bg-[#00FF66]/15 text-[#00FF66]" : "text-zinc-500"
                  }`}
                >
                  {item}x
                </button>
              ))}
            </div>
            <p className="font-mono text-[11px] text-zinc-500">
              Vela {cursor}/{total}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3 border-t border-[#1F1F2E]/80 pt-2">
            <label className="font-mono text-[10px] text-zinc-500">
              Size
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => onQty(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 block h-8 w-20 rounded border border-[#1F1F2E] bg-[#050508] px-2 text-[12px] text-white"
              />
            </label>
            <p className="text-[10px] text-zinc-500">
              Tope: <span className="text-zinc-300">{riskCaps.label}</span>
            </p>
            {riskBlocked ? <p className="text-[10px] text-amber-400">{riskBlocked}</p> : null}
            <div className="ml-auto flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!canTrade || hasPosition}
                onClick={onBuy}
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#26A69A] px-4 font-mono text-[12px] font-bold text-black disabled:opacity-40"
              >
                <TrendingUp className="h-4 w-4" />
                BUY
              </button>
              <button
                type="button"
                disabled={!canTrade || hasPosition}
                onClick={onSell}
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#EF5350] px-4 font-mono text-[12px] font-bold text-white disabled:opacity-40"
              >
                <TrendingDown className="h-4 w-4" />
                SELL
              </button>
              <button
                type="button"
                disabled={!hasPosition}
                onClick={onClose}
                className="rounded-md border border-zinc-700 px-3 py-2 font-mono text-[11px] uppercase text-zinc-300 disabled:opacity-40"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
