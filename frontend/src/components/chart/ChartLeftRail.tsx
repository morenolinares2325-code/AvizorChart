"use client";

import {
  CircleHelp,
  Crosshair,
  Fan,
  ArrowRightFromLine,
  LocateFixed,
  Lock,
  Magnet,
  Minus,
  Paintbrush,
  Activity,
  Smile,
  ArrowLeftRight,
  Spline,
  Star,
  Target,
  Trash2,
  Type,
  Waves,
} from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { SectionLabel } from "@/components/chart/chartChrome";
import { DrawToolGlyph } from "@/components/chart/chartDrawGlyphs";
import {
  DRAW_GROUPS,
  EMOJI_STICKERS,
  groupForTool,
  type DrawGroupId,
  type DrawToolId,
} from "@/components/chart/chartDrawTools";
import {
  PATTERN_TEMPLATES,
  buildPatternSvg,
  type PatternCategory,
} from "@/components/chart/chartPatternTemplates";

const FAV_KEY = "avizor.chart.favs.v1";

const GROUP_ICONS: Record<DrawGroupId, LucideIcon> = {
  cursor: Crosshair,
  trend: Minus,
  fib: Spline,
  gann: Fan,
  shapes: Paintbrush,
  waves: Waves,
  text: Type,
  emoji: Smile,
  patterns: Activity,
  tradebox: ArrowLeftRight,
  forecast: Target,
  magnet: Magnet,
  lock: Lock,
};

function readFavs(): Set<DrawToolId> {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (!raw) {
      return new Set();
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? new Set(parsed.filter((id): id is DrawToolId => typeof id === "string")) : new Set();
  } catch {
    return new Set();
  }
}

interface ChartLeftRailProps {
  tool: DrawToolId;
  magnet: boolean;
  locked: boolean;
  openGroup: DrawGroupId | null;
  onOpenGroup: (id: DrawGroupId | null) => void;
  onTool: (id: DrawToolId) => void;
  onToggleMagnet: () => void;
  onToggleLock: () => void;
  onClear: () => void;
  onCenter: () => void;
  onRightPad: () => void;
  activeEmoji?: string;
  onEmojiPick?: (emoji: string) => void;
  activePattern?: string;
  onPatternPick?: (patternId: string) => void;
}

