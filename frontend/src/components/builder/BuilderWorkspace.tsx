"use client";

import Link from "next/link";
import { useState } from "react";
import { Braces, FolderOpen, X } from "lucide-react";
import { BuilderCatalogPanel } from "@/components/builder/BuilderCatalogPanel";
import { BuilderMyPanel } from "@/components/builder/BuilderMyPanel";
import { BuilderNativePanel } from "@/components/builder/BuilderNativePanel";
import { BuilderScriptPanel, type BuilderScriptPayload } from "@/components/builder/BuilderScriptPanel";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";

type BuilderTab = "editor" | "creados";
type TemplatesDrawer = "catalog" | "native" | null;

// removed dark PANEL
const WSBG = "#faf8f2"; // ivory

export function BuilderWorkspace() {
  const [tab, setTab] = useState<BuilderTab>("editor");
  const [scriptInject, setScriptInject] = useState<BuilderScriptPayload | null>(null);
  const [scriptNonce, setScriptNonce] = useState(0);
  const [drawer, setDrawer] = useState<TemplatesDrawer>(null);

  function openInEditor(payload: BuilderScriptPayload) {
    setScriptInject(payload);
    setScriptNonce((n) => n + 1);
    setDrawer(null);
    setTab("editor");
  }

  function openScriptById(id: string) {
    // Abre un script existente por id en el editor, para modificarlo.
    import("@/lib/scriptLibrary").then(({ loadSavedScripts }) => {
      const script = loadSavedScripts().find((s) => s.id === id);
      if (script) openInEditor({ name: script.name, source: script.source });
    });
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden" style={{ background: WSBG }}>
      <header
        className={`avizor-builder-gold-rim flex shrink-0 flex-wrap items-center gap-3 py-3 pr-4 ${PL_IMMERSIVE}`}
        style={{ background: "var(--panel)" }}
      >
        <div className="flex items-center gap-2">
          <Braces className="h-4 w-4 text-[#2962ff]" />
          <h1 className="font-mono text-[14px] font-semibold uppercase tracking-wide text-[#2a2418]">IDE Builder</h1>
        </div>
        <nav className="avizor-builder-gold-outline flex items-center gap-1 rounded-lg bg-[var(--panel)] p-1">
          <button
            type="button"
            onClick={() => setTab("editor")}
            className={`inline-flex h-10 items-center gap-2 rounded-md px-4 font-mono text-[12px] font-semibold uppercase tracking-wide ${
              tab === "editor"
                ? "bg-[#2962ff] text-white shadow-sm"
                : "text-[#2a2418] hover:bg-[var(--border)]/50"
            }`}
          >
            <Braces className="h-4 w-4" />
            Código
          </button>
          <button
            type="button"
            onClick={() => setTab("creados")}
            className={`inline-flex h-10 items-center gap-2 rounded-md px-4 font-mono text-[12px] font-semibold uppercase tracking-wide ${
              tab === "creados"
                ? "bg-[var(--accent,#1a56a0)] text-white shadow-sm"
                : "text-[#2a2418] hover:bg-[var(--border)]/50"
            }`}
          >
            <FolderOpen className="h-4 w-4" />
            Creados
          </button>
        </nav>
        <p className="hidden max-w-md font-mono text-[12px] text-[#8a7a60] xl:block">
          Pega o escribe código, compila y actívalo — todo lo creado queda en «Creados».
        </p>
        <Link
          href="/grafico"
          className="avizor-builder-gold-btn ml-auto inline-flex h-10 items-center rounded-lg px-4 font-mono text-[12px] font-medium"
        >
          Mega Gráfico
        </Link>
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        {tab === "editor" ? (
          <BuilderScriptPanel
            inject={scriptInject}
            injectNonce={scriptNonce}
            onOpenTemplates={(kind) => setDrawer(kind)}
          />
        ) : null}
        {tab === "creados" ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <BuilderMyPanel onEditScript={openScriptById} />
          </div>
        ) : null}
      </div>

      {drawer ? (
        <div className="absolute inset-0 z-50 flex justify-end bg-black/30">
          <div className="flex h-full w-full max-w-xl flex-col border-l border-[#ddd8c4] bg-[var(--background)] shadow-2xl">
            <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#ddd8c4] px-4">
              <p className="font-mono text-[12px] font-semibold uppercase tracking-wide text-[#2a2418]">
                {drawer === "catalog" ? "Plantillas del catálogo" : "Indicadores rápidos (sin código)"}
              </p>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="rounded p-1 text-zinc-600 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {drawer === "catalog" ? <BuilderCatalogPanel onOpenInEditor={openInEditor} /> : <BuilderNativePanel />}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// touch 1796698240
