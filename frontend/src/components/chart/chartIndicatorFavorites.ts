"use client";

import { useCallback, useState } from "react";

const FAV_KEY = "avizor.chart.indicator-favs.v1";
export const SCRIPT_FAV_PREFIX = "script:";
export const NATIVE_FAV_PREFIX = "native:";

export function scriptFavoriteId(scriptId: string): string {
  return `${SCRIPT_FAV_PREFIX}${scriptId}`;
}

export function nativeFavoriteId(instanceId: string): string {
  return `${NATIVE_FAV_PREFIX}${instanceId}`;
}

export function isScriptFavorite(id: string): boolean {
  return id.startsWith(SCRIPT_FAV_PREFIX);
}

export function isNativeFavorite(id: string): boolean {
  return id.startsWith(NATIVE_FAV_PREFIX);
}

export function scriptIdFromFavorite(id: string): string {
  return isScriptFavorite(id) ? id.slice(SCRIPT_FAV_PREFIX.length) : id;
}

export function nativeInstanceIdFromFavorite(id: string): string {
  return isNativeFavorite(id) ? id.slice(NATIVE_FAV_PREFIX.length) : id;
}

export function loadIndicatorFavorites(): string[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(FAV_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
  } catch {
    return [];
  }
}

export function saveIndicatorFavorites(ids: string[]): void {
  try {
    window.localStorage.setItem(FAV_KEY, JSON.stringify(ids));
  } catch {
    /* quota */
  }
}

export function toggleFavoriteId(current: string[], id: string): string[] {
  return current.includes(id) ? current.filter((item) => item !== id) : [id, ...current];
}

export function useIndicatorFavorites() {
  const [favorites, setFavorites] = useState<string[]>(() => loadIndicatorFavorites());
  const onToggleFavorite = useCallback((id: string) => {
    setFavorites((current) => {
      const next = toggleFavoriteId(current, id);
      saveIndicatorFavorites(next);
      return next;
    });
  }, []);
  return { favorites, onToggleFavorite };
}
