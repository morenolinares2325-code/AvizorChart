"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { captureAppReturnHref } from "@/lib/screenerResultsSession";
import { consumeSkipNavTrailPush, pushNavTrail } from "@/lib/navTrail";

/**
 * En cada cambio de ruta, apila la URL anterior en el rastro de navegación.
 *
 * NOTA: Usamos `window.location.search` en lugar de `useSearchParams()` para
 * evitar el hydration mismatch que causaba "Switched to client rendering" en el
 * Suspense boundary del Navbar. El tracking de navTrail es 100% client-side
 * (sessionStorage), así que no necesita SSR.
 */
export function NavigationCapture() {
  const pathname = usePathname() ?? "";
  const prevRef  = useRef<string | null>(null);

  useEffect(() => {
    // Leer search params directamente desde el browser — sólo corre en cliente
    const qs  = typeof window !== "undefined" ? window.location.search.slice(1) : "";
    const cur = qs ? `${pathname}?${qs}` : pathname;
    const prev = prevRef.current;

    if (consumeSkipNavTrailPush()) {
      prevRef.current = cur;
      return;
    }

    if (prev && prev !== cur) {
      pushNavTrail(prev);
      captureAppReturnHref(prev);
    }

    prevRef.current = cur;
  }, [pathname]);

  return null;
}
