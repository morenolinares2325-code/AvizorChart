"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

const STORAGE_KEY = "avizor.league.leaderboardWidth";
export const LEADERBOARD_WIDTH_DEFAULT = 300;
const MIN = 220;
const MAX = 560;

function clamp(n: number) {
  return Math.min(MAX, Math.max(MIN, Math.round(n)));
}

function readStored(): number {
  if (typeof window === "undefined") return LEADERBOARD_WIDTH_DEFAULT;
  try {
    const n = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(n) ? clamp(n) : LEADERBOARD_WIDTH_DEFAULT;
  } catch {
    return LEADERBOARD_WIDTH_DEFAULT;
  }
}

export function useLeaderboardResize(onResizeEnd?: () => void) {
  const [width, setWidth] = useState(LEADERBOARD_WIDTH_DEFAULT);
  const widthRef = useRef(width);
  const dragging = useRef(false);

  useEffect(() => {
    setWidth(readStored());
  }, []);

  useEffect(() => {
    widthRef.current = width;
  }, [width]);

  const startResize = useCallback(
    (clientX: number) => {
      dragging.current = true;
      const startX = clientX;
      const startW = widthRef.current;

      const onMove = (ev: PointerEvent) => {
        if (!dragging.current) return;
        const delta = startX - ev.clientX;
        setWidth(clamp(startW + delta));
      };

      const onUp = () => {
        if (!dragging.current) return;
        dragging.current = false;
        try {
          localStorage.setItem(STORAGE_KEY, String(widthRef.current));
        } catch {
          /* ignore */
        }
        onResizeEnd?.();
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      };

      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [onResizeEnd],
  );

  const onSeparatorPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      startResize(e.clientX);
    },
    [startResize],
  );

  return { width, onSeparatorPointerDown };
}
