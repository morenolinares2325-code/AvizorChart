"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PortfolioDesk } from "@/components/cartera/PortfolioDesk";
import { AlertasSeguimientoPanel } from "@/components/cartera/AlertasSeguimientoPanel";
import {
  loadUserPortfolios,
  saveUserPortfolios,
  normalizePortfoliosArray,
  type UserPortfolio,
} from "@/lib/userPortfolios";
import { useAuth } from "@/context/AuthContext";
import { apiUrl } from "@/lib/marketApi";

export function CarteraWorkspace() {
  const { user } = useAuth();
  const [portfolios, setPortfolios] = useState<UserPortfolio[]>([]);
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const portfoliosRef = useRef(portfolios);
  portfoliosRef.current = portfolios;
  const skipAutosave = useRef(true);

  // Carga inicial: localStorage primero (instantáneo, sin esperar red),
  // y si hay sesión iniciada, se sustituye por lo guardado en el servidor
  // (que es la copia "oficial" ligada a la cuenta), si ya existe alguna.
  useEffect(() => {
    setPortfolios(loadUserPortfolios());
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(apiUrl("/api/cartera/portfolios"), { credentials: "include" });
        if (!res.ok) return;
        const data = (await res.json()) as { portfolios: unknown };
        if (!cancelled && Array.isArray(data.portfolios)) {
          setPortfolios(normalizePortfoliosArray(data.portfolios));
        }
      } catch {
        // Sin conexión con el servidor: seguimos con lo que había en el navegador.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function persist() {
    const current = portfoliosRef.current;
    saveUserPortfolios(current);
    setSaving(true);
    setSyncError(null);
    if (!user) { setSaving(false); return; }
    try {
      const res = await fetch(apiUrl("/api/cartera/portfolios"), {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portfolios: current }),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch {
      setSyncError("Guardado en este dispositivo, pero no se pudo sincronizar con tu cuenta.");
    } finally {
      setSaving(false);
    }
  }

  // Guardado automático: cada cambio en las listas se guarda solo (con un
  // pequeño retraso para no disparar una llamada por cada tecla). Así nadie
  // pierde su portafolio por olvidarse de pulsar "Guardar".
  useEffect(() => {
    if (skipAutosave.current) { skipAutosave.current = false; return; }
    const t = setTimeout(() => { persist(); }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portfolios]);

  return (
    <div className="flex min-h-screen w-full flex-col overflow-hidden bg-[var(--background)]">
      <header
        className="sticky top-0 z-50 flex h-14 shrink-0 items-center gap-3 border-b border-[#ddd8c4]/40 bg-[var(--background)]/90 px-4 backdrop-blur sm:px-6"
      >
        <Link
          href="/"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#ddd8c4] text-[#8a7a60] transition hover:border-white/20 hover:text-[#2a2418]"
          aria-label="Volver al inicio"
          title="Inicio"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.25} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-mono text-[12px] font-semibold uppercase tracking-[0.18em] text-[#2a2418] sm:text-[13px]">
            Portafolio / listas · seguimiento
          </h1>
          {syncError ? (
            <p className="truncate text-[10px] text-amber-600">{syncError}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={persist}
          title="El guardado es automático; este botón fuerza una sincronización inmediata."
          className="h-9 shrink-0 rounded-md border border-[#ddd8c4]/80 bg-[var(--panel)]/90 px-4 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#2a2418] transition hover:border-zinc-500 hover:bg-[var(--panel)]"
        >
          {saving ? "Guardando…" : "Guardado"}
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto max-w-7xl space-y-6 px-0 py-0 md:px-4 md:py-4">
          <PortfolioDesk
            portfolios={portfolios}
            onChange={(next) => {
              setPortfolios(next);
            }}
          />
          <div className="rounded-xl border border-[#ddd8c4]/40 bg-[var(--panel)]/80">
            <AlertasSeguimientoPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
