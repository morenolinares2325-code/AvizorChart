"use client";

import { ASSET_PULSE_FRAME, CARD_GOLD_METAL, TEXT_GOLD_HOVER, TEXT_GOLD_METAL } from "@/lib/uiClasses";
import { AgentDespachoSection } from "@/components/screener/AgentDespachoSection";
import { MesaSalaView } from "@/components/screener/MesaSalaView";
import { MesaTecnicoResumen, type TecnicoResult } from "@/components/screener/MesaTecnicoResumen";
import {
  ChevronDown,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { writeMesaContext } from "@/lib/screenerResultsSession";
import { primaryButtonClass } from "@/components/screener/screenerUi";
import { apiUrl } from "@/lib/marketApi";
import { getMesaAgentProfile, MESA_AGENT_PREVIEW } from "@/lib/mesaAgentRoster";
import { fetchDespachoAnalisis, type DespachoIAResponse } from "@/lib/mesaDespachoApi";
import type { MesaFieldContext } from "@/lib/mesaDespachoFields";

// ─── Tipos backend ──────────────────────────────────────────────────────────

interface Dictamen {
  agente: string;
  rol: string;
  dictamen: string;
}

interface AgentesResult {
  ticker: string;
  datos_tecnicos: TecnicoResult;
  dictamenes: Record<string, Dictamen>;
}

const TIMEFRAMES = ["3H", "4H", "6H", "12H", "1D", "1S"] as const;
type TF = (typeof TIMEFRAMES)[number];

const QUICK_TICKERS = ["AAPL", "NVDA", "MSFT", "EURUSD", "BTC-USD", "XAUUSD"] as const;

function mesaParamsFromSearch(search: string): { query: string; autoRun: boolean } {
  const params = new URLSearchParams(search);
  const ticker = params.get("ticker")?.trim().toUpperCase() ?? "";
  const autoRun = params.get("run") === "1" && ticker.length > 0;
  return { query: ticker, autoRun };
}

// ─── Componente principal ────────────────────────────────────────────────────

export function DirectSearchTab({
  deepLinkTicker = "",
  deepLinkAutoRun = false,
}: {
  deepLinkTicker?: string;
  deepLinkAutoRun?: boolean;
}) {
  const seedTicker = deepLinkTicker.trim().toUpperCase();
  const [query, setQuery] = useState(seedTicker);
  const [timeframe, setTimeframe] = useState<TF>("1D");
  const [tecnico, setTecnico] = useState<TecnicoResult | null>(null);
  const [agentes, setAgentes] = useState<AgentesResult | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "done" | "error">(
    deepLinkAutoRun && seedTicker ? "loading" : "idle",
  );
  const [mesaError, setMesaError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tecnicoOpen, setTecnicoOpen] = useState(false);
  const [despachoAgentId, setDespachoAgentId] = useState<string | null>(null);
  const [despachoIa, setDespachoIa] = useState<DespachoIAResponse | null>(null);
  const [despachoIaLoading, setDespachoIaLoading] = useState(false);
  const [despachoIaError, setDespachoIaError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mesaRef = useRef<HTMLDivElement>(null);
  const despachoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (phase === "done" && agentes && mesaRef.current) {
      mesaRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [phase, agentes]);

  useEffect(() => {
    if (despachoAgentId && despachoRef.current) {
      despachoRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [despachoAgentId]);

  useEffect(() => {
    if (deepLinkAutoRun && seedTicker) {
      void runAnalysis(seedTicker);
      return;
    }
    const { query: fromUrl, autoRun } = mesaParamsFromSearch(window.location.search);
    if (!fromUrl) return;
    setQuery(fromUrl);
    if (autoRun) {
      void runAnalysis(fromUrl);
    }
    // Solo lectura inicial desde URL (p. ej. ojeador → Mesa).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runAnalysis(overrideTicker?: string) {
    const raw = typeof overrideTicker === "string" ? overrideTicker : query;
    const ticker = raw.trim().toUpperCase();
    if (!ticker) return;
    if (overrideTicker) setQuery(ticker);

    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;

    setTecnico(null);
    setAgentes(null);
    setErrorMsg(null);
    setMesaError(null);
    setTecnicoOpen(false);
    setDespachoAgentId(null);
    setDespachoIa(null);
    setDespachoIaError(null);
    setPhase("loading");
    writeMesaContext(ticker);

    const urlTecnico = apiUrl(`/api/analizar/${encodeURIComponent(ticker)}?timeframe=${timeframe}`);
    const urlAgentes = apiUrl(`/api/agentes/${encodeURIComponent(ticker)}?timeframe=${timeframe}`);

    try {
      const resTecnico = await fetch(urlTecnico, { signal });
      if (!resTecnico.ok) {
        const detail = await resTecnico
          .json()
          .then((j: { detail?: string }) => j.detail ?? resTecnico.statusText)
          .catch(() => resTecnico.statusText);
        throw new Error(detail as string);
      }
      const dataTecnico = (await resTecnico.json()) as TecnicoResult;
      setTecnico(dataTecnico);

      let resAgentes: Response | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        resAgentes = await fetch(urlAgentes, { signal });
        if (resAgentes.ok || resAgentes.status < 500) break;
        await new Promise((r) => setTimeout(r, 2000));
      }

      if (!resAgentes?.ok) {
        const detail = await resAgentes
          ?.json()
          .then((j: { detail?: string }) => j.detail ?? resAgentes.statusText)
          .catch(() => resAgentes?.statusText ?? "sin respuesta");
        setMesaError(
          resAgentes && resAgentes.status >= 500
            ? `La Mesa está ocupada (${detail ?? "error interno"}). Ya reintentamos una vez; espera 10 s y pulsa Ir a la Mesa de nuevo.`
            : `La Mesa no respondió (HTTP ${resAgentes?.status ?? "?"}). ${detail ?? ""}`.trim(),
        );
      } else {
        const dataAgentes = (await resAgentes.json()) as AgentesResult;
        setAgentes(dataAgentes);
      }

      setPhase("done");
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      const msg = (err as Error).message ?? "Error de conexión";
      setErrorMsg(msg);
      setPhase("error");
    }
  }

  const busy = phase === "loading";
  const t = tecnico;

  const despachoProfile = despachoAgentId ? getMesaAgentProfile(despachoAgentId) : undefined;
  const displayTicker =
    query.trim().toUpperCase() || tecnico?.ticker || agentes?.ticker || undefined;
  const despachoText = "";
  const tecnicoForDespacho = agentes?.datos_tecnicos ?? tecnico;

  const fieldContext: MesaFieldContext | null = tecnicoForDespacho
    ? {
        ticker: tecnicoForDespacho.ticker,
        precio: tecnicoForDespacho.precio,
        accion: tecnicoForDespacho.accion,
        score: tecnicoForDespacho.score,
        rsi: tecnicoForDespacho.rsi,
        patron: tecnicoForDespacho.patron,
        tipo_setup: tecnicoForDespacho.tipo_setup,
        fiabilidad: tecnicoForDespacho.fiabilidad,
        cruce_ema: tecnicoForDespacho.cruce_ema,
        cruce_supertrend: tecnicoForDespacho.cruce_supertrend,
        cruce_macd: tecnicoForDespacho.cruce_macd,
        atr: tecnicoForDespacho.atr,
        ejecucion: tecnicoForDespacho.ejecucion,
      }
    : null;

  const loadDespachoIa = useCallback(
    async (slot: string) => {
      const tk = (query.trim().toUpperCase() || tecnico?.ticker || agentes?.ticker) ?? "";
      if (!tk) return;
      setDespachoIaLoading(true);
      setDespachoIaError(null);
      setDespachoIa(null);
      const resumenEquipo =
        slot === "diana" && agentes?.dictamenes
          ? {
              david: agentes.dictamenes.david?.dictamen ?? "",
              marcus: agentes.dictamenes.marcus?.dictamen ?? "",
              elena: agentes.dictamenes.elena?.dictamen ?? "",
              arthur: agentes.dictamenes.arthur?.dictamen ?? "",
              sarah: agentes.dictamenes.sarah?.dictamen ?? "",
              viktor: agentes.dictamenes.viktor?.dictamen ?? "",
              adrian: agentes.dictamenes.adrian?.dictamen ?? "",
            }
          : undefined;
      try {
        const data = await fetchDespachoAnalisis(tk, slot, timeframe, resumenEquipo);
        setDespachoIa(data);
      } catch (err) {
        const msg = (err as Error).message ?? "No se pudo generar el despacho";
        setDespachoIaError(
          msg.includes("HTTP 500")
            ? "No se pudo generar el informe en el servidor. Pulsa «Pedir informe actualizado»."
            : msg.includes("stack_exhausted") || msg.toLowerCase().includes("api")
              ? "El analista no pudo actualizar el informe; se mantiene la última nota de la sala."
              : msg,
        );
      } finally {
        setDespachoIaLoading(false);
      }
    },
    [agentes?.dictamenes, agentes?.ticker, query, tecnico?.ticker, timeframe],
  );

  useEffect(() => {
    if (!despachoAgentId || phase !== "done") return;
    void loadDespachoIa(despachoAgentId);
  }, [despachoAgentId, phase, loadDespachoIa]);

  const searchBar = (
    <div className={`${ASSET_PULSE_FRAME} p-3`}>
      <div className="flex flex-wrap items-stretch gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700/70" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !busy && runAnalysis()}
            placeholder="Cualquier activo: AAPL, EURUSD, BTC-USD, XAUUSD…"
            className="h-11 w-full rounded-lg border border-emerald-500/30 bg-[var(--panel)]/90 py-2 pl-10 pr-4 text-sm text-[#2a2418] outline-none placeholder:text-[#8a7a60]/60 focus:border-emerald-500/55 focus:shadow-[0_0_0_1px_rgba(26,86,160,0.25)]"
          />
        </div>
        <select
          value={timeframe}
          onChange={(e) => setTimeframe(e.target.value as TF)}
          className="h-11 rounded-lg border border-[#ddd8c4]/60 bg-[var(--panel)] px-3 text-sm text-[#2a2418] outline-none focus:border-emerald-500/40"
        >
          {TIMEFRAMES.map((tf) => (
            <option key={tf} value={tf}>
              {tf}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void runAnalysis()}
          disabled={busy || !query.trim()}
          className={`${primaryButtonClass} h-11 gap-2 px-5`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {busy ? "Convocando Mesa…" : "Ir a la Mesa"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="scrollbar-thin h-full overflow-y-auto pr-1">
      {phase === "idle" ? (
        <div className="avizor-fade-in flex min-h-[min(720px,calc(100vh-10rem))] flex-col items-center justify-center px-4 py-10">
          <div
            className={`${CARD_GOLD_METAL} w-full max-w-6xl overflow-hidden rounded-2xl bg-[var(--panel)]`}
          >
            <div className="border-b border-amber-500/15 bg-gradient-to-r from-amber-500/[0.06] via-transparent to-amber-500/[0.06] px-6 py-5 text-center">
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#b8860b]">
                Búsqueda directa
              </p>
              <h1 className="mt-2 text-xl font-semibold tracking-tight text-[#2a2418] sm:text-2xl">
                Un ticker → Mesa de Analistas
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#8a7a60]">
                Introduce acciones, forex, índices o cripto. Los 8 especialistas deliberan sobre el activo al instante.
              </p>
            </div>

            <div className="space-y-4 px-6 py-5">{searchBar}</div>

            <div className="border-t border-[#ddd8c4]/50 bg-[var(--border)]/30 px-6 py-4">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-[#8a7a60]">
                Ejemplos
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_TICKERS.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => setQuery(sym)}
                    className="rounded-full border border-[#ddd8c4]/60 bg-[var(--panel)]/80 px-3 py-1 font-mono text-[11px] text-[#8a7a60] transition hover:border-accent-500/35 hover:text-accent-300"
                  >
                    {sym}
                  </button>
                ))}
              </div>
              <MesaSalaView showDespacho={false} />
            </div>
          </div>
        </div>
      ) : (
        <div className="avizor-fade-in space-y-4 px-1 py-3">
          <div className="sticky top-0 z-10 rounded-xl border border-amber-500/20 bg-[var(--panel)]/95 px-4 py-3 shadow-[0_0_20px_rgba(251,191,36,0.08)] backdrop-blur-md">
            {searchBar}
          </div>

          {phase === "error" && errorMsg && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-100/80 px-4 py-3 text-sm text-rose-700">
              {errorMsg.includes("404") || errorMsg.toLowerCase().includes("no se pud")
                ? `No se encontraron datos para "${query.toUpperCase()}". Comprueba el ticker.`
                : `Backend offline o ticker no válido: ${errorMsg}`}
            </div>
          )}

          <div ref={mesaRef} className="scroll-mt-4">
            <div className="mb-6 px-2 text-center">

              <h2
                className={`text-3xl font-semibold tracking-tight sm:text-4xl lg:text-[2.65rem] lg:leading-tight ${TEXT_GOLD_METAL}`}
              >
                Analyst Team
              </h2>
              {busy ? (
                <p className="mt-3 inline-flex items-center justify-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-[#8a7a60]">
                  <Loader2 className="h-3 w-3 animate-spin text-amber-400/80" />
                  Deliberating…
                </p>
              ) : null}
            </div>

            {mesaError && (
              <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-50 px-4 py-2 text-xs text-[#b8860b]">
                {mesaError}
              </div>
            )}

            {despachoProfile && despachoAgentId ? (
              <div ref={despachoRef} className="scroll-mt-4">
                <AgentDespachoSection
                  profile={despachoProfile}
                  slot={despachoAgentId}
                  dictamen={despachoText}
                  ticker={displayTicker ?? "—"}
                  timeframe={timeframe}
                  fieldContext={fieldContext}
                  iaLive={despachoIa}
                  loadingIa={despachoIaLoading}
                  iaError={despachoIaError}
                  onRefresh={() => void loadDespachoIa(despachoAgentId)}
                  onBack={() => {
                    setDespachoAgentId(null);
                    setDespachoIa(null);
                    setDespachoIaError(null);
                  }}
                  teamStrip={MESA_AGENT_PREVIEW}
                  onSelectSlot={(id) => setDespachoAgentId(id)}
                  tecnico={t}
                />
              </div>
            ) : (
              <MesaSalaView
                ticker={displayTicker}
                deskReady={Boolean(agentes)}
                onOpenDespacho={(id) => setDespachoAgentId(id)}
              />
            )}
          </div>

          {t && !despachoAgentId ? (
            <div className="rounded-xl border border-[#ddd8c4]/50 bg-[var(--background)]">
              <button
                type="button"
                onClick={() => setTecnicoOpen((o) => !o)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm text-[#8a7a60] transition hover:bg-[var(--border)]/30"
              >
                <span className="font-medium">Resumen técnico · {t.ticker}</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#8a7a60] transition ${tecnicoOpen ? "rotate-180" : ""}`}
                />
              </button>
              {tecnicoOpen ? (
                <div className="border-t border-[#ddd8c4]/50 p-3 sm:p-4">
                  <MesaTecnicoResumen data={t} timeframe={timeframe} showChartLink />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
