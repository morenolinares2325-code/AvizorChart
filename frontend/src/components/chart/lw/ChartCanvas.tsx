"use client";

import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  ColorType,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type MouseEventParams,
  type SeriesType,
  type Time,
} from "lightweight-charts";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import type { BuiltIndicator } from "@/components/chart/chartIndicatorBuilder";
import type { IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";
import { domenecCandleColors } from "@/components/chart/chartDomenec";
import { priceBarsForType, type ChartPriceType } from "@/components/chart/chartPriceTypes";
import type { DrawingId, IndicatorId } from "@/components/chart/chartTypes";
import {
  applyVisualTheme,
  chartLayoutBackground,
  chartSurfaceStyle,
  DEFAULT_CHART_THEME,
  neonAmount,
  neonGlowPx,
  type ChartVisualTheme,
} from "@/components/chart/chartVisualTheme";
import { CHART_DARK_PANEL } from "@/lib/uiClasses";
import { applyPriceLevels, layoutChartPanes, syncLwIndicators, type ChartPriceLevel, type OscPaneView } from "@/components/chart/lw/applyIndicators";
import { volumeSensitivityFromSettings } from "@/lib/chartVolumeSensitivity";
import {
  clearLciIndicators,
  lciHoverSeries,
  makePaneAllocator,
  syncLciIndicators,
} from "@/components/chart/lw/lciPaneAdapter";
import { wrapLwChart, type ChartEngine, type LwBar } from "@/components/chart/lw/engine";
import {
  applyNormalCandleScale,
  centerChartView,
  CHART_CENTER_EVENT,
  CHART_RIGHT_PAD_EVENT,
  DEFAULT_TIME_SCALE,
  padChartRightView,
  priceFormatFromBars,
} from "@/components/chart/lw/scale";
import { buildChartTimeBySourceIndex } from "@/components/chart/lw/barTimeline";
import type { TradeChartMarker, TradeGuideLevels } from "@/components/chart/lw/trade";
import type { AutoSRLevel } from "@/lib/chartMath";
import { clearAvizorChart, publishAvizorChart } from "@/lib/avizorChartBridge";
import { syncEnabledBuilderScripts } from "@/lib/builderChartRuntime";
import { OAK_REPLAY_EVENT } from "@/lib/syncBuilderScriptsToChart";
import type { CandlePayload } from "@/lib/marketApi";
import type { OakScriptJob } from "@/services/pineEngineService";
import {
  SUPERTREND_BUY_SELL_ID,
  supertrendBuySellMarkers,
} from "@/components/chart/supertrendBuySell";

interface LwChartCanvasProps {
  data: CandlePayload;
  indicators: Set<IndicatorId>;
  drawings?: Set<DrawingId>;
  tradeGuide?: TradeGuideLevels | null;
  tradeMarkers?: TradeChartMarker[];
  autoSR?: AutoSRLevel[];
  /** Líneas horizontales para alertas activas. */
  alertLevels?: ChartPriceLevel[];
  theme?: ChartVisualTheme;
  indicatorSettings?: IndicatorSettingsMap;
  builtIndicators?: BuiltIndicator[];
  enabledBuilderScripts?: import("@/lib/builderChartRuntime").EnabledBuilderScript[];
  oakScripts?: OakScriptJob[];
  chartType?: ChartPriceType;
  onInstance?: (chart: ChartEngine | null) => void;
  onViewChange?: () => void;
  /** Arena / replay: no recentrar ni resetear zoom al crecer el histórico. */
  preserveViewOnDataGrow?: boolean;
  children?: ReactNode;
}

function toBars(data: CandlePayload, chartType: ChartPriceType): LwBar[] {
  const sourced = priceBarsForType(
    chartType === "heikin" || chartType === "renko" ? chartType : "candles",
    data.values,
  );
  const paint = chartType === "domenec" ? domenecCandleColors(data.values) : null;
  const times = buildChartTimeBySourceIndex(data, chartType);
  const list: LwBar[] = [];
  for (let i = 0; i < data.dates.length; i += 1) {
    const bar = sourced[i];
    if (!bar) {
      continue;
    }
    const [open, close, low, high] = bar;
    if (![open, close, low, high].every((value) => Number.isFinite(value))) {
      continue;
    }
    const time = times[i];
    if (!Number.isFinite(time)) {
      continue;
    }
    const color = paint?.[i];
    list.push({
      time: time as LwBar["time"],
      sourceIndex: i,
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      volume: data.volumes[i] ?? 0,
      ...(color
        ? { color, wickColor: color, borderColor: color }
        : {}),
    });
  }
  return repairCollapsedCandleBodies(list);
}

/** Yahoo FX often ships Open≈Close (doji ticks). Rebuild Open from previous Close so CandlestickSeries paints real bodies. */
function repairCollapsedCandleBodies(list: LwBar[]): LwBar[] {
  if (list.length < 8) {
    return list;
  }
  const sample = list.slice(-80);
  let body = 0;
  let range = 0;
  let counted = 0;
  for (const bar of sample) {
    const span = bar.high - bar.low;
    if (span <= 0) {
      continue;
    }
    body += Math.abs(bar.close - bar.open);
    range += span;
    counted += 1;
  }
  if (counted === 0 || range === 0 || body / range > 0.22) {
    return list;
  }
  return list.map((bar, index) => {
    if (index === 0) {
      return bar;
    }
    const span = bar.high - bar.low;
    const currentBody = Math.abs(bar.close - bar.open);
    if (span <= 0 || currentBody >= span * 0.2) {
      return bar;
    }
    const open = list[index - 1].close;
    return {
      ...bar,
      open,
      high: Math.max(bar.high, open, bar.close),
      low: Math.min(bar.low, open, bar.close),
    };
  });
}

function formatOscValue(value: number | null): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  const abs = Math.abs(value);
  if (abs >= 1000) return value.toFixed(0);
  if (abs >= 10) return value.toFixed(2);
  if (abs >= 1) return value.toFixed(3);
  return value.toFixed(4);
}

