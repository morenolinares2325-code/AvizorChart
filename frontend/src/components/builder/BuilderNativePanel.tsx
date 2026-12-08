"use client";

/**
 * Panel de Indicadores Nativos del Builder.
 * Muestra una galería de indicadores pre-construidos que se aplican
 * al gráfico directamente, sin compilación Pine ni TypeScript.
 */

import { useState, useEffect, useCallback } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import {
  NATIVE_INDICATORS,
  NATIVE_SECTIONS,
  type NativeIndicatorDef,
  type NativeParam,
  type NativeSelectParam,
  type AnyNativeParam,
} from "@/lib/builderNativeIndicators";
import {
  applyNativeIndicator,
  removeNativeIndicator,
  queueNativeInstance,
  dequeueNativeInstance,
  type NativeInstance,
} from "@/lib/builderNativeRuntime";

// ─── tipos ────────────────────────────────────────────────────────────────────

interface SavedInstance {
  instanceId: string;
  indicatorId: string;
  label: string;
  params: Record<string, number>;
  active: boolean;
}

const STORAGE_KEY = "avizor_native_indicators_v1";

function loadInstances(): SavedInstance[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as SavedInstance[];
  } catch { /* ignore */ }
  return [];
}

function saveInstances(list: SavedInstance[]): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

