"use client";

import Image from "next/image";
import { GripHorizontal, Mic2, Minus, Plus, Radio } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NarratorLine } from "@/lib/tradingLeagueTypes";

interface TradingArenaCommentatorProps {
  lines: NarratorLine[];
}

type PanelSize = "sm" | "md" | "lg";

const SIZE_WIDTH: Record<PanelSize, number> = {
  sm: 280,
  md: 520,
  lg: 680,
};

const SIZE_HISTORY: Record<PanelSize, string> = {
  sm: "max-h-20",
  md: "max-h-28",
  lg: "max-h-44",
};

const STORAGE_KEY = "avizor-commentator-panel";

interface PanelPos {
  left: number;
  bottom: number;
  size: PanelSize;
}

function loadPanel(): PanelPos {
  if (typeof window === "undefined") {
    return { left: 24, bottom: 24, size: "md" };
  }
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { left: 24, bottom: 24, size: "md" };
    const parsed = JSON.parse(raw) as PanelPos;
    if (
      typeof parsed.left === "number" &&
      typeof parsed.bottom === "number" &&
      (parsed.size === "sm" || parsed.size === "md" || parsed.size === "lg")
    ) {
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return { left: 24, bottom: 24, size: "md" };
}

export function TradingArenaCommentator({ lines }: TradingArenaCommentatorProps) {
  const recent = lines.slice(-5).reverse();
  const latest = recent[0];

  const [panel, setPanel] = useState<PanelPos>(loadPanel);
  const dragRef = useRef<{
    px: number;
    py: number;
    left: number;
    bottom: number;
  } | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(panel));
    } catch {
      /* ignore */
    }
  }, [panel]);

  const onDragStart = useCallback(
    (e: React.PointerEvent) => {
      if ((e.target as HTMLElement).closest("button")) return;
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      dragRef.current = {
        px: e.clientX,
        py: e.clientY,
        left: panel.left,
        bottom: panel.bottom,
      };
    },
    [panel.left, panel.bottom],
  );

  const onDragMove = useCallback((e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.px;
    const dy = d.py - e.clientY;
    setPanel((p) => ({
      ...p,
      left: Math.max(8, d.left + dx),
      bottom: Math.max(8, d.bottom + dy),
    }));
  }, []);

  const onDragEnd = useCallback(() => {
    dragRef.current = null;
  }, []);

  const cycleSize = useCallback((dir: -1 | 1) => {
    setPanel((p) => {
      const order: PanelSize[] = ["sm", "md", "lg"];
      const i = order.indexOf(p.size);
      const next = order[Math.min(order.length - 1, Math.max(0, i + dir))]!;
      return { ...p, size: next };
    });
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-[30]">
      <div
        className={[
          "pointer-events-auto absolute rounded-xl border-2 p-4 shadow-terminal backdrop-blur-md",
          "border-emerald-400/45 bg-gradient-to-br from-[#0d1f1a]/95 via-[var(--background)]/92 to-[#2a1530]/90",
          "shadow-[0_0_0_1px_rgba(0,0,0,0.5),0_12px_40px_rgba(0,0,0,0.55),0_0_32px_rgba(45,212,191,0.18),0_0_48px_rgba(244,114,182,0.12)]",
        ].join(" ")}
        style={{
          left: panel.left,
          bottom: panel.bottom,
          width: SIZE_WIDTH[panel.size],
          maxWidth: "calc(100% - 2rem)",
        }}
      >
        <div
          role="toolbar"
          aria-label="Mover panel comentarista"
          className="flex cursor-grab flex-col gap-2 border-b border-white/10 pb-2 active:cursor-grabbing sm:flex-row sm:items-center sm:justify-between"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <GripHorizontal className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden />
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-emerald-400/30 shadow-md ring-1 ring-white/10">
              <Image
                src="/team/jake-morrison.jpg"
                alt='Jake "The Hawk" Morrison'
                fill
                className="object-cover object-top"
                sizes="44px"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-zinc-50">Jake &quot;The Hawk&quot; Morrison</p>
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <Mic2 className="h-3.5 w-3.5 text-emerald-200" aria-hidden />
                Comentarista · LIVE
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => cycleSize(-1)}
              className="rounded border border-white/10 bg-black/30 p-1 text-zinc-300 hover:border-emerald-400/40 hover:text-emerald-200"
              aria-label="Panel más pequeño"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-[9px] uppercase text-zinc-500">{panel.size}</span>
            <button
              type="button"
              onClick={() => cycleSize(1)}
              className="rounded border border-white/10 bg-black/30 p-1 text-zinc-300 hover:border-emerald-400/40 hover:text-emerald-200"
              aria-label="Panel más grande"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-fuchsia-200">
              <Radio className="h-3 w-3" aria-hidden />
              On air
            </span>
          </div>
        </div>

        {latest ? (
          <p
            className={`mt-3 text-sm font-semibold leading-snug ${
              latest.tone === "hype"
                ? "text-fuchsia-200"
                : latest.tone === "warning"
                  ? "text-amber-200"
                  : "text-zinc-50"
            }`}
          >
            {latest.text}
          </p>
        ) : (
          <p className="mt-3 text-sm font-medium text-zinc-300">El estadio espera la primera jugada…</p>
        )}

        <ul
          className={`mt-3 space-y-2 overflow-y-auto border-t border-white/[0.06] pt-2 text-xs leading-relaxed text-zinc-200 ${SIZE_HISTORY[panel.size]}`}
        >
          {recent.length <= 1 ? null : (
            recent.slice(1).map((line) => (
              <li
                key={line.id}
                className={
                  line.tone === "hype"
                    ? "text-emerald-100"
                    : line.tone === "warning"
                      ? "text-amber-200"
                      : "text-zinc-100"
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
