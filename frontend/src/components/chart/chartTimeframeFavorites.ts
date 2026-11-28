"use client";

import { useCallback, useState } from "react";

const KEY = "avizor.chart.timeframe-favs.v1";
export const TF_FAV_PREFIX = "tf:";

export function timeframeFavoriteId(interval: string): string {
  return `${TF_FAV_PREFIX}${interval.trim().toLowerCase()}`;
}

export function isTimeframeFavorite(id: string): boolean {
  return id.startsWith(TF_FAV_PREFIX);
}

export function intervalFromTimeframeFavorite(id: string): string {
  return isTimeframeFavorite(id) ? id.slice(TF_FAV_PREFIX.length) : id;
}

export function loadTimeframeFavorites(): string[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      return [timeframeFavoriteId("3h")];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
  } catch {
    return [timeframeFavoriteId("3h")];
  }
}

export function saveTimeframeFavorites(ids: string[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* quota */
  }
}

export function toggleTimeframeFavoriteId(current: string[], id: string): string[] {
  return current.includes(id) ? current.filter((item) => item !== id) : [id, ...current];
}

export function useTimeframeFavorites() {
  const [favorites, setFavorites] = useState<string[]>(() => loadTimeframeFavorites());
  const onToggleFavorite = useCallback((id: string) => {
    setFavorites((current) => {
      const next = toggleTimeframeFavoriteId(current, id);
      saveTimeframeFavorites(next);
      return next;
    });
  }, []);
  return { favorites, onToggleFavorite };
}
