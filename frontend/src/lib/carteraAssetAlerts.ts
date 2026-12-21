import { buildCustomCondition } from "@/components/chart/chartAlertConditions";
import { loadChartAlerts, loadNotifyDefaults, saveChartAlerts } from "@/components/chart/chartAlertStore";
import type { AlertCompare, ChartAlert } from "@/components/chart/chartAlertTypes";
import { formatDeskPrice } from "@/lib/mesaDeskSnapshot";
import { syncToServer, fetchFromServer } from "@/lib/serverSync";

const PREFS_KEY = "avizor.cartera.alerts.v1";

export const CARTERA_ALERTS_CHANGED_EVENT = "avizor.cartera.alerts.changed";

export interface TickerAlertSummary {
  active: boolean;
  types: string[];
}

export interface CarteraAssetAlertPrefs {
  ticker: string;
  priceEnabled: boolean;
  priceLevel: number;
  priceDirection: "above" | "below";
  mesaSignalEnabled: boolean;
  mesaSignalBaseline: "BUY" | "SELL" | "NEUTRAL";
}

export function loadCarteraAssetAlerts(): CarteraAssetAlertPrefs[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isPrefs);
  } catch {
    return [];
  }
}

export function saveCarteraAssetAlerts(items: CarteraAssetAlertPrefs[]): void {
  window.localStorage.setItem(PREFS_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(CARTERA_ALERTS_CHANGED_EVENT));
  syncToServer("asset_alerts", items);
}

/** Trae las alertas de activos guardadas en el servidor (cuenta) y, si hay
 * alguna, sustituye lo que hubiera en este navegador. Se llama una vez al
 * iniciar sesión (ver AuthContext). */
export async function hydrateCarteraAssetAlertsFromServer(): Promise<void> {
  const serverData = await fetchFromServer<CarteraAssetAlertPrefs[]>("asset_alerts");
  if (Array.isArray(serverData)) {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(serverData));
    window.dispatchEvent(new Event(CARTERA_ALERTS_CHANGED_EVENT));
  }
}

export function summarizeAlertsForTicker(ticker: string): TickerAlertSummary {
  const key = ticker.toUpperCase();
  const types: string[] = [];

  const prefs = getCarteraAlertForTicker(key);
  if (prefs?.priceEnabled) {
    const op = prefs.priceDirection === "above" ? "≥" : "≤";
    types.push(`Precio ${op} ${formatDeskPrice(prefs.priceLevel)}`);
  }
  if (prefs?.mesaSignalEnabled) {
    types.push("Cambio señal Mesa");
  }

  const carteraPriceId = `cartera-price-${key}`;
  for (const alert of loadChartAlerts()) {
    if (alert.ticker.toUpperCase() !== key || !alert.enabled) {
      continue;
    }
    if (alert.id === carteraPriceId || alert.id.startsWith(carteraPriceId)) {
      continue;
    }
    types.push(chartAlertTypeLabel(alert));
  }

  return { active: types.length > 0, types };
}

function chartAlertTypeLabel(alert: ChartAlert): string {
  if (alert.custom?.plot === "close") {
    return alert.conditionLabel;
  }
  const side = alert.side === "buy" ? "Compra" : "Venta";
  const short = alert.indicatorLabel.length > 18 ? `${alert.indicatorLabel.slice(0, 16)}…` : alert.indicatorLabel;
  return `${side} · ${short}`;
}

export function getCarteraAlertForTicker(ticker: string): CarteraAssetAlertPrefs | undefined {
  const key = ticker.toUpperCase();
  return loadCarteraAssetAlerts().find((item) => item.ticker.toUpperCase() === key);
}

export function upsertCarteraAlert(partial: CarteraAssetAlertPrefs): void {
  const key = partial.ticker.toUpperCase();
  const list = loadCarteraAssetAlerts().filter((item) => item.ticker.toUpperCase() !== key);
  list.push({ ...partial, ticker: key });
  saveCarteraAssetAlerts(list);
  syncPriceAlertToChart(partial);
}

function syncPriceAlertToChart(prefs: CarteraAssetAlertPrefs): void {
  const prefix = `cartera-price-${prefs.ticker.toUpperCase()}`;
  const rest = loadChartAlerts().filter((item) => !item.id.startsWith(prefix));
  if (!prefs.priceEnabled) {
    saveChartAlerts(rest);
    return;
  }
  const side = prefs.priceDirection === "above" ? "buy" : "sell";
  const compare: AlertCompare = prefs.priceDirection === "above" ? "cross_above" : "cross_below";
  const custom = {
    plot: "close",
    plotLabel: "Precio",
    compare,
    level: prefs.priceLevel,
  };
  const condition = buildCustomCondition(side, custom);
  const defaults = loadNotifyDefaults();
  const alert: ChartAlert = {
    id: prefix,
    ticker: prefs.ticker.toUpperCase(),
    interval: "1D",
    indicatorId: "ema",
    indicatorLabel: "Mesa · Precio",
    conditionId: condition.id,
    conditionLabel: condition.label,
    side,
    custom,
    channels: ["screen"],
    telegramToken: defaults.telegramToken,
    telegramChat: defaults.telegramChat,
    emailTo: defaults.email,
    enabled: true,
    createdAt: Date.now(),
    lastFiredBar: null,
  };
  saveChartAlerts([...rest, alert]);
}

function isPrefs(value: unknown): value is CarteraAssetAlertPrefs {
  if (!value || typeof value !== "object") {
    return false;
  }
  const item = value as CarteraAssetAlertPrefs;
  return (
    typeof item.ticker === "string" &&
    typeof item.priceEnabled === "boolean" &&
    typeof item.priceLevel === "number" &&
    (item.priceDirection === "above" || item.priceDirection === "below") &&
    typeof item.mesaSignalEnabled === "boolean"
  );
}
