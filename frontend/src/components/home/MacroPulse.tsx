"use client";
import React, { useRef } from "react";

/**
 * MacroPulse — PULSE MACRO // RADAR VISUAL
 * Carga el panel completo desde /panels/macro-pulse.html via iframe.
 * El HTML es auto-contenido (Tailwind CDN + JS inline), sin dependencias externas.
 * Repintado a la paleta marfil del resto de la web (antes era un panel oscuro
 * tipo "terminal espacial" que desentonaba justo despues del mapa del hero).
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
        style={{ background: "linear-gradient(90deg,transparent,rgba(200,151,42,0.5),transparent)" }}
      />

      <iframe
        ref={iframeRef}
        src="/panels/macro-pulse.html?v=8"
        title="PULSE MACRO // RADAR VISUAL"
        scrolling="no"
        style={{
          width: "100%",
          height: `${height}px`,
          border: "none",
          display: "block",
          background: "#faf8f2",
          colorScheme: "light",
        }}
        loading="lazy"
      />
      {/* Fade suave del panel al fondo marfil */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-8"
        style={{ background: "linear-gradient(to bottom, transparent, var(--panel))" }}
      />
    </section>
  );
}
