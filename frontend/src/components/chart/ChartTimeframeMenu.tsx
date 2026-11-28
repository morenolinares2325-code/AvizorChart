"use client";

import { ChevronDown, Star } from "lucide-react";
import { useMemo } from "react";
import { SectionLabel } from "@/components/chart/chartChrome";
import {
  intervalFromTimeframeFavorite,
  isTimeframeFavorite,
  timeframeFavoriteId,
} from "@/components/chart/chartTimeframeFavorites";
import {
  INTERVALS,
  RANGE_PRESETS,
  TIMEFRAME_MENU_SECTIONS,
  type RangePresetId,
} from "@/components/chart/chartTypes";
import type { ChartInterval } from "@/lib/marketApi";
import { CHART_BAR_CONTROL, CHART_CHROME_CHIP } from "@/lib/uiClasses";

interface ChartTimeframeMenuProps {
  open: boolean;
  onToggle: () => void;
  interval: ChartInterval;
  onInterval: (interval: ChartInterval) => void;
  range: RangePresetId;
  onRange: (range: RangePresetId) => void;
  customOpen: boolean;
  customDraft: string;
  customError: string | null;
  onCustomOpen: () => void;
  onCustomDraft: (value: string) => void;
  onCustomSubmit: () => void;
  tfFavorites?: string[];
  onToggleTfFavorite?: (id: string) => void;
}

function TfFavStar({
  starred,
  label,
  onClick,
}: {
  starred: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={starred ? "Quitar de favoritos" : "Añadir a favoritos"}
      aria-label={`${starred ? "Quitar" : "Favorito"} ${label}`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      }}
      className={`shrink-0 rounded p-1 hover:bg-white/[0.06] ${
        starred ? "text-[#f0b90b]" : "text-zinc-600 hover:text-zinc-300"
      }`}
    >
      <Star className={`h-3.5 w-3.5 ${starred ? "fill-current" : ""}`} strokeWidth={1.75} />
    </button>
  );
}

