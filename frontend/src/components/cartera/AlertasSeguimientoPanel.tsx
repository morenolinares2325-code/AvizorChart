"use client";

/**
 * AlertasSeguimientoPanel
 * Muestra todas las alertas activas (indicador + precio) en la página /cartera.
 * Las alertas de indicador vienen del localStorage del chart.
 * Las alertas de precio se leen del backend /api/alertas.
 */

import { Bell, BellOff, BellRing, Trash2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { loadChartAlerts, saveChartAlerts } from "@/components/chart/chartAlertStore";
import { ALERTS_CHANGED_EVENT, type ChartAlert } from "@/components/chart/chartAlertTypes";
import { apiUrl } from "@/lib/marketApi";

interface PriceAlerta {
  id: string;
  ticker: string;
  condicion: string;
  precio: number;
  nota: string;
  activa: boolean;
  disparada: boolean;
  created_at: string;
  disparada_at: string | null;
  notify_telegram: boolean;
  notify_email: boolean;
}

export function AlertasSeguimientoPanel() {
  const [indicatorAlerts, setIndicatorAlerts] = useState<ChartAlert[]>([]);
  const [priceAlerts, setPriceAlerts] = useState<PriceAlerta[]>([]);
  const [loadingPrice, setLoadingPrice] = useState(true);

  // ─── Cargar alertas de indicador desde localStorage ───────────────────────
  useEffect(() => {
    setIndicatorAlerts(loadChartAlerts());
    function onChanged() {
      setIndicatorAlerts(loadChartAlerts());
    }
    window.addEventListener(ALERTS_CHANGED_EVENT, onChanged);
    window.addEventListener("storage", onChanged);
    return () => {
      window.removeEventListener(ALERTS_CHANGED_EVENT, onChanged);
      window.removeEventListener("storage", onChanged);
    };
  }, []);

  // ─── Cargar alertas de precio desde el backend ────────────────────────────
  const fetchPriceAlerts = useCallback(async () => {
    setLoadingPrice(true);
    try {
      const res = await fetch(apiUrl("/api/alertas"));
      if (res.ok) {
        const data = (await res.json()) as PriceAlerta[];
        setPriceAlerts(data);
      }
    } catch {
      /* sin backend */
    } finally {
      setLoadingPrice(false);
    }
  }, []);

  useEffect(() => {
    void fetchPriceAlerts();
  }, [fetchPriceAlerts]);

  // ─── Acciones ─────────────────────────────────────────────────────────────
  function toggleIndicatorAlert(id: string) {
    const updated = loadChartAlerts().map((a) =>
      a.id === id ? { ...a, enabled: !a.enabled } : a,
    );
    saveChartAlerts(updated);
    setIndicatorAlerts(updated);
  }

  function deleteIndicatorAlert(id: string) {
    const updated = loadChartAlerts().filter((a) => a.id !== id);
    saveChartAlerts(updated);
    setIndicatorAlerts(updated);
  }

  async function deletePriceAlert(id: string) {
    await fetch(apiUrl(`/api/alertas/${id}`), { method: "DELETE" });
    void fetchPriceAlerts();
  }

  async function resetPriceAlert(id: string) {
    await fetch(apiUrl(`/api/alertas/${id}/reset`), { method: "POST" });
    void fetchPriceAlerts();
  }

  async function togglePriceAlert(id: string) {
    await fetch(apiUrl(`/api/alertas/${id}/toggle`), { method: "PATCH" });
    void fetchPriceAlerts();
  }

  const totalActive = indicatorAlerts.filter((a) => a.enabled).length +
    priceAlerts.filter((a) => a.activa && !a.disparada).length;
  const totalFired = indicatorAlerts.filter((a) => a.lastFiredBar).length +
    priceAlerts.filter((a) => a.disparada).length;

  return (
    <div className="space-y-5 p-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-indigo-400" />
          <h2 className="font-mono text-[12px] font-semibold uppercase tracking-widest text-[#2a2418]">
            Alertas
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {totalActive > 0 && (
            <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 font-mono text-[10px] text-indigo-700">
              {totalActive} activa{totalActive !== 1 ? "s" : ""}
            </span>
          )}
          {totalFired > 0 && (
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] text-amber-700">
              {totalFired} disparada{totalFired !== 1 ? "s" : ""}
            </span>
          )}
          <button
            type="button"
            onClick={() => void fetchPriceAlerts()}
            className="inline-flex h-7 items-center gap-1 rounded border border-[#ddd8c4]/60 px-2 font-mono text-[10px] text-[#8a7a60] hover:text-[#2a2418]"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Sin alertas */}
      {indicatorAlerts.length === 0 && priceAlerts.length === 0 && !loadingPrice && (
        <p className="rounded-md bg-[var(--panel)]/50 px-3 py-4 text-center font-mono text-[11px] text-zinc-500">
          No hay alertas configuradas. Crea alertas desde el gráfico con el panel de alertas.
        </p>
      )}

      {/* ─── Alertas de precio (backend) ─────────────────────────────────────── */}
      {priceAlerts.length > 0 && (
        <section>
          <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-zinc-500">
            Alertas de precio
          </p>
          <div className="space-y-1.5">
            {priceAlerts.map((a) => (
              <div
                key={a.id}
                className={[
                  "flex items-center gap-2 rounded-md border px-3 py-2",
                  a.disparada
                    ? "border-amber-500/30 bg-amber-500/8"
                    : a.activa
                      ? "border-indigo-500/30 bg-[var(--background)]/60"
                      : "border-[#ddd8c4]/40 bg-[var(--panel)]/30 opacity-60",
                ].join(" ")}
              >
                {/* Icono estado */}
                <div className="shrink-0">
                  {a.disparada ? (
                    <BellRing className="h-3.5 w-3.5 text-amber-400" />
                  ) : a.activa ? (
                    <Bell className="h-3.5 w-3.5 text-indigo-400" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5 text-zinc-600" />
                  )}
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-[11px] font-semibold text-[#2a2418]">
                      {a.ticker}
                    </span>
                    <span className="font-mono text-[10px] text-[#8a7a60]">
                      {condicionLabel(a.condicion)} {a.precio.toFixed(a.precio >= 1 ? 2 : 4)}
                    </span>
                    <span className="rounded-sm bg-cyan-100 px-1 font-mono text-[9px] uppercase text-cyan-700">
                      precio
                    </span>
                  </div>
                  {a.nota && (
                    <p className="truncate font-mono text-[10px] text-zinc-500">{a.nota}</p>
                  )}
                  {a.disparada && a.disparada_at && (
                    <p className="font-mono text-[9px] text-amber-700">
                      Disparada {new Date(a.disparada_at).toLocaleString("es")}
                    </p>
                  )}
                </div>

                {/* Canales */}
                <div className="flex shrink-0 gap-1 font-mono text-[9px] text-zinc-500">
                  {a.notify_telegram && <span>TG</span>}
                  {a.notify_email && <span>✉</span>}
                </div>

                {/* Acciones */}
                <div className="flex shrink-0 items-center gap-1">
                  {a.disparada && (
                    <button
                      type="button"
                      onClick={() => void resetPriceAlert(a.id)}
                      title="Reactivar"
                      className="rounded p-1 text-zinc-500 hover:text-amber-700"
                    >
                      <RefreshCw className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void togglePriceAlert(a.id)}
                    title={a.activa ? "Pausar" : "Activar"}
                    className="rounded p-1 text-zinc-500 hover:text-indigo-700"
                  >
                    {a.activa ? <BellOff className="h-3 w-3" /> : <Bell className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deletePriceAlert(a.id)}
                    title="Eliminar"
                    className="rounded p-1 text-zinc-600 hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ─── Alertas de indicador (chart localStorage) ───────────────────────── */}
      {indicatorAlerts.length > 0 && (
        <section>
          <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-zinc-500">
            Alertas de indicador
          </p>
          <div className="space-y-1.5">
            {indicatorAlerts.map((a) => (
              <div
                key={a.id}
                className={[
                  "flex items-center gap-2 rounded-md border px-3 py-2",
                  a.lastFiredBar
                    ? "border-amber-500/30 bg-amber-500/8"
                    : a.enabled
                      ? "border-indigo-500/30 bg-[var(--background)]/60"
                      : "border-[#ddd8c4]/40 bg-[var(--panel)]/30 opacity-60",
                ].join(" ")}
              >
                {/* Icono */}
                <div className="shrink-0">
                  {a.lastFiredBar ? (
                    <BellRing className="h-3.5 w-3.5 text-amber-400" />
                  ) : a.enabled ? (
                    <Bell className="h-3.5 w-3.5 text-indigo-400" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5 text-zinc-600" />
                  )}
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="font-mono text-[11px] font-semibold text-[#2a2418]">
                      {a.ticker}
                    </span>
                    <span className="font-mono text-[10px] text-[#8a7a60]">
                      {a.interval}
                    </span>
                    <span className={[
                      "rounded-sm px-1 font-mono text-[9px] uppercase",
                      a.side === "buy" ? "bg-teal-900/40 text-teal-400" : "bg-rose-900/40 text-rose-400",
                    ].join(" ")}>
                      {a.side === "buy" ? "compra" : "venta"}
                    </span>
                    <span className="rounded-sm bg-purple-900/40 px-1 font-mono text-[9px] uppercase text-purple-400">
                      indicador
                    </span>
                  </div>
                  <p className="truncate font-mono text-[10px] text-[#8a7a60]">
                    {a.indicatorLabel} · {a.conditionLabel}
                  </p>
                  {a.lastFiredBar && (
                    <p className="font-mono text-[9px] text-amber-700">
                      Disparada en vela {new Date(a.lastFiredBar * 1000).toLocaleString("es")}
                    </p>
                  )}
                </div>

                {/* Canales */}
                <div className="flex shrink-0 gap-1 font-mono text-[9px] text-zinc-500">
                  {a.channels.includes("screen") && <span>🖥</span>}
                  {a.channels.includes("telegram") && <span>TG</span>}
                  {a.channels.includes("email") && <span>✉</span>}
                </div>

                {/* Acciones */}
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleIndicatorAlert(a.id)}
                    title={a.enabled ? "Pausar" : "Activar"}
                    className="rounded p-1 text-zinc-500 hover:text-indigo-700"
                  >
                    {a.enabled ? <BellOff className="h-3 w-3" /> : <Bell className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteIndicatorAlert(a.id)}
                    title="Eliminar"
                    className="rounded p-1 text-zinc-600 hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function condicionLabel(cond: string): string {
  switch (cond) {
    case "above": return "precio >";
    case "below": return "precio <";
    case "cross_up": return "cruza ↑";
    case "cross_down": return "cruza ↓";
    default: return cond;
  }
}
