import { DEFAULT_USER_TIMEZONE } from "@/lib/userPrivateProfile";

/** @deprecated use readUserTimezone() / useDisplayTimeZone() */
export const AVIZOR_DISPLAY_TIME_ZONE = DEFAULT_USER_TIMEZONE;

export function formatDisplayClock(date: Date, timeZone: string, withSeconds = true): string {
  return date.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" } : {}),
    hour12: false,
    timeZone,
  });
}

export function timeZoneShortLabel(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("es-ES", {
    timeZone,
    timeZoneName: "short",
  }).formatToParts(date);
  return parts.find((part) => part.type === "timeZoneName")?.value ?? "";
}

/** Hora local decimal (0–24) en una zona IANA. */
export function localHourDecimal(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone,
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const second = Number(parts.find((p) => p.type === "second")?.value ?? 0);
  return hour + minute / 60 + second / 3600;
}

export function isWeekendInZone(date: Date, timeZone: string): boolean {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
  return weekday === "Sat" || weekday === "Sun";
}

export function isSessionOpen(
  date: Date,
  timeZone: string,
  openHour: number,
  closeHour: number,
): boolean {
  if (isWeekendInZone(date, timeZone)) {
    return false;
  }
  const localH = localHourDecimal(date, timeZone);
  return localH >= openHour && localH < closeHour;
}
