"use client";

import { useEffect, useRef } from "react";
import { buildCustomCondition, findCondition } from "@/components/chart/chartAlertConditions";
import { emitAlertFire, loadChartAlerts, saveChartAlerts } from "@/components/chart/chartAlertStore";
import type { AlertConditionOption, AlertFire, ChartAlert } from "@/components/chart/chartAlertTypes";
import type { IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";
import { lciEntry } from "@/components/chart/lciMaster";
import { inputsFor } from "@/components/chart/lw/lciPaneAdapter";
import { timestampForDate } from "@/components/chart/lw/time";
import { apiUrl, fetchCandles, type CandlePayload, type ChartInterval } from "@/lib/marketApi";
import type { Bar } from "oakscriptjs";

interface EngineOpts {
  ticker: string;
  interval: ChartInterval;
  period?: string;
  indicators: string[];
  settings: IndicatorSettingsMap;
}

export function useChartAlertEngine({ ticker, interval, period, indicators, settings }: EngineOpts) {
  const seenBar = useRef<number | null>(null);
  const busy = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    seenBar.current = null;
  }, [ticker, interval]);

  useEffect(() => {
    let cancelled = false;

    async function tick(force: boolean) {
      if (cancelled || busy.current) {
        return;
      }
      const active = new Set(indicators);
      const alerts = loadChartAlerts().filter(
        (item) =>
          item.enabled &&
          item.ticker === ticker.toUpperCase() &&
          item.interval === interval &&
          active.has(item.indicatorId),
      );
      if (alerts.length === 0) {
        return;
      }
      busy.current = true;
      try {
        const payload = await fetchCandles(ticker, interval, undefined, period);
        if (cancelled) {
          return;
        }
        const bars = barsFromCandles(payload);
        if (bars.length < 3) {
          return;
        }
        const closed = bars[bars.length - 2];
        const closedTime = Number(closed.time);
        if (!force && seenBar.current === closedTime) {
          return;
        }
        const firstPass = seenBar.current == null;
        seenBar.current = closedTime;
        if (firstPass && !force) {
          return;
        }
        await evaluateAlerts(alerts, bars, closedTime, settingsRef.current, payload);
      } catch (err) {
        console.error("Motor de alertas:", err);
      } finally {
        busy.current = false;
      }
    }

    void tick(false);
    const id = window.setInterval(() => void tick(false), 20_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [indicators, interval, period, ticker]);
}

export async function testChartAlert(alert: ChartAlert, payload: CandlePayload | null, settings: IndicatorSettingsMap) {
  if (!payload) {
    return false;
  }
  const bars = barsFromCandles(payload);
  if (bars.length < 3) {
    return false;
  }
  const closedTime = Number(bars[bars.length - 2].time);
  return evaluateAlerts([{ ...alert, lastFiredBar: null }], bars, closedTime, settings, payload, true);
}

function barsFromCandles(data: CandlePayload): Bar[] {
  const bars: Bar[] = [];
  let last = 0;
  for (let index = 0; index < data.dates.length; index += 1) {
    const row = data.values[index];
    if (!row) {
      continue;
    }
    const [open, close, low, high] = row;
    if (![open, close, low, high].every((value) => Number.isFinite(value))) {
      continue;
    }
    let time = Math.floor(timestampForDate(data.dates[index] ?? "") / 1000);
    if (!Number.isFinite(time) || time <= 0) {
      time = last > 0 ? last + 1 : 1;
    }
    if (time <= last) {
      time = last + 1;
    }
    last = time;
    bars.push({
      time,
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      volume: data.volumes[index] ?? 0,
    });
  }
  return bars;
}

async function evaluateAlerts(
  alerts: ChartAlert[],
  bars: Bar[],
  closedTime: number,
  settings: IndicatorSettingsMap,
  payload: CandlePayload,
  testing = false,
): Promise<boolean> {
  const cached = new Map<string, CalcSnap>();
  let any = false;
  const stored = loadChartAlerts();
  const next = stored.map((item) => ({ ...item }));

  for (const alert of alerts) {
    const condition = alert.custom
      ? buildCustomCondition(alert.side, alert.custom)
      : findCondition(alert.indicatorId, alert.conditionId);
    if (!condition) {
      continue;
    }
    let snap = cached.get(alert.indicatorId);
    if (!snap) {
      snap = calculateSnap(alert.indicatorId, bars, settings);
      cached.set(alert.indicatorId, snap);
    }
    const hit = testing ? true : conditionHit(condition, snap, bars, closedTime);
    if (!hit) {
      continue;
    }
    if (!testing && alert.lastFiredBar === closedTime) {
      continue;
    }
    any = true;
    const fire: AlertFire = {
      id: `${alert.id}:${closedTime}:${Date.now()}`,
      alertId: alert.id,
      ticker: payload.ticker,
      interval: payload.interval,
      side: alert.side,
      title: `${alert.side === "buy" ? "BUY" : "SELL"} · ${alert.indicatorLabel}`,
      message: `${payload.ticker} ${payload.interval} · ${alert.conditionLabel} · ${payload.last.toFixed(payload.last >= 1 ? 2 : 4)}`,
      at: Date.now(),
      channels: alert.channels,
    };
    const target = next.find((item) => item.id === alert.id);
    if (target) {
      target.lastFiredBar = closedTime;
      target.lastError = undefined;
    }
    if (alert.channels.includes("screen") || testing) {
      emitAlertFire(fire);
      playAlertTone(alert.side);
    }
    const remote = alert.channels.filter((channel) => channel === "telegram" || channel === "email");
    if (remote.length > 0) {
      void dispatchRemote(alert, fire).then((error) => {
        if (!error) {
          return;
        }
        const current = loadChartAlerts().map((item) =>
          item.id === alert.id ? { ...item, lastError: error } : item,
        );
        saveChartAlerts(current);
      });
    }
  }
  if (any) {
    saveChartAlerts(next);
  }
  return any;
}

interface CalcSnap {
  plots: Record<string, Array<{ value?: number; time?: number }>>;
  alerts: Array<{ id: string; triggered: boolean; times: number[] }>;
}

function calculateSnap(indicatorId: string, bars: Bar[], settings: IndicatorSettingsMap): CalcSnap {
  const entry = lciEntry(indicatorId);
  const empty: CalcSnap = { plots: {}, alerts: [] };
  if (!entry) {
    return empty;
  }
  try {
    const result = entry.calculate(bars, inputsFor(entry, indicatorId, settings)) as {
      plots?: CalcSnap["plots"];
      alerts?: CalcSnap["alerts"];
    };
    return {
      plots: result.plots ?? {},
      alerts: result.alerts ?? [],
    };
  } catch {
    return empty;
  }
}

function conditionHit(condition: AlertConditionOption, snap: CalcSnap, bars: Bar[], closedTime: number): boolean {
  const closedIndex = bars.findIndex((bar) => Number(bar.time) === closedTime);
  const index = closedIndex >= 1 ? closedIndex : bars.length - 2;
  const prev = index - 1;
  if (index < 1 || prev < 0) {
    return false;
  }
  if (condition.kind === "native" && condition.nativeId) {
    const native = snap.alerts.find((item) => item.id === condition.nativeId);
    if (!native) {
      return false;
    }
    return native.times.some((time) => Number(time) === closedTime);
  }
  const a = at(snap.plots[condition.plot ?? ""], index);
  const a0 = at(snap.plots[condition.plot ?? ""], prev);
  const price = bars[index]?.close ?? null;
  const price0 = bars[prev]?.close ?? null;
  if (condition.kind === "zero") {
    return condition.side === "buy" ? crossedOver(a0, 0, a, 0) : crossedUnder(a0, 0, a, 0);
  }
  if (condition.kind === "hist") {
    if (a == null || a0 == null) {
      return false;
    }
    return condition.side === "buy" ? a > a0 && a > 0 : a < a0 && a < 0;
  }
  if ((condition.kind === "compare" || condition.kind === "threshold") && condition.level != null) {
    const compare = condition.compare;
    if (compare === "below") {
      return a != null && a < condition.level;
    }
    if (compare === "above") {
      return a != null && a > condition.level;
    }
    if (compare === "cross_above" || (condition.kind === "threshold" && condition.side === "buy" && !compare)) {
      return crossedOver(a0, condition.level, a, condition.level);
    }
    if (compare === "cross_below" || (condition.kind === "threshold" && condition.side === "sell" && !compare)) {
      return crossedUnder(a0, condition.level, a, condition.level);
    }
  }
  if (condition.kind === "cross" && condition.plot2) {
    const b = at(snap.plots[condition.plot2], index);
    const b0 = at(snap.plots[condition.plot2], prev);
    return condition.side === "buy" ? crossedOver(a0, b0, a, b) : crossedUnder(a0, b0, a, b);
  }
  if (condition.kind === "price") {
    return condition.side === "buy" ? crossedOver(price0, a0, price, a) : crossedUnder(price0, a0, price, a);
  }
  return false;
}

function at(rows: Array<{ value?: number }> | undefined, index: number): number | null {
  const value = rows?.[index]?.value;
  return value != null && Number.isFinite(value) ? value : null;
}

function crossedOver(prevA: number | null, prevB: number | null, a: number | null, b: number | null): boolean {
  return prevA != null && prevB != null && a != null && b != null && prevA <= prevB && a > b;
}

function crossedUnder(prevA: number | null, prevB: number | null, a: number | null, b: number | null): boolean {
  return prevA != null && prevB != null && a != null && b != null && prevA >= prevB && a < b;
}

async function dispatchRemote(alert: ChartAlert, fire: AlertFire): Promise<string | undefined> {
  try {
    const response = await fetch(apiUrl("/api/alerts/notify"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: fire.title,
        message: fire.message,
        ticker: fire.ticker,
        side: fire.side,
        telegram: alert.channels.includes("telegram"),
        email: alert.channels.includes("email"),
        telegram_token: alert.telegramToken,
        telegram_chat: alert.telegramChat,
        email_to: alert.emailTo,
      }),
    });
    const body = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!response.ok || body.ok === false) {
      return body.error ?? `HTTP ${response.status}`;
    }
    return undefined;
  } catch (err) {
    return err instanceof Error ? err.message : "Sin conexión con el backend";
  }
}

function playAlertTone(side: ChartAlert["side"]): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = side === "buy" ? 880 : 392;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28);
    osc.stop(ctx.currentTime + 0.3);
    window.setTimeout(() => void ctx.close(), 400);
  } catch {
    /* autoplay */
  }
}
