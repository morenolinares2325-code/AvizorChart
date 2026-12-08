"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, LineChart, RotateCcw, Save, Search, Send } from "lucide-react";
import { ChartIndicatorEditFields } from "@/components/chart/ChartIndicatorEditFields";
import {
  mergeIndicatorPatch,
  type IndicatorSettingsMap,
  type IndicatorStyle,
} from "@/components/chart/chartIndicatorSettings";
import { INDICATOR_GROUPS, INDICATOR_CATALOG_SIZE, catalogItem, type IndicatorId } from "@/components/chart/indicatorCatalog";
import { lciEntry } from "@/components/chart/lciMaster";
import { AVIZOR_NATIVE_IDS } from "@/components/chart/avizorNativeCatalog";
import {
  clearBuilderIndicatorOverride,
  loadBuilderIndicatorOverrides,
  patchBuilderIndicatorOverride,
  queueIndicatorsOnChart,
} from "@/lib/builderCatalogStorage";
import { sendPineToBuilder } from "@/lib/builderInbox";
import { tsFromCatalog, NEW_CUSTOM_INDICATOR_TS } from "@/lib/tsFromCatalog";

const CATPANEL = "#faf8f2"; // background
const CATBG = "#f3f0e6"; // panel ivory

interface BuilderCatalogPanelProps {
  onOpenInEditor: (payload: { name: string; source: string }) => void;
}