interface OscLegendFrame {
  pane: number;
  top: number;
  title: string;
  items: Array<{ key: string; label: string; color: string; value: string }>;
}

function framesFromViews(
  chart: {
    panes?: () => Array<{ getHeight: () => number; getHTMLElement?: () => HTMLElement | null; paneIndex?: () => number }>;
    chartElement?: () => HTMLElement;
  },
  views: OscPaneView[],
  hover: Map<string, number | null> | null,
): OscLegendFrame[] {
  const panes = chart.panes?.() ?? [];
  const host = chart.chartElement?.();
  const hostTop = host?.getBoundingClientRect().top ?? 0;
  const extras = panes
    .map((pane, index) => {
      const el = pane.getHTMLElement?.() ?? null;
      return {
        pane,
        el,
        idx: pane.paneIndex?.() ?? index,
        height: pane.getHeight?.() ?? 0,
        top: el?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY,
      };
    })
    .filter((item) => item.idx > 0 && item.height > 36)
    .sort((a, b) => a.top - b.top || a.idx - b.idx);
  const ordered = [...views].sort((a, b) => a.pane - b.pane);
  return ordered.map((view, index) => {
    const matched = extras.find((item) => item.idx === view.pane);
    const hit = matched && matched.top > hostTop + 24 ? matched : extras[index] ?? matched;
    const el = hit?.el ?? null;
    const top = el ? Math.max(4, el.getBoundingClientRect().top - hostTop + 4) : 6;
    return {
      pane: view.pane,
      top,
      title: view.title,
      items: view.items.map((item) => ({
        key: item.key,
        label: item.label === view.title ? "" : item.label,
        color: item.color,
        value: formatOscValue(hover?.has(item.key) ? (hover.get(item.key) ?? null) : item.last),
      })),
    };
  });
}

