"use client";

/**
 * Mt5QuickPanel — botón flotante + drawer slide-out con el panel MT5 completo.
 *
 * Uso:
 *   <Mt5QuickPanel />
 *
 * Se puede usar en cualquier sección (Cartera, Mesa de Analistas, Mesa del Director, etc.)
 * El botón muestra: icono Bot + badge de órdenes pendientes + indicador de conexión
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { Bot, X } from "lucide-react";
import { Mt5Panel } from "@/components/chart/Mt5Panel";
import { getMt5Status } from "@/lib/mt5Api";

interface Mt5QuickPanelProps {
  /** Ticker activo en la sección padre (opcional — se pasa al panel) */
  currentTicker?: string;
  /** Timeframe activo en la sección padre (opcional) */
  currentTimeframe?: string;
  /** Texto del botón (por defecto "MT5 Bridge") */
  label?: string;
  /** Clases adicionales para el botón trigger */
  className?: string;
}

/** Duración de la animación del drawer en ms */
const ANIM_MS = 260;

export function Mt5QuickPanel({
  currentTicker,
  currentTimeframe,
  label = "MT5",
  className = "",
}: Mt5QuickPanelProps) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [connected, setConnected] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const animRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ── Polling de estado (para badge + indicador de conexión) ── */
  const fetchStatus = useCallback(async () => {
    try {
      const s = await getMt5Status();
      setConnected(s.connected);
      setPendingCount(s.pending_orders ?? 0);
    } catch {
      setConnected(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
    intervalRef.current = setInterval(() => void fetchStatus(), 10_000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (animRef.current) clearTimeout(animRef.current);
    };
  }, [fetchStatus]);

  /* ── Abrir / cerrar con animación ── */
  function openDrawer() {
    setVisible(true);
    // pequeño delay para que el browser pinte el div antes de aplicar la clase de entrada
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setOpen(true));
    });
  }

  function closeDrawer() {
    setOpen(false);
    animRef.current = setTimeout(() => setVisible(false), ANIM_MS);
  }

  /* ── Cerrar con Escape ── */
  useEffect(() => {
    if (!visible) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeDrawer();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible]);

  return (
    <>
      {/* ── Botón trigger ── */}
      <button
        type="button"
        onClick={openDrawer}
        title="Abrir panel MT5 Bridge"
        className={[
          "relative inline-flex h-9 items-center gap-2 rounded-md border px-3 font-mono text-[11px] font-semibold uppercase tracking-wide transition",
          connected
            ? "border-emerald-500/50 bg-emerald-950/40 text-emerald-300 hover:border-emerald-400/70 hover:bg-emerald-900/50"
            : "border-zinc-600/80 bg-[#2e2e48]/90 text-zinc-100 hover:border-zinc-500 hover:bg-[#3a3a5c]",
          className,
        ].join(" ")}
      >
        <Bot className="h-3.5 w-3.5" strokeWidth={2} />
        <span>{label}</span>

        {/* Badge de órdenes pendientes */}
        {pendingCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 font-mono text-[9px] font-bold text-black shadow">
            {pendingCount > 9 ? "9+" : pendingCount}
          </span>
        )}

        {/* Indicador de conexión */}
        <span
          className={[
            "h-1.5 w-1.5 rounded-full",
            connected ? "bg-emerald-400" : "bg-zinc-600",
          ].join(" ")}
        />
      </button>

      {/* ── Drawer overlay ── */}
      {visible && (
        <div className="fixed inset-0 z-[200] flex justify-end" role="dialog" aria-modal="true" aria-label="MT5 Bridge">
          {/* Fondo oscuro clicable */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            style={{
              opacity: open ? 1 : 0,
              transition: `opacity ${ANIM_MS}ms ease`,
            }}
            onClick={closeDrawer}
          />

          {/* Panel derecho */}
          <div
            className="relative flex h-full w-full max-w-[520px] flex-col overflow-hidden rounded-l-2xl border-l border-[#6e6ea8]/40 bg-[#0d0c14] shadow-2xl"
            style={{
              transform: open ? "translateX(0)" : "translateX(100%)",
              transition: `transform ${ANIM_MS}ms cubic-bezier(.32,.72,0,1)`,
            }}
          >
            {/* Header del drawer */}
            <div className="flex shrink-0 items-center justify-between border-b border-white/[0.07] bg-black/40 px-4 py-3">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-indigo-400" strokeWidth={2} />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-200">
                  MT5 Bridge
                </span>
                {connected ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-950/40 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    EA conectado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700/50 bg-zinc-900/40 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
                    EA offline
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 text-zinc-400 transition hover:border-white/20 hover:text-zinc-200"
                aria-label="Cerrar panel MT5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Contenido: el Mt5Panel completo */}
            <div className="min-h-0 flex-1 overflow-hidden">
              <Mt5Panel
                currentTicker={currentTicker}
                currentTimeframe={currentTimeframe}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