export function BuilderCatalogPanel({ onOpenInEditor }: BuilderCatalogPanelProps) {
  const [needle, setNeedle] = useState("");
  const [expanded, setExpanded] = useState<string>("Volume");
  const [selectedId, setSelectedId] = useState<IndicatorId | null>(null);
  const [settings, setSettings] = useState<IndicatorSettingsMap>(() => loadBuilderIndicatorOverrides());
  const [status, setStatus] = useState<{ kind: "idle" | "ok" | "error"; text: string }>({
    kind: "idle",
    text: "Elige un indicador del catálogo, ajusta parámetros y colores, y aplícalo al Mega Gráfico o ábrelo en el editor.",
  });

  useEffect(() => {
    setSettings(loadBuilderIndicatorOverrides());
  }, []);

  const filteredGroups = useMemo(() => {
    const q = needle.trim().toLowerCase();
    if (!q) {
      return INDICATOR_GROUPS;
    }
    return INDICATOR_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => item.label.toLowerCase().includes(q) || item.id.toLowerCase().includes(q),
      ),
    })).filter((group) => group.items.length > 0);
  }, [needle]);

  const selected = selectedId ? catalogItem(selectedId) : undefined;

  const onPatch = useCallback((id: IndicatorId, patch: Partial<IndicatorStyle>) => {
    setSettings((current) => ({
      ...current,
      [id]: mergeIndicatorPatch(current[id], patch),
    }));
  }, []);

  function onSave() {
    if (!selectedId) {
      setStatus({ kind: "error", text: "Selecciona un indicador antes de guardar." });
      return;
    }
    patchBuilderIndicatorOverride(selectedId, settings[selectedId] ?? {});
    setStatus({ kind: "ok", text: `✓ Ajustes de «${selected?.label ?? selectedId}» guardados en el Builder.` });
  }

  function onReset() {
    if (!selectedId) {
      return;
    }
    const next = clearBuilderIndicatorOverride(selectedId);
    setSettings(next);
    setStatus({ kind: "idle", text: "Valores por defecto del catálogo restaurados." });
  }

  function onApplyChart() {
    if (!selectedId) {
      setStatus({ kind: "error", text: "Selecciona un indicador." });
      return;
    }
    const patch = settings[selectedId];
    if (patch && Object.keys(patch).length > 0) {
      patchBuilderIndicatorOverride(selectedId, patch);
    }
    queueIndicatorsOnChart({
      indicators: [selectedId],
      indicatorSettings: patch ? { [selectedId]: patch } : {},
    });
    setStatus({
      kind: "ok",
      text: `✓ «${selected?.label ?? selectedId}» en cola. Abre Mega Gráfico para verlo (o cambia de pestaña si ya está abierto).`,
    });
  }

  function onEditScript() {
    if (!selectedId) {
      onOpenInEditor({ name: "Indicador personalizado", source: NEW_CUSTOM_INDICATOR_TS });
      return;
    }
    const source = tsFromCatalog(selectedId, settings) ?? NEW_CUSTOM_INDICATOR_TS;
    onOpenInEditor({ name: selected?.label ?? selectedId, source });
  }

  function onForkPine() {
    if (!selectedId) {
      return;
    }
    const source = tsFromCatalog(selectedId, settings);
    if (!source) {
      return;
    }
    sendPineToBuilder({ name: selected?.label ?? selectedId, source });
    onOpenInEditor({ name: selected?.label ?? selectedId, source });
  }

  const badgeFor = (id: IndicatorId) => {
    if (AVIZOR_NATIVE_IDS.has(id)) {
      return "Nativo Avizor";
    }
    if (lciEntry(id)) {
      return "LCI";
    }
    return "Catálogo";
  };

  return (
    <div className="flex h-full min-h-0 w-full" style={{ background: CATBG }}>
      <aside
        className="avizor-builder-gold-panel flex w-[min(100%,18rem)] shrink-0 flex-col border-r border-[rgba(196,148,48,0.22)] sm:w-80"
        style={{ background: CATPANEL }}
      >
        <div className="avizor-builder-gold-rim border-b-0 px-3 py-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#848e9c]">Catálogo</p>
          <p className="mt-0.5 font-mono text-[10px] text-[#2962ff]">{INDICATOR_CATALOG_SIZE} indicadores</p>
          <label className="avizor-builder-gold-outline mt-2 flex h-8 items-center gap-2 rounded-md bg-[var(--background)] border border-[#ddd8c4] px-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#848e9c]" />
            <input
              value={needle}
              onChange={(e) => setNeedle(e.target.value)}
              placeholder="Buscar…"
              className="min-w-0 flex-1 bg-transparent font-mono text-[12px] text-[#2a2418] outline-none placeholder:text-[#8a7a60]"
            />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {filteredGroups.map((group) => {
            const open = expanded === group.id;
            return (
              <div key={group.id} className="mb-1">
                <button
                  type="button"
                  onClick={() => setExpanded((c) => (c === group.id ? "" : group.id))}
                  className="flex w-full items-center gap-1 rounded px-1.5 py-1.5 font-mono text-[11px] uppercase tracking-wide text-[#8a7a60] hover:bg-[var(--border)]/30 hover:text-[#2a2418]"
                >
                  {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  {group.label}
                  <span className="ml-auto text-[10px] text-zinc-600">{group.items.length}</span>
                </button>
                {open ? (
                  <ul className="mb-2 ml-1 space-y-0.5 border-l border-[#ddd8c4] pl-2">
                    {group.items.map((item) => {
                      const active = selectedId === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            className={`w-full rounded px-2 py-1.5 text-left font-mono text-[11px] ${
                              active
                                ? "bg-[#2962ff]/20 text-[#2a2418]"
                                : "text-[#8a7a60] hover:bg-white/[0.05]"
                            }`}
                          >
                            {item.label}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
        <div>
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              onOpenInEditor({ name: "Indicador nuevo", source: NEW_CUSTOM_INDICATOR_TS });
            }}
            className="w-full border-t border-[#ddd8c4] px-3 py-2.5 text-left font-mono text-[11px] text-[#2962ff] hover:bg-[#2962ff]/10"
          >
            + Nuevo indicador (TypeScript)
          </button>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header
          className="avizor-builder-gold-rim flex flex-wrap items-center gap-2 px-4 py-3"
          style={{ background: CATPANEL }}
        >
          {selected ? (
            <>
              <LineChart className="h-4 w-4 text-[#2962ff]" />
              <div>
                <h2 className="font-mono text-[14px] font-semibold text-[#2a2418]">{selected.label}</h2>
                <p className="font-mono text-[10px] text-[#848e9c]">
                  {badgeFor(selected.id)} · {selected.pane === "overlay" ? "Overlay" : "Panel"} · {selected.id}
                </p>
              </div>
            </>
          ) : (
            <p className="font-mono text-[12px] text-[#848e9c]">Selecciona un indicador a la izquierda</p>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!selectedId}
              onClick={onReset}
              className="avizor-builder-gold-btn inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 font-mono text-[11px] font-medium uppercase tracking-wide"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-200/80" />
              Restablecer
            </button>
            <button
              type="button"
              disabled={!selectedId}
              onClick={onSave}
              className="avizor-builder-gold-btn inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 font-mono text-[11px] font-medium uppercase tracking-wide"
            >
              <Save className="h-3.5 w-3.5 text-amber-200/80" />
              Guardar
            </button>
            <button
              type="button"
              disabled={!selectedId}
              onClick={onEditScript}
              className="avizor-builder-gold-btn inline-flex h-10 items-center gap-1.5 rounded-lg border-[rgba(41,98,255,0.45)] bg-[#2962ff]/20 px-3.5 font-mono text-[11px] font-medium uppercase tracking-wide text-[#2a2418] hover:border-[rgba(41,98,255,0.65)]"
            >
              Editor TS
            </button>
            <button
              type="button"
              disabled={!selectedId}
              onClick={onApplyChart}
              className="avizor-builder-gold-btn inline-flex h-10 items-center gap-1.5 rounded-lg border-[rgba(14,203,129,0.45)] bg-[#0ecb81]/15 px-3.5 font-mono text-[11px] font-medium uppercase tracking-wide text-emerald-700 hover:border-[rgba(14,203,129,0.65)]"
            >
              <Send className="h-3.5 w-3.5" />
              Aplicar al gráfico
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {selectedId && selected ? (
            <div className="mx-auto max-w-lg space-y-4">
              <div className="avizor-builder-gold-outline rounded-lg bg-[var(--panel)] p-4">
                <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  Parámetros y paleta
                </p>
                <ChartIndicatorEditFields
                  id={selectedId}
                  settings={settings}
                  onPatch={onPatch}
                  maxStrokes={6}
                />
              </div>
              <p className="font-mono text-[11px] leading-relaxed text-[#848e9c]">
                Los indicadores <span className="text-[#8a7a60]">LCI</span> usan el motor Deepentropy en
                el gráfico: aquí puedes fijar colores y periodos sin tocar código. Para lógica nueva, pulsa{" "}
                <span className="text-[#2962ff]">Editor TS</span> o crea un indicador desde cero.
              </p>
              {selectedId ? (
                <button
                  type="button"
                  onClick={onForkPine}
                  className="font-mono text-[10px] text-[#8a7a60] underline decoration-dotted hover:text-[#1a56a0]"
                >
                  Cargar plantilla en el editor (incluye referencia Pine si existe)
                </button>
              ) : null}
            </div>
          ) : (
            <div className="flex h-full min-h-[12rem] flex-col items-center justify-center gap-2 text-center">
              <p className="font-mono text-[13px] text-[#8a7a60]">IDE Builder · Catálogo</p>
              <p className="max-w-md font-mono text-[11px] leading-relaxed text-[#848e9c]">
                Modifica RSI, MACD, 24H Vol y el resto del catálogo; guarda perfiles locales y envíalos al Mega Gráfico con un clic.
              </p>
            </div>
          )}
        </div>

        <footer className="avizor-builder-gold-rim border-b-0 border-t border-[rgba(196,148,48,0.28)] px-4 py-2" style={{ background: CATPANEL }}>
          <p
            className={`font-mono text-[11px] ${
              status.kind === "ok" ? "text-[#0ecb81]" : status.kind === "error" ? "text-[#f6465d]" : "text-[#848e9c]"
            }`}
          >
            {status.text}
          </p>
        </footer>
      </div>
    </div>
  );
}