function fitKeyOf(data: CandlePayload, chartType: ChartPriceType, bars: LwBar[]): string {
  return `${data.ticker}:${data.interval}:${chartType}:${bars[0]?.time ?? 0}`;
}

function lwLayoutBackground(theme: ChartVisualTheme) {
  const cfg = chartLayoutBackground(theme);
  if (cfg.kind === "vertical") {
    return {
      type: ColorType.VerticalGradient,
      topColor: cfg.topColor,
      bottomColor: cfg.bottomColor,
    };
  }
  if (cfg.kind === "transparent") {
    return { type: ColorType.Solid, color: "transparent" };
  }
  return { type: ColorType.Solid, color: cfg.color };
}

function applyMainData(series: ISeriesApi<SeriesType>, bars: LwBar[], chartType: ChartPriceType): void {
  if (chartType === "line" || chartType === "scatter" || chartType === "area") {
    series.setData(bars.map((bar) => ({ time: bar.time, value: bar.close })));
    return;
  }
  series.setData(bars);
}

function candleOptions(look: ReturnType<typeof applyVisualTheme>, chartType: ChartPriceType) {
  if (chartType === "domenec") {
    return {
      upColor: "#808080",
      downColor: "#808080",
      borderUpColor: "#808080",
      borderDownColor: "#808080",
      wickUpColor: "#808080",
      wickDownColor: "#808080",
      borderVisible: true,
      wickVisible: true,
    };
  }
  return {
    upColor: look.bull,
    downColor: look.bear,
    borderUpColor: look.outlineBull,
    borderDownColor: look.outlineBear,
    wickUpColor: look.wickBull,
    wickDownColor: look.wickBear,
    borderVisible: true,
    wickVisible: true,
  };
}

function createMainSeries(
  chart: IChartApi,
  look: ReturnType<typeof applyVisualTheme>,
  chartType: ChartPriceType,
): ISeriesApi<SeriesType> {
  if (chartType === "line" || chartType === "scatter") {
    return chart.addSeries(LineSeries, {
      color: look.bull,
      lineWidth: 2,
      pointMarkersVisible: chartType === "scatter",
      lineVisible: chartType !== "scatter",
      priceLineVisible: false,
    });
  }
  if (chartType === "area") {
    return chart.addSeries(AreaSeries, {
      lineColor: look.bull,
      topColor: look.bull,
      bottomColor: `${look.background}00`,
      lineWidth: 2,
    });
  }
  if (chartType === "bars") {
    return chart.addSeries(BarSeries, {
      upColor: look.bull,
      downColor: look.bear,
      thinBars: false,
      openVisible: true,
    });
  }
  // Velas japonesas for every asset, including forex pairs. Never pick BarSeries by ticker.
  return chart.addSeries(CandlestickSeries, candleOptions(look, chartType));
}

function styleMainSeries(
  series: ISeriesApi<SeriesType>,
  look: ReturnType<typeof applyVisualTheme>,
  chartType: ChartPriceType,
): void {
  if (chartType === "line" || chartType === "scatter") {
    series.applyOptions({
      color: look.bull,
      pointMarkersVisible: chartType === "scatter",
      lineVisible: chartType !== "scatter",
    });
    return;
  }
  if (chartType === "area") {
    series.applyOptions({
      lineColor: look.bull,
      topColor: look.bull,
      bottomColor: `${look.background}00`,
    });
    return;
  }
  if (chartType === "bars") {
    series.applyOptions({
      upColor: look.bull,
      downColor: look.bear,
      thinBars: false,
      openVisible: true,
    });
    return;
  }
  series.applyOptions(candleOptions(look, chartType));
}

