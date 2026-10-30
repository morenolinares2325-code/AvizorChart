"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Copy, Play, Wrench } from "lucide-react";
import { loadBuilderDraft, saveBuilderDraft } from "@/lib/builderDraftStorage";
import { BuilderCodeEditor } from "@/components/builder/BuilderCodeEditor";
import { BuilderIndicatorList, indicatorRecordKey } from "@/components/builder/BuilderIndicatorList";
import { BuilderLibraryPanel } from "@/components/builder/BuilderLibraryPanel";
import { DevTechAvatar } from "@/components/builder/DevTechAvatar";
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
  "Pega el TypeScript listo, ponle nombre y pulsa Compilar. El indicador aparecerá en el gráfico activo o quedará en biblioteca.";

const BUILDER_BG = "#0A0E17";
const BUILDER_PANEL = "#0D1322";

export function OakScriptBuilder() {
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
        text: `Código de ${inbox.name} cargado desde el gráfico. Revisa el nombre y compila.`,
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
      text: `Indicador «${record.nombre}» cargado en el editor. Edita y vuelve a compilar o pulsa Activar.`,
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
      text: "✓ Autocorregido: imports, interfaces y tipos TS eliminados para compilación local.",
    });
  }

  function onCompile(nextSource = source) {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Escribe un nombre para el indicador antes de compilar");
      return;
    }
    if (!nextSource.trim()) {
      setError("El editor está vacío. Pega el código del indicador.");
      return;
    }

    setStatus({ kind: "busy", text: "Compilando script localmente…" });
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
          text: `✓ «${trimmedName}» compilado y ejecutado en el gráfico activo. Código conservado en el editor.`,
        });
      } else if (result.scriptId) {
        setStatus({
          kind: "ok",
          text: `✓ «${trimmedName}» guardado y encolado para Mega Gráfico (DSL). Abre el gráfico para verlo.`,
        });
      } else {
        setStatus({
          kind: "ok",
          text: `✓ «${trimmedName}» en biblioteca (${result.libraryTotal}). Abre Mega Gráfico: se aplicará al cargar.`,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error inesperado al compilar.";
      setError(message);
    }
  }

  function onActivateFromLibrary(record: CustomIndicatorRecord) {
    setStatus({ kind: "busy", text: "Activando indicador…" });
    try {
      const result = activateOakScriptFromLibrary(record);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      refreshLibrary();
      setLibraryOpen(false);
      if (result.ranLive) {
        setStatus({ kind: "ok", text: `✓ «${record.nombre}» activo en el gráfico` });
      } else {
        setStatus({
          kind: "ok",
          text: `✓ «${record.nombre}» en cola. Abre Mega Gráfico para ejecutarlo en el chart.`,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo activar el indicador.";
      setError(message);
    }
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(source);
      setCopyLabel("¡Copiado!");
      window.setTimeout(() => setCopyLabel("Copiar"), 2000);
      setStatus({ kind: "ok", text: "✓ Código copiado al portapapeles" });
    } catch {
      setError("No pude copiar al portapapeles. Prueba Ctrl+C.");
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
    <div className="relative flex h-full w-full flex-col overflow-hidden" style={{ background: BUILDER_BG }}>
      <header
        className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[#1e222d] px-6 py-3"
        style={{ background: BUILDER_PANEL }}
      >
        <nav className="flex items-center gap-1 rounded-md border border-[#1e222d] bg-black/30 p-0.5">
          <span className="inline-flex h-11 items-center rounded px-3 font-mono text-[11px] uppercase tracking-[0.12em] bg-[#2962ff]/20 text-[#2962ff]">
            Editor TypeScript
          </span>
        </nav>
        <label className="flex min-w-[14rem] flex-1 items-center gap-2 rounded-md border border-[#1e222d] bg-black/30 px-3 py-1.5">
          <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.16em] text-[#848e9c]">
            Nombre
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            placeholder="Nombre del indicador personalizado..."
            className="h-6 min-w-0 flex-1 bg-transparent font-mono text-[13px] text-white outline-none placeholder:text-[#848e9c]"
          />
        </label>
        <button
          type="button"
          onClick={() => onCompile()}
          disabled={status.kind === "busy"}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-[#2962ff]/50 bg-[#2962ff]/15 px-4 font-mono text-[12px] font-semibold uppercase tracking-[0.14em] text-[#2962ff] hover:bg-[#2962ff]/25 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          Compilar Script
        </button>
        <button
          type="button"
          onClick={onAutocorrect}
          disabled={status.kind === "busy"}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-[#1e222d] px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-[#848e9c] hover:border-[#848e9c]/50 hover:text-white disabled:opacity-50"
          title="Autocorregir"
        >
          <Wrench className="h-3.5 w-3.5" />
          Autocorregir
        </button>
        <button
          type="button"
          onClick={() => {
            refreshLibrary();
            setLibraryOpen(true);
          }}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-[#1e222d] px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-[#848e9c] hover:text-white"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Biblioteca
        </button>
        <button
          type="button"
          onClick={() => void onCopy()}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-[#1e222d] px-3 font-mono text-[11px] text-[#848e9c] hover:text-white"
        >
          <Copy className="h-3.5 w-3.5" />
          {copyLabel}
        </button>
        <p className="font-mono text-[10px] text-[#848e9c]">{libraryCount} en biblioteca</p>
        <Link
          href="/grafico"
          className="inline-flex h-10 items-center rounded-md border border-[#1e222d] px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-[#848e9c] hover:text-white"
        >
          Mega Gráfico
        </Link>
      </header>

      <section className="flex min-h-0 flex-1" style={{ background: BUILDER_BG }}>
        <aside
          className="flex w-[min(100%,17.5rem)] shrink-0 flex-col border-r border-[#1e222d] sm:w-72"
          style={{ background: BUILDER_PANEL }}
        >
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#1e222d] px-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#848e9c]">Indicadores creados</p>
            <span className="font-mono text-[10px] text-[#2962ff]">{libraryCount}</span>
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
          <div
            className="flex h-8 shrink-0 items-center justify-between gap-3 border-b border-[#1e222d] px-3"
            style={{ background: BUILDER_PANEL }}
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#848e9c]">
              TypeScript / Lightweight-Charts
            </p>
            <p className="truncate font-mono text-[10px] text-[#848e9c]">
              {status.kind === "error"
                ? "Revisa el código y pulsa Autocorregir o Compilar"
                : "Pega Trend Lines v2, HEMA u otro script · Nombre · Compilar"}
            </p>
          </div>
          <BuilderCodeEditor
            value={source}
            onChange={setSource}
            placeholder={`Pega aquí el código TypeScript del indicador...
(Usa chart y data — se conecta a window.avizorChart en Mega Gráfico)`}
          />
        </div>
      </section>

      <footer
        className="flex h-16 shrink-0 items-center gap-3 border-t border-[#1e222d] px-4"
        style={{ background: BUILDER_PANEL }}
      >
        <DevTechAvatar size={40} glow={status.kind === "error" || status.kind === "busy"} />
        <pre className={`min-w-0 flex-1 overflow-auto font-mono text-[12px] leading-5 ${tone}`}>
          {status.kind === "idle" ? IDLE_STATUS : status.text}
        </pre>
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
