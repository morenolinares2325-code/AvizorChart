"use client";

import type { ReactNode } from "react";
import { buildAssetRadarSnapshot, type AssetRadarSnapshot, type HealthSignal } from "@/lib/assetRadarModel";
import type { CandlePayload } from "@/lib/marketApi";
import { CalendarClock, Gauge, Shield, Target } from "lucide-react";

interface AssetRadarPanelProps {
  ticker: string;
  quote?: CandlePayload | null;
}

function fmtMoney(value: number): string {
  if (value >= 1000) {
    return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtPct(value: number, digits = 1): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}

function verdictClass(verdict: AssetRadarSnapshot["verdict"]): string {
  if (verdict === "COMPRA FUERTE" || verdict === "COMPRA") {
    return "bg-[#C8CCF0]/15 text-[#C8CCF0] ring-[#C8CCF0]/35";
  }
  if (verdict === "VENTA") {
    return "bg-[#F6465D]/15 text-[#F6465D] ring-[#F6465D]/35";
  }
  return "bg-amber-500/15 text-amber-300 ring-amber-500/30";
}

function signalColor(signal: HealthSignal): string {
  if (signal === "good") {
    return "bg-[#C8CCF0]";
  }
  if (signal === "warn") {
    return "bg-amber-400";
  }
  return "bg-[#F6465D]";
}

function TrafficRow({ label, value, signal }: { label: string; value: string; signal: HealthSignal }) {
  const fill =
    signal === "good" ? "w-full" : signal === "warn" ? "w-[58%]" : "w-[32%]";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="text-zinc-400">{label}</span>
        <span className="font-mono text-zinc-200">{value}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#38384a]">
        <div className={`h-full rounded-full transition-all ${signalColor(signal)} ${fill}`} />
      </div>
    </div>
  );
}

