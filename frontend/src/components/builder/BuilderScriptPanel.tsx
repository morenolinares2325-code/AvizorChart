"use client";

import { useEffect, useState } from "react";
import { BookOpen, Copy, Play, Wrench } from "lucide-react";
import { loadBuilderDraft, saveBuilderDraft } from "@/lib/builderDraftStorage";
import { BuilderCodeEditor } from "@/components/builder/BuilderCodeEditor";
import { BuilderIndicatorList, indicatorRecordKey } from "@/components/builder/BuilderIndicatorList";
import { BuilderLibraryPanel } from "@/components/builder/BuilderLibraryPanel";
import { takeBuilderInbox } from "@/lib/builderInbox";
import {
  CUSTOM_INDICATORS_EVENT,
  loadCustomIndicators,
  type CustomIndicatorRecord,
} from "@/lib/customIndicatorsLibrary";
import {
  activateOakScriptFromLibrary,
  autocorrectIndicatorSource,
  compileOakScriptIndicator,
} from "@/lib/oakScriptBuilderRuntime";

type StatusKind = "idle" | "busy" | "ok" | "error";

const IDLE_STATUS =
  "Pega TypeScript, asigna nombre y compila. El script se guarda en biblioteca y puede ejecutarse en Mega Gráfico.";

const BUILDER_BG = "#0A0E17";
const BUILDER_PANEL = "#0D1322";

export interface BuilderScriptPayload {
  name: string;
  source: string;
}

interface BuilderScriptPanelProps {
  /** Carga desde catálogo u otra pestaña del workspace. */
  inject?: BuilderScriptPayload | null;
  injectNonce?: number;
}

