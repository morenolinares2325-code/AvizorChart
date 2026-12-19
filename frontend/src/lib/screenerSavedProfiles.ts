import type { FilterVariant } from "@/lib/mockScreenerData";
import {
  normalizeScreenerFilters,
  type ScreenerFilters,
} from "@/lib/screenerEngine";

export interface SavedScreenerProfile {
  id: string;
  name: string;
  filters: ScreenerFilters;
  createdAt: number;
  updatedAt: number;
}

const STORAGE_PREFIX = "avizor.screener.profiles.v1";

function storageKey(variant: FilterVariant): string {
  return `${STORAGE_PREFIX}.${variant}`;
}

function readRaw(variant: FilterVariant): SavedScreenerProfile[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(storageKey(variant));
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as SavedScreenerProfile[];
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((p) => p && typeof p.name === "string" && p.filters)
      .map((p) => ({
        ...p,
        filters: normalizeScreenerFilters(p.filters),
      }));
  } catch {
    return [];
  }
}

function writeRaw(variant: FilterVariant, profiles: SavedScreenerProfile[]): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(storageKey(variant), JSON.stringify(profiles));
}

export function listSavedScreenerProfiles(variant: FilterVariant): SavedScreenerProfile[] {
  return readRaw(variant).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveScreenerProfile(
  variant: FilterVariant,
  name: string,
  filters: ScreenerFilters,
): SavedScreenerProfile | null {
  const trimmed = name.trim();
  if (!trimmed) {
    return null;
  }
  const normalized = normalizeScreenerFilters(filters);
  const now = Date.now();
  const profiles = readRaw(variant);
  const existing = profiles.find(
    (p) => p.name.localeCompare(trimmed, "es", { sensitivity: "accent" }) === 0,
  );
  if (existing) {
    existing.filters = normalized;
    existing.updatedAt = now;
    writeRaw(variant, profiles);
    return existing;
  }
  const created: SavedScreenerProfile = {
    id: `sp_${now}_${Math.random().toString(36).slice(2, 8)}`,
    name: trimmed,
    filters: normalized,
    createdAt: now,
    updatedAt: now,
  };
  writeRaw(variant, [created, ...profiles]);
  return created;
}

export function deleteScreenerProfile(variant: FilterVariant, id: string): void {
  writeRaw(
    variant,
    readRaw(variant).filter((p) => p.id !== id),
  );
}

export function getScreenerProfile(
  variant: FilterVariant,
  id: string,
): SavedScreenerProfile | undefined {
  return readRaw(variant).find((p) => p.id === id);
}
