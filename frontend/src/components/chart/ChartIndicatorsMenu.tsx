"use client";

import { Braces, ChevronDown, ChevronRight, Palette, Pencil, Search, SlidersHorizontal, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  indicatorNumFields,
  indicatorStrokes,
  indicatorStyle,
  type IndicatorSettingsMap,
  type IndicatorStyle,
  type StrokeStyle,
} from "@/components/chart/chartIndicatorSettings";
import {
  isNativeFavorite,
  isScriptFavorite,
  nativeFavoriteId,
  nativeInstanceIdFromFavorite,
  scriptFavoriteId,
  scriptIdFromFavorite,
} from "@/components/chart/chartIndicatorFavorites";
import { INDICATOR_GROUPS, type IndicatorId } from "@/components/chart/indicatorCatalog";
import { indicatorLabel, LCI_COMMUNITY_COUNT, LCI_STANDARD_COUNT, LCI_TOTAL } from "@/components/chart/lciMaster";
import { sendPineToBuilder } from "@/lib/builderInbox";
import { tsFromCatalog } from "@/lib/tsFromCatalog";
import { SCRIPTS_EVENT, type SavedScript } from "@/lib/scriptLibrary";
import { syncCustomIndicatorsToScriptLibrary } from "@/lib/syncBuilderScriptsToChart";
import {
  NATIVE_INDICATORS,
  previewNativePlots,
  type AnyNativeParam,
  type NativeParam,
  type NativePlotKind,
  type NativeSelectParam,
} from "@/lib/builderNativeIndicators";
import {
  applyNativeIndicator,
  dequeueNativeInstance,
  loadNativeQueue,
  NATIVE_CATALOG_DEDUPE,
  queueNativeInstance,
  setNativeInstanceActive,
  type NativeInstance,
} from "@/lib/builderNativeRuntime";
import { CHART_BAR_CONTROL, CHART_CHROME_CHIP, CHART_DARK_PANEL } from "@/lib/uiClasses";
import { CUSTOM_INDICATORS_EVENT } from "@/lib/customIndicatorsLibrary";
import { useIndicatorFavorites } from "@/components/chart/chartIndicatorFavorites";

interface ChartIndicatorsMenuProps {
  open: boolean;
  onToggle: () => void;
  onDismiss?: () => void;
  indicators: Set<IndicatorId>;
  onToggleIndicator: (id: IndicatorId) => void;
  settings: IndicatorSettingsMap;
  onPatchSettings: (id: IndicatorId, patch: Partial<IndicatorStyle>) => void;
  savedScripts: SavedScript[];
  scriptIds: Set<string>;
  onToggleScript: (id: string) => void;
  onRemoveScript: (id: string) => void;
  onPatchScript?: (id: string, plots: SavedScript["plots"]) => void;
  favorites?: string[];
  onToggleFavorite?: (id: string) => void;
  /** Arena / lab: no inyectar Volume Profile, SuperTrend, etc. al abrir el menú. */
  skipStapleNatives?: boolean;
}

