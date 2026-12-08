"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { resolveMobileAppUrl } from "@/lib/mobileAppUrl";

export function MobileAppWidget({ embedded = false }: { embedded?: boolean }) {
  const [mobileUrl, setMobileUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const url = resolveMobileAppUrl();
    setMobileUrl(url);
    let cancelled = false;
    QRCode.toDataURL(url, {
      width: 120,
      margin: 1,
      color: { dark: "#1a56a0", light: "#1a56a0" },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl("");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function copyLink() {
    if (!mobileUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(mobileUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const [stats, setStats] = useState({ radar: "—", senales: "—", alertas: "—" });

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    fetch(`${apiUrl}/api/usuario/acciones-seguidas`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        const total = (data.portafolios as any[]).reduce((s: number, p: any) => s + p.acciones.length, 0);
        const confirmados = (data.portafolios as any[]).reduce((s: number, p: any) => s + p.acciones.filter((a: any) => a.estado_avizor === 2).length, 0);
        setStats(prev => ({ ...prev, radar: `${total} acc.`, senales: confirmados > 0 ? `${confirmados} conf.` : "—" }));
      })
      .catch(() => {});
  }, []);

  const shell = embedded ? "flex flex-col" : "rounded-xl border border-[#1e1e1e] bg-[#111] p-4";

  return (
    <div className={shell}>
      {embedded ? (
        <div className="mb-3 flex justify-end">
          <span className="rounded border border-emerald-500/20 bg-emerald-600/8 px-2 py-0.5 text-[10px] text-emerald-700">
            ACTIVA
          </span>
        </div>
      ) : (
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-semibold text-white">App Móvil</span>
          <span className="rounded border border-emerald-500/20 bg-emerald-600/8 px-2 py-0.5 text-[10px] text-emerald-700">
            ACTIVA
          </span>
        </div>
      )}

      <div className="flex items-center gap-3">
        {qrDataUrl ? (
          <div className="rounded-lg border border-[#ddd8c4] bg-[var(--background)] p-1.5">
            <img src={qrDataUrl} width={80} height={80} alt="QR App móvil AvizorChart" />
          </div>
        ) : (
          <div className="flex h-[86px] w-[86px] items-center justify-center rounded-lg border border-[#ddd8c4] bg-[var(--background)] text-[10px] text-zinc-600">
            QR…
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-[11px] text-[#666]">Escanea para abrir en móvil</p>
          {mobileUrl ? (
            <a
              href={mobileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-lg border border-emerald-500/20 bg-emerald-600/8 py-1.5 text-center text-[11px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-600/15"
            >
              Abrir →
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => void copyLink()}
            disabled={!mobileUrl}
            className="mt-1.5 w-full text-center text-[10px] text-[#444] transition-colors hover:text-[#666] disabled:opacity-40"
          >
            {copied ? "Copiado" : "Copiar enlace"}
          </button>
          {mobileUrl ? (
            <p className="mt-1 truncate font-mono text-[9px] text-zinc-600" title={mobileUrl}>
              {mobileUrl}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#ddd8c4] pt-3">
        {[
          { label: "Signal", value: stats.radar },
          { label: "Señales", value: stats.senales },
          { label: "Alertas", value: stats.alertas },
        ].map(({ label, value }) => (
          <div key={label} className="text-center">
            <div className="text-xs font-semibold text-white">{value}</div>
            <div className="mt-0.5 text-[9px] text-[#555]">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
