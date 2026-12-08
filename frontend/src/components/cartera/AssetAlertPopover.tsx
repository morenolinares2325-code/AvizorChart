"use client";

import { Bell, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  getCarteraAlertForTicker,
  upsertCarteraAlert,
  type CarteraAssetAlertPrefs,
} from "@/lib/carteraAssetAlerts";
import type { MesaSignalSide } from "@/lib/mesaDeskSnapshot";
import { formatDeskPrice } from "@/lib/mesaDeskSnapshot";

interface AssetAlertPopoverProps {
  ticker: string;
  price: number;
  mesaSignal: MesaSignalSide;
}

export function AssetAlertPopover({ ticker, price, mesaSignal }: AssetAlertPopoverProps) {
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<CarteraAssetAlertPrefs>(() => ({
    ticker,
    priceEnabled: false,
    priceLevel: price,
    priceDirection: "above",
    mesaSignalEnabled: false,
    mesaSignalBaseline: mesaSignal,
  }));
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const existing = getCarteraAlertForTicker(ticker);
    if (existing) {
      setPrefs(existing);
    } else {
      setPrefs((current) => ({ ...current, ticker, priceLevel: price, mesaSignalBaseline: mesaSignal }));
    }
  }, [mesaSignal, price, ticker]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const active = prefs.priceEnabled || prefs.mesaSignalEnabled;

  function commit(next: CarteraAssetAlertPrefs) {
    setPrefs(next);
    upsertCarteraAlert(next);
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-md border transition ${
          active
            ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
            : "border-[#ddd8c4] bg-[#faf8f2] text-[#8a7a60] hover:border-[#ddd8c4] hover:text-[#2a2418]"
        }`}
        title="Alertas rápidas"
        aria-expanded={open}
      >
        <Bell className="h-4 w-4" />
      </button>

      {open ? (
        <div
          className="absolute right-0 top-full z-30 mt-1 w-[min(18rem,calc(100vw-2rem))] rounded-lg border border-[#ddd8c4] bg-[#f3f0e6] p-3 shadow-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">Alertas · {ticker}</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-zinc-500 hover:text-[#8a7a60]"
              aria-label="Cerrar"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <label className="flex cursor-pointer items-start gap-2 rounded-md border border-[#ddd8c4]/80 bg-[#faf8f2] px-2.5 py-2">
            <input
              type="checkbox"
              checked={prefs.priceEnabled}
              onChange={(event) =>
                commit({ ...prefs, priceEnabled: event.target.checked, priceLevel: prefs.priceLevel || price })
              }
              className="mt-0.5 accent-accent-500"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-[#2a2418]">Alerta de precio</span>
              <span className="mt-1 flex flex-wrap items-center gap-1.5">
                <select
                  value={prefs.priceDirection}
                  onChange={(event) =>
                    commit({
                      ...prefs,
                      priceDirection: event.target.value as "above" | "below",
                      priceEnabled: true,
                    })
                  }
                  className="rounded border border-slate-700 bg-[var(--panel)] px-1.5 py-1 font-mono text-[10px] text-[#2a2418]"
                >
                  <option value="above">≥</option>
                  <option value="below">≤</option>
                </select>
                <input
                  type="number"
                  step="any"
                  value={prefs.priceLevel}
                  onChange={(event) =>
                    commit({
                      ...prefs,
                      priceLevel: Number(event.target.value) || price,
                      priceEnabled: true,
                    })
                  }
                  className="w-24 rounded border border-slate-700 bg-[var(--panel)] px-2 py-1 font-mono text-xs text-white"
                />
              </span>
              <span className="mt-1 block font-mono text-[10px] text-zinc-600">
                Ref. {formatDeskPrice(price)} · sync con motor del gráfico
              </span>
            </span>
          </label>

          <label className="mt-2 flex cursor-pointer items-start gap-2 rounded-md border border-[#ddd8c4]/80 bg-[#faf8f2] px-2.5 py-2">
            <input
              type="checkbox"
              checked={prefs.mesaSignalEnabled}
              onChange={(event) =>
                commit({
                  ...prefs,
                  mesaSignalEnabled: event.target.checked,
                  mesaSignalBaseline: mesaSignal,
                })
              }
              className="mt-0.5 accent-accent-500"
            />
            <span>
              <span className="block text-xs font-medium text-[#2a2418]">Cambio de señal Mesa</span>
              <span className="mt-0.5 block text-[11px] leading-4 text-zinc-500">
                Vigila pasar de <span className="font-mono text-[#8a7a60]">{mesaSignal}</span> a BUY/SELL. Aviso en
                pantalla al evaluar en el terminal.
              </span>
            </span>
          </label>
        </div>
      ) : null}
    </div>
  );
}
