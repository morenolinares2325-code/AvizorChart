"use client";

import { Pencil, Star, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { ChartIndicatorEditFields } from "@/components/chart/ChartIndicatorEditFields";
import {
  isScriptFavorite,
  scriptFavoriteId,
  scriptIdFromFavorite,
} from "@/components/chart/chartIndicatorFavorites";
import type { IndicatorSettingsMap, IndicatorStyle } from "@/components/chart/chartIndicatorSettings";
import type { IndicatorId } from "@/components/chart/chartTypes";
import { indicatorLabel } from "@/components/chart/lciMaster";

interface ActiveScript {
  id: string;
  name: string;
}

interface ChartActiveIndicatorsProps {
  indicators: IndicatorId[];
  settings: IndicatorSettingsMap;
  onToggleIndicator: (id: IndicatorId) => void;
  onPatchSettings: (id: IndicatorId, patch: Partial<IndicatorStyle>) => void;
  scripts?: ActiveScript[];
  savedScripts?: ActiveScript[];
  onToggleScript?: (id: string) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
}

export function ChartActiveIndicators({
  indicators,
  settings,
  onToggleIndicator,
  onPatchSettings,
  scripts = [],
  savedScripts = [],
  onToggleScript,
  favorites,
  onToggleFavorite,
}: ChartActiveIndicatorsProps) {
  const [editId, setEditId] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const favSet = useMemo(() => new Set(favorites), [favorites]);

  const scriptNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of savedScripts) {
      map.set(item.id, item.name);
    }
    for (const item of scripts) {
      map.set(item.id, item.name);
    }
    return map;
  }, [savedScripts, scripts]);

  const idleFavorites = useMemo(() => {
    const active = new Set<string>([...indicators, ...scripts.map((item) => scriptFavoriteId(item.id))]);
    return favorites.filter((id) => !active.has(id));
  }, [favorites, indicators, scripts]);

  if (indicators.length === 0 && scripts.length === 0 && favorites.length === 0) {
    return null;
  }

  return (
    <div
      className="pointer-events-auto absolute left-2 top-9 z-20 w-[11.75rem] max-h-[min(42%,16rem)] overflow-y-auto rounded-md border border-[#1F1F2E] bg-[#0A0A0F] shadow-[0_10px_28px_rgba(0,0,0,0.55)]"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between px-2 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-400 hover:text-zinc-200"
      >
        Indicadores
        <span className="text-[10px] normal-case tracking-normal text-[#00FF66]">
          {indicators.length + scripts.length}
        </span>
      </button>
      {open ? (
        <div className="px-1 pb-1.5">
          {indicators.map((id) => (
            <ActiveRow
              key={id}
              label={indicatorLabel(id)}
              starred={favSet.has(id)}
              editing={editId === id}
              onStar={() => onToggleFavorite(id)}
              onEdit={() => setEditId((current) => (current === id ? null : id))}
              onRemove={() => {
                setEditId((current) => (current === id ? null : current));
                onToggleIndicator(id);
              }}
            >
              {editId === id ? (
                <div className="mb-1 rounded border border-[#2962ff]/40 bg-[#050508] px-1.5 py-1.5">
                  <ChartIndicatorEditFields id={id} settings={settings} onPatch={onPatchSettings} />
                </div>
              ) : null}
            </ActiveRow>
          ))}
          {scripts.map((script) => {
            const favId = scriptFavoriteId(script.id);
            return (
              <ActiveRow
                key={favId}
                label={script.name}
                starred={favSet.has(favId)}
                editing={false}
                onStar={() => onToggleFavorite(favId)}
                onRemove={() => onToggleScript?.(script.id)}
              />
            );
          })}
          {idleFavorites.length > 0 ? (
            <div className="mt-1 border-t border-white/[0.06] pt-1">
              <p className="px-1 pb-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-600">Favoritos</p>
              {idleFavorites.map((id) => {
                const script = isScriptFavorite(id);
                const scriptId = script ? scriptIdFromFavorite(id) : id;
                const label = script ? (scriptNameById.get(scriptId) ?? scriptId) : indicatorLabel(id);
                return (
                  <div key={id} className="flex items-center gap-0.5 px-0.5 py-0.5">
                    <button
                      type="button"
                      title={`Añadir ${label}`}
                      onClick={() => {
                        if (script) {
                          if (!scriptNameById.has(scriptId)) {
                            return;
                          }
                          onToggleScript?.(scriptId);
                          return;
                        }
                        onToggleIndicator(id);
                      }}
                      className="min-w-0 flex-1 truncate text-left font-mono text-[10px] text-zinc-400 hover:text-white"
                    >
                      {label}
                    </button>
                    <button
                      type="button"
                      title="Quitar de favoritos"
                      aria-label={`Quitar ${label} de favoritos`}
                      onClick={() => onToggleFavorite(id)}
                      className="rounded p-0.5 text-[#f0b90b] hover:bg-white/[0.06]"
                    >
                      <Star className="h-3 w-3 fill-current" strokeWidth={1.75} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ActiveRow({
  label,
  starred,
  editing,
  onStar,
  onEdit,
  onRemove,
  children,
}: {
  label: string;
  starred: boolean;
  editing: boolean;
  onStar: () => void;
  onEdit?: () => void;
  onRemove: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="px-0.5">
      <div className="flex items-center gap-0.5">
        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-zinc-100" title={label}>
          {label}
        </span>
        <button
          type="button"
          title={starred ? "Quitar de favoritos" : "Añadir a favoritos"}
          aria-label={`${starred ? "Quitar de favoritos" : "Favorito"} ${label}`}
          onClick={onStar}
          className={`rounded p-0.5 hover:bg-white/[0.06] ${starred ? "text-[#f0b90b]" : "text-zinc-600 hover:text-zinc-300"}`}
        >
          <Star className={`h-3 w-3 ${starred ? "fill-current" : ""}`} strokeWidth={1.75} />
        </button>
        {onEdit ? (
          <button
            type="button"
            title="Editar"
            aria-label={`Editar ${label}`}
            onClick={onEdit}
            className={`rounded p-0.5 hover:bg-white/[0.06] ${editing ? "text-[#00FF66]" : "text-zinc-600 hover:text-zinc-300"}`}
          >
            <Pencil className="h-3 w-3" strokeWidth={1.75} />
          </button>
        ) : null}
        <button
          type="button"
          title="Quitar del gráfico"
          aria-label={`Quitar ${label}`}
          onClick={onRemove}
          className="rounded p-0.5 text-zinc-600 hover:bg-white/[0.06] hover:text-red-400"
        >
          <X className="h-3 w-3" strokeWidth={1.75} />
        </button>
      </div>
      {children}
    </div>
  );
}
