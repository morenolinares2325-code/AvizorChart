"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, ScanLine } from "lucide-react";
import { ScoreBar, formatPrice, hudPanelClass, primaryButtonClass } from "@/components/screener/screenerUi";
import {
  fetchScreenerCacheStatus,
  postScreenerEjecutar,
  type MvpTimeframe,
  type ScreenerCacheStatus,
  type ScreenerMvpResult,
} from "@/lib/screenerMvpApi";
import { ElegidosAssetActions } from "@/components/screener/ElegidosAssetActions";

type FilterTab = "technical" | "fundamental" | "patterns";

const TIMEFRAMES: { value: MvpTimeframe; label: string }[] = [
  { value: "3H", label: "3H" },
  { value: "4H", label: "4H" },
  { value: "6H", label: "6H" },
  { value: "12H", label: "12H" },
  { value: "1D", label: "1D" },
  { value: "1W", label: "1S" },
];

export function Nasdaq100ScreenerMvp() {
  const [filterTab, setFilterTab] = useState<FilterTab>("technical");
  const [timeframe, setTimeframe] = useState<MvpTimeframe>("1D");
  const [sesgo, setSesgo] = useState<"any" | "buy" | "sell">("any");
  const [topN, setTopN] = useState(30);
  const [scoreMin, setScoreMin] = useState(0);
  const [precioMin, setPrecioMin] = useState("");
  const [precioMax, setPrecioMax] = useState("");

  const [cache, setCache] = useState<ScreenerCacheStatus | null>(null);
  const [results, setResults] = useState<ScreenerMvpResult[]>([]);
  const [activeTf, setActiveTf] = useState<string>("1D");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasScanned, setHasScanned] = useState(false);

  const refreshCache = useCallback(async () => {
    try {
      const status = await fetchScreenerCacheStatus();
      setCache(status);
    } catch {
      setCache(null);
    }
  }, []);

  useEffect(() => {
    void refreshCache();
    const id = window.setInterval(() => void refreshCache(), 30_000);
    return () => window.clearInterval(id);
  }, [refreshCache]);

  async function runScan() {
    setScanning(true);
    setError(null);
    try {
      const minP = precioMin.trim() === "" ? null : Number(precioMin);
      const maxP = precioMax.trim() === "" ? null : Number(precioMax);
      const res = await postScreenerEjecutar({
        timeframe,
        top_n: topN,
        score_minimo: scoreMin,
        sesgo,
        precio_min: Number.isFinite(minP) ? minP : null,
        precio_max: Number.isFinite(maxP) ? maxP : null,
      });
      setResults(res.resultados);
      setActiveTf(res.timeframe);
      setCache(res.cache);
      setHasScanned(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error en el cribado");
      setResults([]);
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <header className="shrink-0 rounded-lg border border-[#ddd8c4]/50 bg-[var(--background)] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#2a2418]">Ojeador Nasdaq-100 · MVP</h2>
            <p className="text-[11px] text-zinc-500">
              Universo fijo · caché SQLite ·{" "}
              {cache ? (
                <>
                  <span className="font-mono text-emerald-700">{cache.tickers}</span> tickers ·{" "}
                  {cache.estado}
                  {cache.ultima_actualizacion ? (
                    <span className="text-zinc-600">
                      {" "}
                      · {new Date(cache.ultima_actualizacion).toLocaleString("es-ES")}
                    </span>
                  ) : null}
                </>
              ) : (
                "sin conexión al backend"
              )}
            </p>
          </div>
        </div>
      </header>

      <div className={`${hudPanelClass} flex min-h-0 flex-1 flex-col overflow-hidden`}>
        <div className="flex shrink-0 border-b border-[#ddd8c4]/60">
          {(
            [
              { id: "technical" as const, label: "Técnicos" },
              { id: "fundamental" as const, label: "Fundamentales" },
              { id: "patterns" as const, label: "Patrones" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`h-10 flex-1 text-sm transition ${
                filterTab === tab.id
                  ? "border-b-2 border-emerald-600 text-[#2a2418]"
                  : "text-zinc-500 hover:text-[#8a7a60]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-4">
          {filterTab === "technical" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block text-[11px] uppercase text-zinc-500">
                Timeframe
                <select
                  className="mt-1 w-full rounded-md border border-[#ddd8c4]/60 bg-[var(--panel)] px-2 py-2 text-sm text-[#2a2418]"
                  value={timeframe}
                  onChange={(e) => setTimeframe(e.target.value as MvpTimeframe)}
                >
                  {TIMEFRAMES.map((tf) => (
                    <option key={tf.value} value={tf.value}>
                      {tf.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[11px] uppercase text-zinc-500">
                Sesgo (score)
                <select
                  className="mt-1 w-full rounded-md border border-[#ddd8c4]/60 bg-[var(--panel)] px-2 py-2 text-sm text-[#2a2418]"
                  value={sesgo}
                  onChange={(e) => setSesgo(e.target.value as "any" | "buy" | "sell")}
                >
                  <option value="any">Cualquiera</option>
                  <option value="buy">Compra / giro alcista</option>
                  <option value="sell">Venta / giro bajista</option>
                </select>
              </label>
              <label className="block text-[11px] uppercase text-zinc-500">
                Top resultados
                <input
                  type="number"
                  min={5}
                  max={100}
                  className="mt-1 w-full rounded-md border border-[#ddd8c4]/60 bg-[var(--panel)] px-2 py-2 text-sm text-[#2a2418]"
                  value={topN}
                  onChange={(e) => setTopN(Math.min(100, Math.max(5, Number(e.target.value) || 30)))}
                />
              </label>
              <label className="block text-[11px] uppercase text-zinc-500">
                Score mínimo
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="mt-1 w-full rounded-md border border-[#ddd8c4]/60 bg-[var(--panel)] px-2 py-2 text-sm text-[#2a2418]"
                  value={scoreMin}
                  onChange={(e) => setScoreMin(Number(e.target.value) || 0)}
                />
              </label>
              <label className="block text-[11px] uppercase text-zinc-500">
                Precio mín. USD
                <input
                  className="mt-1 w-full rounded-md border border-[#ddd8c4]/60 bg-[var(--panel)] px-2 py-2 text-sm text-[#2a2418]"
                  value={precioMin}
                  onChange={(e) => setPrecioMin(e.target.value)}
                  placeholder="Opcional"
                />
              </label>
              <label className="block text-[11px] uppercase text-zinc-500">
                Precio máx. USD
                <input
                  className="mt-1 w-full rounded-md border border-[#ddd8c4]/60 bg-[var(--panel)] px-2 py-2 text-sm text-[#2a2418]"
                  value={precioMax}
                  onChange={(e) => setPrecioMax(e.target.value)}
                  placeholder="Opcional"
                />
              </label>
            </div>
          ) : null}

          {filterTab === "fundamental" ? (
            <p className="text-sm leading-relaxed text-zinc-500">
              Fase MVP: PER, short float y filtros fundamentales llegarán con Finnhub. Los resultados
              muestran sector básico desde la ingesta.
            </p>
          ) : null}

          {filterTab === "patterns" ? (
            <p className="text-sm leading-relaxed text-zinc-500">
              Fase MVP: el patrón chartista ya se calcula en caché; filtros por figura se activarán
              en la siguiente fase.
            </p>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-[#ddd8c4]/60 p-4">
          <button
            type="button"
            disabled={scanning || cache?.estado !== "listo"}
            onClick={() => void runScan()}
            className={`${primaryButtonClass} h-11 w-full text-sm font-bold`}
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Cribando desde caché…
              </>
            ) : cache?.estado !== "listo" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Ingesta en curso…
              </>
            ) : (
              <>
                <ScanLine className="h-4 w-4" />
                Ejecutar Cribado Cuantitativo
              </>
            )}
          </button>
          {error ? <p className="mt-2 text-center text-xs text-red-400">{error}</p> : null}
        </div>
      </div>

      <section className="min-h-0 flex-1 overflow-y-auto pb-2">
        {!hasScanned ? (
          <p className="rounded-lg border border-dashed border-[#ddd8c4]/60 px-4 py-8 text-center text-sm text-zinc-500">
            Pulsa ejecutar cribado para ver las cards del Nasdaq-100 (datos en caché local).
          </p>
        ) : results.length === 0 ? (
          <p className="rounded-lg border border-[#ddd8c4]/60 px-4 py-8 text-center text-sm text-zinc-500">
            Sin resultados para {activeTf} con los filtros actuales.
          </p>
        ) : (
          <>
            <p className="mb-3 text-[11px] uppercase tracking-wide text-zinc-500">
              {results.length} resultados · TF {activeTf}
            </p>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((row) => (
                <li key={row.ticker} className={`${hudPanelClass} p-4`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-lg font-semibold text-white">{row.ticker}</p>
                      <p className="font-mono text-sm text-[#8a7a60]">{formatPrice(row.precio)} USD</p>
                      <p className="mt-1 text-[11px] text-zinc-500">{row.sector ?? "N/D"}</p>
                    </div>
                    <ScoreBar score={row.score} />
                  </div>
                  <p className="mt-2 text-xs text-[#8a7a60]">
                    {row.estado_visual ?? row.tipo_setup ?? "—"} · RSI {row.rsi ?? "—"} ·{" "}
                    {row.accion ?? "—"}
                  </p>
                  <div className="mt-3">
                    <ElegidosAssetActions ticker={row.ticker} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
