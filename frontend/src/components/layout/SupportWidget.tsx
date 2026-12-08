"use client";

import { LifeBuoy, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export function SupportWidget() {
  const [open, setOpen] = useState(false);

  return (
    <div data-avizor-support className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="mb-3 w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] shadow-terminal">
          <div className="flex items-center justify-between border-b border-[#ddd8c4]/60 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[#2a2418]">Soporte Avizor</p>
              <p className="text-xs text-zinc-500">Asistencia técnica y operativa</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-[#8a7a60] hover:bg-[var(--border)] hover:text-[#2a2418]"
              aria-label="Cerrar soporte"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-3 px-4 py-4 text-sm text-[#8a7a60]">
            <p>
              Habla con <strong className="text-[#1a56a0]">Maya Santos</strong> sobre
              suscripción, pagos, acceso, averías y MT5. Los casos graves quedan como
              expediente interno.
            </p>
            <Link
              href="/soporte"
              onClick={() => setOpen(false)}
              className="inline-flex rounded-md bg-bull px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-accent-400"
            >
              Abrir chat con Maya
            </Link>
            <a
              href="mailto:soporte@avizorchart.dev"
              className="block text-xs text-zinc-500 underline-offset-2 hover:text-zinc-300 hover:underline"
            >
              soporte@avizorchart.dev
            </a>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="ml-auto flex h-12 w-12 items-center justify-center rounded-full border border-bull/40 bg-[var(--panel)] text-accent-400 shadow-terminal hover:bg-[var(--panel)]"
        aria-expanded={open}
        aria-label="Abrir soporte"
      >
        <LifeBuoy className="h-5 w-5" />
      </button>
    </div>
  );
}
