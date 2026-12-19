"use client";

import {
  ALERTS_CHANGED_EVENT,
  ALERTS_STORAGE_KEY,
  ALERT_FIRE_EVENT,
  type AlertFire,
  type ChartAlert,
} from "@/components/chart/chartAlertTypes";

export function loadChartAlerts(): ChartAlert[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(ALERTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isChartAlert);
  } catch {
    return [];
  }
}

export function saveChartAlerts(alerts: ChartAlert[]): void {
  try {
    window.localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
    window.dispatchEvent(new Event(ALERTS_CHANGED_EVENT));
  } catch {
    /* quota */
  }
}

export function emitAlertFire(fire: AlertFire): void {
  window.dispatchEvent(new CustomEvent(ALERT_FIRE_EVENT, { detail: fire }));
}

function isChartAlert(value: unknown): value is ChartAlert {
  if (!value || typeof value !== "object") {
    return false;
  }
  const item = value as ChartAlert;
  return typeof item.id === "string" && typeof item.indicatorId === "string" && typeof item.conditionId === "string";
}

export function loadNotifyDefaults(): { email: string; telegramToken: string; telegramChat: string } {
  try {
    const raw = window.localStorage.getItem("avizor.private.v1");
    if (!raw) {
      return { email: "", telegramToken: "", telegramChat: "" };
    }
    const parsed = JSON.parse(raw) as { email?: string; telegramBot?: string; telegramChat?: string };
    return {
      email: typeof parsed.email === "string" ? parsed.email : "",
      telegramToken: typeof parsed.telegramBot === "string" ? parsed.telegramBot : "",
      telegramChat: typeof parsed.telegramChat === "string" ? parsed.telegramChat : "",
    };
  } catch {
    return { email: "", telegramToken: "", telegramChat: "" };
  }
}
