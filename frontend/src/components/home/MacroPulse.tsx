"use client";
import React, { useRef } from "react";

/**
 * MacroPulse — PULSE MACRO // RADAR VISUAL
 * Carga el panel completo desde /panels/macro-pulse.html via iframe.
 * El HTML es auto-contenido (Tailwind CDN + JS inline), sin dependencias externas.
 */
export function MacroPulse() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const height = 660;

  return (
    <section
      id="macro-pulse"
      className="relative w-full overflow-hidden border-b border-[#ddd8c4]/30"
      style={{ background: "var(--panel)" }}
    >
      {/* Escaneo radar top */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: "linear-gradient(90deg,transparent,rgba(0,229,255,0.5),transparent)" }}
      />

      <iframe
        ref={iframeRef}
        src="/panels/macro-pulse.html?v=7"
        title="PULSE MACRO // RADAR VISUAL"
        scrolling="no"
        style={{
          width: "100%",
          height: `${height}px`,
          border: "none",
          display: "block",
          background: "#05070b",
          colorScheme: "dark",
        }}
        loading="lazy"
      />
      {/* Fade suave del panel oscuro al fondo marfil */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-8"
        style={{ background: "linear-gradient(to bottom, transparent, var(--panel))" }}
      />
    </section>
  );
}
