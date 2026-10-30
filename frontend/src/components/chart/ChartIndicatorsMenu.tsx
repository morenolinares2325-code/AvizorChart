"use client";

import { Braces, ChevronDown, ChevronRight, Palette, Search, SlidersHorizontal, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  indicatorNumFields,
  indicatorStrokes,
  indicatorStyle,
  type IndicatorSettingsMap,
  type IndicatorStyle,
  type StrokeStyle,
} from "@/components/chart/chartIndicatorSettings";
import {
  isScriptFavorite,
  scriptFavoriteId,
  scriptIdFromFavorite,
} from "@/components/chart/chartIndicatorFavorites";
import { INDICATOR_GROUPS, type IndicatorId } from "@/components/chart/indicatorCatalog";
import { indicatorLabel, LCI_COMMUNITY_COUNT, LCI_STANDARD_COUNT, LCI_TOTAL } from "@/components/chart/lciMaster";
import { sendPineToBuilder } from "@/lib/builderInbox";
import { pineFromCatalog } from "@/lib/pineFromCatalog";
import type { SavedScript } from "@/lib/scriptLibrary";

interface ChartIndicatorsMenuProps {
  open: boolean;
  onToggle: () => void;
  indicators: Set<IndicatorId>;
  onToggleIndicator: (id: IndicatorId) => void;
  settings: IndicatorSettingsMap;
  onPatchSettings: (id: IndicatorId, patch: Partial<IndicatorStyle>) => void;
  savedScripts: SavedScript[];
  scriptIds: Set<string>;
  onToggleScript: (id: string) => void;
  onRemoveScript: (id: string) => void;
  favorites?: string[];
  onToggleFavorite?: (id: string) => void;
}