export function BuilderScriptPanel({ inject, injectNonce = 0 }: BuilderScriptPanelProps) {
  const [name, setName] = useState("");
  const [source, setSource] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState<CustomIndicatorRecord[]>([]);
  const [copyLabel, setCopyLabel] = useState("Copiar");
  const [status, setStatus] = useState<{ kind: StatusKind; text: string }>({
    kind: "idle",
    text: IDLE_STATUS,
  });
  const [libraryCount, setLibraryCount] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  function refreshLibrary() {
    const items = loadCustomIndicators();
    setLibraryItems(items);
    setLibraryCount(items.length);
  }

  useEffect(() => {
    refreshLibrary();
    const inbox = takeBuilderInbox();
    if (inbox) {
      setName(inbox.name);
      setSource(inbox.source);
      setStatus({
        kind: "idle",
        text: `Plantilla «${inbox.name}» cargada desde el gráfico. Revisa y compila.`,
      });
      return;
    }
    const draft = loadBuilderDraft();
    if (draft?.source.trim() || draft?.name.trim()) {
      setName(draft.name);
      setSource(draft.source);
    }
  }, []);

  useEffect(() => {
    if (!inject?.source.trim()) {
      return;
    }
    setName(inject.name);
    setSource(inject.source);
    setStatus({ kind: "idle", text: `Plantilla «${inject.name}» cargada desde el catálogo.` });
  }, [inject, injectNonce]);

  useEffect(() => {
    saveBuilderDraft({ name, source });
  }, [name, source]);

  useEffect(() => {
    refreshLibrary();
    const onStorage = () => refreshLibrary();
    window.addEventListener(CUSTOM_INDICATORS_EVENT, onStorage);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CUSTOM_INDICATORS_EVENT, onStorage);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function setError(message: string) {
    setStatus({ kind: "error", text: `⚠ ${message}` });
  }

  function selectIndicator(record: CustomIndicatorRecord) {
    setName(record.nombre);
    setSource(record.codigo);
    setSelectedKey(indicatorRecordKey(record));
    setStatus({
      kind: "idle",
      text: `Indicador «${record.nombre}» en el editor. Edita y vuelve a compilar.`,
    });
  }

  function onAutocorrect() {
    if (!source.trim()) {
      setError("No hay código que autocorregir.");
      return;
    }
    const fixed = autocorrectIndicatorSource(source);
    setSource(fixed);
    setStatus({
      kind: "ok",
      text: "✓ Autocorregido para compilación local.",
    });
  }

  function onCompile(nextSource = source) {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Escribe un nombre antes de compilar");
      return;
    }
    if (!nextSource.trim()) {
      setError("El editor está vacío.");
      return;
    }

    setStatus({ kind: "busy", text: "Compilando…" });
    try {
      const result = compileOakScriptIndicator(nextSource, trimmedName);
      if (!result.ok) {
        setError(result.message);
        return;
      }

      if (result.preparedSource !== nextSource) {
        setSource(result.preparedSource);
      }
      refreshLibrary();
      const latest = loadCustomIndicators().find((row) => row.nombre === trimmedName);
      if (latest) {
        setSelectedKey(indicatorRecordKey(latest));
      }
      if (result.ranLive) {
        setStatus({
          kind: "ok",
          text: `✓ «${trimmedName}» compilado y activo en el gráfico abierto.`,
        });
      } else if (result.scriptId) {
        setStatus({
          kind: "ok",
          text: `✓ «${trimmedName}» guardado. Abre Mega Gráfico para verlo.`,
        });
      } else {
        setStatus({
          kind: "ok",
          text: `✓ «${trimmedName}» en biblioteca (${result.libraryTotal}).`,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error al compilar.";
      setError(message);
    }
  }

  function onActivateFromLibrary(record: CustomIndicatorRecord) {
    setStatus({ kind: "busy", text: "Activando…" });
    try {
      const result = activateOakScriptFromLibrary(record);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      refreshLibrary();
      setLibraryOpen(false);
      setStatus({
        kind: "ok",
        text: result.ranLive ? `✓ «${record.nombre}» activo` : `✓ «${record.nombre}» en cola para el gráfico`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo activar.";
      setError(message);
    }
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(source);
      setCopyLabel("¡Copiado!");
      window.setTimeout(() => setCopyLabel("Copiar"), 2000);
    } catch {
      setError("No pude copiar al portapapeles.");
    }
  }

  const tone =
    status.kind === "ok"
      ? "text-[#0ecb81]"
      : status.kind === "error"
        ? "text-[#f6465d]"
        : status.kind === "busy"
          ? "text-[#2962ff]"
          : "text-[#848e9c]";

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={{ background: BUILDER_BG }}>
      <div
        className="avizor-builder-gold-rim flex flex-wrap items-center gap-2.5 px-4 py-2.5"
        style={{ background: "#2e2e48" }}
      >
        <label className="avizor-builder-gold-outline flex min-w-[14rem] flex-1 items-center gap-2.5 rounded-lg bg-[#3a3a5c] px-3 py-2">
          <span className="shrink-0 font-mono text-[11px] font-medium uppercase tracking-wide text-[#C8CCF0]">
            Nombre
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Mi indicador…"
            className="h-7 min-w-0 flex-1 bg-transparent font-mono text-[14px] text-white outline-none placeholder:text-zinc-500"
          />
        </label>
        <button
          type="button"
          onClick={() => onCompile()}
          disabled={status.kind === "busy"}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-amber-400/35 bg-[#2962ff] px-4 font-mono text-[12px] font-semibold text-white shadow-[0_0_18px_rgba(251,191,36,0.12)] hover:bg-[#3d7aff] disabled:opacity-50"
        >
          <Play className="h-4 w-4" />
          Compilar
        </button>
        <button
          type="button"
          onClick={onAutocorrect}
          disabled={status.kind === "busy"}
          className="avizor-builder-gold-btn inline-flex h-10 items-center gap-2 rounded-lg px-3.5 font-mono text-[12px] font-medium disabled:opacity-50"
        >
          <Wrench className="h-4 w-4 text-amber-200/85" />
          Autocorregir
        </button>
        <button
          type="button"
          onClick={() => {
            refreshLibrary();
            setLibraryOpen(true);
          }}
          className="avizor-builder-gold-btn inline-flex h-10 items-center gap-2 rounded-lg px-3.5 font-mono text-[12px] font-medium"
        >
          <BookOpen className="h-4 w-4 text-amber-200/85" />
          Biblioteca ({libraryCount})
        </button>
        <button
          type="button"
          onClick={() => void onCopy()}
          className="avizor-builder-gold-btn inline-flex h-10 items-center gap-2 rounded-lg px-3.5 font-mono text-[12px] font-medium"
        >
          <Copy className="h-4 w-4 text-amber-200/85" />
          {copyLabel}
        </button>
      </div>

      <section className="flex min-h-0 flex-1">
        <aside
          className="flex w-[min(100%,17.5rem)] shrink-0 flex-col border-r border-[#1e222d] sm:w-72"
          style={{ background: BUILDER_PANEL }}
        >
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#1e222d] px-3">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wide text-[#C8CCF0]">Mis scripts</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <BuilderIndicatorList
              items={libraryItems}
              selectedKey={selectedKey}
              busy={status.kind === "busy"}
              onSelect={selectIndicator}
              onActivate={onActivateFromLibrary}
              onRefresh={() => {
                refreshLibrary();
                if (selectedKey && !loadCustomIndicators().some((row) => indicatorRecordKey(row) === selectedKey)) {
                  setSelectedKey(null);
                }
              }}
            />
          </div>
        </aside>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <BuilderCodeEditor
            value={source}
            onChange={setSource}
            placeholder="TypeScript para Lightweight Charts — chart y data en Mega Gráfico"
          />
        </div>
      </section>

      <footer
        className="avizor-builder-gold-rim flex min-h-[3.25rem] shrink-0 items-center border-b-0 border-t border-[rgba(196,148,48,0.28)] px-4 py-2"
        style={{ background: "#2e2e48" }}
      >
        <p className={`min-w-0 flex-1 font-mono text-[13px] leading-snug ${tone}`}>
          {status.kind === "idle" ? IDLE_STATUS : status.text}
        </p>
      </footer>

      <BuilderLibraryPanel
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        items={libraryItems}
        selectedKey={selectedKey}
        onSelect={selectIndicator}
        onRefresh={refreshLibrary}
        onActivate={onActivateFromLibrary}
        busy={status.kind === "busy"}
      />
    </div>
  );
}
