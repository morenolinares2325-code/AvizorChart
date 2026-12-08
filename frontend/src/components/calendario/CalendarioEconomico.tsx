"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, AlertCircle } from "lucide-react";

const API_URL =
  (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

type ImpactoLevel = "alto" | "medio";

interface EventoEconomico {
  id: string;
  titulo: string;
  pais: string;
  impacto: ImpactoLevel;
  fecha: string;
  hora: string;
  anterior: string | null;
  prevision: string | null;
  actual: string | null;
}

interface CalendarioResponse {
  semana: number;
  total: number;
  eventos: EventoEconomico[];
  source: string;
}

const FLAG: Record<string, string> = {
  USD: "🇺🇸", EUR: "🇪🇺", GBP: "🇬🇧", JPY: "🇯🇵",
  CHF: "🇨🇭", CAD: "🇨🇦", AUD: "🇦🇺", NZD: "🇳🇿",
  CNY: "🇨🇳",
};

function ImpactoDot({ impacto }: { impacto: ImpactoLevel }) {
  return impacto === "alto"
    ? <span className="inline-block h-2 w-2 rounded-full bg-red-500" title="Alto impacto" />
    : <span className="inline-block h-2 w-2 rounded-full bg-amber-400" title="Medio impacto" />;
}

function formatFecha(fecha: string): string {
  if (!fecha) return "—";
  try {
    const d = new Date(fecha + "T12:00:00Z");
    return d.toLocaleDateString("es-ES", { weekday: "short", month: "short", day: "numeric" });
  } catch {
    return fecha;
  }
}

function isToday(fecha: string): boolean {
  if (!fecha) return false;
  const today = new Date();
  const target = new Date(fecha + "T12:00:00Z");
  return (
    today.getUTCFullYear() === target.getUTCFullYear() &&
    today.getUTCMonth() === target.getUTCMonth() &&
    today.getUTCDate() === target.getUTCDate()
  );
}

function isFuture(fecha: string, hora: string): boolean {
  if (!fecha) return false;
  try {
    const dateStr =
      hora && hora !== "Tentative" && hora !== "All Day"
        ? `${fecha}T${hora}:00`
        : `${fecha}T23:59:00`;
    return new Date(dateStr) > new Date();
  } catch {
    return false;
  }
}

export function CalendarioEconomico() {
  const [semana, setSemana] = useState(0);
  const [data, setData] = useState<CalendarioResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (s: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_URL}/api/calendario?semana=${s}&impacto=alto,medio`,
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as CalendarioResponse;
      setData(json);
    } catch (e: unknown) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(semana);
  }, [semana, load]);

  const grupos: Record<string, EventoEconomico[]> = {};
  for (const ev of data?.eventos ?? []) {
    if (!grupos[ev.fecha]) grupos[ev.fecha] = [];
    grupos[ev.fecha].push(ev);
  }
  const fechas = Object.keys(grupos).sort();

  return (
    <div className="rounded-xl border border-[#ddd8c4] bg-[var(--panel)] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#1a56a0]/80">
            Calendario Económico
          </span>
          {data !== null ? (
            <span className="rounded-full bg-[#ddd8c4]/50 px-2 py-0.5 font-mono text-[10px] text-[#8a7a60]">
              {data.total} eventos
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSemana(0)}
            className={`rounded px-2.5 py-1 text-xs font-medium transition ${
              semana === 0 ? "bg-accent-500/20 text-accent-400" : "text-[#8a7a60] hover:text-[#2a2418]"
            }`}
          >
            Esta semana
          </button>
          <button
            onClick={() => setSemana(1)}
            className={`rounded px-2.5 py-1 text-xs font-medium transition ${
              semana === 1 ? "bg-accent-500/20 text-accent-400" : "text-[#8a7a60] hover:text-[#2a2418]"
            }`}
          >
            Próxima
          </button>
          <button
            onClick={() => void load(semana)}
            disabled={loading}
            className="ml-1 rounded p-1 text-[#8a7a60] transition hover:text-[#2a2418] disabled:opacity-40"
            title="Actualizar"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error !== null ? (
        <div className="mb-3 flex items-center gap-2 rounded-lg bg-red-900/20 p-3 text-xs text-red-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>Error al cargar el calendario: {error}</span>
        </div>
      ) : null}

      {loading && data === null ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-[#ddd8c4]/30" />
          ))}
        </div>
      ) : null}

      {!loading && fechas.length === 0 && error === null && data !== null ? (
        <p className="py-6 text-center text-xs text-[#8a7a60]">
          Sin eventos de alto/medio impacto esta semana.
        </p>
      ) : null}

      <div className="space-y-3">
        {fechas.map((fecha) => {
          const hoy = isToday(fecha);
          return (
            <div key={fecha}>
              <div className="mb-1.5 flex items-center gap-2">
                <span className={`font-mono text-[11px] font-semibold ${hoy ? "text-[#1a56a0]" : "text-[#8a7a60]"}`}>
                  {formatFecha(fecha)}
                  {hoy ? (
                    <span className="ml-1.5 rounded bg-accent-500/20 px-1.5 py-0.5 text-[9px] text-accent-400">
                      HOY
                    </span>
                  ) : null}
                </span>
                <div className="h-px flex-1 bg-[#ddd8c4]/50" />
              </div>

              <div className="space-y-1">
                {grupos[fecha].map((ev) => {
                  const futuro = isFuture(ev.fecha, ev.hora);
                  const tieneActual = Boolean(ev.actual && ev.actual !== "");
                  return (
                    <div
                      key={ev.id}
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs transition ${
                        hoy && futuro
                          ? "bg-accent-500/5 ring-1 ring-accent-500/15"
                          : "bg-[#ddd8c4]/20 hover:bg-[#ddd8c4]/40"
                      }`}
                    >
                      <span className="shrink-0"><ImpactoDot impacto={ev.impacto} /></span>
                      <span className="w-14 shrink-0 font-mono text-[10px] text-[#8a7a60]">
                        {ev.hora === "Tentative" || ev.hora === "All Day" ? "—" : ev.hora}
                      </span>
                      <span className="w-8 shrink-0 text-center text-sm" title={ev.pais}>
                        {FLAG[ev.pais] ?? ev.pais}
                      </span>
                      <span className={`flex-1 truncate font-medium ${hoy && futuro ? "text-[#2a2418]" : "text-[#2a2418]/80"}`}>
                        {ev.titulo}
                      </span>
                      <div className="hidden min-w-[9rem] items-center justify-end gap-3 sm:flex">
                        {ev.prevision !== null ? (
                          <span className="text-[#8a7a60]">
                            Prev: <span className="text-[#2a2418]">{ev.prevision}</span>
                          </span>
                        ) : null}
                        {tieneActual ? (
                          <span className="font-semibold text-emerald-400">{ev.actual}</span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {data !== null ? (
        <p className="mt-3 text-right font-mono text-[9px] text-[#8a7a60]">
          Fuente: {data.source} · Caché 1h
        </p>
      ) : null}
    </div>
  );
}
