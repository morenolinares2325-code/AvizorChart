"use client";

import { Pencil, Star, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChartIndicatorEditFields } from "@/components/chart/ChartIndicatorEditFields";
import { nativeFavoriteId, scriptFavoriteId } from "@/components/chart/chartIndicatorFavorites";
import type { IndicatorSettingsMap, IndicatorStyle } from "@/components/chart/chartIndicatorSettings";
import type { IndicatorId } from "@/components/chart/chartTypes";
import { indicatorLabel } from "@/components/chart/lciMaster";
import { NATIVE_INDICATORS } from "@/lib/builderNativeIndicators";
import {
  dequeueNativeInstance,
  isArenaNativeSessionActive,
  loadNativeQueue,
  NATIVE_INDICATORS_EVENT,
  type NativeInstance,
} from "@/lib/builderNativeRuntime";
import { CHART_DARK_PANEL, CHART_DARK_PANEL_INSET } from "@/lib/uiClasses";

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
  const [nativeInstances, setNativeInstances] = useState<NativeInstance[]>([]);
  const favSet = useMemo(() => new Set(favorites), [favorites]);

  useEffect(() => {
    function readNative() {
      setNativeInstances(loadNativeQueue());
    }
    readNative();
    window.addEventListener(NATIVE_INDICATORS_EVENT, readNative);
    return () => window.removeEventListener(NATIVE_INDICATORS_EVENT, readNative);
  }, []);

  const activeNatives = useMemo(() => {
    const live = nativeInstances.filter((inst) => inst.active !== false);
    if (!isArenaNativeSessionActive()) {
      return live;
    }
    return live.filter((inst) => !inst.instanceId.startsWith("staple-"));
  }, [nativeInstances]);

  const nativeLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const def of NATIVE_INDICATORS) {
      map.set(def.id, def.label);
    }
    return map;
  }, []);

  const activeCount = indicators.length + scripts.length + activeNatives.length;

  if (activeCount === 0) {
    return null;
  }

  return (
    <div
      className={`pointer-events-auto absolute left-2 top-9 z-30 w-[11.75rem] max-h-[min(42%,16rem)] overflow-y-auto rounded-md border shadow-[0_10px_28px_rgba(0,0,0,0.55)] ${CHART_DARK_PANEL}`}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
      onWheel={(event) => {
        event.stopPropagation();
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] hover:opacity-90"
      >
        Indicadores
        <span className="avizor-chart-dark-panel-accent text-[11px] font-bold normal-case tracking-normal text-[#C8CCF0]">
          {activeCount}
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
                <div className={`mb-1 rounded border px-1.5 py-1.5 ${CHART_DARK_PANEL} ${CHART_DARK_PANEL_INSET}`}>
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
          {activeNatives.map((inst) => {
            const label = nativeLabels.get(inst.indicatorId) ?? inst.indicatorId;
            const favId = nativeFavoriteId(inst.instanceId);
            return (
              <ActiveRow
                key={inst.instanceId}
                label={label}
                starred={favSet.has(favId)}
                editing={false}
                onStar={() => onToggleFavorite(favId)}
                onRemove={() => dequeueNativeInstance(inst.instanceId)}
              />
            );
          })}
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
        <span className="min-w-0 flex-1 truncate font-mono text-[11px]" title={label}>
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
            className={`rounded p-0.5 hover:bg-white/[0.06] ${editing ? "text-[#C8CCF0]" : "text-zinc-600 hover:text-zinc-300"}`}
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
