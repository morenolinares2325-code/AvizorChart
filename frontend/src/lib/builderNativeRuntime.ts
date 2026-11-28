/**
 * Runtime del motor nativo de indicadores del Builder.
 * Renderiza NativePlots directamente en el chart de lightweight-charts
 * sin necesidad de compilación Pine ni TypeScript.
 */

import {
  createSeriesMarkers,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts";
import { getAvizorChart } from "@/lib/avizorChartBridge";
import { buildChartTimeBySourceIndex } from "@/components/chart/lw/barTimeline";
import type { CandlePayload } from "@/lib/marketApi";
import { loadChartProfiles } from "@/components/chart/chartProfiles";
import { BUILDER_AUTO_NATIVE_IDS } from "@/lib/builderMenuStaples";
import { NATIVE_BY_ID, type NativeIndicatorDef, type NativePlot } from "@/lib/builderNativeIndicators";

// ─── almacén de series por instancia ─────────────────────────────────────────

const nativeSeries = new WeakMap<IChartApi, Map<string, ISeriesApi<SeriesType>[]>>();
type ProfileCleanup = () => void;
const profileCleanups = new Map<string, ProfileCleanup>();

function getStore(chart: IChartApi): Map<string, ISeriesApi<SeriesType>[]> {
  let store = nativeSeries.get(chart);
  if (!store) {
    store = new Map();
    nativeSeries.set(chart, store);
  }
  return store;
}

export function clearNativeIndicator(chart: IChartApi, instanceId: string): void {
  // cleanup canvas profile si existe
  profileCleanups.get(instanceId)?.();
  profileCleanups.delete(instanceId);

  const store = nativeSeries.get(chart);
  if (!store) return;
  for (const series of store.get(instanceId) ?? []) {
    try { chart.removeSeries(series); } catch { /* ya eliminada */ }
  }
  store.delete(instanceId);
}

// ─── renderizado ──────────────────────────────────────────────────────────────

function renderNativePlots(
  chart: IChartApi,
  instanceId: string,
  plots: NativePlot[],
  times: number[],
): void {
  const created: ISeriesApi<SeriesType>[] = [];

  for (const plot of plots) {
    if (plot.kind === "profile") {
      if (plot.profileRaw) renderProfilePlot(chart, instanceId, plot.profileRaw, times);
      continue;
    }
    const pane = plot.pane === "pane" ? 1 : 0;
    const pts: { time: UTCTimestamp; value: number; color?: string }[] = [];
    for (let i = 0; i < Math.min(times.length, plot.values.length); i++) {
      const v = plot.values[i];
      const t = times[i];
      if (v == null || !Number.isFinite(v) || !Number.isFinite(t)) continue;
      pts.push({
        time: t as UTCTimestamp,
        value: v,
        color: plot.barColors?.[i],
      });
    }
    if (pts.length === 0) continue;

    // ── señales BUY / SELL (marcadores de texto) ────────────────────
    if (plot.kind === "signal_buy" || plot.kind === "signal_sell") {
      const isBuy = plot.kind === "signal_buy";
      const sigPts: { time: UTCTimestamp; value: number }[] = [];
      for (let i = 0; i < Math.min(times.length, plot.values.length); i++) {
        const v = plot.values[i];
        const t = times[i];
        if (v == null || !Number.isFinite(v) || !Number.isFinite(t)) continue;
        sigPts.push({ time: t as UTCTimestamp, value: v });
      }
      if (sigPts.length === 0) continue;

      // Serie transparente como ancla para los marcadores
      const sigSeries = chart.addSeries(
        LineSeries,
        {
          color: "rgba(0,0,0,0)",
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        },
        0,
      );
      sigSeries.setData(sigPts);

      const shape = (plot.markerShape as "arrowUp" | "arrowDown" | "circle" | "square" | undefined)
        ?? (isBuy ? "arrowUp" : "arrowDown");
      const mSize = plot.markerSize ?? 1;
      createSeriesMarkers(
        sigSeries,
        sigPts.map((pt) => ({
          time: pt.time,
          position: isBuy ? ("belowBar" as const) : ("aboveBar" as const),
          color: plot.color,
          shape,
          text: isBuy ? "BUY" : "SELL",
          size: mSize,
        })),
      );
      created.push(sigSeries);
      continue;
    }

    if (plot.kind === "hist") {
      const series = chart.addSeries(
        HistogramSeries,
        { color: plot.color, priceLineVisible: false, lastValueVisible: false },
        pane,
      );
      series.setData(pts);
      created.push(series);
    } else {
      const series = chart.addSeries(
        LineSeries,
        {
          color: plot.color,
          lineWidth: Math.max(1, Math.min(4, Math.round(plot.width ?? 2))) as 1 | 2 | 3 | 4,
          priceLineVisible: false,
          lastValueVisible: plot.pane === "overlay",
        },
        pane,
      );
      series.setData(pts.map((p) => ({ time: p.time, value: p.value })));
      created.push(series);
    }
  }

  getStore(chart).set(instanceId, created);
}

// ─── Volume Profile canvas overlay ──────────────────────────────────────────

function renderProfilePlot(
  chart: IChartApi,
  instanceId: string,
  raw: NonNullable<NativePlot["profileRaw"]>,
  allTimes: number[],
): void {
  const { high, low, volume, bins, maxWidthPct, opacity } = raw;

  // ── Canvas injection ──────────────────────────────────────────────────────
  const pane0    = chart.panes()[0];
  const paneEl   = pane0?.getHTMLElement() ?? null;
  const container: HTMLElement = paneEl ?? chart.chartElement() as HTMLElement;
  if (!container) return;

  if (container.style.position === "" || container.style.position === "static") {
    container.style.position = "relative";
  }

  const canvas = document.createElement("canvas");
  canvas.setAttribute("data-vp-id", instanceId);
  canvas.style.cssText =
    "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:10;";
  container.appendChild(canvas);

  const alphaVal = opacity / 100;
  const alphaOut = (opacity * 0.4) / 100;

  // ── Draw ─────────────────────────────────────────────────────────────────
  function draw() {
    const H = pane0 ? pane0.getHeight() : (container.getBoundingClientRect().height);
    const W = container.getBoundingClientRect().width;
    if (!W || !H) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width  = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width  = W + "px";
    canvas.style.height = H + "px";

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    // Precio visible
    const priceRange = chart.priceScale("right").getVisibleRange();
    if (!priceRange) return;
    const pMin = Math.min(priceRange.from, priceRange.to);
    const pMax = Math.max(priceRange.from, priceRange.to);
    if (pMax === pMin) return;

    // Tiempo visible → filtrar velas visibles
    const tRange = chart.timeScale().getVisibleRange();
    let fHigh = high, fLow = low, fVol = volume;
    if (tRange && allTimes.length > 0) {
      const tFrom = tRange.from as number;
      const tTo   = tRange.to   as number;
      fHigh = []; fLow = []; fVol = [];
      for (let i = 0; i < allTimes.length; i++) {
        if (allTimes[i] >= tFrom && allTimes[i] <= tTo) {
          fHigh.push(high[i]);
          fLow.push(low[i]);
          fVol.push(volume[i]);
        }
      }
    }
    if (fHigh.length === 0) return;

    // Rango de precios de las velas visibles
    let vMin = Infinity, vMax = -Infinity;
    for (let i = 0; i < fHigh.length; i++) {
      if (Number.isFinite(fLow[i]))  vMin = Math.min(vMin, fLow[i]);
      if (Number.isFinite(fHigh[i])) vMax = Math.max(vMax, fHigh[i]);
    }
    if (vMax <= vMin) return;

    const binSz  = (vMax - vMin) / bins;
    const binVol = new Array<number>(bins).fill(0);

    for (let i = 0; i < fHigh.length; i++) {
      if (!Number.isFinite(fHigh[i]) || !Number.isFinite(fLow[i])) continue;
      const v     = fVol[i] || 1;
      const lo    = fLow[i], hi = fHigh[i];
      const rng   = hi - lo || binSz;
      for (let b = 0; b < bins; b++) {
        const bLo  = vMin + b * binSz;
        const bHi  = bLo + binSz;
        const over = Math.min(hi, bHi) - Math.max(lo, bLo);
        if (over > 0) binVol[b] += v * (over / rng);
      }
    }

    let maxVol = 0;
    for (const v of binVol) if (v > maxVol) maxVol = v;
    if (maxVol === 0) return;

    // POC
    let pocBin = 0;
    for (let b = 1; b < bins; b++) if (binVol[b] > binVol[pocBin]) pocBin = b;

    // Value Area 70 %
    const totVol = binVol.reduce((a, v) => a + v, 0);
    let vaVol = binVol[pocBin], vaLow = pocBin, vaHigh = pocBin;
    while (vaVol < totVol * 0.70 && (vaLow > 0 || vaHigh < bins - 1)) {
      const up = vaHigh < bins - 1 ? binVol[vaHigh + 1] : 0;
      const dn = vaLow  > 0        ? binVol[vaLow  - 1] : 0;
      if (up >= dn) { vaHigh++; vaVol += binVol[vaHigh]; }
      else          { vaLow--;  vaVol += binVol[vaLow];  }
      if (vaLow === 0 && vaHigh === bins - 1) break;
    }

    function p2y(price: number) {
      return H * (1 - (price - pMin) / (pMax - pMin));
    }

    const maxW = W * (maxWidthPct / 100);

    // Barras
    for (let b = 0; b < bins; b++) {
      const bLo  = vMin + b * binSz;
      const bHi  = bLo + binSz;
      if (bHi < pMin || bLo > pMax) continue;

      const yTop = p2y(bHi);
      const yBot = p2y(bLo);
      const barH = Math.max(1, yBot - yTop);
      const barW = (binVol[b] / maxVol) * maxW;

      if (b === pocBin) {
        ctx.fillStyle = `rgba(255,214,0,${alphaVal})`;
        ctx.fillRect(0, yTop, barW, barH);
        // línea horizontal amarilla extendida
        ctx.save();
        ctx.strokeStyle = "rgba(255,214,0,0.9)";
        ctx.lineWidth   = 1.5;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(0, yTop + barH / 2);
        ctx.lineTo(maxW * 1.12, yTop + barH / 2);
        ctx.stroke();
        ctx.restore();
      } else if (b >= vaLow && b <= vaHigh) {
        ctx.fillStyle = `rgba(100,149,200,${alphaVal})`;
        ctx.fillRect(0, yTop, barW, barH);
      } else {
        ctx.fillStyle = `rgba(80,100,120,${alphaOut})`;
        ctx.fillRect(0, yTop, barW, barH);
      }
    }

    // VAH / VAL  — líneas punteadas
    const vahPx = vMin + (vaHigh + 1) * binSz;
    const valPx = vMin + vaLow * binSz;
    ctx.save();
    ctx.strokeStyle = "rgba(100,149,200,0.6)";
    ctx.lineWidth   = 1;
    ctx.setLineDash([5, 4]);
    for (const px of [vahPx, valPx]) {
      if (px < pMin || px > pMax) continue;
      const y = p2y(px);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(maxW * 1.5, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Primer dibujo: reintentar hasta que el price scale esté listo
  let tries = 0;
  function tryDraw() {
    if (chart.priceScale("right").getVisibleRange() !== null) {
      draw();
    } else if (tries++ < 25) {
      setTimeout(tryDraw, 80);
    }
  }
  setTimeout(tryDraw, 60);

  // Suscripciones para redibujar
  const onLogical = () => requestAnimationFrame(draw);
  const onCross   = () => requestAnimationFrame(draw);
  chart.timeScale().subscribeVisibleLogicalRangeChange(onLogical);
  chart.subscribeCrosshairMove(onCross);

  const ro = new ResizeObserver(() => requestAnimationFrame(draw));
  ro.observe(container);

  profileCleanups.set(instanceId, () => {
    chart.timeScale().unsubscribeVisibleLogicalRangeChange(onLogical);
    chart.unsubscribeCrosshairMove(onCross);
    ro.disconnect();
    canvas.remove();
  });
}


// ─── cola localStorage ─────────────────────────────────────────────────────────

const NATIVE_QUEUE_KEY = "avizor.native.pending.v1";
export const NATIVE_INDICATORS_EVENT = "avizor-native-indicators";

/** Evita doble pintado nativo Builder + motor Avizor (`trend_meter`, `vol_profile`, …). */
export const NATIVE_CATALOG_DEDUPE: Record<string, string> = {
  lucky_trend_meter: "trend_meter",
  volume_profile: "vol_profile",
};

export function stripNativeCatalogDuplicates(
  indicatorIds: string[],
  natives: NativeInstance[] = loadNativeQueue(),
): string[] {
  let next = indicatorIds;
  for (const [nativeId, catalogId] of Object.entries(NATIVE_CATALOG_DEDUPE)) {
    const rows = natives.filter((n) => n.indicatorId === nativeId);
    if (rows.length === 0) {
      continue;
    }
    if (next.includes(catalogId)) {
      next = next.filter((id) => id !== catalogId);
    }
  }
  return next;
}

// ─── API pública ──────────────────────────────────────────────────────────────

export type NativePlotStyle = { color?: string; width?: number };

export interface NativeInstance {
  instanceId: string;
  indicatorId: string;
  params: Record<string, number>;
  plotStyles?: Record<string, NativePlotStyle>;
  /** Si es false, permanece en la lista pero no se dibuja en el gráfico. */
  active?: boolean;
}

function normalizeNativeInstance(raw: NativeInstance): NativeInstance {
  return {
    ...raw,
    active: raw.active !== false,
    plotStyles: raw.plotStyles && typeof raw.plotStyles === "object" ? raw.plotStyles : undefined,
  };
}

/** Sin perfiles guardados: quita nativos demo auto-inyectados. */
export function clearDefaultStaplesIfNoChartProfiles(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (loadChartProfiles().length > 0) {
    return false;
  }
  const autoIds = new Set<string>(BUILDER_AUTO_NATIVE_IDS);
  const queue = loadNativeQueue();
  const filtered = queue.filter(
    (row) => !row.instanceId.startsWith("staple-") && !autoIds.has(row.indicatorId),
  );
  if (filtered.length === queue.length) {
    return false;
  }
  saveNativeQueue(filtered);
  return true;
}

export function loadNativeQueue(): NativeInstance[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(NATIVE_QUEUE_KEY);
    if (!raw) {
      return [];
    }
    const list = JSON.parse(raw) as NativeInstance[];
    return list.map(normalizeNativeInstance);
  } catch {
    return [];
  }
}

function saveNativeQueue(list: NativeInstance[]): void {
  window.localStorage.setItem(NATIVE_QUEUE_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(NATIVE_INDICATORS_EVENT));
}

export function setNativeInstanceActive(instanceId: string, active: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  const list = loadNativeQueue();
  const idx = list.findIndex((i) => i.instanceId === instanceId);
  if (idx < 0) {
    return;
  }
  list[idx] = { ...list[idx], active };
  saveNativeQueue(list);
  if (!active) {
    removeNativeIndicator(instanceId);
    return;
  }
  applyNativeIndicator(list[idx]);
}

export function applyNativeIndicator(
  instance: NativeInstance,
  chartOverride?: IChartApi | null,
  dataOverride?: CandlePayload | null,
): { ok: true } | { ok: false; message: string } {
  const bridge = getAvizorChart();
  const chart = chartOverride ?? bridge?.chart ?? null;
  const data  = dataOverride  ?? bridge?.data  ?? null;

  if (!chart) return { ok: false, message: "El gráfico aún no está listo." };
  if (!data)  return { ok: false, message: "Sin datos OHLCV." };

  const def: NativeIndicatorDef | undefined = NATIVE_BY_ID[instance.indicatorId];
  if (!def) return { ok: false, message: `Indicador nativo desconocido: ${instance.indicatorId}` };

  clearNativeIndicator(chart, instance.instanceId);

  const ohlc = {
    open:   data.values.map((r) => r[0]),
    close:  data.values.map((r) => r[1]),
    low:    data.values.map((r) => r[2]),
    high:   data.values.map((r) => r[3]),
    volume: data.volumes,
  };

  const times = buildChartTimeBySourceIndex(data, "candles");

  let plots: NativePlot[];
  try {
    plots = def.compute(ohlc, instance.params);
  } catch (error) {
    return { ok: false, message: `Error al calcular ${def.label}: ${String(error)}` };
  }

  if (instance.plotStyles) {
    plots = plots.map((plot) => {
      const style = instance.plotStyles?.[plot.key];
      if (!style) {
        return plot;
      }
      return {
        ...plot,
        color: style.color ?? plot.color,
        width: style.width ?? plot.width,
      };
    });
  }

  renderNativePlots(chart, instance.instanceId, plots, times);
  return { ok: true };
}

export function removeNativeIndicator(
  instanceId: string,
  chartOverride?: IChartApi | null,
): void {
  const bridge = getAvizorChart();
  const chart = chartOverride ?? bridge?.chart ?? null;
  if (chart) clearNativeIndicator(chart, instanceId);
}

function instancesForChartSession(instances: NativeInstance[]): NativeInstance[] {
  if (!isArenaNativeSessionActive()) {
    return instances;
  }
  return instances.filter((i) => !i.instanceId.startsWith("staple-"));
}

export function syncAllNativeIndicators(
  instances: NativeInstance[],
  chartOverride?: IChartApi | null,
  dataOverride?: CandlePayload | null,
): string[] {
  const bridge = getAvizorChart();
  const chart = chartOverride ?? bridge?.chart ?? null;
  if (!chart) return [];

  const scoped = instancesForChartSession(instances);
  const live = scoped.filter((i) => i.active !== false);
  const activeIds = new Set(live.map((i) => i.instanceId));
  const store = getStore(chart);
  for (const id of Array.from(store.keys())) {
    if (!activeIds.has(id)) clearNativeIndicator(chart, id);
  }

  const errors: string[] = [];
  for (const inst of live) {
    const result = applyNativeIndicator(inst, chart, dataOverride ?? bridge?.data ?? null);
    if (!result.ok) errors.push(`${inst.indicatorId}: ${result.message}`);
  }
  return errors;
}

export function queueNativeInstance(instance: NativeInstance): void {
  if (typeof window === "undefined") return;
  try {
    const list = loadNativeQueue();
    const next = normalizeNativeInstance({ ...instance, active: instance.active !== false });
    const idx = list.findIndex((i) => i.instanceId === next.instanceId);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    saveNativeQueue(list);
  } catch { /* ignore */ }
}

export function dequeueNativeInstance(instanceId: string): void {
  if (typeof window === "undefined") return;
  try {
    removeNativeIndicator(instanceId);
    const list = loadNativeQueue().filter((i) => i.instanceId !== instanceId);
    saveNativeQueue(list);
  } catch { /* ignore */ }
}

export function flushNativeQueue(
  chartOverride?: IChartApi | null,
  dataOverride?: CandlePayload | null,
): string[] {
  if (typeof window === "undefined") return [];
  try {
    return syncAllNativeIndicators(loadNativeQueue(), chartOverride, dataOverride);
  } catch {
    return [];
  }
}

/** Cola global de nativos guardada al entrar en arena / replay (se restaura al salir). */
let arenaNativeSnapshot: string | null = null;
let arenaNativeSessionDepth = 0;

export function isArenaNativeSessionActive(): boolean {
  return arenaNativeSessionDepth > 0;
}

/** Arena y laboratorio: gráfico limpio; el usuario añade indicadores manualmente. */
export function beginArenaNativeSession(): void {
  if (typeof window === "undefined") {
    return;
  }
  if (arenaNativeSessionDepth === 0) {
    arenaNativeSnapshot = window.localStorage.getItem(NATIVE_QUEUE_KEY);
    saveNativeQueue([]);
    flushNativeQueue();
  }
  arenaNativeSessionDepth += 1;
}

export function endArenaNativeSession(): void {
  if (typeof window === "undefined") {
    return;
  }
  if (arenaNativeSessionDepth <= 0) {
    return;
  }
  arenaNativeSessionDepth -= 1;
  if (arenaNativeSessionDepth > 0) {
    return;
  }
  if (arenaNativeSnapshot !== null) {
    if (arenaNativeSnapshot) {
      window.localStorage.setItem(NATIVE_QUEUE_KEY, arenaNativeSnapshot);
    } else {
      window.localStorage.removeItem(NATIVE_QUEUE_KEY);
    }
  }
  arenaNativeSnapshot = null;
  window.dispatchEvent(new Event(NATIVE_INDICATORS_EVENT));
  flushNativeQueue();
}
