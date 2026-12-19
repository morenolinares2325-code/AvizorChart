"use client";

import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { captureChartPane, CHART_CAPTURE_EVENT } from "@/components/chart/chartCapture";
import { ChartDrawOverlay } from "@/components/chart/ChartDrawOverlay";
import { ChartVectorOverlay } from "@/components/chart/vector/ChartVectorOverlay";
import type { ChartVectorLayerToggles } from "@/components/chart/vector/chartVectorTypes";
import { detectAutoPatterns, type AutoPatternId } from "@/components/chart/chartAutoPatterns";
import type { DrawToolId, UserDrawing } from "@/components/chart/chartDrawTools";
import type { BuiltIndicator } from "@/components/chart/chartIndicatorBuilder";
import type { BuilderEChartsPayload } from "@/lib/builderApi";
import { ChartActiveIndicators } from "@/components/chart/ChartActiveIndicators";
import type { IndicatorSettingsMap, IndicatorStyle } from "@/components/chart/chartIndicatorSettings";
import type { DrawingId, IndicatorId } from "@/components/chart/chartTypes";
import type { AutoSROptions } from "@/components/chart/ChartAutoSRMenu";
import type { ChartPriceType } from "@/components/chart/chartPriceTypes";
import type { ChartVisualTheme } from "@/components/chart/chartVisualTheme";
import { visibleLogicalBarWindow, type ChartEngine } from "@/components/chart/lw/engine";
import type { TradeChartMarker, TradeGuideLevels } from "@/components/chart/lw/trade";
import { TradeGuideDragOverlay } from "@/components/chart/TradeGuideDragOverlay";
import { detectAutoDiagonals, detectAutoSR } from "@/lib/chartMath";
import {
  apiUrl,
  clampPeriodForInterval,
  fetchCandles,
  fetchChartPatterns,
  periodForInterval,
  type CandlePayload,
  type ChartInterval,
} from "@/lib/marketApi";
import { loadChartAlerts } from "@/components/chart/chartAlertStore";
import { setChartVisibleRange } from "@/components/chart/chartVisibleRangeBridge";
import { ALERTS_CHANGED_EVENT } from "@/components/chart/chartAlertTypes";
import { type ChartPriceLevel } from "@/components/chart/lw/applyIndicators";


