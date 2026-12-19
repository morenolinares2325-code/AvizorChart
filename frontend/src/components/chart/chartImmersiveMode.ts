"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ChartChromeEdge = "top" | "left" | "right" | "bottom";

export type ChartChromeReveal = Record<ChartChromeEdge, boolean>;

const HIDE_MS = 500;
export const CHART_EDGE_HIT_PX = 44;

const BODY_CLASS = "avizor-chart-immersive";

function emptyReveal(): ChartChromeReveal {
  return { top: false, left: false, right: false, bottom: false };
}

export function useChartImmersiveMode(immersive: boolean) {
  const [reveal, setReveal] = useState<ChartChromeReveal>(emptyReveal);
  const timers = useRef<Partial<Record<ChartChromeEdge, ReturnType<typeof setTimeout>>>>({});

  useEffect(() => {
    if (!immersive) {
      setReveal(emptyReveal());
      return;
    }
    document.body.classList.add(BODY_CLASS);
    return () => document.body.classList.remove(BODY_CLASS);
  }, [immersive]);

  const show = useCallback((edge: ChartChromeEdge) => {
    const t = timers.current[edge];
    if (t) clearTimeout(t);
    delete timers.current[edge];
    setReveal((current) => (current[edge] ? current : { ...current, [edge]: true }));
  }, []);

  const hide = useCallback((edge: ChartChromeEdge) => {
    const t = timers.current[edge];
    if (t) clearTimeout(t);
    timers.current[edge] = setTimeout(() => {
      setReveal((current) => ({ ...current, [edge]: false }));
      delete timers.current[edge];
    }, HIDE_MS);
  }, []);

  const pin = show;
  const unpin = hide;

  return { reveal, show, hide, pin, unpin };
}

export function immersiveChromeShell(
  immersive: boolean,
  revealed: boolean,
  edge: ChartChromeEdge,
): string {
  if (!immersive) return "";
  const base = "transition-[transform,opacity] duration-200 ease-out";
  if (revealed) {
    return `${base} pointer-events-auto opacity-100`;
  }
  const hidden: Record<ChartChromeEdge, string> = {
    top: `${base} pointer-events-none -translate-y-full opacity-0`,
    left: `${base} pointer-events-none -translate-x-full opacity-0`,
    right: `${base} pointer-events-none translate-x-full opacity-0`,
    bottom: `${base} pointer-events-none translate-y-full opacity-0`,
  };
  return hidden[edge];
}
