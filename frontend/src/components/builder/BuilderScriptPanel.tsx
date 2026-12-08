"use client";

import { useEffect, useState } from "react";
import { Copy, LayoutTemplate, Play, Wrench, Zap } from "lucide-react";
import { loadBuilderDraft, saveBuilderDraft } from "@/lib/builderDraftStorage";
import { BuilderCodeEditor } from "@/components/builder/BuilderCodeEditor";
import { takeBuilderInbox } from "@/lib/builderInbox";
import {
  autocorrectIndicatorSource,
  compileOakScriptIndicator,
} from "@/lib/oakScriptBuilderRuntime";

type StatusKind = "idle" | "busy" | "ok" | "error";

const IDLE_STATUS =
  "Pega o escribe el código, asigna un nombre y pulsa Compilar. Queda guardado en «Creados» y listo para activar en Mega Gráfico.";

const BUILDER_BG = "#0A0E17";

export interface BuilderScriptPayload {
  name: string;
  source: string;
}

interface BuilderScriptPanelProps {
  /** Carga desde Creados, catálogo u otra pestaña del workspace. */
  inject?: BuilderScriptPayload | null;
  injectNonce?: number;
  /** Abre el panel lateral de plantillas (catálogo o indicadores rápidos sin código). */
  onOpenTemplates?: (kind: "catalog" | "native") => void;
}

export function BuilderScriptPanel({ inject, injectNonce = 0, onOpenTemplates }: BuilderScriptPanelProps) {
  const [name, setName] = useState("");
  const [source, setSource] = useState("");
  const [copyLabel, setCopyLabel] = useState("Copiar");
  const [status, setStatus] = useState<{ kind: StatusKind; text: string }>({
    kind: "idle",
    text: IDLE_STATUS,
  });

  useEffect(() => {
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
    setStatus({ kind: "idle", text: `«${inject.name}» cargado en el editor. Revisa y compila.` });
  }, [inject, injectNonce]);

  useEffect(() => {
    saveBuilderDraft({ name, source });
  }, [name, source]);

  function setError(message: string) {
    setStatus({ kind: "error", text: `⚠ ${message}` });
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
      if (result.ranLive) {
        setStatus({
          kind: "ok",
          text: `✓ «${trimmedName}» compilado, activo en el gráfico y guardado en Creados.`,
        });
      } else {
        setStatus({
          kind: "ok",
          text: `✓ «${trimmedName}» guardado en Creados. Actívalo ahí o abre Mega Gráfico.`,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error al compilar.";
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
        style={{ background: "var(--panel)" }}
      >
        <label className="avizor-builder-gold-outline flex min-w-[14rem] flex-1 items-center gap-2.5 rounded-lg bg-[var(--panel)] px-3 py-2">
          <span className="shrink-0 font-mono text-[11px] font-medium uppercase tracking-wide text-[#2a2418]">
            Nombre
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Mi indicador…"
            className="h-7 min-w-0 flex-1 bg-transparent font-mono text-[14px] text-white outline-none placeholder:text-[#8a7a60]/80"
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
          onClick={() => void onCopy()}
          className="avizor-builder-gold-btn inline-flex h-10 items-center gap-2 rounded-lg px-3.5 font-mono text-[12px] font-medium"
        >
          <Copy className="h-4 w-4 text-amber-200/85" />
          {copyLabel}
        </button>
        <span className="mx-1 h-6 w-px bg-[rgba(196,148,48,0.28)]" />
        <button
          type="button"
          onClick={() => onOpenTemplates?.("catalog")}
          className="avizor-builder-gold-btn inline-flex h-10 items-center gap-2 rounded-lg px-3.5 font-mono text-[12px] font-medium"
        >
          <LayoutTemplate className="h-4 w-4 text-amber-200/85" />
          Plantillas
        </button>
        <button
          type="button"
          onClick={() => onOpenTemplates?.("native")}
          className="avizor-builder-gold-btn inline-flex h-10 items-center gap-2 rounded-lg px-3.5 font-mono text-[12px] font-medium"
        >
          <Zap className="h-4 w-4 text-amber-200/85" />
          Rápidos
        </button>
      </div>

      <section className="flex min-h-0 flex-1">
        <BuilderCodeEditor
          value={source}
          onChange={setSource}
          placeholder="TypeScript para Lightweight Charts — chart y data en Mega Gráfico"
        />
      </section>

      <footer
        className="avizor-builder-gold-rim flex min-h-[3.25rem] shrink-0 items-center border-b-0 border-t border-[rgba(196,148,48,0.28)] px-4 py-2"
        style={{ background: "var(--panel)" }}
      >
        <p className={`min-w-0 flex-1 font-mono text-[13px] leading-snug ${tone}`}>
          {status.kind === "idle" ? IDLE_STATUS : status.text}
        </p>
      </footer>
    </div>
  );
}

// touch 1796698240
