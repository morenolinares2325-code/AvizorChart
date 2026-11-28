"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import type { AgentBrief } from "@/components/chart/chartAutoPatterns";
import { fetchDespachoAnalisis, type DespachoIAResponse } from "@/lib/mesaDespachoApi";

/** Agente por defecto que analiza el gráfico activo: Marcus (técnico) */
const DEFAULT_SLOT = "marcus";

/** Lista de agentes disponibles en el popup del gráfico */
const AGENTS: { slot: string; label: string; emoji: string }[] = [
  { slot: "marcus", label: "Técnico",    emoji: "📊" },
  { slot: "sarah",  label: "Sentimiento",emoji: "🧠" },
  { slot: "viktor", label: "Riesgo",     emoji: "🛡️" },
  { slot: "elena",  label: "Fundamental",emoji: "📋" },
];

interface ChartAgentDeskProps {
  open: boolean;
  onToggle: () => void;
  brief: AgentBrief | null;
  ticker?: string;
  interval?: string;
}

export function ChartAgentDesk({
  open,
  onToggle,
  brief,
  ticker,
  interval = "1D",
}: ChartAgentDeskProps) {
  const [slot, setSlot]           = useState(DEFAULT_SLOT);
  const [iaResult, setIaResult]   = useState<DespachoIAResponse | null>(null);
  const [loading, setLoading]     = useState(false);
  const [iaError, setIaError]     = useState<string | null>(null);
  const lastKey                   = useRef<string>("");

  const fetchAnalysis = useCallback(
    async (targetTicker: string, targetSlot: string) => {
      const key = `${targetTicker}::${targetSlot}::${interval}`;
      if (key === lastKey.current) return;           // ya cargado
      lastKey.current = key;
      setLoading(true);
      setIaError(null);
      setIaResult(null);
      try {
        const result = await fetchDespachoAnalisis(targetTicker, targetSlot, interval);
        setIaResult(result);
      } catch (err: unknown) {
        setIaError(err instanceof Error ? err.message : "Error contactando con el agente IA.");
        lastKey.current = "";                        // permitir reintentar
      } finally {
        setLoading(false);
      }
    },
    [interval],
  );

  // Al abrir el panel, lanzar análisis automáticamente
  useEffect(() => {
    if (open && ticker) {
      void fetchAnalysis(ticker, slot);
    }
  }, [open, ticker, slot, fetchAnalysis]);

  const handleRefresh = () => {
    if (!ticker) return;
    lastKey.current = "";   // forzar recarga
    void fetchAnalysis(ticker, slot);
  };

  const resolvedTicker = ticker ?? brief?.ticker ?? "—";

  return (
    <div className="relative shrink-0">
      {/* ── Botón de la toolbar ── */}
      <button
        type="button"
        onClick={onToggle}
        className="flex h-8 items-center gap-1.5 rounded-md border border-[#38384a] bg-[#3a3a5c] pl-1 pr-2 hover:border-[#C8CCF0]/40"
        title="Agente IA especialista"
        aria-expanded={open}
      >
        <span className="relative flex h-6 w-6 items-center justify-center overflow-hidden rounded-full border border-[#38384a] bg-[#2e2e48]">
          <Image
            src="/brand/avizor-mark.png?v=3"
            alt=""
            width={16}
            height={18}
            className="h-4 w-auto object-contain brightness-0 invert"
          />
          <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#C8CCF0] shadow-[0_0_6px_#C8CCF0]" />
        </span>
        <span className="hidden font-mono text-[10px] uppercase tracking-wide text-zinc-300 sm:inline">
          Agente
        </span>
        <span aria-hidden className="text-[10px] leading-none">
          🟢
        </span>
      </button>

      {/* ── Panel desplegable ── */}
      {open ? (
        <div
          data-chrome="menu"
          className="fixed right-12 top-[3.35rem] z-[80] w-[22rem] rounded-lg border border-[#C8CCF0]/25 bg-[#1e1e32] p-3 shadow-2xl"
        >
          {/* Cabecera */}
          <div className="flex items-center justify-between">
            <p className="avizor-section px-0 pt-0">
              <span className="avizor-section-mark" aria-hidden />
              <span className="avizor-section-text">
                Mesa de especialistas · {resolvedTicker.toUpperCase()}
              </span>
            </p>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              title="Regenerar análisis IA"
              className="ml-2 flex h-6 w-6 items-center justify-center rounded border border-[#38384a] bg-[#2e2e48] text-zinc-400 hover:text-zinc-200 disabled:opacity-40"
            >
              {loading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
            </button>
          </div>

          {/* Métricas locales */}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Metric label="Tendencia"   value={brief?.trend      ?? "—"} tone={brief?.trendTone} />
            <Metric label="Volatilidad" value={brief?.volatility  ?? "—"} tone={brief?.volTone} />
          </div>

          {/* Selector de agente */}
          <div className="mt-2 flex gap-1 overflow-x-auto pb-0.5">
            {AGENTS.map((a) => (
              <button
                key={a.slot}
                type="button"
                onClick={() => setSlot(a.slot)}
                className={`flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[10px] font-medium transition ${
                  slot === a.slot
                    ? "bg-[#C8CCF0]/20 text-[#C8CCF0]"
                    : "bg-[#2e2e48] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <span>{a.emoji}</span>
                <span>{a.label}</span>
              </button>
            ))}
          </div>

          {/* Análisis IA */}
          <div className="mt-2 min-h-[4rem] rounded border border-[#38384a] bg-[#2e2e48]/60 px-3 py-2.5">
            {loading ? (
              <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C8CCF0]" />
                <span>
                  {iaResult
                    ? iaResult.nombre
                    : AGENTS.find((a) => a.slot === slot)?.label ?? "Agente"}{" "}
                  está redactando su dictamen…
                </span>
              </div>
            ) : iaError ? (
              <p className="text-[11px] leading-relaxed text-amber-300/90">{iaError}</p>
            ) : iaResult ? (
              <>
                <p className="mb-1.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-zinc-500">
                  {iaResult.nombre} · {iaResult.rol}
                </p>
                <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-zinc-100">
                  {iaResult.dictamen}
                </p>
                {iaResult.ia_provider && (
                  <p className="mt-2 font-mono text-[9px] text-zinc-600">
                    Motor: {iaResult.ia_provider} · {iaResult.ia_model}
                  </p>
                )}
              </>
            ) : (
              <p className="text-[11px] text-zinc-500">
                Abre el panel para lanzar el análisis IA.
              </p>
            )}
          </div>

          {/* Notas locales del brief */}
          {(brief?.notes?.length ?? 0) > 0 && (
            <ul className="mt-2 space-y-1">
              {brief!.notes.map((note) => (
                <li key={note} className="text-[10px] leading-relaxed text-zinc-400">
                  {note}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down" | "flat" | "low" | "mid" | "high";
}) {
  const color =
    tone === "up" || tone === "low"
      ? "text-[#C8CCF0]"
      : tone === "down" || tone === "high"
        ? "text-[#FF3366]"
        : "text-[#FFD700]";
  return (
    <div className="rounded border border-[#38384a] bg-[#2e2e48] px-2 py-1.5">
      <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">{label}</p>
      <p className={`font-mono text-sm ${color}`}>{value}</p>
    </div>
  );
}