export function ChartIndicatorsMenu({
  open,
  onToggle,
  indicators,
  onToggleIndicator,
  settings,
  onPatchSettings,
  savedScripts,
  scriptIds,
  onToggleScript,
  onRemoveScript,
  favorites = [],
  onToggleFavorite,
}: ChartIndicatorsMenuProps) {
  const [expanded, setExpanded] = useState<string>("");
  const [query, setQuery] = useState("");
  const [paletteId, setPaletteId] = useState<string | null>(null);
  const customOn = savedScripts.filter((item) => scriptIds.has(item.id)).length;
  const count = indicators.size + customOn;
  const needle = query.trim().toLowerCase();
  const groups = useMemo(
    () =>
      INDICATOR_GROUPS.map((group) => {
        const groupHit = Boolean(needle) && group.id !== "community" && group.label.toLowerCase().includes(needle);
        return {
          ...group,
          items: group.items.filter(
            (item) =>
              !needle ||
              groupHit ||
              item.label.toLowerCase().includes(needle) ||
              item.id.toLowerCase().includes(needle),
          ),
        };
      }).filter((group) => group.items.length > 0),
    [needle],
  );
  const scripts = useMemo(() => {
    const merged = savedScripts;
    const filtered = merged.filter(
      (item) =>
        !needle ||
        item.name.toLowerCase().includes(needle) ||
        "builder".includes(needle) ||
        "custom".includes(needle) ||
        "typescript".includes(needle) ||
        "pine".includes(needle),
    );
    return filtered.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [needle, savedScripts]);
  const catalogSize = LCI_TOTAL;
  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const favoriteRows = useMemo(
    () =>
      favorites
        .map((id) => {
          if (isScriptFavorite(id)) {
            const scriptId = scriptIdFromFavorite(id);
            const script = savedScripts.find((item) => item.id === scriptId);
            return {
              id,
              label: script?.name ?? scriptId,
              on: script ? scriptIds.has(scriptId) : false,
              add: () => {
                if (script && !scriptIds.has(scriptId)) {
                  onToggleScript(scriptId);
                }
              },
            };
          }
          return {
            id,
            label: indicatorLabel(id),
            on: indicators.has(id),
            add: () => {
              if (!indicators.has(id)) {
                onToggleIndicator(id);
              }
            },
          };
        })
        .filter((row) => !needle || row.label.toLowerCase().includes(needle) || row.id.toLowerCase().includes(needle)),
    [favorites, indicators, needle, onToggleIndicator, onToggleScript, savedScripts, scriptIds],
  );
  const builderShown =
    !needle ||
    "builder".includes(needle) ||
    "pine".includes(needle) ||
    "typescript".includes(needle) ||
    "custom".includes(needle) ||
    "script".includes(needle) ||
    scripts.length > 0;

  useEffect(() => {
    if (open && scripts.length > 0) {
      setExpanded((current) => (current ? current : "builder"));
    }
  }, [open, scripts.length]);

  function openPalette(id: IndicatorId) {
    if (!indicators.has(id)) {
      onToggleIndicator(id);
    }
    setPaletteId((current) => (current === id ? null : id));
  }

  function sendCatalogToBuilder(id: IndicatorId, label: string) {
    const source = pineFromCatalog(id, settings);
    if (!source) {
      return;
    }
    sendPineToBuilder({ name: label, source });
    window.location.assign("/builder");
  }

  function sendScriptToBuilder(script: SavedScript) {
    if (!script.source.trim()) {
      return;
    }
    sendPineToBuilder({ name: script.name, source: script.source });
    window.location.assign("/builder");
  }

  return (
    <div className="relative overflow-visible">
      <button
        type="button"
        onClick={onToggle}
        className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] tracking-tight hover:bg-white/[0.04] ${
          count > 0 ? "text-[#00FF66]" : "text-zinc-400 hover:text-white"
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
        Indicadores
        {count > 0 ? <span className="text-[10px] text-[#00FF66]">{count}</span> : null}
        <ChevronDown className={`h-3 w-3 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div
          data-chrome="menu"
          className="fixed left-[16rem] top-[3.35rem] z-[80] max-h-[min(78vh,38rem)] w-[26rem] overflow-y-auto rounded-lg border border-[#1F1F2E] bg-[#0A0A0F] py-1"
        >
          <div className="px-3 py-2">
            <label className="flex items-center gap-2 rounded-md border border-[#1F1F2E] bg-[#050508] px-2 py-1.5">
              <Search className="h-3.5 w-3.5 text-zinc-500" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar entre el catálogo o Pine…"
                className="w-full bg-transparent font-mono text-[11px] text-white outline-none placeholder:text-zinc-600"
              />
            </label>
            <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-600">
              {catalogSize} Deepentropy · {LCI_STANDARD_COUNT} standard · {LCI_COMMUNITY_COUNT} community
            </p>
          </div>
          {favoriteRows.length > 0 ? (
            <div className="border-b border-[#1F1F2E] pb-1">
              <p className="px-3 pt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#f0b90b]">Favoritos</p>
              {favoriteRows.map((row) => (
                <div key={row.id} className="flex items-center gap-1 px-3 py-0.5">
                  <button
                    type="button"
                    onClick={row.add}
                    className={`min-w-0 flex-1 truncate text-left text-xs ${row.on ? "text-white" : "text-zinc-300 hover:text-white"}`}
                  >
                    {row.label}
                  </button>
                  {row.on ? (
                    <span className="font-mono text-[9px] uppercase tracking-wide text-[#00FF66]">on</span>
                  ) : null}
                  <FavStar
                    starred
                    label={row.label}
                    onClick={() => onToggleFavorite?.(row.id)}
                  />
                </div>
              ))}
            </div>
          ) : null}
          {groups.map((group, index) => {
            const shown = Boolean(needle) || expanded === group.id;
            const active = group.items.filter((item) => indicators.has(item.id)).length;
            return (
              <div key={group.id} className="border-b border-[#1F1F2E]">
                {index === 0 && group.id !== "community" ? (
                  <p className="px-3 pt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-zinc-500">Standard</p>
                ) : null}
                {group.id === "community" ? (
                  <p className="px-3 pt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-zinc-500">Community</p>
                ) : null}
                <button
                  type="button"
                  onClick={() => setExpanded((current) => (current === group.id ? "" : group.id))}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left"
                >
                  <ChevronRight
                    className={`h-3 w-3 text-zinc-500 transition ${shown ? "rotate-90 text-[#00FF66]" : ""}`}
                  />
                  <span className="avizor-section-mark" aria-hidden />
                  <span className="avizor-section-text">{group.label}</span>
                  <span className="ml-auto font-mono text-[10px] text-zinc-600">{group.items.length}</span>
                  {active > 0 ? <span className="font-mono text-[10px] text-[#00FF66]">{active}</span> : null}
                </button>
                {shown
                  ? (group.id === "community" && !needle ? group.items.slice(0, 48) : group.items).map((item) => {
                      const on = indicators.has(item.id);
                      const style = indicatorStyle(item.id, settings);
                      const strokes = indicatorStrokes(item.id, settings);
                      const nums = indicatorNumFields(item.id);
                      return (
                        <div key={item.id} className="px-3 pb-1">
                          <div className="flex items-center gap-1">
                            <label
                              className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1 text-xs ${
                                on ? "text-white" : "text-zinc-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={() => onToggleIndicator(item.id)}
                                className="accent-[#00FF66]"
                              />
                              <span className="truncate">{item.label}</span>
                            </label>
                            <FavStar
                              starred={favSet.has(item.id)}
                              label={item.label}
                              onClick={() => onToggleFavorite?.(item.id)}
                            />
                            <button
                              type="button"
                              title="Paleta visual"
                              aria-label={`Paleta visual de ${item.label}`}
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                openPalette(item.id);
                              }}
                              className={`shrink-0 rounded p-1 hover:bg-white/[0.06] ${
                                paletteId === item.id ? "text-[#00FF66]" : "text-zinc-500 hover:text-white"
                              }`}
                            >
                              <Palette className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              title="Enviar al Builder"
                              aria-label={`Enviar ${item.label} al Builder`}
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                sendCatalogToBuilder(item.id, item.label);
                              }}
                              className="shrink-0 rounded p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-[#2962ff]"
                            >
                              <Braces className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                          {paletteId === item.id ? (
                            <div
                              className="mb-1 ml-5 space-y-1.5 rounded border border-[#2962ff]/30 bg-[#050508] px-2 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
                              onPointerDown={(event) => event.stopPropagation()}
                            >
                              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">
                                Paleta · {item.label}
                              </p>
                              <div className="space-y-1.5">
                                {strokes.map((stroke) => (
                                  <StrokeRow
                                    key={stroke.key}
                                    stroke={stroke}
                                    onChange={(patch) =>
                                      onPatchSettings(item.id, {
                                        strokes: { [stroke.key]: { ...style.strokes[stroke.key], ...patch } },
                                      })
                                    }
                                  />
                                ))}
                              </div>
                              {nums.length > 0 ? (
                                <div className="grid grid-cols-2 gap-1.5">
                                  {nums.map((field) => (
                                    <label key={field.key} className="block">
                                      <span className="mb-0.5 block font-mono text-[9px] uppercase tracking-wide text-zinc-500">
                                        {field.label}
                                      </span>
                                      <input
                                        type="number"
                                        min={field.min}
                                        max={field.max}
                                        step={field.step}
                                        value={style[field.key] ?? ""}
                                        onChange={(event) => {
                                          const next = Number(event.target.value);
                                          if (!Number.isFinite(next)) {
                                            return;
                                          }
                                          onPatchSettings(item.id, { [field.key]: next });
                                        }}
                                        className="h-6 w-full rounded border border-[#1F1F2E] bg-[#0A0A0F] px-1.5 font-mono text-[11px] text-white outline-none focus:border-[#00FF66]/40"
                                      />
                                    </label>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  : null}
                {shown && group.id === "community" && !needle ? (
                  <p className="px-3 pb-2 font-mono text-[10px] leading-4 text-zinc-600">
                    Escribe en el buscador para filtrar los {group.items.length} indicadores Community.
                  </p>
                ) : null}
              </div>
            );
          })}
          {builderShown ? (
            <div className="border-b border-[#1F1F2E] last:border-b-0">
              <button
                type="button"
                onClick={() => setExpanded((current) => (current === "builder" ? "" : "builder"))}
                className="flex w-full items-center gap-2 px-3 py-2 text-left"
              >
                <ChevronRight
                  className={`h-3 w-3 text-zinc-500 transition ${expanded === "builder" || needle ? "rotate-90 text-[#00FF66]" : ""}`}
                />
                <span className="avizor-section-mark" aria-hidden />
                <span className="avizor-section-text">Custom / Builder TypeScript</span>
                <span className="ml-auto font-mono text-[10px] text-zinc-600">{scripts.length}</span>
                {customOn > 0 ? (
                  <span className="font-mono text-[10px] text-[#00FF66]">{customOn}</span>
                ) : null}
              </button>
              {expanded === "builder" || needle ? (
                <div className="space-y-1 px-3 pb-3">
                  <Link
                    href="/builder"
                    className="mb-1 flex items-center gap-2 rounded border border-[#1F1F2E] bg-[#050508] px-2 py-1.5 font-mono text-[10px] text-[#00FF66] hover:border-[#00FF66]/40"
                  >
                    <Braces className="h-3.5 w-3.5" />
                    Abrir Builder
                  </Link>
                  {scripts.length === 0 ? (
                    <p className="py-1 font-mono text-[10px] leading-4 text-zinc-600">
                      Compila indicadores en Builder; aparecerán aquí para activarlos en el gráfico.
                    </p>
                  ) : null}
                  {scripts.map((script) => (
                    <div key={script.id} className="flex items-center gap-1 py-1 text-xs text-zinc-300">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={scriptIds.has(script.id)}
                          onChange={() => onToggleScript(script.id)}
                          className="accent-[#00FF66]"
                        />
                        <span className="truncate">{script.name}</span>
                      </label>
                      <FavStar
                        starred={favSet.has(scriptFavoriteId(script.id))}
                        label={script.name}
                        onClick={() => onToggleFavorite?.(scriptFavoriteId(script.id))}
                      />
                      <button
                        type="button"
                        title="Enviar al Builder"
                        aria-label={`Enviar ${script.name} al Builder`}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          sendScriptToBuilder(script);
                        }}
                        className="shrink-0 rounded p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-[#2962ff]"
                      >
                        <Braces className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        title="Eliminar"
                        aria-label={`Eliminar ${script.name}`}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          onRemoveScript(script.id);
                        }}
                        className="shrink-0 p-0.5 text-zinc-600 hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function FavStar({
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
      aria-label={`${starred ? "Quitar de favoritos" : "Favorito"} ${label}`}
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

function StrokeRow({
  stroke,
  onChange,
}: {
  stroke: StrokeStyle & { key: string };
  onChange: (patch: Partial<StrokeStyle>) => void;
}) {
  const area = stroke.kind === "area";
  return (
    <div className="grid grid-cols-[5.2rem_1.7rem_3rem_1fr] items-center gap-1">
      <span className="truncate font-mono text-[9px] uppercase tracking-wide text-zinc-500" title={stroke.label}>
        {stroke.label}
      </span>
      <input
        type="color"
        aria-label={`Color ${stroke.label}`}
        value={hexColor(stroke.color)}
        onChange={(event) => onChange({ color: event.target.value })}
        className="h-5 w-7 cursor-pointer rounded border border-[#1F1F2E] bg-transparent"
      />
      {area ? (
        <span className="font-mono text-[9px] text-zinc-600">área</span>
      ) : (
        <input
          type="number"
          min={0.4}
          max={4}
          step={0.1}
          aria-label={`Grosor ${stroke.label}`}
          value={stroke.width}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (Number.isFinite(next)) {
              onChange({ width: next });
            }
          }}
          className="h-6 w-full rounded border border-[#1F1F2E] bg-[#0A0A0F] px-1 font-mono text-[11px] text-white outline-none"
        />
      )}
      {area || stroke.kind === "hist" ? (
        <span className="font-mono text-[9px] text-zinc-600">{stroke.kind === "hist" ? "hist" : ""}</span>
      ) : (
        <select
          aria-label={`Estilo ${stroke.label}`}
          value={stroke.line}
          onChange={(event) => onChange({ line: event.target.value as StrokeStyle["line"] })}
          className="h-6 rounded border border-[#1F1F2E] bg-[#0A0A0F] px-1 font-mono text-[10px] text-white outline-none"
        >
          <option value="solid">Sólida</option>
          <option value="dashed">Discontinua</option>
          <option value="dotted">Puntos</option>
        </select>
      )}
    </div>
  );
}

function hexColor(value: string): string {
  return value.startsWith("#") && value.length === 7 ? value : "#22c55e";
}