const HISTORY_EXPAND_STEPS = ["5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "max"] as const;
const PERIOD_RANK: Record<string, number> = {
  "1d": 1, "5d": 2, "1mo": 3, "3mo": 4, "6mo": 5, ytd: 5, "1y": 6, "2y": 7, "5y": 8, "10y": 9, max: 10,
};

function nextHistoryPeriod(interval: ChartInterval, current: string): string | null {
  const cur = clampPeriodForInterval(interval, current);
  const curRank = PERIOD_RANK[cur] ?? 0;
  for (const step of HISTORY_EXPAND_STEPS) {
    const candidate = clampPeriodForInterval(interval, step);
    if ((PERIOD_RANK[candidate] ?? 0) > curRank) {
      return candidate;
    }
  }
  return null;
}
import { CHART_GOLD_FRAME } from "@/lib/uiClasses";
import type { OakScriptJob } from "@/services/pineEngineService";
import { buildChartPatternPrimitives, type ChartPatternPrimitives } from "@/lib/patternPrimitives";

const LwChartCanvas = dynamic(
  () => import("@/components/chart/lw/ChartCanvas").then((mod) => mod.LwChartCanvas),
  { ssr: false },
);

interface ChartPaneProps {
  ticker: string;
  interval: ChartInterval;
  indicators: IndicatorId[];
  indicatorSettings?: IndicatorSettingsMap;
  builtIndicators?: BuiltIndicator[];
  oakScripts?: OakScriptJob[];
  builderVisuals?: BuilderEChartsPayload;
  drawings: Set<DrawingId>;
  autoSR: AutoSROptions;
  autoPatterns?: Set<AutoPatternId>;
  theme: ChartVisualTheme;
  drawTool: DrawToolId;
  activeEmoji?: string;
  activePattern?: string;
  magnet: boolean;
  locked: boolean;
  userDrawings: UserDrawing[];
  onUserDrawings: (next: UserDrawing[]) => void;
  focused: boolean;
  onFocus: () => void;
  onQuote?: (payload: CandlePayload | null) => void;
  onEngineLabels?: (labels: string[]) => void;
  period?: string;
  chartType?: ChartPriceType;
  dataOverride?: CandlePayload | null;
  tradeGuide?: TradeGuideLevels | null;
  tradeGuideDraggable?: boolean;
  tradeSlEnabled?: boolean;
  tradeTpEnabled?: boolean;
  onTradeGuideChange?: (next: { sl: number | null; tp: number | null }) => void;
  tradeMarkers?: TradeChartMarker[];
  onToggleIndicator?: (id: IndicatorId) => void;
  onPatchIndicatorSettings?: (id: IndicatorId, patch: Partial<IndicatorStyle>) => void;
  activeScripts?: Array<{ id: string; name: string }>;
  savedScripts?: Array<{ id: string; name: string }>;
  onToggleScript?: (id: string) => void;
  enabledBuilderScripts?: Array<{ id: string; name: string; source: string; plots?: BuiltIndicator[] }>;
  favorites?: string[];
  onToggleFavorite?: (id: string) => void;
  /** Borde oro metal tenue (academia / arena). */
  goldMetalFrame?: boolean;
  /** Arena MK: sin fondo opaco para ver el escenario. */
  mkStageFrame?: boolean;
}

export function ChartPane({
  ticker,
  interval,
  indicators,
  indicatorSettings = {},
  builtIndicators = [],
  oakScripts = [],
  builderVisuals: _builderVisuals,
  drawings,
  autoSR,
  autoPatterns = new Set(),
  theme,
  drawTool,
  activeEmoji,
  activePattern,
  magnet,
  locked,
  userDrawings,
  onUserDrawings,
  focused,
  onFocus,
  onQuote,
  onEngineLabels,
  period,
  chartType = "candles",
  dataOverride,
  tradeGuide = null,
  tradeGuideDraggable = false,
  tradeSlEnabled = true,
  tradeTpEnabled = true,
  onTradeGuideChange,
  tradeMarkers = [],
  onToggleIndicator,
  onPatchIndicatorSettings,
  activeScripts = [],
  savedScripts = [],
  onToggleScript,
  enabledBuilderScripts = [],
  favorites = [],
  onToggleFavorite,
  goldMetalFrame = false,
  mkStageFrame = false,
}: ChartPaneProps) {
  const indicatorSet = useMemo(() => new Set(indicators), [indicators]);
  const basePeriod = period ?? periodForInterval(interval);
  const [histPeriod, setHistPeriod] = useState(() => clampPeriodForInterval(interval, basePeriod));
  const [preserveView, setPreserveView] = useState(false);
  const histFetchLock = useRef(false);
  const [data, setData] = useState<CandlePayload | null>(null);
  const [enginePatterns, setEnginePatterns] = useState<ChartPatternPrimitives | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [loading, setLoading] = useState(true);
  const [chart, setChart] = useState<ChartEngine | null>(null);
  const [viewTick, setViewTick] = useState(0);
  const [alertLevels, setAlertLevels] = useState<ChartPriceLevel[]>([]);
  const [flash, setFlash] = useState(false);
  const paneRef = useRef<HTMLDivElement>(null);
  const viewGate = useRef(false);
  const onViewChange = useCallback(() => {
    if (viewGate.current) {
      return;
    }
    viewGate.current = true;
    window.requestAnimationFrame(() => {
      viewGate.current = false;
      setViewTick((value) => value + 1);
    });
  }, []);

  // ─── Carga y actualiza líneas de alerta en el gráfico ───────────────────────
  useEffect(() => {
    function buildAlertLevels() {
      const levels: ChartPriceLevel[] = [];
      // 1. Alertas de indicador activas (localStorage) — sólo si tienen nivel de precio "price"
      const indicatorAlerts = loadChartAlerts().filter(
        (a) => a.enabled && !a.lastFiredBar &&
          a.ticker === ticker.toUpperCase() &&
          a.interval === interval,
      );
      for (const a of indicatorAlerts) {
        // Si es alerta custom con nivel de umbral en precio, añadimos la línea
        if (a.custom && a.custom.plot === "price" && Number.isFinite(a.custom.level)) {
          levels.push({
            price: a.custom.level,
            color: a.side === "buy" ? "#26A69A" : "#EF5350",
            title: `🔔 ${a.indicatorLabel}`,
            lineWidth: 1,
            lineStyle: 2,
          });
        }
      }
      return levels;
    }

    // Load price-level alerts from backend API
    async function fetchPriceAlertLevels() {
      try {
        const res = await fetch(apiUrl("/api/alertas"));
        if (!res.ok) return;
        const data = (await res.json()) as Array<{
          ticker: string; precio: number; condicion: string;
          activa: boolean; disparada: boolean; nota?: string;
        }>;
        const levels = buildAlertLevels();
        for (const a of data) {
          if (
            a.ticker.toUpperCase() === ticker.toUpperCase() &&
            a.activa && !a.disparada &&
            Number.isFinite(a.precio)
          ) {
            levels.push({
              price: a.precio,
              color: a.condicion === "above" || a.condicion === "cross_up" ? "#26A69A" : "#EF5350",
              title: `🔔 ${a.nota || a.condicion}`,
              lineWidth: 1,
              lineStyle: 2,
            });
          }
        }
        setAlertLevels(levels);
      } catch {
        setAlertLevels(buildAlertLevels());
      }
    }

    void fetchPriceAlertLevels();

    // Re-calcular cuando cambien alertas
    function onAlertsChanged() { void fetchPriceAlertLevels(); }
    window.addEventListener(ALERTS_CHANGED_EVENT, onAlertsChanged);
    return () => window.removeEventListener(ALERTS_CHANGED_EVENT, onAlertsChanged);
  }, [ticker, interval]);

  useEffect(() => {
    setHistPeriod(clampPeriodForInterval(interval, basePeriod));
    setPreserveView(false);
  }, [ticker, interval, basePeriod]);

  useEffect(() => {
    if (dataOverride !== undefined) {
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void fetchCandles(ticker, interval, controller.signal, histPeriod)
      .then((payload) => {
        if (!controller.signal.aborted) {
          setData(payload);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        console.error("Fallo al conectar con el backend de FastAPI:", err);
        setData(null);
        setError(err instanceof Error ? err.message : "No se pudieron cargar las velas.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [ticker, interval, histPeriod, dataOverride, retryToken]);

  useEffect(() => {
    if (!chart || dataOverride !== undefined || !data) {
      return;
    }
    const timeScale = chart.raw.timeScale();
    const onRange = () => {
      if (histFetchLock.current) {
        return;
      }
      const range = timeScale.getVisibleLogicalRange();
      if (!range || range.from > 14) {
        return;
      }
      const next = nextHistoryPeriod(interval, histPeriod);
      if (!next) {
        return;
      }
      histFetchLock.current = true;
      setPreserveView(true);
      setHistPeriod(next);
      window.setTimeout(() => {
        histFetchLock.current = false;
      }, 1200);
    };
    timeScale.subscribeVisibleLogicalRangeChange(onRange);
    return () => timeScale.unsubscribeVisibleLogicalRangeChange(onRange);
  }, [chart, data, dataOverride, histPeriod, interval]);

  // Publica el rango de fechas visible en pantalla para el panel "Descargar datos (CSV)".
  // Solo lectura desde fuera: no afecta a la paginación/carga histórica de arriba.
  useEffect(() => {
    if (!chart || dataOverride !== undefined) {
      setChartVisibleRange(null);
      return;
    }
    const timeScale = chart.raw.timeScale();
    const publish = () => {
      const range = timeScale.getVisibleRange();
      if (!range || typeof range.from !== "number" || typeof range.to !== "number") {
        return;
      }
      setChartVisibleRange({ ticker, interval, fromSec: range.from, toSec: range.to });
    };
    publish();
    timeScale.subscribeVisibleTimeRangeChange(publish);
    return () => {
      timeScale.unsubscribeVisibleTimeRangeChange(publish);
      setChartVisibleRange(null);
    };
  }, [chart, dataOverride, ticker, interval]);

  useEffect(() => {
    if (dataOverride !== undefined || autoPatterns.size === 0) {
      setEnginePatterns(null);
      return;
    }
    const controller = new AbortController();
    void fetchChartPatterns(ticker, interval, controller.signal, histPeriod)
      .then((payload) => {
        if (controller.signal.aborted) {
          return;
        }
        const primitives = buildChartPatternPrimitives(payload);
        setEnginePatterns(primitives);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setEnginePatterns(null);
        }
      });
    return () => controller.abort();
  }, [autoPatterns.size, dataOverride, interval, histPeriod, ticker]);

  const chartData = dataOverride !== undefined ? dataOverride : data;

  useEffect(() => {
    if (focused) {
      onEngineLabels?.(enginePatterns?.labels ?? []);
    }
  }, [enginePatterns, focused, onEngineLabels]);

  useEffect(() => {
    if (focused) {
      onQuote?.(chartData);
    }
  }, [chartData, focused, onQuote]);

  const srWindow = useMemo(() => {
    void viewTick;
    if (!chartData?.values.length) {
      return undefined;
    }
    const win = visibleLogicalBarWindow(chart, chartData.values.length);
    return { start: win.start, end: win.end, visible: win.count };
  }, [chart, chartData, viewTick]);

  const srLevels = useMemo(
    () =>
      autoSR.horizontal && chartData
        ? detectAutoSR(chartData.values, chartData.volumes, { window: srWindow })
        : [],
    [autoSR.horizontal, chartData, srWindow],
  );
  const srDiagonals = useMemo(
    () =>
      autoSR.diagonal && chartData ? detectAutoDiagonals(chartData.values, { window: srWindow }) : [],
    [autoSR.diagonal, chartData, srWindow],
  );
  const patternHits = useMemo(
    () => (chartData && autoPatterns.size > 0 ? detectAutoPatterns(chartData.values, autoPatterns, interval) : []),
    [autoPatterns, chartData],
  );

  const vectorLayerToggles = useMemo<ChartVectorLayerToggles>(
    () => ({
      diagonalSr: autoSR.diagonal,
      patterns: autoPatterns.size > 0,
      indicators: false,
    }),
    [autoPatterns.size, autoSR.diagonal],
  );

  useEffect(() => {
    function onCapture() {
      if (!focused || !paneRef.current) {
        return;
      }
      setFlash(true);
      window.setTimeout(() => setFlash(false), 180);
      void captureChartPane(paneRef.current, ticker, interval).catch((err: unknown) => {
        console.error("Fallo al capturar el gráfico:", err);
      });
    }
    window.addEventListener(CHART_CAPTURE_EVENT, onCapture);
    return () => window.removeEventListener(CHART_CAPTURE_EVENT, onCapture);
  }, [focused, ticker, interval]);

  return (
    <div
      ref={paneRef}
      className={`relative h-full min-h-0 min-w-0 flex-1 overflow-hidden ${
        goldMetalFrame
          ? CHART_GOLD_FRAME
          : mkStageFrame
            ? "avizor-mk-stage-frame"
            : focused
              ? "ring-1 ring-inset ring-[#C8CCF0]/35"
              : "ring-1 ring-inset ring-[#38384a]"
      }`}
      onMouseDown={onFocus}
    >
      {chartData ? (
        <LwChartCanvas
          data={chartData}
          indicators={indicatorSet}
          drawings={drawings}
          tradeGuide={tradeGuide}
          tradeMarkers={tradeMarkers}
          autoSR={srLevels}
          alertLevels={alertLevels}
          theme={theme}
          indicatorSettings={indicatorSettings}
          builtIndicators={builtIndicators}
          enabledBuilderScripts={enabledBuilderScripts}
          oakScripts={oakScripts}
          chartType={chartType}
          onInstance={setChart}
          onViewChange={onViewChange}
          preserveViewOnDataGrow={dataOverride !== undefined || preserveView}
        />
      ) : null}
      {chartData ? (
        <ChartVectorOverlay
          chart={chart}
          sourceBarCount={chartData.values.length}
          scheme={theme.scheme}
          layerToggles={vectorLayerToggles}
          diagonals={srDiagonals}
          patterns={patternHits}
          viewTick={viewTick}
          fpsLimit={theme.fpsLimit}
          shapeRendering={theme.pixelRatio === 1 ? "crispEdges" : "geometricPrecision"}
        />
      ) : null}
      <ChartDrawOverlay
        tool={drawTool}
        activeEmoji={activeEmoji}
        activePattern={activePattern}
        magnet={magnet}
        locked={locked}
        drawings={userDrawings}
        onDrawings={onUserDrawings}
        chart={chart}
        viewTick={viewTick}
        values={chartData?.values}
        dates={chartData?.dates}
        scheme={theme.scheme}
        fpsLimit={theme.fpsLimit}
        shapeRendering={theme.pixelRatio === 1 ? "crispEdges" : "geometricPrecision"}
      />
      {chartData && onToggleIndicator && onToggleFavorite && onPatchIndicatorSettings ? (
        <ChartActiveIndicators
          indicators={indicators}
          settings={indicatorSettings}
          onToggleIndicator={onToggleIndicator}
          onPatchSettings={onPatchIndicatorSettings}
          scripts={activeScripts}
          savedScripts={savedScripts}
          onToggleScript={onToggleScript}
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
        />
      ) : null}
      {tradeGuideDraggable && tradeGuide && onTradeGuideChange ? (
        <TradeGuideDragOverlay
          key="trade-guide-drag"
          chart={chart}
          viewTick={viewTick}
          guide={tradeGuide}
          slEnabled={tradeSlEnabled}
          tpEnabled={tradeTpEnabled}
          onChange={onTradeGuideChange}
        />
      ) : null}
      {loading && !chartData ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#2e2e48]/70">
          <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[#C8CCF0]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando…
          </p>
        </div>
      ) : null}
      {error && !loading ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-4">
          <p className="max-w-md text-center text-xs leading-relaxed text-red-200">{error}</p>
          <button
            type="button"
            onClick={() => setRetryToken((value) => value + 1)}
            className="pointer-events-auto rounded-md border border-[#C8CCF0]/40 bg-[#C8CCF0]/10 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#C8CCF0] hover:bg-[#C8CCF0]/20"
          >
            Reintentar
          </button>
        </div>
      ) : null}
      <div className="pointer-events-none absolute left-2 top-2 z-10 rounded-md border border-white/[0.06] bg-[#3a3a5c]/82 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-zinc-200">
        {ticker} · {interval}
      </div>
      {flash ? <div className="pointer-events-none absolute inset-0 z-20 bg-white/70" /> : null}
    </div>
  );
}