export function ChartLeftRail({
  tool,
  magnet,
  locked,
  openGroup,
  onOpenGroup,
  onTool,
  onToggleMagnet,
  onToggleLock,
  onClear,
  onCenter,
  onRightPad,
  activeEmoji,
  onEmojiPick,
  activePattern,
  onPatternPick,
}: ChartLeftRailProps) {
  const railRef = useRef<HTMLElement>(null);
  const activeGroup = groupForTool(tool);
  const [favs, setFavs] = useState<Set<DrawToolId>>(new Set());

  useEffect(() => {
    setFavs(readFavs());
  }, []);

  useEffect(() => {
    function onDoc(event: Event) {
      if (!railRef.current?.contains(event.target as Node)) {
        onOpenGroup(null);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onOpenGroup]);

  function toggleFav(id: DrawToolId, event: ReactMouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    setFavs((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(next)));
      return next;
    });
  }

  return (
    <aside
      ref={railRef}
      data-chrome="rail"
      className="relative z-30 flex w-11 shrink-0 flex-col items-center gap-0.5 border-r border-[#38384a] bg-[#2e2e48] py-2"
    >
      {DRAW_GROUPS.map((group) => {
        const Icon = GROUP_ICONS[group.id];
        const selected =
          group.id === "magnet"
            ? magnet
            : group.id === "lock"
              ? locked
              : activeGroup === group.id;
        const open = openGroup === group.id;

        return (
          <div key={group.id} className="relative">
            <button
              type="button"
              title={group.title}
              onClick={() => {
                if (group.id === "cursor") {
                  onTool("cursor");
                  onOpenGroup(null);
                  return;
                }
                if (group.id === "magnet") {
                  onToggleMagnet();
                  return;
                }
                if (group.id === "lock") {
                  onToggleLock();
                  return;
                }
                onOpenGroup(open ? null : group.id);
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-md transition ${
                selected || open
                  ? "bg-[#C8CCF0]/10 text-[#C8CCF0] shadow-[inset_0_0_0_1px_rgba(0,255,102,0.32)]"
                  : "text-zinc-200 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Icon className="h-[17px] w-[17px]" />
            </button>
            {group.id === "cursor" ? (
              <>
              <button
                type="button"
                title="Centrar gráfico"
                aria-label="Centrar gráfico"
                onClick={onCenter}
                className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-md border border-[#C8CCF0]/30 text-[#C8CCF0] shadow-[0_0_12px_rgba(0,255,102,0.12)] hover:bg-[#C8CCF0]/10"
              >
                <LocateFixed className="h-[17px] w-[17px]" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                title="Espacio a la derecha de la última vela"
                aria-label="Espacio a la derecha de la última vela"
                onClick={onRightPad}
                className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-md text-zinc-200 hover:bg-white/[0.06] hover:text-[#C8CCF0]"
              >
                <ArrowRightFromLine className="h-[17px] w-[17px]" strokeWidth={1.75} />
              </button>
              </>
            ) : null}

            {group.flyout && open && group.id === "emoji" ? (
              <div
                data-chrome="menu"
                className="absolute left-[calc(100%+6px)] top-0 z-40 w-64 rounded-lg border border-[#38384a] bg-[#3a3a5c] p-2"
              >
                <SectionLabel>Emoticonos · clic en el gráfico para colocarlo</SectionLabel>
                <div className="mt-1 grid grid-cols-8 gap-1">
                  {EMOJI_STICKERS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      title={emoji}
                      onClick={() => {
                        onEmojiPick?.(emoji);
                        onTool("emoji_sticker");
                        onOpenGroup(null);
                      }}
                      className={`flex h-8 w-8 items-center justify-center rounded-md text-lg leading-none transition hover:bg-white/[0.08] ${
                        tool === "emoji_sticker" && activeEmoji === emoji
                          ? "bg-[#FFD700]/15 shadow-[inset_0_0_0_1px_rgba(255,215,0,0.5)]"
                          : ""
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {group.flyout && open && group.id === "patterns" ? (
              <div
                data-chrome="menu"
                className="absolute left-[calc(100%+6px)] top-0 z-40 max-h-[min(78vh,34rem)] w-72 overflow-y-auto rounded-lg border border-[#38384a] bg-[#3a3a5c] p-2"
              >
                <SectionLabel>Plantillas · clic para elegir, luego clic en el gráfico</SectionLabel>
                {(["reversal", "continuation"] as PatternCategory[]).map((cat) => (
                  <div key={cat} className="mt-1.5">
                    <p className="mb-1 px-1 font-mono text-[9px] uppercase tracking-wide text-zinc-500">
                      {cat === "reversal" ? "Giro / Reversión" : "Continuación"}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PATTERN_TEMPLATES.filter((item) => item.category === cat).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          title={item.label}
                          onClick={() => {
                            onPatternPick?.(item.id);
                            onTool("pattern_template");
                            onOpenGroup(null);
                          }}
                          className={`flex flex-col items-center gap-0.5 rounded-md border px-1 py-1 transition hover:border-[#C8CCF0]/35 ${
                            tool === "pattern_template" && activePattern === item.id
                              ? "border-[#FFD700]/60 bg-[#FFD700]/10"
                              : "border-[#38384a]"
                          }`}
                        >
                          <svg viewBox="0 0 160 130" className="h-12 w-16" dangerouslySetInnerHTML={{ __html: buildPatternSvg(item.id, 80, 65, 148) }} />
                          <span className="text-center font-mono text-[9px] leading-tight text-zinc-300">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
            {group.flyout && open && group.id !== "emoji" && group.id !== "patterns" ? (
              <div
                data-chrome="menu"
                className={`absolute left-[calc(100%+6px)] z-40 max-h-[min(72vh,560px)] w-[22.5rem] overflow-y-auto rounded-lg border border-[#38384a] bg-[#3a3a5c] py-1.5 ${
                  group.id === "forecast" || group.id === "text" || group.id === "waves" ? "bottom-0" : "top-0"
                }`}
              >
                {group.sections.map((section, index) => (
                  <div key={section.title} className={index > 0 ? "mt-0.5 border-t border-[#38384a]/80" : ""}>
                    <SectionLabel>{section.title}</SectionLabel>
                    <ul>
                      {section.tools.map((item) => {
                        const on = tool === item.id;
                        const starred = favs.has(item.id);
                        return (
                          <li key={item.id}>
                            <div
                              className={`group flex w-full items-center gap-1 px-1.5 py-0.5 ${
                                on ? "bg-[#C8CCF0]/10" : "hover:bg-white/[0.035]"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onTool(item.id);
                                  onOpenGroup(null);
                                }}
                                className={`flex min-w-0 flex-1 items-center gap-2.5 px-1.5 py-1.5 text-left text-[13px] leading-tight tracking-tight transition ${
                                  on ? "text-zinc-200" : "text-zinc-200 group-hover:text-[#C8CCF0]"
                                }`}
                              >
                                <DrawToolGlyph id={item.id} active={on} />
                                {item.label}
                              </button>
                              <button
                                type="button"
                                title={starred ? "Quitar de favoritos" : "Añadir a favoritos"}
                                onClick={(event) => toggleFav(item.id, event)}
                                className="rounded p-1 text-zinc-600 hover:text-[#FFD700]"
                              >
                                <Star className={`h-3.5 w-3.5 ${starred ? "fill-[#FFD700] text-[#FFD700]" : ""}`} />
                              </button>
                              <span
                                title={item.hint}
                                className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#38384a] text-[10px] text-zinc-500"
                              >
                                <CircleHelp className="h-3 w-3" />
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}

      <button
        type="button"
        title="Eliminar dibujos"
        onClick={onClear}
        className="mt-auto flex h-8 w-8 items-center justify-center rounded-md text-zinc-300 hover:bg-red-500/10 hover:text-red-400"
      >
        <Trash2 className="h-[17px] w-[17px]" strokeWidth={1.75} />
      </button>
    </aside>
  );
}

// touch 1796697371
