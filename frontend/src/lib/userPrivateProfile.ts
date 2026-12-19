export const PRIVATE_PROFILE_STORAGE_KEY = "avizor.private.v1";

/** Zona horaria por defecto de la plataforma (Madrid). */
export const DEFAULT_USER_TIMEZONE = "Europe/Madrid";

export const PRIVATE_PROFILE_CHANGED_EVENT = "avizor.private.changed";

function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function readUserTimezone(): string {
  if (typeof window === "undefined") {
    return DEFAULT_USER_TIMEZONE;
  }
  try {
    const raw = window.localStorage.getItem(PRIVATE_PROFILE_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_USER_TIMEZONE;
    }
    const parsed = JSON.parse(raw) as { timezone?: string };
    const candidate = String(parsed.timezone ?? "").trim();
    if (candidate && isValidTimeZone(candidate)) {
      return candidate;
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_USER_TIMEZONE;
}

export function notifyPrivateProfileChanged(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent(PRIVATE_PROFILE_CHANGED_EVENT));
}

/** Etiqueta corta para UI (p. ej. Madrid, New York). */
export function timeZoneDisplayLabel(timeZone: string): string {
  if (timeZone === "Europe/Madrid") {
    return "Madrid";
  }
  const tail = timeZone.split("/").pop();
  if (tail) {
    return tail.replace(/_/g, " ");
  }
  return timeZone;
}