function TargetRangeBar({ snap }: { snap: AssetRadarSnapshot }) {
  const min = snap.targetLow;
  const max = snap.targetHigh;
  const span = max - min || 1;
  const clamp = (v: number) => Math.max(0, Math.min(100, ((v - min) / span) * 100));
  const currentPct = clamp(snap.currentPrice);
  const midPct = clamp(snap.targetMid);

  return (
    <div className="space-y-2">
      <div className="relative h-2 rounded-full bg-gradient-to-r from-[#F6465D]/35 via-zinc-600/40 to-[#C8CCF0]/45">
        <div
          className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-[#00E5FF]"
          style={{ left: `${midPct}%` }}
          title="Objetivo medio"
        />
        <div
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#2e2e48] shadow-[0_0_0_2px_rgba(0,229,255,0.45)]"
          style={{ left: `${currentPct}%` }}
          title="Precio actual"
        />
      </div>
      <div className="flex justify-between font-mono text-[9px] text-zinc-500">
        <span>Mín {fmtMoney(snap.targetLow)}</span>
        <span>Med {fmtMoney(snap.targetMid)}</span>
        <span>Máx {fmtMoney(snap.targetHigh)}</span>
      </div>
    </div>
  );
}

function Card({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Target;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-[#38384a] bg-[#2e2e48]/80 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
      <header className="mb-2.5 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#C8CCF0]/10 text-[#C8CCF0]">
          <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
        </span>
        <h3 className="text-[11px] font-semibold tracking-wide text-zinc-100">{title}</h3>
      </header>
      {children}
    </section>
  );
}

export function AssetRadarPanel({ ticker, quote = null }: AssetRadarPanelProps) {
  const snap = buildAssetRadarSnapshot(ticker, quote);

  if (!snap) {
    return (
      <p className="text-xs leading-relaxed text-zinc-400">
        Sin ficha de radar para <span className="font-mono text-zinc-200">{ticker.toUpperCase()}</span> en el universo
        Avizor.
      </p>
    );
  }

  const upsidePositive = snap.upsidePct >= 0;
  const squeezeAlert = snap.shortFloatPct >= 12;
  const earningsLabel = snap.earningsDate.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="space-y-3">
      <div>
        <p className="font-mono text-sm font-semibold text-white">{snap.symbol}</p>
        <p className="text-[11px] text-zinc-400">{snap.name}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card title="Consenso & potencial" icon={Target}>
          <TargetRangeBar snap={snap} />
          <div className="mt-3 space-y-2">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Precio objetivo medio</p>
              <p className="font-mono text-xl font-semibold text-white">${fmtMoney(snap.targetMid)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-mono text-sm font-semibold ${upsidePositive ? "text-[#C8CCF0]" : "text-[#F6465D]"}`}
              >
                {fmtPct(snap.upsidePct)} potencial
              </span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wide ring-1 ring-inset ${verdictClass(snap.verdict)}`}
              >
                {snap.verdict}
              </span>
            </div>
            <p className="text-[10px] text-zinc-500">
              Spot ${fmtMoney(snap.currentPrice)} · rango analistas sintetizado del universo Avizor
            </p>
          </div>
        </Card>

        <Card title="Presión de mercado" icon={Gauge}>
          <div className="space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-[10px]">
                <span className="text-zinc-400">Short float</span>
                <span className={`font-mono ${squeezeAlert ? "text-[#F6465D]" : "text-zinc-200"}`}>
                  {snap.shortFloatPct.toFixed(1)}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#38384a]">
                <div
                  className={`h-full rounded-full ${squeezeAlert ? "bg-[#F6465D]" : "bg-zinc-500"}`}
                  style={{ width: `${Math.min(100, snap.shortFloatPct * 4)}%` }}
                />
              </div>
              {squeezeAlert ? (
                <p className="mt-1 text-[10px] font-medium text-[#F6465D]">Alerta · potencial short squeeze</p>
              ) : (
                <p className="mt-1 text-[10px] text-zinc-500">Por debajo del umbral de squeeze (12%)</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-md border border-[#38384a] bg-[#3a3a5c] px-2 py-1.5">
                <p className="text-[9px] uppercase text-zinc-500">RVol</p>
                <p className="font-mono text-lg font-semibold text-[#00E5FF]">{snap.rvol.toFixed(1)}×</p>
              </div>
              <div className="rounded-md border border-[#38384a] bg-[#3a3a5c] px-2 py-1.5">
                <p className="text-[9px] uppercase text-zinc-500">Institucional</p>
                <p className="font-mono text-lg font-semibold text-zinc-100">{snap.institutionalPct.toFixed(0)}%</p>
              </div>
            </div>
          </div>
        </Card>

        <Card title="Salud financiera" icon={Shield}>
          <div className="space-y-2.5">
            <TrafficRow label="PER / valoración" value={`${snap.pe.toFixed(1)}×`} signal={snap.peSignal} />
            <TrafficRow label="Márgenes operativos" value={`${snap.marginPct.toFixed(1)}%`} signal={snap.marginSignal} />
            <TrafficRow label="Deuda / equity" value={`${snap.debtEquity.toFixed(2)}×`} signal={snap.debtSignal} />
          </div>
        </Card>

        <Card title="Próximo catalizador" icon={CalendarClock}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Resultados (earnings)</p>
              <p className="mt-1 font-mono text-sm text-zinc-100">{earningsLabel}</p>
              <p className="mt-2 text-[10px] text-zinc-400">
                BPA estimado{" "}
                <span className="font-mono text-zinc-200">${snap.epsEstimate.toFixed(2)}</span>
              </p>
            </div>
            <div className="flex min-w-[4.5rem] flex-col items-center rounded-lg border border-[#38384a] bg-[#3a3a5c] px-2 py-2">
              <span className="font-mono text-2xl font-bold leading-none text-[#C8CCF0]">{snap.daysToEarnings}</span>
              <span className="mt-1 text-[9px] uppercase tracking-wide text-zinc-500">días</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
