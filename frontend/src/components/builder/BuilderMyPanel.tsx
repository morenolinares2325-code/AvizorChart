"use client";

/**
 * BuilderMyPanel – «Creados»: vista unificada de todos los indicadores
 * creados/modificados en el Builder (scripts de código + indicadores
 * rápidos sin código). Permite activarlos en el gráfico, editarlos o
 * borrarlos desde un único sitio.
 */

import { Braces, Layers, Play, Trash2, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { NATIVE_INDICATORS } from "@/lib/builderNativeIndicators";
import { dequeueNativeInstance } from "@/lib/builderNativeRuntime";
import type { NativeInstance } from "@/lib/builderNativeRuntime";
import { loadSavedScripts, removeSavedScript } from "@/lib/scriptLibrary";
import type { SavedScript } from "@/lib/scriptLibrary";
import { runIndicatorOnActiveChart } from "@/lib/oakScriptBuilderRuntime";

const NATIVE_KEY = "avizor.native.pending.v1";

type ItemKind = "script" | "native";
interface UnifiedItem {
  id: string;
  label: string;
  kind: ItemKind;
  raw: SavedScript | NativeInstance;
}

interface BuilderMyPanelProps {
  onEditScript?: (id: string) => void;
}

export function BuilderMyPanel({ onEditScript }: BuilderMyPanelProps) {
  const [scripts, setScripts] = useState<SavedScript[]>([]);
  const [natives, setNatives] = useState<NativeInstance[]>([]);
  const [activateMsg, setActivateMsg] = useState<{ id: string; ok: boolean; text: string } | null>(null);

  function reload() {
    setScripts(loadSavedScripts());
    try {
      const raw = window.localStorage.getItem(NATIVE_KEY);
      setNatives(raw ? (JSON.parse(raw) as NativeInstance[]) : []);
    } catch {
      setNatives([]);
    }
  }

  useEffect(() => {
    reload();
    window.addEventListener("avizor-native-indicators", reload);
    return () => window.removeEventListener("avizor-native-indicators", reload);
  }, []);

  const items: UnifiedItem[] = [
    ...scripts.map((s) => ({ id: s.id, label: s.name, kind: "script" as ItemKind, raw: s })),
    ...natives.map((n) => {
      const def = NATIVE_INDICATORS.find((d) => d.id === n.indicatorId);
      return { id: n.instanceId, label: def?.label ?? n.indicatorId, kind: "native" as ItemKind, raw: n };
    }),
  ].sort((a, b) => a.label.localeCompare(b.label));

  function removeItem(item: UnifiedItem) {
    if (item.kind === "script") {
      removeSavedScript(item.id);
      setScripts(loadSavedScripts());
    } else {
      dequeueNativeInstance(item.id);
    }
  }

  function activateItem(item: UnifiedItem) {
    if (item.kind !== "script") {
      return;
    }
    const script = item.raw as SavedScript;
    const result = runIndicatorOnActiveChart(script.source);
    setActivateMsg(
      result.ok
        ? { id: item.id, ok: true, text: result.ranLive ? "✓ Activo en el gráfico" : "✓ En cola para el gráfico" }
        : { id: item.id, ok: false, text: `⚠ ${result.message}` },
    );
    window.setTimeout(() => setActivateMsg((current) => (current?.id === item.id ? null : current)), 3500);
  }

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
          Indicadores creados — {items.length}
        </p>
        <p className="mt-0.5 font-mono text-[11px] text-zinc-600">
          Todo lo que compilas en Código, o creas en Rápidos, aparece aquí.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#ddd8c4] p-6 text-center">
          <p className="font-mono text-[11px] text-zinc-600">
            Todavía no has creado ningún indicador.
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-700">
            Ve a la pestaña <span className="text-[#2962ff]">Código</span>, pega o escribe tu indicador y pulsa
            Compilar.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#ddd8c4] rounded-lg border border-[#ddd8c4] bg-[var(--background)]">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 px-4 py-3">
              <span className="shrink-0">
                {item.kind === "native" ? (
                  <Layers className="h-4 w-4 text-[#ff9800]" strokeWidth={1.75} />
                ) : (
                  <Braces className="h-4 w-4 text-[#2962ff]" strokeWidth={1.75} />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-[#2a2418]">{item.label}</span>
              {activateMsg?.id === item.id ? (
                <span
                  className={`shrink-0 font-mono text-[10px] ${activateMsg.ok ? "text-[#0ecb81]" : "text-[#f6465d]"}`}
                >
                  {activateMsg.text}
                </span>
              ) : (
                <span
                  className={`font-mono text-[9px] uppercase tracking-wide ${
                    item.kind === "native" ? "text-[#ff9800]" : "text-[#2962ff]"
                  }`}
                >
                  {item.kind === "native" ? "nativo" : "script"}
                </span>
              )}
              {item.kind === "script" ? (
                <button
                  type="button"
                  title="Activar en el gráfico"
                  onClick={() => activateItem(item)}
                  className="shrink-0 rounded p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-[#0ecb81]"
                >
                  <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              ) : null}
              {item.kind === "script" && onEditScript ? (
                <button
                  type="button"
                  title="Modificar código"
                  onClick={() => onEditScript(item.id)}
                  className="shrink-0 rounded p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-[#2962ff]"
                >
                  <Zap className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              ) : null}
              <button
                type="button"
                title="Eliminar"
                onClick={() => removeItem(item)}
                className="shrink-0 rounded p-1 text-zinc-600 hover:bg-white/[0.06] hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// touch 1796698240
