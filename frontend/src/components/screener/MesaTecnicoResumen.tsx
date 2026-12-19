"use client";

import Link from "next/link";
import { TrendingUp } from "lucide-react";
import { ScoreBar, formatPrice } from "@/components/screener/screenerUi";
import { CARD_GOLD_METAL } from "@/lib/uiClasses";
import { captureAppReturnHref, mesaChartPathForTicker } from "@/lib/screenerResultsSession";

export interface TecnicoResult {
  ticker: string;
  precio: number;
  direccion: string;
  accion: string;
  score: number;
  score_buy: number;
  score_sell: number;
  tipo_setup: string;
  estado_visual: string;
  modalidad: string;
  nivel_clave: number;
  distancia_pct: number;
  dias_estimados: string;
  atr: number;
  rsi: number;
  patron: string;
  fiabilidad: string;
  cruce_ema: string;
  cruce_supertrend: string;
  cruce_macd: string;
  vol_relativo: number;
  ejecucion: { entrada: number; sl: number; tp1: number; tp2: number; ratio_rb: number };
}

function RsiGauge({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  const color =
    value < 30 ? "#10b981" : value > 70 ? "#ef4444" : value > 55 ? "#f59e0b" : "#6b7280";
  const zone =
    value < 30 ? "Sobreventa" : value > 70 ? "Sobrecompra" : value > 55 ? "Mod. alto" : "Neutro";
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-[#ddd8c4]/50 bg-[var(--panel)] px-3 py-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-zinc-500">RSI 14</span>
        <span className="font-mono font-semibold" style={{ color }}>
          {value.toFixed(1)}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[#ddd8c4]/80">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <p className="text-right text-[10px] font-medium" style={{ color }}>
        {zone}
      </p>
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  const bull = value === "alcista";
  const bear = value === "bajista";
  const neutral = !bull && !bear;
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-[#ddd8c4]/50 bg-[var(--panel)] px-3 py-2">
      <span className="text-[11px] text-zinc-500">{label}</span>
      <span
        className={`font-mono text-[11px] font-semibold capitalize ${
          bull ? "text-emerald-400" : bear ? "text-rose-400" : "text-[#8a7a60]"
        }`}
      >
        {neutral ? "—" : bull ? "▲" : "▼"} {neutral ? "neutro" : value}
      </span>
    </div>
  );
}

function SetupBadge({ tipo, estado }: { tipo: string; estado: string }) {
  const map: Record<string, string> = {
    ruptura_fresca: "border-amber-500/50 bg-amber-500/15 text-amber-200",
    inminente: "border-emerald-500/45 bg-emerald-500/10 text-emerald-300",
    patron_listo: "border-sky-500/45 bg-sky-500/10 text-sky-300",
    vigilar: "border-[#ddd8c4]/50 bg-[#ddd8c4]/40 text-[#8a7a60]",
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight ${map[tipo] ?? map.vigilar}`}
    >
      {estado}
    </span>
  );
}

function ejecucionHint(modalidad: string, distanciaPct: number): string {
  switch (modalidad) {
    case "MERCADO":
      return "Referencia a mercado cerca del precio actual.";
    case "LIMIT":
      return `Nivel clave ~${distanciaPct.toFixed(2)}% del precio.`;
    case "STOP":
      return "Entrada en ruptura; esperar confirmación.";
    case "VIGILAR":
      return "Vigilancia; sin entrada inmediata.";
    default:
      return "Plan del motor; validar con la mesa.";
  }
}

function EjecucionTable({
  e,
  accion,
  modalidad,
  precio,
  distanciaPct,
}: {
  e: TecnicoResult["ejecucion"];
  accion: string;
  modalidad: string;
  precio: number;
  distanciaPct: number;
}) {
  const buy = accion === "BUY";
  const entradaLabel = modalidad === "MERCADO" ? "Entrada (ref.)" : "Entrada plan";
  return (
    <div className="space-y-2 rounded-lg border border-[#ddd8c4]/50 bg-[var(--panel)] p-3">
      <p className="text-[10px] leading-snug text-zinc-500">{ejecucionHint(modalidad, distanciaPct)}</p>
      <p className="font-mono text-[10px] text-zinc-600">
        ${formatPrice(precio)} · {accion} · {modalidad}
      </p>
      <table className="w-full text-sm">
        <tbody>
          {[
            { label: entradaLabel, val: e.entrada, color: undefined },
            { label: "Stop Loss", val: e.sl, color: "#ef4444" },
            { label: "TP1", val: e.tp1, color: buy ? "#34d399" : "#fbbf24" },
            { label: "TP2", val: e.tp2, color: buy ? "#34d399" : "#fbbf24" },
            { label: "R:R", val: `1 : ${e.ratio_rb.toFixed(1)}`, color: undefined },
          ].map((row) => (
            <tr key={row.label} className="border-b border-[#ddd8c4]/50 last:border-0">
              <td className="py-1.5 text-[11px] text-zinc-500">{row.label}</td>
              <td
                className="py-1.5 text-right font-mono text-[12px] text-[#2a2418]"
                style={{ color: row.color }}
              >
                {typeof row.val === "number" ? formatPrice(row.val) : row.val}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MesaTecnicoResumen({
  data,
  timeframe,
  embedded = false,
  showChartLink = false,
}: {
  data: TecnicoResult;
  timeframe: string;
  /** Dentro del panel de despacho (bajo los botones). */
  embedded?: boolean;
  showChartLink?: boolean;
}) {
  const t = data;
  return (
    <div
      className={`w-full overflow-hidden rounded-xl border border-[#ddd8c4]/45 ${
        embedded ? `mt-5 max-w-2xl ${CARD_GOLD_METAL}` : "bg-[var(--panel)]"
      }`}
    >
      <div className="border-b border-amber-500/25 bg-gradient-to-r from-amber-950/35 via-[var(--panel)]/80 to-transparent px-4 py-3 sm:px-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-200/70">Resumen técnico</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="font-mono text-xl font-bold text-white">{t.ticker}</span>
          <SetupBadge tipo={t.tipo_setup} estado={t.estado_visual} />
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
              t.accion === "BUY" ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"
            }`}
          >
            {t.accion} · {t.modalidad}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <p className="font-mono text-lg tabular-nums text-[#2a2418]">
            ${formatPrice(t.precio)}
            <span className="ml-2 text-sm font-normal text-zinc-500">TF {timeframe}</span>
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <ScoreBar score={t.score} />
            <div className="flex gap-3 font-mono text-[11px] text-zinc-500">
              <span className="text-emerald-400/90">Buy {t.score_buy}</span>
              <span className="text-rose-400/90">Sell {t.score_sell}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
        <div className="space-y-2">
          <RsiGauge value={t.rsi} />
          <Signal label="Cruce EMA-19" value={t.cruce_ema} />
          <Signal label="Supertrend" value={t.cruce_supertrend} />
          <Signal label="Cruce MACD" value={t.cruce_macd} />
        </div>

        <div className="space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Plan motor · ATR</p>
          <EjecucionTable
            e={t.ejecucion}
            accion={t.accion}
            modalidad={t.modalidad}
            precio={t.precio}
            distanciaPct={t.distancia_pct}
          />
        </div>

        <div className="space-y-2 sm:col-span-2 lg:col-span-1">
          <div className="rounded-lg border border-[#ddd8c4]/50 bg-[var(--panel)] px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-wider text-zinc-600">Patrón</p>
            <p className="mt-0.5 text-sm font-semibold text-[#2a2418]">{t.patron}</p>
            <p
              className={`mt-0.5 text-[11px] ${
                t.fiabilidad === "Alta"
                  ? "text-emerald-400"
                  : t.fiabilidad === "Media"
                    ? "text-amber-400"
                    : "text-zinc-500"
              }`}
            >
              Fiabilidad {t.fiabilidad}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Dist. nivel", val: `${t.distancia_pct.toFixed(2)}%` },
              { label: "ATR", val: `$${t.atr.toFixed(2)}` },
              { label: "Vol. rel.", val: `${t.vol_relativo.toFixed(2)}×`, hot: t.vol_relativo >= 1.5 },
              { label: "Ruptura est.", val: t.dias_estimados },
            ].map((cell) => (
              <div
                key={cell.label}
                className="rounded-lg border border-[#ddd8c4]/50 bg-[var(--panel)] px-2.5 py-2"
              >
                <p className="text-[10px] text-zinc-600">{cell.label}</p>
                <p
                  className={`font-mono text-sm ${cell.hot ? "text-amber-400" : "text-[#2a2418]"}`}
                >
                  {cell.val}
                </p>
              </div>
            ))}
          </div>
          {showChartLink ? (
            <Link
              href={mesaChartPathForTicker(t.ticker)}
              onClick={() => captureAppReturnHref()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#ddd8c4]/60 bg-[var(--panel)]/50 px-3 py-2 text-xs text-[#8a7a60] hover:border-zinc-400"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Ver en MegaGráfico
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
