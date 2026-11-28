"use client";

/**
 * BuilderMyPanel – vista unificada de todos los indicadores creados/modificados
 * en el Builder: scripts TypeScript + indicadores nativos (Rápidos).
 * Se muestra en la pestaña "Mis Indicadores" de BuilderWorkspace.
 */

import { Braces, Layers, Trash2, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { NATIVE_INDICATORS } from "@/lib/builderNativeIndicators";
import { dequeueNativeInstance } from "@/lib/builderNativeRuntime";
import type { NativeInstance } from "@/lib/builderNativeRuntime";
import { loadSavedScripts, removeSavedScript } from "@/lib/scriptLibrary";
import type { SavedScript } from "@/lib/scriptLibrary";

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

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
          Indicadores Builder activos — {items.length}
        </p>
        <p className="mt-0.5 font-mono text-[11px] text-zinc-600">
          Scripts TypeScript compilados + indicadores nativos (Rápidos).
        </p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#38384a] p-6 text-center">
          <p className="font-mono text-[11px] text-zinc-600">
            Todavía no has creado ningún indicador Builder.
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-700">
            Usa la pestaña <span className="text-[#2962ff]">TypeScript</span> para scripts o{" "}
            <span className="text-[#ff9800]">Rápidos</span> para indicadores nativos.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#38384a] rounded-lg border border-[#38384a] bg-[#1a1a2e]">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 px-4 py-3">
              <span className="shrink-0">
                {item.kind === "native" ? (
                  <Layers className="h-4 w-4 text-[#ff9800]" strokeWidth={1.75} />
                ) : (
                  <Braces className="h-4 w-4 text-[#2962ff]" strokeWidth={1.75} />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-white">{item.label}</span>
              <span
                className={`font-mono text-[9px] uppercase tracking-wide ${
                  item.kind === "native" ? "text-[#ff9800]" : "text-[#2962ff]"
                }`}
              >
                {item.kind === "native" ? "nativo" : "script"}
              </span>
              {item.kind === "script" && onEditScript ? (
                <button
                  type="button"
                  title="Editar en TypeScript"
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
