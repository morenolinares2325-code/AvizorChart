"use client";

import { Bell, TrendingDown, TrendingUp, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ALERT_FIRE_EVENT, type AlertFire } from "@/components/chart/chartAlertTypes";

export function ChartAlertToasts() {
  const [toasts, setToasts] = useState<AlertFire[]>([]);

  useEffect(() => {
    function onFire(event: Event) {
      const fire = (event as CustomEvent<AlertFire>).detail;
      if (!fire) {
        return;
      }
      setToasts((current) => [fire, ...current].slice(0, 4));
      window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== fire.id));
      }, 8000);
    }
    window.addEventListener(ALERT_FIRE_EVENT, onFire);
    return () => window.removeEventListener(ALERT_FIRE_EVENT, onFire);
  }, []);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute right-3 top-12 z-[70] flex w-[17.5rem] flex-col gap-2">
      {toasts.map((toast) => {
        const buy = toast.side === "buy";
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-md border px-3 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.45)] ${
              buy ? "border-[#C8CCF0]/40 bg-[#3a3a5c]/95" : "border-red-400/40 bg-[#3a3a5c]/95"
            }`}
          >
            <div className="flex items-start gap-2">
              {buy ? (
                <TrendingUp className="mt-0.5 h-4 w-4 text-[#C8CCF0]" strokeWidth={1.75} />
              ) : (
                <TrendingDown className="mt-0.5 h-4 w-4 text-red-400" strokeWidth={1.75} />
              )}
              <div className="min-w-0 flex-1">
                <p className={`font-mono text-[11px] font-semibold ${buy ? "text-[#C8CCF0]" : "text-red-300"}`}>
                  {toast.title}
                </p>
                <p className="mt-0.5 font-mono text-[10px] leading-4 text-zinc-300">{toast.message}</p>
              </div>
              <button
                type="button"
                aria-label="Cerrar alerta"
                onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
                className="rounded p-0.5 text-zinc-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
            <p className="mt-1 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">
              <Bell className="h-3 w-3" />
              Pantalla
            </p>
          </div>
        );
      })}
    </div>
  );
}
