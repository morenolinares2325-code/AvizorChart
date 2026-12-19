"use client";

import { FileDown, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { CATALOG_BY_ID } from "@/components/chart/indicatorCatalog";
import { indicatorStyle, type IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";
import type { IndicatorId } from "@/components/chart/chartTypes";
import { getChartVisibleRange } from "@/components/chart/chartVisibleRangeBridge";
import { apiUrl, type ChartInterval } from "@/lib/marketApi";

interface ChartExportPanelProps {
  ticker: string;
  interval: ChartInterval;
  indicators: Set<IndicatorId>;
  indicatorSettings: IndicatorSettingsMap;
}

type RangeShortcut = "visible" | "1m" | "3m" | "6m" | "1y" | "max" | "custom";

const SHORTCUTS: { id: RangeShortcut; label: string }[] = [
  { id: "visible", label: "Visible en pantalla" },
  { id: "1m", label: "1 mes" },
  { id: "3m", label: "3 meses" },
  { id: "6m", label: "6 meses" },
  { id: "1y", label: "1 año" },
  { id: "max", label: "Máximo disponible" },
];

function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function monthsAgo(n: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return toDateInput(d);
}

/** Traduce los indicadores activos del gráfico a los tokens que entiende /api/market/export. */
function visibleIndicatorTokens(indicators: Set<IndicatorId>, settings: IndicatorSettingsMap): string[] {
  const tokens = new Set<string>();
  for (const id of indicators) {
    const item = CATALOG_BY_ID.get(id);
    if (!item) continue;
    const style = indicatorStyle(id, settings);
    const period = style.period ?? item.period;
    const mult = style.mult ?? item.mult;
    switch (item.method) {
      case "ema":
        tokens.add(`ema${period ?? 20}`);
        break;
      case "sma":
        tokens.add(`sma${period ?? 20}`);
        break;
      case "atr":
        tokens.add(`atr${period ?? 14}`);
        break;
      case "bb":
        tokens.add(`bollinger${period ?? 20}`);
        break;
      case "vwap":
        tokens.add("vwap");
        break;
      case "supertrend":
      case "supertrend_buy_sell":
        tokens.add(`supertrend${period ?? 10}x${mult ?? 3}`);
        break;
      default:
        break;
    }
  }
  return Array.from(tokens);
}

export function ChartExportPanel({ ticker, interval, indicators, indicatorSettings }: ChartExportPanelProps) {
  const [shortcut, setShortcut] = useState<RangeShortcut>("3m");
  const [customFrom, setCustomFrom] = useState<string>(() => monthsAgo(3));
  const [customTo, setCustomTo] = useState<string>(() => toDateInput(new Date()));
  const [includeIndicators, setIncludeIndicators] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasVisibleRange = useMemo(
    () => getChartVisibleRange(ticker, interval) !== null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ticker, interval, shortcut],
  );

  const tokens = useMemo(
    () => (includeIndicators ? visibleIndicatorTokens(indicators, indicatorSettings) : []),
    [includeIndicators, indicators, indicatorSettings],
  );

  function pick(id: RangeShortcut) {
    setShortcut(id);
    if (id === "visible" || id === "max" || id === "custom") {
      return;
    }
    const months = id === "1m" ? 1 : id === "3m" ? 3 : id === "6m" ? 6 : 12;
    setCustomFrom(monthsAgo(months));
    setCustomTo(toDateInput(new Date()));
  }

  async function handleDownload() {
    setError(null);
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("interval", interval);

      if (shortcut === "visible") {
        const range = getChartVisibleRange(ticker, interval);
        if (!range) {
          throw new Error("No se detecta el rango visible del gráfico. Mueve o haz zoom en el gráfico, o elige un rango fijo.");
        }
        params.set("start", toDateInput(new Date(range.fromSec * 1000)));
        params.set("end", toDateInput(new Date(range.toSec * 1000)));
      } else if (shortcut !== "max") {
        if (!customFrom || !customTo) {
          throw new Error("Indica las fechas 'Desde' y 'Hasta'.");
        }
        if (customFrom > customTo) {
          throw new Error("La fecha 'Desde' no puede ser posterior a 'Hasta'.");
        }
        params.set("start", customFrom);
        params.set("end", customTo);
      }

      if (tokens.length > 0) {
        params.set("indicators", tokens.join(","));
      }

      const url = apiUrl(`/api/market/export/${encodeURIComponent(ticker)}?${params.toString()}`);
      const res = await fetch(url);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error((body && typeof body.detail === "string" && body.detail) || `El servidor respondió ${res.status}.`);
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const match = /filename="?([^";]+)"?/.exec(disposition);
      const filename = match?.[1] || `${ticker}_${interval}.csv`;

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo descargar el CSV.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1 rounded-md border border-[#38384a] bg-[#2e2e48] p-2">
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Activo y temporalidad</p>
        <p className="font-mono text-[12px] text-white">
          {ticker} <span className="text-zinc-400">· {interval}</span>
        </p>
      </div>

      <div className="space-y-1.5">
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Rango</p>
        <div className="grid grid-cols-2 gap-1">
          {SHORTCUTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => pick(item.id)}
              className={`h-7 rounded-md border px-2 font-mono text-[10px] transition ${
                shortcut === item.id
                  ? "border-[#C8CCF0]/40 bg-[#C8CCF0]/10 text-[#C8CCF0]"
                  : "border-[#38384a] bg-[#3a3a5c] text-zinc-300 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {shortcut === "visible" && !hasVisibleRange ? (
          <p className="font-mono text-[10px] leading-4 text-amber-400/80">
            Aún no se detecta el rango visible del gráfico. Mueve o haz zoom en el gráfico, o elige un rango fijo.
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Desde</span>
          <input
            type="date"
            value={customFrom}
            onChange={(event) => {
              setCustomFrom(event.target.value);
              setShortcut("custom");
            }}
            disabled={shortcut === "visible" || shortcut === "max"}
            className="h-8 w-full rounded border border-[#38384a] bg-[#3a3a5c] px-2 font-mono text-[11px] text-white outline-none disabled:opacity-40"
          />
        </label>
        <label className="block">
          <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Hasta</span>
          <input
            type="date"
            value={customTo}
            onChange={(event) => {
              setCustomTo(event.target.value);
              setShortcut("custom");
            }}
            disabled={shortcut === "visible" || shortcut === "max"}
            className="h-8 w-full rounded border border-[#38384a] bg-[#3a3a5c] px-2 font-mono text-[11px] text-white outline-none disabled:opacity-40"
          />
        </label>
      </div>

      <label className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-zinc-200">
        <input
          type="checkbox"
          checked={includeIndicators}
          onChange={(event) => setIncludeIndicators(event.target.checked)}
          className="h-3.5 w-3.5 accent-[#C8CCF0]"
        />
        Incluir indicadores visibles
        {includeIndicators && tokens.length > 0 ? (
          <span className="font-mono text-[10px] text-zinc-500">({tokens.join(", ")})</span>
        ) : null}
      </label>
      {includeIndicators && tokens.length === 0 ? (
        <p className="font-mono text-[10px] leading-4 text-zinc-500">
          No hay EMA, Supertrend, VWAP, Bollinger ni ATR activos en el gráfico ahora mismo.
        </p>
      ) : null}

      <button
        type="button"
        onClick={handleDownload}
        disabled={loading}
        className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-[#C8CCF0]/30 bg-[#C8CCF0]/10 font-mono text-[11px] text-[#C8CCF0] hover:bg-[#C8CCF0]/16 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
        {loading ? "Descargando…" : "Descargar"}
      </button>
      {error ? <p className="font-mono text-[10px] leading-4 text-red-400">{error}</p> : null}

      <p className="font-mono text-[9px] leading-4 text-zinc-600">
        Datos con fines educativos. Pueden proceder de proveedores de terceros; revisa sus condiciones de uso antes de
        redistribuirlos.
      </p>
    </div>
  );
}
