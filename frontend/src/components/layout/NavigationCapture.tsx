"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { captureAppReturnHref } from "@/lib/screenerResultsSession";
import { consumeSkipNavTrailPush, pushNavTrail } from "@/lib/navTrail";

/** En cada cambio de ruta, apila la URL anterior en el rastro de navegación. */
export function NavigationCapture() {
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const prevRef = useRef<string | null>(null);

  useEffect(() => {
    const qs = searchParams.toString();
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
  }, [pathname, searchParams]);

  return null;
}