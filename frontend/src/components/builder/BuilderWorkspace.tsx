"use client";

import Link from "next/link";
import { useState } from "react";
import { BookOpen, Layers, ListTree, Terminal } from "lucide-react";
import { BuilderCatalogPanel } from "@/components/builder/BuilderCatalogPanel";
import { BuilderMyPanel } from "@/components/builder/BuilderMyPanel";
import { BuilderNativePanel } from "@/components/builder/BuilderNativePanel";
import { BuilderScriptPanel, type BuilderScriptPayload } from "@/components/builder/BuilderScriptPanel";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";

type BuilderTab = "my" | "catalog" | "scripts" | "native";

const PANEL = "#0D1322";
const BG = "#0A0E17";

export function BuilderWorkspace() {
  const [tab, setTab] = useState<BuilderTab>("my");
  const [scriptInject, setScriptInject] = useState<BuilderScriptPayload | null>(null);
  const [scriptNonce, setScriptNonce] = useState(0);

  function openInEditor(payload: BuilderScriptPayload) {
    setScriptInject(payload);
    setScriptNonce((n) => n + 1);
    setTab("scripts");
  }

  function openScriptById(id: string) {
    // Abre un script existente por id en el editor TypeScript
    import("@/lib/scriptLibrary").then(({ loadSavedScripts }) => {
      const script = loadSavedScripts().find((s) => s.id === id);
      if (script) openInEditor({ name: script.name, source: script.source });
    });
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden" style={{ background: BG }}>
      <header
        className={`avizor-builder-gold-rim flex shrink-0 flex-wrap items-center gap-3 py-3 pr-4 ${PL_IMMERSIVE}`}
        style={{ background: "#2e2e48" }}
      >
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[#2962ff]" />
          <h1 className="font-mono text-[14px] font-semibold uppercase tracking-wide text-white">IDE Builder</h1>
        </div>
        <nav className="avizor-builder-gold-outline flex items-center gap-1 rounded-lg bg-[#3a3a5c] p-1">
          <button
            type="button"
            onClick={() => setTab("my")}
            className={`inline-flex h-10 items-center gap-2 rounded-md px-4 font-mono text-[12px] font-semibold uppercase tracking-wide ${
              tab === "my"
                ? "bg-[#C8CCF0] text-[#1a1a2e] shadow-sm"
                : "text-zinc-200 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Mis Indicadores
          </button>
          <button
            type="button"
            onClick={() => setTab("catalog")}
            className={`inline-flex h-10 items-center gap-2 rounded-md px-4 font-mono text-[12px] font-semibold uppercase tracking-wide ${
              tab === "catalog"
                ? "bg-[#2962ff] text-white shadow-sm"
                : "text-zinc-200 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <ListTree className="h-4 w-4" />
            Catálogo
          </button>
          <button
            type="button"
            onClick={() => setTab("scripts")}
            className={`inline-flex h-10 items-center gap-2 rounded-md px-4 font-mono text-[12px] font-semibold uppercase tracking-wide ${
              tab === "scripts"
                ? "bg-[#2962ff] text-white shadow-sm"
                : "text-zinc-200 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <Terminal className="h-4 w-4" />
            TypeScript
          </button>
          <button
            type="button"
            onClick={() => setTab("native")}
            className={`inline-flex h-10 items-center gap-2 rounded-md px-4 font-mono text-[12px] font-semibold uppercase tracking-wide ${
              tab === "native"
                ? "bg-[#ff9800] text-[#1a1a2e] shadow-sm"
                : "text-zinc-200 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <Layers className="h-4 w-4" />
            Rápidos
          </button>
        </nav>
        <p className="hidden max-w-md font-mono text-[12px] text-zinc-400 xl:block">
          Catálogo LCI · scripts TS · plantillas rápidas
        </p>
        <Link
          href="/grafico"
          className="avizor-builder-gold-btn ml-auto inline-flex h-10 items-center rounded-lg px-4 font-mono text-[12px] font-medium"
        >
          Mega Gráfico
        </Link>
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        {tab === "my" ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <BuilderMyPanel onEditScript={openScriptById} />
          </div>
        ) : null}
        {tab === "catalog" ? <BuilderCatalogPanel onOpenInEditor={openInEditor} /> : null}
        {tab === "scripts" ? <BuilderScriptPanel inject={scriptInject} injectNonce={scriptNonce} /> : null}
        {tab === "native" ? (
          <div className="min-h-0 flex-1">
            <BuilderNativePanel />
          </div>
        ) : null}
      </div>
    </div>
  );
}