export function ChartIndicatorsMenu({
  open,
  onToggle,
  onDismiss,
  indicators,
  onToggleIndicator,
  settings,
  onPatchSettings,
  savedScripts,
  scriptIds,
  onToggleScript,
  onRemoveScript,
  onPatchScript,
  favorites: favoritesProp,
  onToggleFavorite: onToggleFavoriteProp,
  skipStapleNatives = false,
}: ChartIndicatorsMenuProps) {
  const hookFavorites = useIndicatorFavorites();
  const favorites = favoritesProp ?? hookFavorites.favorites;
  const onToggleFavorite = onToggleFavoriteProp ?? hookFavorites.onToggleFavorite;
  const [expanded, setExpanded] = useState<string>("");
  const [query, setQuery] = useState("");
  const [paletteId, setPaletteId] = useState<string | null>(null);
  const [nativeInstances, setNativeInstances] = useState<NativeInstance[]>([]);
  const [editNativeId, setEditNativeId] = useState<string | null>(null);
  const [editScriptId, setEditScriptId] = useState<string | null>(null);
  const [nativeParamsDraft, setNativeParamsDraft] = useState<Record<string, Record<string, number>>>({});
  const [menuScripts, setMenuScripts] = useState<SavedScript[]>(savedScripts);

  useEffect(() => {
    setMenuScripts(savedScripts);
  }, [savedScripts]);

  useEffect(() => {
    function reloadScripts() {
      setMenuScripts(syncCustomIndicatorsToScriptLibrary());
    }
    reloadScripts();
    window.addEventListener(SCRIPTS_EVENT, reloadScripts);
    window.addEventListener(CUSTOM_INDICATORS_EVENT, reloadScripts);
    return () => {
      window.removeEventListener(SCRIPTS_EVENT, reloadScripts);
      window.removeEventListener(CUSTOM_INDICATORS_EVENT, reloadScripts);
    };
  }, []);

  useEffect(() => {
    function readNative() {
      setNativeInstances(loadNativeQueue());
    }
    readNative();
    window.addEventListener("avizor-native-indicators", readNative);
    return () => window.removeEventListener("avizor-native-indicators", readNative);
  }, []);

  useEffect(() => {
    if (open) {
      setExpanded("");
      setMenuScripts(syncCustomIndicatorsToScriptLibrary());
      setNativeInstances(loadNativeQueue());
      window.dispatchEvent(new Event(CUSTOM_INDICATORS_EVENT));
    }
  }, [open]);
  function toggleNativeOnChart(inst: NativeInstance, nextActive: boolean) {
    setNativeInstanceActive(inst.instanceId, nextActive);
    const catalogId = NATIVE_CATALOG_DEDUPE[inst.indicatorId] as IndicatorId | undefined;
    if (!catalogId || !indicators.has(catalogId)) {
      return;
    }
    onToggleIndicator(catalogId);
  }

  function persistNativeInstance(inst: NativeInstance, params: Record<string, number>) {
    const next: NativeInstance = { ...inst, params };
    applyNativeIndicator(next);
    queueNativeInstance(next);
  }

  function handleNativeParamChange(instanceId: string, key: string, value: number) {
    setNativeParamsDraft((prev) => {
      const instParams = { ...(prev[instanceId] ?? {}), [key]: value };
      const next = { ...prev, [instanceId]: instParams };
      const inst = nativeInstances.find((i) => i.instanceId === instanceId);
      if (inst) {
        persistNativeInstance(inst, { ...inst.params, ...instParams });
      }
      return next;
    });
  }

  function handleNativePlotStyleChange(
    instanceId: string,
    plotKey: string,
    patch: { color?: string; width?: number },
  ) {
    const inst = nativeInstances.find((i) => i.instanceId === instanceId);
    if (!inst) {
      return;
    }
    const plotStyles = {
      ...(inst.plotStyles ?? {}),
      [plotKey]: { ...(inst.plotStyles?.[plotKey] ?? {}), ...patch },
    };
    const next: NativeInstance = { ...inst, plotStyles };
    applyNativeIndicator(next);
    queueNativeInstance(next);
  }

  function handleScriptPlotChange(scriptId: string, plotId: string, patch: { color?: string; width?: number }) {
    const script = savedScripts.find((s) => s.id === scriptId);
    if (!script || !onPatchScript) {
      return;
    }
    const plots = script.plots.map((plot) =>
      plot.id === plotId ? { ...plot, ...patch } : plot,
    );
    onPatchScript(scriptId, plots);
  }

  const nativeOn = nativeInstances.filter((i) => i.active !== false).length;
  const customOn = savedScripts.filter((item) => scriptIds.has(item.id)).length;
  const count = indicators.size + customOn + nativeOn;
  const menuRootRef = useRef<HTMLDivElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const needle = query.trim().toLowerCase();

  function dismissMenu() {
    onDismissRef.current?.();
  }

  const syncMenuPosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) {
      return;
    }
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(416, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
    setMenuStyle({
      position: "fixed",
      top: rect.bottom + 4,
      left,
      width,
      zIndex: 250,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setMenuStyle(null);
      return;
    }
    syncMenuPosition();
    window.addEventListener("resize", syncMenuPosition);
    window.addEventListener("scroll", syncMenuPosition, true);
    return () => {
      window.removeEventListener("resize", syncMenuPosition);
      window.removeEventListener("scroll", syncMenuPosition, true);
    };
  }, [open, syncMenuPosition]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (menuRootRef.current?.contains(target) || menuPanelRef.current?.contains(target)) {
        return;
      }
      dismissMenu();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        dismissMenu();
      }
    }
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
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
    const merged = menuScripts.length > 0 ? menuScripts : savedScripts;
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
  }, [needle, menuScripts, savedScripts]);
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
          if (isNativeFavorite(id)) {
            const instanceId = nativeInstanceIdFromFavorite(id);
            const inst = nativeInstances.find((item) => item.instanceId === instanceId);
            const def = inst ? NATIVE_INDICATORS.find((d) => d.id === inst.indicatorId) : undefined;
            return {
              id,
              label: def?.label ?? inst?.indicatorId ?? instanceId,
              on: inst ? inst.active !== false : false,
              add: () => {
                if (inst && inst.active === false) {
                  toggleNativeOnChart(inst, true);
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
    [favorites, indicators, nativeInstances, needle, onToggleIndicator, onToggleScript, savedScripts, scriptIds],
  );
  const builderShown =
    !needle ||
    "builder".includes(needle) ||
    "pine".includes(needle) ||
    "typescript".includes(needle) ||
    "custom".includes(needle) ||
    "script".includes(needle) ||
    scripts.length > 0;

  function openPalette(id: IndicatorId) {
    if (!indicators.has(id)) {
      onToggleIndicator(id);
    }
    setPaletteId((current) => (current === id ? null : id));
  }

  function sendCatalogToBuilder(id: IndicatorId, label: string) {
    const source = tsFromCatalog(id, settings);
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
    <div ref={menuRootRef} className="relative shrink-0 overflow-visible" data-chart-menu-root>
      <button
        ref={anchorRef}
        type="button"
        onClick={onToggle}
        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] tracking-tight ${CHART_BAR_CONTROL} ${CHART_CHROME_CHIP} ${
          count > 0 ? "text-[#C8CCF0]" : "text-zinc-300 hover:text-white"
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
        Indicadores
        {count > 0 ? <span className="text-[10px] text-[#C8CCF0]">{count}</span> : null}
        <ChevronDown className={`h-3 w-3 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && menuStyle && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuPanelRef}
              data-chrome="menu"
              data-chart-menu-surface
              style={menuStyle}
              className={`max-h-[min(78vh,38rem)] overflow-y-auto rounded-lg border border-[#38384a] bg-[#3a3a5c] py-1 text-white shadow-[0_16px_40px_rgba(0,0,0,0.65)] ${CHART_DARK_PANEL}`}
            >
          <div className="px-3 py-2">
            <label className="flex items-center gap-2 rounded-md border border-[#38384a] bg-[#2e2e48] px-2 py-1.5">
              <Search className="h-3.5 w-3.5 text-zinc-500" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar entre el catálogo o Pine…"
                className="w-full bg-transparent font-mono text-[11px] text-white outline-none placeholder:text-zinc-600"
              />
            </label>
            <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-white/85">
              {catalogSize} Deepentropy · {LCI_STANDARD_COUNT} standard · {LCI_COMMUNITY_COUNT} community
            </p>
          </div>
          {/* Volumen típico (vol_hist): solo en el grupo Volume del catálogo, no atajo aparte. */}
          <div className="border-b border-[#38384a] pb-1">
            <p className="px-3 pt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#f0b90b]">Favoritos</p>
            {favoriteRows.length > 0 ? (
              favoriteRows.map((row) => (
                <div key={row.id} className="flex items-center gap-1 px-3 py-0.5">
                  <button
                    type="button"
                    onClick={row.add}
                    className={`min-w-0 flex-1 truncate text-left text-xs font-medium text-white hover:text-emerald-200`}
                  >
                    {row.label}
                  </button>
                  {row.on ? (
                    <span className="font-mono text-[9px] uppercase tracking-wide text-[#C8CCF0]">on</span>
                  ) : null}
                  <FavStar
                    starred
                    label={row.label}
                    onClick={() => onToggleFavorite(row.id)}
                  />
                </div>
              ))
            ) : (
              <p className="px-3 py-2 font-mono text-[10px] leading-relaxed text-zinc-500">
                Marca estrella en el catálogo para acceso rápido aquí (formación, torneos y mega gráfico).
              </p>
            )}
          </div>
          {groups.map((group, index) => {
            const shown = Boolean(needle) || expanded === group.id;
            const active = group.items.filter((item) => indicators.has(item.id)).length;
            return (
              <div key={group.id} className="border-b border-[#38384a]">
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
                    className={`h-3 w-3 text-zinc-500 transition ${shown ? "rotate-90 text-[#C8CCF0]" : ""}`}
                  />
                  <span className="avizor-section-mark" aria-hidden />
                  <span className="avizor-section-text">{group.label}</span>
                  <span className="ml-auto font-mono text-[10px] text-white/80">{group.items.length}</span>
                  {active > 0 ? <span className="font-mono text-[10px] text-[#C8CCF0]">{active}</span> : null}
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
                                className="accent-[#C8CCF0]"
                              />
                              <span className="truncate">{item.label}</span>
                            </label>
                            <FavStar
                              starred={favSet.has(item.id)}
                              label={item.label}
                              onClick={() => onToggleFavorite(item.id)}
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
                                paletteId === item.id ? "text-[#C8CCF0]" : "text-zinc-500 hover:text-white"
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
                              className="mb-1 ml-5 space-y-1.5 rounded border border-[#2962ff]/30 bg-[#2e2e48] px-2 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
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
                                        className="h-6 w-full rounded border border-[#38384a] bg-[#3a3a5c] px-1.5 font-mono text-[11px] text-white outline-none focus:border-[#C8CCF0]/40"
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
            <div className="border-b border-[#38384a] last:border-b-0">
              <button
                type="button"
                onClick={() => setExpanded((current) => (current === "builder" ? "" : "builder"))}
                className="flex w-full items-center gap-2 px-3 py-2 text-left"
              >
                <ChevronRight
                  className={`h-3 w-3 text-zinc-500 transition ${expanded === "builder" || needle ? "rotate-90 text-[#C8CCF0]" : ""}`}
                />
                <span className="avizor-section-mark" aria-hidden />
                <span className="avizor-section-text">Indicadores Builder</span>
                <span className="ml-auto font-mono text-[10px] text-white/80">{scripts.length + nativeInstances.length}</span>
                {customOn > 0 || nativeOn > 0 ? (
                  <span className="font-mono text-[10px] text-[#ff9800]">{customOn + nativeOn}</span>
                ) : null}
              </button>
              {expanded === "builder" || needle ? (
                <div className="space-y-1 px-3 pb-3">
                  <Link
                    href="/builder"
                    className="mb-1 flex items-center gap-2 rounded border border-[#38384a] bg-[#2e2e48] px-2 py-1.5 font-mono text-[10px] text-[#C8CCF0] hover:border-[#C8CCF0]/40"
                  >
                    <Braces className="h-3.5 w-3.5" />
                    Abrir Builder
                  </Link>
                  {scripts.length === 0 ? (
                    <p className="py-1 font-mono text-[10px] leading-4 text-zinc-600">
                      Compila indicadores en Builder; aparecerán aquí para activarlos en el gráfico.
                    </p>
                  ) : null}
                  {scripts.map((script) => {
                    const isEditingScript = editScriptId === script.id;
                    const editablePlots = script.plots.filter((p) => p.enabled !== false);
                    return (
                      <div key={script.id} className="py-0.5">
                        <div className="flex items-center gap-1 text-xs text-zinc-300">
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={scriptIds.has(script.id)}
                              onChange={() => onToggleScript(script.id)}
                              className="accent-[#C8CCF0]"
                            />
                            <span className="truncate">{script.name}</span>
                          </label>
                          <FavStar
                            starred={favSet.has(scriptFavoriteId(script.id))}
                            label={script.name}
                            onClick={() => onToggleFavorite(scriptFavoriteId(script.id))}
                          />
                          {editablePlots.length > 0 && onPatchScript ? (
                            <button
                              type="button"
                              title="Editar parámetros y colores"
                              aria-label={`Editar ${script.name}`}
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                setEditScriptId((cur) => (cur === script.id ? null : script.id));
                              }}
                              className={`shrink-0 p-0.5 rounded hover:bg-white/[0.06] ${
                                isEditingScript ? "text-[#C8CCF0]" : "text-zinc-600 hover:text-zinc-300"
                              }`}
                            >
                              <Pencil className="h-3 w-3" strokeWidth={1.75} />
                            </button>
                          ) : null}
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
                              setEditScriptId((cur) => (cur === script.id ? null : cur));
                            }}
                            className="shrink-0 p-0.5 text-zinc-600 hover:text-red-400"
                          >
                            <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                          </button>
                        </div>
                        {isEditingScript && editablePlots.length > 0 ? (
                          <div className="mt-1 mb-1 rounded border border-[#38384a] bg-[#0a0e17] px-2 py-2 space-y-2">
                            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Colores</p>
                            {editablePlots.map((plot) => (
                              <NativePlotColorRow
                                key={plot.id}
                                title={plot.name}
                                kind="line"
                                color={plot.color}
                                width={plot.width}
                                onChange={(patch) => handleScriptPlotChange(script.id, plot.id, patch)}
                              />
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                  {nativeInstances.length > 0 ? (
                    <div className="mt-2 border-t border-[#38384a] pt-2">
                      <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.14em] text-[#ff9800]">Rápidos (Nativos)</p>
                      {nativeInstances.map((inst) => {
                        const def = NATIVE_INDICATORS.find((d) => d.id === inst.indicatorId);
                        const label = def?.label ?? inst.indicatorId;
                        const on = inst.active !== false;
                        const favId = nativeFavoriteId(inst.instanceId);
                        const isEditing = editNativeId === inst.instanceId;
                        const draft = nativeParamsDraft[inst.instanceId] ?? {};
                        return (
                          <div key={inst.instanceId} className="py-0.5">
                            <div className="flex items-center gap-1 text-xs text-zinc-300">
                              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={on}
                                  onChange={() => toggleNativeOnChart(inst, !on)}
                                  className="accent-[#ff9800]"
                                />
                                <span className="truncate">{label}</span>
                              </label>
                              <FavStar
                                starred={favSet.has(favId)}
                                label={label}
                                onClick={() => onToggleFavorite(favId)}
                              />
                              {def ? (
                                <button
                                  type="button"
                                  title="Editar parámetros y colores"
                                  aria-label={`Editar ${label}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setEditNativeId((cur) => (cur === inst.instanceId ? null : inst.instanceId));
                                  }}
                                  className={`shrink-0 rounded p-0.5 hover:bg-white/[0.06] ${isEditing ? "text-[#ff9800]" : "text-zinc-600 hover:text-zinc-300"}`}
                                >
                                  <Pencil className="h-3 w-3" strokeWidth={1.75} />
                                </button>
                              ) : null}
                              <button
                                type="button"
                                title="Eliminar"
                                aria-label={`Eliminar ${label}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  dequeueNativeInstance(inst.instanceId);
                                  setEditNativeId((cur) => cur === inst.instanceId ? null : cur);
                                }}
                                className="shrink-0 p-0.5 text-zinc-600 hover:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                              </button>
                            </div>
                            {isEditing && def ? (
                              <div className="mt-1 mb-1 rounded border border-[#38384a] bg-[#0a0e17] px-2 py-2 space-y-2">
                                {Object.entries(def.defaultParams).map(([key, paramDef]) => {
                                  const val = draft[key] ?? inst.params[key] ?? paramDef.value;
                                  if (paramDef.kind === "select") {
                                    const sp = paramDef as NativeSelectParam;
                                    return (
                                      <div key={key} className="space-y-1">
                                        <span className="font-mono text-[10px] text-[#848e9c]">{sp.label}</span>
                                        <div className="flex gap-1">
                                          {sp.options.map((opt) => (
                                            <button
                                              key={opt.value}
                                              type="button"
                                              onClick={() => handleNativeParamChange(inst.instanceId, key, opt.value)}
                                              className={`flex-1 rounded px-1 py-0.5 font-mono text-[10px] border transition-colors ${
                                                val === opt.value
                                                  ? "border-[#ff9800] bg-[#ff9800]/20 text-white"
                                                  : "border-[#1e222d] text-[#848e9c] hover:text-white hover:border-[#ff9800]/40"
                                              }`}
                                            >
                                              {opt.label}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  }
                                  const np = paramDef as NativeParam;
                                  return (
                                    <div key={key} className="flex items-center gap-2">
                                      <span className="w-24 shrink-0 font-mono text-[10px] text-[#848e9c]">{np.label}</span>
                                      <input
                                        type="range"
                                        min={np.min}
                                        max={np.max}
                                        step={np.step ?? 1}
                                        value={val}
                                        onChange={(e) => handleNativeParamChange(inst.instanceId, key, Number(e.target.value))}
                                        className="h-1 flex-1 cursor-pointer accent-[#ff9800]"
                                      />
                                      <span className="w-7 text-right font-mono text-[11px] text-white">{val}</span>
                                    </div>
                                  );
                                })}
                                {(() => {
                                  const mergedParams = { ...inst.params, ...draft };
                                  const plots = previewNativePlots(def, mergedParams);
                                  if (plots.length === 0) {
                                    return null;
                                  }
                                  return (
                                    <div className={Object.keys(def.defaultParams).length > 0 ? "border-t border-[#38384a] pt-2 space-y-2" : "space-y-2"}>
                                      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Colores</p>
                                      {plots.map((plot) => {
                                        const style = inst.plotStyles?.[plot.key];
                                        const color = style?.color ?? plot.color;
                                        const width = style?.width ?? plot.width;
                                        return (
                                          <NativePlotColorRow
                                            key={plot.key}
                                            title={plot.title}
                                            kind={plot.kind}
                                            color={color}
                                            width={width}
                                            onChange={(patch) =>
                                              handleNativePlotStyleChange(inst.instanceId, plot.key, patch)
                                            }
                                          />
                                        );
                                      })}
                                    </div>
                                  );
                                })()}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
            </div>,
            document.body,
          )
        : null}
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

function NativePlotColorRow({
  title,
  kind,
  color,
  width,
  onChange,
}: {
  title: string;
  kind: NativePlotKind;
  color: string;
  width: number;
  onChange: (patch: { color?: string; width?: number }) => void;
}) {
  const isSignal = kind === "signal_buy" || kind === "signal_sell";
  const isProfile = kind === "profile";
  return (
    <div className="flex items-center gap-2">
      <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-[#848e9c]" title={title}>
        {title}
      </span>
      <input
        type="color"
        aria-label={`Color ${title}`}
        value={hexColor(color)}
        onChange={(event) => onChange({ color: event.target.value })}
        className="h-5 w-7 shrink-0 cursor-pointer rounded border border-[#38384a] bg-transparent"
      />
      {isProfile ? (
        <span className="w-7 font-mono text-[9px] text-zinc-600">perfil</span>
      ) : isSignal ? (
        <span className="w-7 font-mono text-[9px] text-zinc-600">señal</span>
      ) : (
        <>
          <input
            type="number"
            min={0.4}
            max={4}
            step={0.1}
            aria-label={`Grosor ${title}`}
            value={width}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (Number.isFinite(next)) {
                onChange({ width: next });
              }
            }}
            className="h-6 w-12 shrink-0 rounded border border-[#38384a] bg-[#3a3a5c] px-1 font-mono text-[11px] text-white outline-none"
          />
          <span className="w-8 font-mono text-[9px] text-zinc-600">{kind === "hist" ? "hist" : ""}</span>
        </>
      )}
    </div>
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
        className="h-5 w-7 cursor-pointer rounded border border-[#38384a] bg-transparent"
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
          className="h-6 w-full rounded border border-[#38384a] bg-[#3a3a5c] px-1 font-mono text-[11px] text-white outline-none"
        />
      )}
      {area || stroke.kind === "hist" ? (
        <span className="font-mono text-[9px] text-zinc-600">{stroke.kind === "hist" ? "hist" : ""}</span>
      ) : (
        <select
          aria-label={`Estilo ${stroke.label}`}
          value={stroke.line}
          onChange={(event) => onChange({ line: event.target.value as StrokeStyle["line"] })}
          className="h-6 rounded border border-[#38384a] bg-[#3a3a5c] px-1 font-mono text-[10px] text-white outline-none"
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