function newInstanceId(): string {
  return `native_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// ─── componente param slider ──────────────────────────────────────────────────

function ParamSlider({
  def,
  value,
  onChange,
}: {
  name: string;
  def: NativeParam;
  value: number;
  onChange(v: number): void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-28 shrink-0 font-mono text-[11px] text-[#848e9c]">{def.label}</span>
      <input
        type="range"
        min={def.min}
        max={def.max}
        step={def.step ?? 1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 flex-1 cursor-pointer accent-[#2962ff]"
      />
      <span className="w-8 text-right font-mono text-[12px] text-white">{value}</span>
    </div>
  );
}

// ─── componente param select (iconos / opciones discretas) ───────────────────

function ParamSelect({
  def,
  value,
  onChange,
}: {
  name: string;
  def: NativeSelectParam;
  value: number;
  onChange(v: number): void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-28 shrink-0 font-mono text-[11px] text-[#848e9c]">{def.label}</span>
      <div className="flex flex-1 gap-1">
        {def.options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex-1 rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors border ${
              value === opt.value
                ? "border-[#2962ff] bg-[#2962ff]/20 text-white"
                : "border-[#ddd8c4] text-[#848e9c] hover:text-white hover:border-[#2962ff]/40"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── renderizador genérico de cualquier param ─────────────────────────────────

function AnyParam({
  name,
  def,
  value,
  onChange,
}: {
  name: string;
  def: AnyNativeParam;
  value: number;
  onChange(v: number): void;
}) {
  if (def.kind === "select") {
    return <ParamSelect name={name} def={def} value={value} onChange={onChange} />;
  }
  return <ParamSlider name={name} def={def as NativeParam} value={value} onChange={onChange} />;
}

// ─── tarjeta de instancia activa ──────────────────────────────────────────────

function ActiveCard({
  inst,
  def,
  onRemove,
  onReapply,
  onParamsChange,
}: {
  inst: SavedInstance;
  def: NativeIndicatorDef | undefined;
  onRemove(): void;
  onReapply(): void;
  onParamsChange(params: Record<string, number>): void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [localParams, setLocalParams] = useState<Record<string, number>>(inst.params);

  function handleParamChange(key: string, v: number) {
    const next = { ...localParams, [key]: v };
    setLocalParams(next);
    onParamsChange(next);
  }

  return (
    <div className="rounded-md border border-[#ddd8c4] bg-[var(--panel)]">
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-[#00e676]" />
        <span className="flex-1 font-mono text-[12px] text-white">{inst.label}</span>
        <button
          type="button"
          onClick={onReapply}
          title="Reaplicar al gráfico"
          className="rounded p-1 text-[#848e9c] hover:text-[#2962ff]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setExpanded((x) => !x)}
          className="rounded p-1 text-[#848e9c] hover:text-white"
        >
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={onRemove}
          title="Eliminar"
          className="rounded p-1 text-[#848e9c] hover:text-[#f6465d]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      {expanded && def && (
        <div className="border-t border-[#ddd8c4] px-3 py-2 space-y-2">
          {Object.entries(def.defaultParams).map(([key, paramDef]) => (
            <AnyParam
              key={key}
              name={key}
              def={paramDef}
              value={localParams[key] ?? paramDef.value}
              onChange={(v) => handleParamChange(key, v)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── tarjeta de indicador del catálogo ───────────────────────────────────────

function CatalogCard({
  def,
  onAdd,
}: {
  def: NativeIndicatorDef;
  onAdd(def: NativeIndicatorDef): void;
}) {
  const sectionColors: Record<string, string> = {
    confluencia: "#ff9800",
    tendencia:   "#2962ff",
    osciladores: "#7e57c2",
    volatilidad: "#ef5350",
    volumen:     "#26a69a",
  };
  const color = sectionColors[def.section] ?? "#848e9c";

  return (
    <div
      className="flex cursor-pointer items-start gap-3 rounded-md border border-[#ddd8c4] bg-[var(--panel)] p-3 hover:border-[#2962ff]/50 hover:bg-[var(--panel)]/80 transition-colors"
      onClick={() => onAdd(def)}
    >
      <div className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
      <div className="flex-1 min-w-0">
        <p className="font-mono text-[12px] font-semibold text-white">{def.label}</p>
        <p className="mt-0.5 font-mono text-[10px] text-[#848e9c] leading-relaxed">{def.description}</p>
      </div>
      <button
        type="button"
        className="shrink-0 rounded-md border border-[#2962ff]/40 bg-[#2962ff]/10 p-1.5 text-[#2962ff] hover:bg-[#2962ff]/20"
        onClick={(e) => { e.stopPropagation(); onAdd(def); }}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// ─── panel principal ──────────────────────────────────────────────────────────

export function BuilderNativePanel() {
  const [instances, setInstances] = useState<SavedInstance[]>([]);
  const [status, setStatus] = useState<{ kind: "idle" | "ok" | "error"; text: string }>({
    kind: "idle",
    text: "Selecciona un indicador de la galería y haz clic en + para añadirlo al gráfico.",
  });
  const [activeSection, setActiveSection] = useState<string>("confluencia");

  useEffect(() => {
    setInstances(loadInstances());
  }, []);

  const applyInstance = useCallback((inst: SavedInstance): boolean => {
    const result = applyNativeIndicator({
      instanceId: inst.instanceId,
      indicatorId: inst.indicatorId,
      params: inst.params,
    });
    return result.ok;
  }, []);

  function addIndicator(def: NativeIndicatorDef) {
    const params = Object.fromEntries(
      Object.entries(def.defaultParams).map(([k, v]) => [k, v.value]),
    );
    const inst: SavedInstance = {
      instanceId: newInstanceId(),
      indicatorId: def.id,
      label: def.label,
      params,
      active: true,
    };
    const nativeInst: NativeInstance = { instanceId: inst.instanceId, indicatorId: inst.indicatorId, params: inst.params };
    // Guarda en cola localStorage — se aplica aunque el gráfico no esté abierto
    queueNativeInstance(nativeInst);
    // Intenta aplicar directamente si el gráfico ya está cargado
    const result = applyNativeIndicator(nativeInst);
    const updated = [...instances, inst];
    setInstances(updated);
    saveInstances(updated);
    if (result.ok) {
      setStatus({ kind: "ok", text: `✓ «${def.label}» aplicado al gráfico.` });
    } else {
      setStatus({ kind: "ok", text: `✓ «${def.label}» guardado. Se aplicará al abrir Mega Gráfico.` });
    }
  }

  function removeInstance(instanceId: string) {
    removeNativeIndicator(instanceId);
    dequeueNativeInstance(instanceId);
    const updated = instances.filter((i) => i.instanceId !== instanceId);
    setInstances(updated);
    saveInstances(updated);
    setStatus({ kind: "idle", text: "Indicador eliminado." });
  }

  function reapplyInstance(inst: SavedInstance) {
    const ok = applyInstance(inst);
    setStatus(
      ok
        ? { kind: "ok",   text: `✓ «${inst.label}» reaplicado al gráfico.` }
        : { kind: "error", text: `⚠ No se pudo reaplicar. ¿Está el gráfico abierto?` },
    );
  }

  function updateInstanceParams(instanceId: string, params: Record<string, number>) {
    const updated = instances.map((i) =>
      i.instanceId === instanceId ? { ...i, params } : i,
    );
    setInstances(updated);
    saveInstances(updated);
    // Reaplica inmediatamente con los nuevos params
    const inst = updated.find((i) => i.instanceId === instanceId);
    if (inst) {
      applyNativeIndicator({ instanceId: inst.instanceId, indicatorId: inst.indicatorId, params });
      queueNativeInstance({ instanceId: inst.instanceId, indicatorId: inst.indicatorId, params });
    }
  }

  function reapplyAll() {
    let errors = 0;
    for (const inst of instances) {
      if (!applyInstance(inst)) errors++;
    }
    setStatus(
      errors === 0
        ? { kind: "ok",   text: `✓ ${instances.length} indicador(es) reaplicado(s).` }
        : { kind: "error", text: `⚠ ${errors} indicador(es) no pudieron reaplicarse.` },
    );
  }

  const catalogBySection = NATIVE_SECTIONS.map((sec) => ({
    ...sec,
    items: NATIVE_INDICATORS.filter((ind) => ind.section === sec.id),
  })).filter((s) => s.items.length > 0);

  const toneClass =
    status.kind === "ok"    ? "text-[#0ecb81]" :
    status.kind === "error" ? "text-[#f6465d]" :
                              "text-[#848e9c]";

  return (
    <div className="flex h-full flex-col gap-0 overflow-hidden" style={{ background: "#0a0e17" }}>
      {/* STATUS BAR */}
      <div className="flex shrink-0 items-center gap-2 border-b border-[#ddd8c4] px-4 py-2">
        {status.kind === "ok"    && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0ecb81]" />}
        {status.kind === "error" && <AlertCircle  className="h-3.5 w-3.5 shrink-0 text-[#f6465d]" />}
        <p className={`flex-1 font-mono text-[11px] ${toneClass}`}>{status.text}</p>
        {instances.length > 0 && (
          <button
            type="button"
            onClick={reapplyAll}
            className="shrink-0 inline-flex items-center gap-1 rounded border border-[#ddd8c4] px-2 py-1 font-mono text-[10px] text-[#848e9c] hover:text-white"
          >
            <RefreshCw className="h-3 w-3" />
            Reaplicar todos
          </button>
        )}
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* GALERÍA */}
        <div className="flex w-1/2 flex-col overflow-hidden border-r border-[#ddd8c4]">
          {/* tabs de sección */}
          <div className="flex shrink-0 flex-wrap gap-1 border-b border-[#ddd8c4] p-2">
            {catalogBySection.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  activeSection === sec.id
                    ? "bg-[#2962ff]/20 text-[#2962ff]"
                    : "text-[#848e9c] hover:text-white"
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>
          {/* lista de indicadores */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {catalogBySection
              .find((s) => s.id === activeSection)
              ?.items.map((def) => (
                <CatalogCard key={def.id} def={def} onAdd={addIndicator} />
              ))}
          </div>
        </div>

        {/* ACTIVOS */}
        <div className="flex w-1/2 flex-col overflow-hidden">
          <div className="flex shrink-0 items-center gap-2 border-b border-[#ddd8c4] px-3 py-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#848e9c]">
              Activos ({instances.length})
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {instances.length === 0 ? (
              <p className="mt-8 text-center font-mono text-[11px] text-[#848e9c]">
                Ningún indicador activo.
                <br />
                Añade uno desde la galería.
              </p>
            ) : (
              instances.map((inst) => (
                <ActiveCard
                  key={inst.instanceId}
                  inst={inst}
                  def={NATIVE_INDICATORS.find((d) => d.id === inst.indicatorId)}
                  onRemove={() => removeInstance(inst.instanceId)}
                  onReapply={() => reapplyInstance(inst)}
                  onParamsChange={(params) => updateInstanceParams(inst.instanceId, params)}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
