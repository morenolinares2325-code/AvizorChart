"use client";

import { LevelToggle } from "@/components/league/LevelToggle";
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
  maxQty: number;
  onQty: (qty: number) => void;
  sl: string;
  tp: string;
  onSl: (value: string) => void;
  onTp: (value: string) => void;
  slPlaceholder?: string;
  tpPlaceholder?: string;
  onPresetLevels?: () => void;
  slEnabled: boolean;
  tpEnabled: boolean;
  onToggleSl: () => void;
  onToggleTp: () => void;
  riskCaps: ArenaRiskCaps;
  riskBlocked?: string | null;
  mkArena?: boolean;
  candlesLeft?: number | null;
  arenaLen?: number;
  arenaFinished?: boolean;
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
  maxQty,
  onQty,
  sl,
  tp,
  onSl,
  onTp,
  slPlaceholder,
  tpPlaceholder,
  onPresetLevels,
  slEnabled,
  tpEnabled,
  onToggleSl,
  onToggleTp,
  riskCaps,
  riskBlocked,
  mkArena,
  candlesLeft,
  arenaLen,
  arenaFinished,
}: TradingArenaBottomBarProps) {
  return (
    <div
      className={[
        "avizor-arena-bottom-bar shrink-0 border-t shadow-[0_-8px_28px_rgba(0,0,0,0.45)]",
        mkArena
          ? "border-orange-950/70 bg-gradient-to-t from-[#0a0304] via-[#1a0708] to-[#2d0c0c]"
          : "border-[#ddd8c4]/40 bg-gradient-to-t from-[var(--background)] via-[#252538] to-[var(--panel)]",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={onToggleBar}
        className="flex h-8 w-full items-center justify-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2a2418]/85 hover:text-[#2a2418]"
      >
        Replay & ejecución
        <ChevronDown className={`h-3.5 w-3.5 transition ${barOpen ? "rotate-180" : ""}`} />
      </button>
      {barOpen ? (
        <div className="space-y-3 px-3 pb-3">
          <div className="flex h-12 flex-wrap items-center gap-2 rounded-lg border border-white/[0.07] bg-black/25 px-2 py-1.5">
            <button
              type="button"
              onClick={onPlayToggle}
              disabled={total < 1}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#ddd8c4]/40 bg-[var(--panel)] text-[#2a2418] shadow-sm disabled:opacity-40"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onStep}
              disabled={playing || total < 1}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#ddd8c4]/40 bg-[var(--panel)] text-zinc-100 disabled:opacity-40"
            >
              <SkipForward className="h-4 w-4" />
            </button>
            <div className="flex rounded-md border border-[#ddd8c4]/35 bg-[#1c1c2c]/80 p-0.5">
              {REPLAY_SPEEDS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => onSpeed(item)}
                  className={`h-8 min-w-[2rem] px-2 font-mono text-[11px] font-semibold ${
                    speed === item
                      ? "rounded bg-[#b8860b] text-white"
                      : "text-zinc-50/70 hover:text-zinc-50"
                  }`}
                >
                  {item}x
                </button>
              ))}
            </div>
            {candlesLeft !== undefined && candlesLeft !== null && arenaLen ? (
              <div className="ml-1 flex flex-col gap-0.5">
                <p className={[
                  "font-mono text-[12px] font-bold tabular-nums",
                  arenaFinished ? "text-amber-300" : candlesLeft <= 50 ? "text-rose-400" : candlesLeft <= 150 ? "text-orange-300" : "text-zinc-50"
                ].join(" ")}>
                  {arenaFinished ? "⏹ FIN" : `⏳ ${candlesLeft} velas`}
                </p>
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={[
                      "h-full rounded-full transition-all",
                      arenaFinished ? "bg-amber-400" : candlesLeft <= 50 ? "bg-rose-500" : candlesLeft <= 150 ? "bg-orange-400" : "bg-[#b8860b]/60"
                    ].join(" ")}
                    style={{ width: `${Math.max(0, Math.min(100, (candlesLeft / arenaLen) * 100))}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="ml-1 font-mono text-[12px] font-medium tabular-nums text-zinc-50/70">
                Vela{" "}
                <span className="text-zinc-50">
                  {cursor}/{total}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3 rounded-lg border border-white/[0.07] bg-black/20 px-2 pb-2 pt-3">
            <label className="font-mono text-[10px] font-semibold uppercase tracking-wide text-zinc-300">
              Size
              <input
                type="number"
                min={1}
                max={maxQty}
                step={1}
                value={qty}
                onChange={(e) => onQty(Number(e.target.value))}
                onBlur={(e) => onQty(Number(e.target.value))}
                className="mt-1 block h-9 w-24 rounded-md border border-[#ddd8c4]/40 bg-[#161622] px-2 text-[13px] font-medium tabular-nums text-zinc-50"
              />
              <span className="mt-0.5 block text-[9px] font-medium tabular-nums text-zinc-500">
                máx. {maxQty.toLocaleString("es-ES")}
              </span>
            </label>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-rose-200/90">
                  Stop Loss
                </span>
                <LevelToggle label="SL" active={slEnabled} onToggle={onToggleSl} tone="sl" />
              </div>
              <input
                value={sl}
                disabled={!slEnabled}
                onChange={(e) => onSl(e.target.value)}
                placeholder={slPlaceholder ?? "precio SL"}
                className="block h-9 w-32 rounded-md border border-rose-400/40 bg-[#161622] px-2 text-[13px] font-medium text-zinc-50 placeholder:text-zinc-500 disabled:cursor-not-allowed disabled:border-zinc-700 disabled:bg-zinc-900/60 disabled:text-zinc-600"
              />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-emerald-200/90">
                  Take Profit
                </span>
                <LevelToggle label="TP" active={tpEnabled} onToggle={onToggleTp} tone="tp" />
              </div>
              <input
                value={tp}
                disabled={!tpEnabled}
                onChange={(e) => onTp(e.target.value)}
                placeholder={tpPlaceholder ?? "precio TP"}
                className="block h-9 w-32 rounded-md border border-emerald-400/40 bg-[#161622] px-2 text-[13px] font-medium text-zinc-50 placeholder:text-zinc-500 disabled:cursor-not-allowed disabled:border-zinc-700 disabled:bg-zinc-900/60 disabled:text-zinc-600"
              />
            </div>
            {onPresetLevels ? (
              <button
                type="button"
                onClick={onPresetLevels}
                className="h-9 rounded-md border border-[#ddd8c4]/45 bg-[var(--panel)] px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-zinc-200 hover:border-[#1a56a0]/50 hover:text-[#2a2418]"
              >
                SL/TP −2% / +4%
              </button>
            ) : null}
            <p className="max-w-[14rem] text-[11px] leading-snug text-zinc-300">
              Tope: <span className="font-medium text-zinc-100">{riskCaps.label}</span>
              {hasPosition ? (
                <span className="mt-1 block text-[10px] text-[#2a2418]/80">
                  Activa SL/TP con ON y arrastra la línea en el gráfico
                </span>
              ) : null}
            </p>
            {riskBlocked ? <p className="text-[11px] font-medium text-amber-300">{riskBlocked}</p> : null}
            <div className="ml-auto flex flex-wrap items-center gap-2">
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
                className="inline-flex h-10 items-center rounded-md bg-orange-500 px-4 font-mono text-[11px] font-bold uppercase tracking-wide text-black shadow-[0_0_14px_rgba(249,115,22,0.3)] hover:bg-orange-400 disabled:opacity-40 disabled:shadow-none"
              >
                Cerrar posición
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