export function ChartTimeframeMenu({
  open,
  onToggle,
  interval,
  onInterval,
  range,
  onRange,
  customOpen,
  customDraft,
  customError,
  onCustomOpen,
  onCustomDraft,
  onCustomSubmit,
  tfFavorites = [],
  onToggleTfFavorite,
}: ChartTimeframeMenuProps) {
  const intervalById = useMemo(() => new Map(INTERVALS.map((item) => [item.id, item])), []);
  const preset = intervalById.get(interval as (typeof INTERVALS)[number]["id"]);
  const rangeLabel = RANGE_PRESETS.find((item) => item.id === range)?.label ?? range;
  const label = `${preset?.label ?? interval} · ${rangeLabel === "Histórico" ? "MAX" : rangeLabel}`;
  const favSet = useMemo(() => new Set(tfFavorites), [tfFavorites]);

  const favoriteIntervals = useMemo(() => {
    const ids = tfFavorites.filter(isTimeframeFavorite).map(intervalFromTimeframeFavorite);
    return ids.map((id) => {
      const row = intervalById.get(id as (typeof INTERVALS)[number]["id"]);
      return { id, label: row?.label ?? id };
    });
  }, [tfFavorites, intervalById]);

  function toggleStar(tfId: string) {
    onToggleTfFavorite?.(tfId);
  }

  function renderIntervalRow(id: string) {
    const item = intervalById.get(id as (typeof INTERVALS)[number]["id"]);
    if (!item) {
      return null;
    }
    const tfId = timeframeFavoriteId(item.id);
    return (
      <div key={item.id} className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => onInterval(item.id)}
          className={`flex min-w-0 flex-1 rounded px-1.5 py-1 text-left font-mono text-[10px] ${
            interval === item.id
              ? "bg-[#C8CCF0]/10 text-[#C8CCF0]"
              : "text-zinc-300 hover:bg-[#38384a] hover:text-white"
          }`}
        >
          {item.label}
        </button>
        <TfFavStar starred={favSet.has(tfId)} label={item.label} onClick={() => toggleStar(tfId)} />
      </div>
    );
  }

  return (
    <div className="relative shrink-0" data-chart-menu-root>
      <button
        type="button"
        onClick={onToggle}
        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] font-semibold tracking-tight text-white ${CHART_BAR_CONTROL} ${CHART_CHROME_CHIP}`}
      >
        {label}
        <ChevronDown className={`h-3 w-3 text-zinc-300 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div
          data-chrome="menu"
          className="absolute left-0 top-full z-[80] mt-1 max-h-[min(72vh,32rem)] w-[min(22rem,92vw)] overflow-y-auto rounded-lg border border-[#38384a] bg-[#3a3a5c] py-1 shadow-xl"
        >
          {favoriteIntervals.length > 0 ? (
            <div className="border-b border-[#38384a] pb-2">
              <p className="px-3 pt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#f0b90b]">Favoritos</p>
              <div className="mt-1 grid grid-cols-2 gap-x-1 gap-y-0.5 px-2">
                {favoriteIntervals.map((item) => (
                  <div key={item.id} className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onInterval(item.id)}
                      className={`min-w-0 flex-1 truncate rounded px-1.5 py-1 text-left font-mono text-[10px] ${
                        interval === item.id ? "text-[#C8CCF0]" : "text-zinc-300 hover:bg-[#38384a] hover:text-white"
                      }`}
                    >
                      {item.label}
                    </button>
                    <TfFavStar starred label={item.label} onClick={() => toggleStar(timeframeFavoriteId(item.id))} />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <SectionLabel>Ventana de datos</SectionLabel>
          <div className="grid grid-cols-5 gap-1 px-2 pb-2">
            {RANGE_PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onRange(item.id)}
                className={`rounded border px-0.5 py-1 font-mono text-[10px] ${
                  range === item.id
                    ? "border-[#C8CCF0]/50 text-[#C8CCF0]"
                    : "border-[#38384a] text-zinc-400 hover:border-zinc-500 hover:text-white"
                }`}
              >
                {item.label === "Histórico" ? "MAX" : item.label}
              </button>
            ))}
          </div>

          {TIMEFRAME_MENU_SECTIONS.map((section) => (
            <div key={section.title} className="border-t border-[#38384a] pt-1">
              <SectionLabel>{section.title}</SectionLabel>
              <div className="grid grid-cols-2 gap-x-1 gap-y-0.5 px-2 pb-2">{section.ids.map((id) => renderIntervalRow(id))}</div>
            </div>
          ))}

          <div className="border-t border-[#38384a] px-2 pb-2 pt-1">
            <SectionLabel>Personalizado</SectionLabel>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onCustomOpen}
                className={`flex min-w-0 flex-1 rounded px-1.5 py-1 text-left font-mono text-[10px] ${
                  customOpen || !preset ? "text-[#C8CCF0]" : "text-zinc-300 hover:bg-[#38384a] hover:text-white"
                }`}
              >
                Escribir intervalo…
              </button>
              {!preset && interval ? (
                <TfFavStar
                  starred={favSet.has(timeframeFavoriteId(interval))}
                  label={interval}
                  onClick={() => toggleStar(timeframeFavoriteId(interval))}
                />
              ) : null}
            </div>
            {customOpen ? (
              <form
                className="mt-1 flex items-center gap-1"
                onSubmit={(event) => {
                  event.preventDefault();
                  onCustomSubmit();
                }}
              >
                <input
                  value={customDraft}
                  onChange={(event) => onCustomDraft(event.target.value)}
                  className="h-7 w-full rounded border border-[#38384a] bg-[#2e2e48] px-1.5 font-mono text-[11px] text-white outline-none focus:border-[#C8CCF0]/40"
                  placeholder="2h, 90m, 3w…"
                  autoFocus
                />
                <button type="submit" className="shrink-0 font-mono text-[10px] text-[#C8CCF0]">
                  OK
                </button>
              </form>
            ) : null}
            {customError ? <p className="mt-1 text-[10px] text-red-400">{customError}</p> : null}
            <p className="mt-1 font-mono text-[9px] leading-snug text-zinc-600">
              Minutos, horas, días o semanas: 30m · 2h · 1d · 2w (hasta 365 unidades).
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