export const LwChartCanvas = memo(function LwChartCanvas({
  data,
  indicators,
  tradeGuide = null,
  autoSR = [],
  alertLevels = [],
  theme = DEFAULT_CHART_THEME,
  indicatorSettings = {},
  builtIndicators = [],
  enabledBuilderScripts = [],
  oakScripts = [],
  chartType = "candles",
  onInstance,
  onViewChange,
  preserveViewOnDataGrow = false,
  children,
}: LwChartCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const engineRef = useRef<ChartEngine | null>(null);
  const seriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const seriesMarkersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const barsRef = useRef<LwBar[]>([]);
  const overlaysRef = useRef(new Map<string, ISeriesApi<SeriesType>>());
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const chartTypeRef = useRef<ChartPriceType>(chartType);
  const fitKeyRef = useRef("");
  const enabledScriptsRef = useRef(enabledBuilderScripts);
  enabledScriptsRef.current = enabledBuilderScripts;
  const dataPayloadRef = useRef(data);
  dataPayloadRef.current = data;
  const oscViewsRef = useRef<OscPaneView[]>([]);
  const [oscLegend, setOscLegend] = useState<OscLegendFrame[]>([]);
  const [noVolumeData, setNoVolumeData] = useState(false);
  const visual = applyVisualTheme(theme);
  const amount = neonAmount(visual);
  const glow = visual.performanceMode ? 0 : neonGlowPx(visual);
  const surface = chartSurfaceStyle(visual);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return undefined;
    }
    const look = applyVisualTheme(theme);
    const chart = createChart(host, {
      autoSize: true,
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: { time: true, price: true },
        axisDoubleClickReset: { time: true, price: true },
        mouseWheel: true,
        pinch: true,
      },
      layout: {
        background: lwLayoutBackground(theme),
        textColor: look.axis,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        attributionLogo: false,
        panes: {
          enableResize: true,
          separatorColor: `${look.axis}55`,
          separatorHoverColor: `${look.uiAccent}66`,
        },
      },
      grid: {
        vertLines: {
          color: look.gridVertical ? look.grid : "transparent",
          style: LineStyle.Dashed,
        },
        horzLines: {
          color: look.gridHorizontal ? look.grid : "transparent",
          style: LineStyle.Dashed,
        },
      },
      crosshair: {
        vertLine: {
          color: look.crosshair === "hidden" ? "transparent" : look.crosshairColor,
          style: look.crosshair === "dashed" ? 2 : 0,
        },
        horzLine: {
          color: look.crosshair === "hidden" ? "transparent" : look.crosshairColor,
          style: look.crosshair === "dashed" ? 2 : 0,
        },
      },
      rightPriceScale: { borderColor: look.grid },
      timeScale: {
        borderColor: look.grid,
        timeVisible: /[mhs]/.test(data.interval),
        secondsVisible: false,
        ...DEFAULT_TIME_SCALE,
      },
    });
    chartRef.current = chart;
    overlaysRef.current.clear();
    seriesRef.current = null;
    priceLinesRef.current = [];
    fitKeyRef.current = "";
    const engine = wrapLwChart(
      chart,
      host,
      () => barsRef.current,
      () => seriesRef.current,
    );
    engineRef.current = engine;
    onInstance?.(engine);
    publishAvizorChart({ chart, data });
    const bump = () => onViewChange?.();
    chart.timeScale().subscribeVisibleLogicalRangeChange(bump);
    const onMove = (param: MouseEventParams) => {
      const views = oscViewsRef.current;
      if (views.length === 0) {
        setOscLegend([]);
        return;
      }
      const hover = new Map<string, number | null>();
      if (param.time != null) {
        const lci = lciHoverSeries(chart);
        for (const [key, series] of Array.from(overlaysRef.current.entries()).concat(Array.from(lci.entries()))) {
          const point = param.seriesData.get(series) as { value?: number } | undefined;
          hover.set(key, point?.value ?? null);
        }
      }
      setOscLegend(framesFromViews(chart, views, param.time != null ? hover : null));
    };
    chart.subscribeCrosshairMove(onMove);
    const onCenter = () => centerChartView(engine);
    const onPad = () => padChartRightView(engine, true);
    const onOakReplay = () => {
      const liveChart = chartRef.current;
      if (!liveChart) {
        return;
      }
      const replayErrors = syncEnabledBuilderScripts(
        enabledScriptsRef.current,
        liveChart,
        dataPayloadRef.current,
      );
      if (replayErrors.length > 0) {
        console.warn("[Builder]", replayErrors.join(" · "));
      }
    };
    window.addEventListener(CHART_CENTER_EVENT, onCenter);
    window.addEventListener(CHART_RIGHT_PAD_EVENT, onPad);
    window.addEventListener(OAK_REPLAY_EVENT, onOakReplay);
    return () => {
      window.removeEventListener(CHART_CENTER_EVENT, onCenter);
      window.removeEventListener(CHART_RIGHT_PAD_EVENT, onPad);
      window.removeEventListener(OAK_REPLAY_EVENT, onOakReplay);
      engineRef.current = null;
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(bump);
      chart.unsubscribeCrosshairMove(onMove);
      onInstance?.(null);
      overlaysRef.current.clear();
      priceLinesRef.current = [];
      clearLciIndicators(chart);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      seriesMarkersRef.current = null;
      clearAvizorChart();
    };
    // Chart instance lives across indicator toggles; recreate only on symbol/interval.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.interval, data.ticker, onInstance, onViewChange]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) {
      return;
    }
    publishAvizorChart({ chart, data });
  }, [data]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) {
      return;
    }
    const look = applyVisualTheme(theme);
    chart.applyOptions({
      layout: {
        textColor: look.axis,
        background: lwLayoutBackground(theme),
        panes: {
          enableResize: true,
          separatorColor: `${look.axis}55`,
          separatorHoverColor: `${look.uiAccent}66`,
        },
      },
      grid: {
        vertLines: {
          color: look.gridVertical ? look.grid : "transparent",
          style: LineStyle.Dashed,
        },
        horzLines: {
          color: look.gridHorizontal ? look.grid : "transparent",
          style: LineStyle.Dashed,
        },
      },
      crosshair: {
        vertLine: {
          color: look.crosshair === "hidden" ? "transparent" : look.crosshairColor,
          style: look.crosshair === "dashed" ? 2 : 0,
        },
        horzLine: {
          color: look.crosshair === "hidden" ? "transparent" : look.crosshairColor,
          style: look.crosshair === "dashed" ? 2 : 0,
        },
      },
      rightPriceScale: { borderColor: look.grid },
      timeScale: { borderColor: look.grid, timeVisible: /[mhs]/.test(data.interval) },
    });

    const prevBarCount = barsRef.current.length;
    const bars = toBars(data, chartType);
    barsRef.current = bars;

    const existingMain = seriesRef.current;
    const typeChanged = chartTypeRef.current !== chartType || !existingMain;
    let savedLogicalRange: { from: number; to: number } | null = null;
    if (typeChanged && existingMain) {
      try {
        savedLogicalRange = chart.timeScale().getVisibleLogicalRange();
      } catch {
        savedLogicalRange = null;
      }
    }
    if (typeChanged) {
      if (existingMain) {
        try {
          chart.removeSeries(existingMain);
        } catch {
          /* already gone */
        }
      }
      seriesRef.current = createMainSeries(chart, look, chartType);
      seriesMarkersRef.current = createSeriesMarkers(seriesRef.current, []);
      chartTypeRef.current = chartType;
      priceLinesRef.current = [];
      try {
        chart.priceScale("right").setAutoScale(true);
      } catch {
        /* ignore */
      }
    } else {
      styleMainSeries(existingMain, look, chartType);
    }

    const main = seriesRef.current;
    if (!main) {
      return;
    }
  const grewBars =
    preserveViewOnDataGrow && prevBarCount > 0 && bars.length > prevBarCount && bars.length - prevBarCount <= 4;
  if (!savedLogicalRange && grewBars) {
    try {
      savedLogicalRange = chart.timeScale().getVisibleLogicalRange();
    } catch {
      savedLogicalRange = null;
    }
  }
    applyMainData(main, bars, chartType);
    const priceFormat = priceFormatFromBars(bars);
    main.applyOptions({ priceFormat });
    const volumeSensitivity = indicators.has("vol_hist")
      ? volumeSensitivityFromSettings(indicatorSettings)
      : 1;
    // Forex (y cualquier activo cuya fuente de datos no reporte volumen) llega con
    // volume=0 en todas las barras. En ese caso el panel sigue mostrando barras
    // (actividad estimada por rango de vela, ver indicatorEngine.ts), pero avisamos
    // de que no es volumen negociado real para no confundir al usuario.
    const volumeRequested = indicators.has("vol_hist");
    const volumeHasData = bars.some((bar) => bar.volume > 0);
    const usingSyntheticActivity = volumeRequested && bars.length > 0 && !volumeHasData;
    setNoVolumeData(usingSyntheticActivity);
    const allocPane = makePaneAllocator();
    const lciViews = syncLciIndicators(chart, main, bars, indicators, indicatorSettings, allocPane);
    const oakViews = syncLwIndicators(
      chart,
      overlaysRef.current,
      bars,
      look,
      builtIndicators,
      oakScripts,
      allocPane,
      indicators,
      indicatorSettings,
      volumeSensitivity,
    );
    layoutChartPanes(chart, look, {
      volumeOverlay: volumeRequested,
    });
    const oscViews = [...lciViews, ...oakViews];
    oscViewsRef.current = oscViews;
    setOscLegend(framesFromViews(chart, oscViews, null));

    const levels: ChartPriceLevel[] = autoSR.map((item) => ({
      price: item.price,
      color: item.kind === "resistance" ? look.bear : look.bull,
      title: item.kind === "resistance" ? "R" : "S",
    }));
    if (tradeGuide) {
      levels.push({
        price: tradeGuide.entry,
        color: look.uiAccent,
        title: "ENT",
        lineWidth: 1,
        lineStyle: 2,
      });
      if (tradeGuide.sl != null && Number.isFinite(tradeGuide.sl)) {
        levels.push({
          price: tradeGuide.sl,
          color: "#EF5350",
          title: "SL",
          lineWidth: 2,
          lineStyle: 0,
        });
      }
      if (tradeGuide.tp != null && Number.isFinite(tradeGuide.tp)) {
        levels.push({
          price: tradeGuide.tp,
          color: "#26A69A",
          title: "TP",
          lineWidth: 2,
          lineStyle: 0,
        });
      }
    }
    // Añadir líneas de alertas activas al gráfico
    for (const al of alertLevels) {
      levels.push(al);
    }
    priceLinesRef.current = applyPriceLevels(main as never, levels, priceLinesRef.current);

    if (!seriesMarkersRef.current) {
      seriesMarkersRef.current = createSeriesMarkers(main, []);
    }
    seriesMarkersRef.current.setMarkers(
      indicators.has(SUPERTREND_BUY_SELL_ID) ? supertrendBuySellMarkers(bars) : [],
    );

    if (savedLogicalRange) {
      try {
        chart.timeScale().setVisibleLogicalRange(savedLogicalRange);
      } catch {
        /* ignore */
      }
      fitKeyRef.current = fitKeyOf(data, chartType, bars);
      onViewChange?.();
    } else {
      const nextFit = fitKeyOf(data, chartType, bars);
      if (fitKeyRef.current !== nextFit) {
        fitKeyRef.current = nextFit;
        applyNormalCandleScale(chart.timeScale());
        onViewChange?.();
      }
    }

    const builderErrors = syncEnabledBuilderScripts(enabledBuilderScripts, chart, data);
    if (builderErrors.length > 0) {
      console.warn("[Builder]", builderErrors.join(" · "));
    }
  }, [
    alertLevels,
    autoSR,
    builtIndicators,
    enabledBuilderScripts,
    oakScripts,
    chartType,
    data,
    indicatorSettings,
    indicators,
    onViewChange,
    theme,
    tradeGuide,
    preserveViewOnDataGrow,
  ]);

  return (
    <div
      className="absolute inset-0 z-0 overflow-hidden select-none"
      data-engine="lightweight"
      style={{
        ...surface,
        filter: `brightness(${visual.gamma.toFixed(3)}) contrast(${(0.92 + visual.gamma * 0.08).toFixed(3)})`,
      }}
    >
      <div ref={hostRef} className="absolute inset-0" />
      {noVolumeData ? (
        <div
          className={`pointer-events-none absolute bottom-2 left-3 z-[4] rounded bg-[#2e2e48]/80 px-2 py-1 font-mono text-[10px] leading-tight text-zinc-200 ${CHART_DARK_PANEL}`}
        >
          Sin volumen real (forex/OTC): se muestra actividad estimada por rango de vela
        </div>
      ) : null}
      {oscLegend.map((frame) => (
        <div
          key={frame.pane}
          className={`pointer-events-none absolute left-3 z-[4] flex max-w-[72%] flex-wrap items-baseline gap-x-2.5 gap-y-0.5 rounded bg-[#2e2e48]/80 px-1.5 py-0.5 font-mono text-[10px] leading-tight text-white ${CHART_DARK_PANEL}`}
          style={{ top: frame.top }}
        >
          <span className="uppercase tracking-[0.14em] text-zinc-100">{frame.title}</span>
          {frame.items.map((item) => (
            <span key={item.key} style={{ color: item.color }}>
              {item.label ? `${item.label} ${item.value}` : item.value}
            </span>
          ))}
        </div>
      ))}
      {glow > 0.5 ? (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-[2] mix-blend-screen"
          style={{
            height: oscLegend[0]?.top ? oscLegend[0].top : "100%",
            boxShadow: `inset 0 0 ${Math.round(18 + glow)}px ${Math.round(glow * 0.35)}px ${visual.bull}`,
            background: `radial-gradient(ellipse at 50% 0%, ${visual.bull} 0%, transparent 58%)`,
            opacity: Math.min(0.55, 0.12 + amount * 0.42),
          }}
        />
      ) : null}
      {visual.logoWatermark ? (
        <div
          className="pointer-events-none absolute inset-0 z-[1] flex select-none flex-col items-center justify-center gap-2"
          aria-hidden
        >
          <img
            src="/brand/avizor-mark.png"
            alt=""
            draggable={false}
            className="h-[42%] max-h-64 w-auto max-w-[42%] object-contain"
            style={{
              opacity: Math.min(1, visual.logoWatermarkOpacity * 1.6),
              filter: visual.scheme === "light" ? "invert(1)" : "none",
            }}
          />
          <p
            className="font-mono text-[13px] font-semibold uppercase tracking-[0.22em]"
            style={{
              opacity: Math.min(1, visual.logoWatermarkOpacity * 2.2),
              color: visual.scheme === "light" ? "#18181B" : "#FFFFFF",
            }}
          >
            AvizorChart.dev
          </p>
        </div>
      ) : null}
      {visual.watermarkTicker || visual.watermarkChange ? (
        <div className="pointer-events-none absolute left-14 top-9 z-[1] select-none">
          {visual.watermarkTicker ? (
            <p
              className="font-mono text-3xl font-semibold tracking-tight"
              style={{
                color:
                  amount > 0
                    ? `rgba(0,255,102,${(0.1 + amount * 0.12).toFixed(2)})`
                    : visual.scheme === "light"
                      ? "rgba(24,24,27,0.12)"
                      : "rgba(255,255,255,0.10)",
              }}
            >
              {data.ticker}
            </p>
          ) : null}
          {visual.watermarkChange ? (
            <p
              className="font-mono text-sm"
              style={{
                color: data.changePct >= 0 ? "rgba(184,188,216,0.45)" : "rgba(239,68,68,0.45)",
              }}
            >
              {data.changePct >= 0 ? "+" : ""}
              {data.changePct.toFixed(2)}%
            </p>
          ) : null}
        </div>
      ) : null}
      {children}
    </div>
  );
});

export { LwChartCanvas as ChartCanvas };
