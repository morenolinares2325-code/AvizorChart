"use client";

import { TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, AlertTriangle, CheckCircle2, Send } from "lucide-react";
import { DESK_AGENTS } from "@/lib/mockScreenerData";
import { hudPanelClass } from "@/components/screener/screenerUi";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ─── Tipos de respuesta del backend ──────────────────────────────────────────
interface AgentResult {
  agente: string;
  veredicto: string;
  dictamen?: string;  // alias
  provider?: string;
  tokens?: number;
}

interface MesaResult {
  ticker: string;
  analistas: AgentResult[];
  director?: AgentResult;
  veredicto_final?: string;
  error?: string;
}

type MesaStatus = "idle" | "loading" | "done" | "error";

interface AgentDispatcherProps {
  dispatched: string[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function agentNameById(id: number): string {
  return DESK_AGENTS.find((a) => a.id === id)?.name ?? `Agente ${id}`;
}

function StatusBadge({ status }: { status: MesaStatus }) {
  const cfg = {
    idle:    { cls: "border-[#ddd8c4] bg-[var(--panel)] text-zinc-500",                label: "IDLE"      },
    loading: { cls: "border-amber-500/40 bg-amber-500/10 text-amber-300",       label: "ANALIZANDO"},
    done:    { cls: "border-accent-500/40 bg-accent-500/10 text-accent-300", label: "COMPLETADO"},
    error:   { cls: "border-red-500/40 bg-red-500/10 text-red-400",             label: "ERROR"     },
  }[status];
  return (
    <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-widest ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────
export function AgentDispatcher({ dispatched }: AgentDispatcherProps) {
  const [status, setStatus]         = useState<MesaStatus>("idle");
  const [results, setResults]       = useState<MesaResult[]>([]);
  const [activeTicker, setActive]   = useState<string | null>(null);
  const [error, setError]           = useState<string | null>(null);
  const abortRef                    = useRef<AbortController | null>(null);

  const runMesa = useCallback(async (tickers: string[]) => {
    if (!tickers.length) return;
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setStatus("loading");
    setResults([]);
    setError(null);

    const allResults: MesaResult[] = [];

    for (const ticker of tickers) {
      setActive(ticker);
      try {
        const res = await fetch(`${API}/api/agentes/analizar`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ticker, usuario: "web" }),
          signal: abortRef.current.signal,
        });
        if (!res.ok) {
          allResults.push({ ticker, analistas: [], error: `HTTP ${res.status}` });
        } else {
          const data = (await res.json()) as MesaResult;
          allResults.push(data);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        allResults.push({ ticker, analistas: [], error: "Sin conexión con el backend" });
      }
      setResults([...allResults]);
    }

    setActive(null);
    setStatus(allResults.some((r) => r.error) && allResults.every((r) => r.error) ? "error" : "done");
  }, []);

  // Lanzar automáticamente cuando llegan tickers nuevos
  const prevRef = useRef<string[]>([]);
  useEffect(() => {
    const prev = prevRef.current;
    const changed =
      dispatched.length > 0 &&
      (dispatched.length !== prev.length || dispatched.some((t, i) => t !== prev[i]));
    prevRef.current = dispatched;
    if (changed) void runMesa(dispatched);
  }, [dispatched, runMesa]);

  const live = dispatched.length > 0;

  return (
    <section className={`${hudPanelClass} relative overflow-hidden p-4`}>
      <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-accent-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 left-10 h-24 w-24 rounded-full bg-zinc-500/10 blur-3xl" />

      {/* ── Cabecera ── */}
      <div className="relative flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
            Mesa de control · 8 especialistas IA
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-[#8a7a60]">
            Cupo activo:{" "}
            {live ? (
              <span className="text-accent-400">{dispatched.join(", ")}</span>
            ) : (
              <span className="text-zinc-500">sin activos transferidos</span>
            )}
          </p>
          {status === "loading" && activeTicker && (
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-amber-400">
              <Loader2 className="h-3 w-3 animate-spin" />
              Analizando {activeTicker}…
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {status === "idle" && live && (
            <button
              type="button"
              onClick={() => void runMesa(dispatched)}
              className="flex items-center gap-1.5 rounded-lg border border-accent-500/30 bg-accent-500/10 px-3 py-1.5 text-[11px] font-semibold text-accent-300 transition hover:bg-accent-500/20"
            >
              <Send className="h-3 w-3" />
              Lanzar análisis
            </button>
          )}
          <StatusBadge status={status} />
        </div>
      </div>

      {/* ── Grid de agentes ── */}
      <ul className="relative mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {DESK_AGENTS.map((agent) => {
          // Buscar el dictamen de este agente en los resultados actuales
          const agentKey = agent.id === 8 ? "director" : `agente_${agent.id <= 7 ? ["tecnico","fundamental","momentum","riesgo","macro","sentimiento","patron"][agent.id-1] : ""}`;
          const allVeredicts = results.flatMap((r) => {
            if (agent.id === 8 && r.director) return [r.director.veredicto ?? r.director.dictamen ?? ''];
            return r.analistas.filter((a) => a.agente.includes(agent.name.split(" ")[1]?.toLowerCase() ?? agent.code)).map((a) => a.veredicto ?? a.dictamen ?? '');
          });
          const hasDictamen = allVeredicts.length > 0;
          const isAnalyzing = status === "loading";

          return (
            <li
              key={agent.id}
              className={`rounded-lg border border-[#ddd8c4]/60 bg-[var(--panel)]/70 px-3 py-2.5 backdrop-blur-md transition-all hover:border-[#ddd8c4]/80 ${agent.accent} border-t-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] tabular-nums text-[#8a7a60]">{agent.code}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[9px] tracking-widest ${
                    hasDictamen
                      ? "bg-accent-500/15 text-accent-300"
                      : isAnalyzing
                      ? "bg-amber-500/15 text-amber-300"
                      : live
                      ? "bg-accent-500/15 text-accent-300"
                      : "bg-[var(--border)] text-zinc-500"
                  }`}
                >
                  {hasDictamen ? "LISTO" : isAnalyzing ? "ANALIZANDO" : live ? "STANDBY" : "IDLE"}
                </span>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-[#2a2418]">{agent.name}</p>
              {hasDictamen ? (
                <p className="mt-1.5 line-clamp-3 text-[10px] leading-relaxed text-[#8a7a60]">
                  {allVeredicts[0]}
                </p>
              ) : (
                <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{agent.focus}</p>
              )}
            </li>
          );
        })}
      </ul>

      {/* ── Veredictos finales ── */}
      {results.length > 0 && (
        <div className="relative mt-4 space-y-3">
          {results.map((r) => (
            <div
              key={r.ticker}
              className={`rounded-xl border p-4 ${
                r.error
                  ? "border-red-500/30 bg-red-950/20"
                  : "border-accent-500/20 bg-accent-950/10"
              }`}
            >
              <div className="flex items-center gap-2">
                {r.error ? (
                  <AlertTriangle className="h-4 w-4 text-red-400" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-accent-400" />
                )}
                <span className="font-mono text-sm font-bold text-[#2a2418]">{r.ticker}</span>
                {r.director?.provider && (
                  <span className="ml-auto rounded bg-[var(--border)] px-2 py-0.5 text-[10px] text-[#8a7a60]">
                    via {r.director.provider}
                  </span>
                )}
              </div>

              {r.error ? (
                <p className="mt-2 text-xs text-red-400">{r.error}</p>
              ) : (
                <>
                  {r.veredicto_final && (
                    <p className="mt-2 text-xs font-semibold leading-relaxed text-accent-300">
                      {r.veredicto_final}
                    </p>
                  )}
                  {/* Dictámenes individuales colapsables */}
                  {r.analistas.length > 0 && (
                    <details className="mt-3 cursor-pointer">
                      <summary className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 hover:text-[#8a7a60]">
                        Ver dictámenes individuales ({r.analistas.length})
                      </summary>
                      <ul className="mt-2 space-y-2">
                        {r.analistas.map((a, i) => (
                          <li key={i} className="rounded-lg bg-[var(--panel)]/70 px-3 py-2">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8a7a60]">
                              {a.agente}
                            </p>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#8a7a60]">{a.veredicto ?? a.dictamen}</p>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── Error global ── */}
      {status === "error" && results.every((r) => r.error) && (
        <div className="relative mt-4 rounded-xl border border-red-500/30 bg-red-950/20 px-4 py-3 text-xs text-red-400">
          <span className="font-semibold">Backend no disponible.</span> Asegúrate de que el servidor
          está corriendo en {API} y que las dependencias están instaladas.
        </div>
      )}
    </section>
  );
}
