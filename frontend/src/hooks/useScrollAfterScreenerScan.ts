"use client";

import { useCallback, useEffect, useRef } from "react";

/** Tras pulsar Ejecutar Cribado, desplaza la vista a la tabla de resultados al terminar. */
export function useScrollAfterScreenerScan(
  runScan: () => void | Promise<void>,
  scanning: boolean,
  hasScanned: boolean,
) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingScrollRef = useRef(false);

  const triggerScan = useCallback(() => {
    pendingScrollRef.current = true;
    void runScan();
  }, [runScan]);

  useEffect(() => {
    if (!pendingScrollRef.current || scanning || !hasScanned) {
      return;
    }
    pendingScrollRef.current = false;
    const timer = window.setTimeout(() => {
      const root = scrollRef.current;
      const table = root?.querySelector<HTMLElement>("[data-screener-table-anchor]");
      if (table) {
        table.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      root?.scrollTo({ top: root.scrollHeight, behavior: "smooth" });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [scanning, hasScanned]);

  return { scrollRef, triggerScan };
}