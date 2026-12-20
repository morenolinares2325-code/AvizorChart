"use client";

import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ChartDock } from "@/components/chart/ChartDock";
import { ChartLeftRail } from "@/components/chart/ChartLeftRail";
import { ChartPane } from "@/components/chart/ChartPane";
import { requestChartCapture } from "@/components/chart/chartCapture";
import { requestChartCenter, requestChartRightPad } from "@/components/chart/chartScaleInteraction";
import { ChartImmersiveBottomBar } from "@/components/chart/ChartImmersiveBottomBar";
import { ChartImmersiveEdgeZones } from "@/components/chart/ChartImmersiveEdgeZones";
import {
  immersiveChromeShell,
  useChartImmersiveMode,
  type ChartChromeEdge,
} from "@/components/chart/chartImmersiveMode";
import { ChartRightRail } from "@/components/chart/ChartRightRail";
import { ChartToolbar } from "@/components/chart/ChartToolbar";
import { ChartAlertToasts } from "@/components/chart/ChartAlertToasts";
import { useChartAlertEngine } from "@/components/chart/chartAlertEngine";
import { buildAgentBrief, type AutoPatternId } from "@/components/chart/chartAutoPatterns";
import type { DrawGroupId, DrawToolId, UserDrawing } from "@/components/chart/chartDrawTools";
import {
  RANGE_PRESETS,
  type DrawingId,
  type IndicatorId,
  type RangePresetId,
  type RightUtilId,
  type SplitMode,
  type WatchlistId,
} from "@/components/chart/chartTypes";
import type { AutoSROptions } from "@/components/chart/ChartAutoSRMenu";
import type { ChartProfile } from "@/components/chart/chartProfiles";
import type { ChartPriceType } from "@/components/chart/chartPriceTypes";
import type { BuiltIndicator } from "@/components/chart/chartIndicatorBuilder";
import { mergeIndicatorPatch, type IndicatorSettingsMap, type IndicatorStyle } from "@/components/chart/chartIndicatorSettings";
import { useIndicatorFavorites } from "@/components/chart/chartIndicatorFavorites";
import {
  loadChartChromeFrame,
  saveChartChromeFrame,
  type ChartChromeFrameId,
} from "@/components/chart/chartChromeFrame";
import { CHART_CHROME_SKIN } from "@/lib/uiClasses";
import {
  chromeVars,
  DEFAULT_CHART_THEME,
  loadChartScheme,
  loadChartTheme,
  normalizeChartTheme,
  saveChartScheme,
  saveChartTheme,
  themeForSchemeSwitch,
  type ChartScheme,
  type ChartVisualTheme,
} from "@/components/chart/chartVisualTheme";
import {
  enterMonitorFullscreen,
  exitMonitorFullscreen,
  getFullscreenElement,
  subscribeFullscreenChange,
} from "@/lib/chartMonitorFullscreen";
import { parseChartInterval, type CandlePayload, type ChartInterval } from "@/lib/marketApi";
import { CUSTOM_INDICATORS_EVENT } from "@/lib/customIndicatorsLibrary";
import { ensureBuilderStapleNatives } from "@/lib/builderMenuStaples";
import { loadChartProfiles } from "@/components/chart/chartProfiles";
import { isArenaNativeSessionActive } from "@/lib/builderNativeRuntime";
import {
  enableBuilderScriptOnChart,
  syncCustomIndicatorsToScriptLibrary,
} from "@/lib/syncBuilderScriptsToChart";
import { clearBuilderRuntimeSeries } from "@/lib/builderChartRuntime";
import { getAvizorChart } from "@/lib/avizorChartBridge";
import {
  dropPendingScript,
  loadPendingScripts,
  markPendingScript,
  removeSavedScript,
  upsertSavedScript,
  oakJobsForScripts,
  visualsForScripts,
  SCRIPTS_EVENT,
  type SavedScript,
} from "@/lib/scriptLibrary";
import {
  BUILDER_CATALOG_EVENT,
  takePendingIndicatorsOnChart,
} from "@/lib/builderCatalogStorage";
import {
  NATIVE_INDICATORS_EVENT,
  clearDefaultStaplesIfNoChartProfiles,
  flushNativeQueue,
  loadNativeQueue,
  stripNativeCatalogDuplicates,
} from "@/lib/builderNativeRuntime";
import { findChartSymbol } from "@/lib/chartUniverse";
import { findAsset } from "@/lib/mockScreenerData";
import { normalizeChartTicker } from "@/lib/screenerResultsSession";

interface ChartSlot {
  id: string;
  ticker: string;
  interval: ChartInterval;
  indicators: IndicatorId[];
  indicatorSettings: IndicatorSettingsMap;
  builtIndicators: BuiltIndicator[];
  scriptIds: string[];
  theme: ChartVisualTheme;
  profileId?: string;
  range: RangePresetId;
  chartType: ChartPriceType;
}

function toggleSet<T>(current: Set<T>, id: T): Set<T> {
  const next = new Set(current);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

function asSplit(value: string | null): SplitMode {
  if (value === "2") return 2;
  if (value === "4") return 4;
  return 1;
}

function emptySlot(id: string, ticker: string, interval: ChartInterval): ChartSlot {
  return {
    id,
    ticker,
    interval,
    indicators: ["vol_hist"],
    indicatorSettings: {},
    builtIndicators: [],
    scriptIds: [],
    theme: DEFAULT_CHART_THEME,
    range: "10y",
    chartType: "candles",
  };
}

function seedPanes(symbol: string, tf: ChartInterval, mode: SplitMode): ChartSlot[] {
  const extras = ["AAPL", "MSFT", "SPY", "TSLA"];
  const next: ChartSlot[] = [emptySlot("p0", symbol, tf)];
  while (next.length < mode) {
    next.push(emptySlot(`p${next.length}`, extras[next.length - 1] ?? symbol, tf));
  }
  return next;
}

function asDock(value: string | null): RightUtilId | null {
  if (value === "watchlist") {
    return "carteras";
  }
  if (value === "chat") {
    return null;
  }
  const ids: RightUtilId[] = [
    "carteras",
    "news",
    "editor",
    "profiles",
    "alerts",
    "fundamentals",
    "orders",
    "settings",
    "mt5",
  ];
  return ids.find((id) => id === value) ?? null;
}

export function MegaChartWorkspace() {
  const params = useSearchParams();
  const initial = normalizeChartTicker(params.get("symbol") ?? params.get("ticker"));
  const initialInterval = parseChartInterval(params.get("interval") ?? "1d") ?? "1d";
  const urlParamsKey = params.toString();

  const [split, setSplit] = useState<SplitMode>(() => asSplit(params.get("split")));
  const [panes, setPanes] = useState<ChartSlot[]>(() =>
    seedPanes(initial, initialInterval, asSplit(params.get("split"))),
  );
  const [focus, setFocus] = useState(0);
  const [quote, setQuote] = useState<CandlePayload | null>(null);
  const [drawTool, setDrawTool] = useState<DrawToolId>("cursor");
  const [activeEmoji, setActiveEmoji] = useState<string>("🚀");
  const [activePattern, setActivePattern] = useState<string>("pattern_double_bottom");
  const [drawings] = useState<Set<DrawingId>>(new Set());
  const [userDrawings, setUserDrawings] = useState<UserDrawing[]>([]);
  const [openGroup, setOpenGroup] = useState<DrawGroupId | null>(null);
  const [magnet, setMagnet] = useState(false);
  const [locked, setLocked] = useState(false);
  const [rightTool, setRightTool] = useState<RightUtilId | null>(() => asDock(params.get("dock")));
  const [autoSR, setAutoSR] = useState<AutoSROptions>({ horizontal: false, diagonal: false });
  const [autoPatterns, setAutoPatterns] = useState<Set<AutoPatternId>>(new Set());
  const [engineLabels, setEngineLabels] = useState<string[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistId>("core");
  const [chartImmersive, setChartImmersive] = useState(false);
  const terminalRef = useRef<HTMLDivElement>(null);
  const [chromeFrame, setChromeFrame] = useState<ChartChromeFrameId>("classic");
  const chromeImmersive = useChartImmersiveMode(chartImmersive);
  // Ref para saber si algún menú del toolbar está abierto (evita que el chrome inmersivo se oculte)
  const anyToolbarMenuOpenRef = useRef(false);
  const handleAnyToolbarMenuOpen = useCallback((open: boolean) => {
    const wasOpen = anyToolbarMenuOpenRef.current;
    anyToolbarMenuOpenRef.current = open;
    if (open) {
      // Menú abierto: mantener el chrome top visible (cancela cualquier timer de ocultación)
      chromeImmersive.pin('top');
    } else if (wasOpen) {
      // Menú cerrado: iniciar timer de ocultación si ya no estamos encima
      chromeImmersive.unpin('top');
    }
  }, [chromeImmersive]);
  const [scriptLibrary, setScriptLibrary] = useState<SavedScript[]>(() => {
    if (typeof window === "undefined") {
      return [];
    }
    return syncCustomIndicatorsToScriptLibrary();
  });
  const { favorites, onToggleFavorite } = useIndicatorFavorites();
  const focusRef = useRef(0);
  focusRef.current = focus;

  const focused = panes[Math.min(focus, panes.length - 1)] ?? panes[0];
  const ticker = focused?.ticker ?? initial;
  const interval = focused?.interval ?? initialInterval;
  const theme = focused?.theme ?? DEFAULT_CHART_THEME;
  const scheme: ChartScheme = theme.scheme === "light" ? "light" : "dark";
  const indicators = useMemo(() => new Set(focused?.indicators ?? []), [focused?.indicators]);
  const rangePeriod = RANGE_PRESETS.find((item) => item.id === (focused?.range ?? "10y"))?.period ?? "10y";
  useChartAlertEngine({
    ticker,
    interval,
    period: rangePeriod,
    indicators: focused?.indicators ?? [],
    settings: focused?.indicatorSettings ?? {},
  });

  const applyScheme = useCallback((next: ChartScheme) => {
    saveChartScheme(next);
    document.documentElement.dataset.avizorScheme = next;
    setPanes((current) => {
      const mapped = current.map((pane) => ({
        ...pane,
        theme: themeForSchemeSwitch(pane.theme, next),
      }));
      const focusedPane = mapped[Math.min(focusRef.current, mapped.length - 1)] ?? mapped[0];
      if (focusedPane) {
        saveChartTheme(focusedPane.theme);
      }
      return mapped;
    });
  }, []);

  useEffect(() => {
    const stored = themeForSchemeSwitch(loadChartTheme(), loadChartScheme());
    setPanes((current) => current.map((pane) => ({ ...pane, theme: stored })));
    setChromeFrame(loadChartChromeFrame());
  }, []);

  const applyChromeFrame = useCallback((id: ChartChromeFrameId) => {
    setChromeFrame(id);
    saveChartChromeFrame(id);
  }, []);

  useEffect(() => {
    const sym = normalizeChartTicker(params.get("symbol") ?? params.get("ticker"));
    const nextInterval = parseChartInterval(params.get("interval") ?? "1d") ?? "1d";
    const dock = asDock(params.get("dock"));
    if (dock) {
      setRightTool(dock);
    }
    setPanes((current) => {
      if (current.length === 0) {
        return seedPanes(sym, nextInterval, split);
      }
      const idx = Math.min(focusRef.current, current.length - 1);
      return current.map((pane, index) =>
        index === idx ? { ...pane, ticker: sym, interval: nextInterval } : pane,
      );
    });
  }, [urlParamsKey, split]);

  useEffect(() => {
    document.documentElement.dataset.avizorScheme = scheme;
    return () => {
      delete document.documentElement.dataset.avizorScheme;
    };
  }, [scheme]);

  useEffect(() => {
    function applyCatalogPending() {
      const pack = takePendingIndicatorsOnChart();
      if (!pack) {
        return;
      }
      setPanes((current) => {
        const idx = Math.min(focusRef.current, Math.max(0, current.length - 1));
        return current.map((pane, index) => {
          if (index !== idx) {
            return pane;
          }
          const indicators = new Set(pane.indicators);
          for (const id of pack.indicators) {
            indicators.add(id);
          }
          return {
            ...pane,
            indicators: Array.from(indicators),
            indicatorSettings: {
              ...pane.indicatorSettings,
              ...pack.indicatorSettings,
            },
          };
        });
      });
    }

    function refresh() {
      let prunedAutoCatalog = false;
      if (!isArenaNativeSessionActive()) {
        prunedAutoCatalog = clearDefaultStaplesIfNoChartProfiles();
        ensureBuilderStapleNatives();
      }
      const library = syncCustomIndicatorsToScriptLibrary();
      setScriptLibrary(library);
      const enable = loadPendingScripts();
      if (enable.length > 0) {
        setPanes((current) =>
          current.map((pane) => {
            const ids = [...pane.scriptIds];
            for (const id of enable) {
              if (library.some((script) => script.id === id) && !ids.includes(id)) {
                ids.push(id);
              }
            }
            return { ...pane, scriptIds: ids };
          }),
        );
      }
      applyCatalogPending();
      flushNativeQueue();
      const natives = loadNativeQueue();
      const autoCatalogStrip = new Set<IndicatorId>([
        "trend_meter",
        "vol_profile",
        "supertrend-buy-sell",
      ]);
      setPanes((current) => {
        const idx = Math.min(focusRef.current, Math.max(0, current.length - 1));
        let changed = false;
        const next = current.map((pane, index) => {
          if (index !== idx) {
            return pane;
          }
          let indicators = pane.indicators;
          if (prunedAutoCatalog && loadChartProfiles().length === 0) {
            const stripped = indicators.filter((id) => !autoCatalogStrip.has(id));
            if (stripped.length !== indicators.length) {
              indicators = stripped;
              changed = true;
            }
          }
          const deduped = stripNativeCatalogDuplicates(indicators, natives);
          if (deduped === indicators) {
            return changed ? { ...pane, indicators } : pane;
          }
          changed = true;
          return { ...pane, indicators: deduped };
        });
        return changed ? next : current;
      });
    }
    refresh();
    window.addEventListener(SCRIPTS_EVENT, refresh);
    window.addEventListener(CUSTOM_INDICATORS_EVENT, refresh);
    window.addEventListener(BUILDER_CATALOG_EVENT, refresh);
    window.addEventListener(NATIVE_INDICATORS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener(SCRIPTS_EVENT, refresh);
      window.removeEventListener(CUSTOM_INDICATORS_EVENT, refresh);
      window.removeEventListener(BUILDER_CATALOG_EVENT, refresh);
      window.removeEventListener(NATIVE_INDICATORS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const applySplit = useCallback((mode: SplitMode) => {
    setSplit(mode);
    setPanes((current) => {
      const seed = current[0] ?? { id: "p0", ticker: initial, interval: initialInterval };
      return seedPanes(seed.ticker, seed.interval, mode).map((pane, index) => ({
        ...pane,
        ...current[index],
        id: pane.id,
        ticker: current[index]?.ticker ?? pane.ticker,
        interval: current[index]?.interval ?? pane.interval,
      }));
    });
    setFocus(0);
  }, [initial, initialInterval]);

  function patchFocus(partial: Partial<ChartSlot>) {
    setPanes((current) =>
      current.map((pane, index) => (index === focus ? { ...pane, ...partial } : pane)),
    );
  }

  function undock(kind: "chart" | RightUtilId = "chart") {
    const query = new URLSearchParams({
      symbol: ticker,
      interval,
      undock: "1",
    });
    if (kind !== "chart") {
      query.set("dock", kind);
    }
    window.open(
      `/grafico?${query.toString()}`,
      `avizor-${kind}-${ticker}-${Date.now()}`,
      "popup=yes,noopener,noreferrer,width=1280,height=800",
    );
  }

  const assetName = useMemo(
    () => findChartSymbol(ticker)?.name ?? findAsset(ticker)?.name,
    [ticker],
  );
  const agentBrief = useMemo(
    () =>
      quote ? buildAgentBrief(ticker, quote.values, quote.volumes, engineLabels) : null,
    [engineLabels, quote, ticker],
  );

  const gridClass =
    split === 4 ? "grid-cols-2 grid-rows-2" : split === 2 ? "grid-cols-2 grid-rows-1" : "grid-cols-1 grid-rows-1";

  const toggleChartImmersive = useCallback(() => {
    const el = terminalRef.current;
    setChartImmersive((value) => {
      const next = !value;
      if (next && el) {
        void enterMonitorFullscreen(el);
      } else if (!next) {
        void exitMonitorFullscreen();
      }
      return next;
    });
  }, []);

  const leaveChartImmersive = useCallback(() => {
    setChartImmersive(false);
  }, []);

  useEffect(() => {
    if (!chartImmersive) {
      void exitMonitorFullscreen();
    }
  }, [chartImmersive]);

  useEffect(() => {
    return () => {
      void exitMonitorFullscreen();
    };
  }, []);

  useEffect(() => {
    return subscribeFullscreenChange(() => {
      const el = terminalRef.current;
      const active = getFullscreenElement();
      if (!active && el) {
        setChartImmersive((current) => (current ? false : current));
      }
    });
  }, []);

  useEffect(() => {
    if (!chartImmersive) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") leaveChartImmersive();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chartImmersive, leaveChartImmersive]);

  function wrapImmersiveChrome(edge: ChartChromeEdge, position: string, node: ReactNode) {
    if (!chartImmersive) return node;
    return (
      <div
        className={`${position} ${immersiveChromeShell(true, chromeImmersive.reveal[edge], edge)}`}
        onMouseEnter={() => chromeImmersive.pin(edge)}
        onMouseLeave={() => {
          // No ocultar el chrome si hay un menú desplegado en el toolbar
          if (edge === 'top' && anyToolbarMenuOpenRef.current) return;
          chromeImmersive.unpin(edge);
        }}
      >
        {node}
      </div>
    );
  }

  const toolbar = (
    <ChartToolbar
      ticker={ticker}
      onTicker={(next) => patchFocus({ ticker: next })}
      interval={interval}
      onInterval={(next) => patchFocus({ interval: next })}
      range={focused?.range ?? "10y"}
      onRange={(next) => patchFocus({ range: next })}
      chartType={focused?.chartType ?? "candles"}
      onChartType={(next) => setPanes((current) => current.map((pane) => ({ ...pane, chartType: next })))}
      indicators={indicators}
      onToggleIndicator={(id) =>
        patchFocus({ indicators: Array.from(toggleSet(indicators, id)) })
      }
      indicatorSettings={focused?.indicatorSettings ?? {}}
      onPatchIndicatorSettings={(id: IndicatorId, patch: Partial<IndicatorStyle>) =>
        patchFocus({
          indicatorSettings: {
            ...(focused?.indicatorSettings ?? {}),
            [id]: mergeIndicatorPatch(focused?.indicatorSettings?.[id], patch),
          },
        })
      }
      savedScripts={scriptLibrary}
      scriptIds={new Set(focused?.scriptIds ?? [])}
      onToggleScript={(id: string) => {
        const library = syncCustomIndicatorsToScriptLibrary();
        setScriptLibrary(library);
        const prev = new Set(focused?.scriptIds ?? []);
        const next = toggleSet(prev, id);
        const enabling = !prev.has(id) && next.has(id);
        if (!next.has(id)) {
          dropPendingScript(id);
          const chart = getAvizorChart()?.chart;
          if (chart) {
            clearBuilderRuntimeSeries(chart, id);
          }
        } else if (enabling) {
          markPendingScript(id);
          const script = library.find((item) => item.id === id);
          if (script) {
            enableBuilderScriptOnChart(script);
          }
        }
        patchFocus({ scriptIds: Array.from(next) });
      }}
      onRemoveScript={(id: string) => {
        dropPendingScript(id);
        setScriptLibrary(removeSavedScript(id));
        setPanes((current) =>
          current.map((pane) => ({
            ...pane,
            scriptIds: pane.scriptIds.filter((scriptId) => scriptId !== id),
          })),
        );
      }}
      onPatchScript={(id: string, plots) => {
        const script = scriptLibrary.find((item) => item.id === id);
        if (!script) {
          return;
        }
        const next: SavedScript = { ...script, plots, updatedAt: Date.now() };
        const library = upsertSavedScript(next);
        setScriptLibrary(library);
        if ((focused?.scriptIds ?? []).includes(id)) {
          enableBuilderScriptOnChart(next);
        }
      }}
      favorites={favorites}
      onToggleFavorite={onToggleFavorite}
      quote={quote}
      assetName={assetName}
      autoSR={autoSR}
      onAutoSR={setAutoSR}
      autoPatterns={autoPatterns}
      onAutoPatterns={setAutoPatterns}
      split={split}
      onSplit={applySplit}
      onUndock={() => undock("chart")}
      onAnyMenuOpen={handleAnyToolbarMenuOpen}
      flushImmersive={chartImmersive}
    />
  );

  const leftRail = (
    <ChartLeftRail
      tool={drawTool}
      magnet={magnet}
      locked={locked}
      openGroup={openGroup}
      onOpenGroup={setOpenGroup}
      onTool={setDrawTool}
      onToggleMagnet={() => setMagnet((value) => !value)}
      onToggleLock={() => setLocked((value) => !value)}
      onClear={() => setUserDrawings([])}
      onCenter={requestChartCenter}
      onRightPad={requestChartRightPad}
      activeEmoji={activeEmoji}
      onEmojiPick={setActiveEmoji}
      activePattern={activePattern}
      onPatternPick={setActivePattern}
    />
  );

  const rightRail = (
    <ChartRightRail
      active={rightTool}
      onActive={(id) => setRightTool((current) => (current === id ? null : id))}
      scheme={scheme}
      onScheme={applyScheme}
      onCapture={requestChartCapture}
      chartImmersive={chartImmersive}
      onToggleImmersive={toggleChartImmersive}
    />
  );

  const chartDock =
    rightTool ? (
      <ChartDock
        tab={rightTool}
        ticker={ticker}
        watchlist={watchlist}
        onWatchlist={setWatchlist}
        onTicker={(next) => patchFocus({ ticker: next })}
        theme={theme}
        onTheme={(next) => patchFocus({ theme: normalizeChartTheme(next) })}
        indicators={indicators}
        interval={interval}
        quote={quote}
        indicatorSettings={focused?.indicatorSettings ?? {}}
        builtIndicators={focused?.builtIndicators ?? []}
        onApplyProfile={(profile: ChartProfile) =>
          patchFocus({
            theme: normalizeChartTheme(profile.theme),
            indicators: profile.indicators,
            indicatorSettings: profile.indicatorSettings ?? {},
            builtIndicators: profile.builtIndicators ?? [],
            scriptIds: profile.scriptIds ?? [],
            profileId: profile.id,
          })
        }
        activeProfileId={focused?.profileId}
        onUndock={() => undock(rightTool)}
        agentBrief={agentBrief}
        chromeFrame={chromeFrame}
        onChromeFrame={applyChromeFrame}
      />
    ) : null;

  const chromeSkin = chromeFrame !== "classic";

  return (
    <div
      ref={terminalRef}
      className={`avizor-terminal ${chromeSkin ? CHART_CHROME_SKIN : ""} flex h-full w-full min-h-0 flex-col overflow-x-hidden overflow-y-visible`}
      data-chrome-frame={chromeSkin ? chromeFrame : undefined}
      data-scheme={scheme}
      style={
        {
          ...chromeVars(theme),
          backgroundColor: scheme === "light" ? "rgba(255,255,255,0.92)" : "rgba(11,14,20,0.92)",
        } as CSSProperties
      }
    >
      {chartImmersive ? null : toolbar}

      <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
        {chartImmersive ? (
          <ChartImmersiveEdgeZones onShow={chromeImmersive.show} />
        ) : null}

        {chartImmersive
          ? wrapImmersiveChrome("top", "absolute top-0 left-0 right-0 z-[55]", toolbar)
          : null}

        {chartImmersive
          ? wrapImmersiveChrome(
              "bottom",
              "absolute bottom-2 left-1/2 z-[55] -translate-x-1/2",
              <ChartImmersiveBottomBar
                onExit={leaveChartImmersive}
                onCenter={requestChartCenter}
                onRightPad={requestChartRightPad}
                onCapture={requestChartCapture}
              />,
            )
          : null}

        {chartImmersive ? null : leftRail}
        {chartImmersive
          ? wrapImmersiveChrome("left", "absolute top-0 bottom-0 left-0 z-[55]", leftRail)
          : null}

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <ChartAlertToasts />
          <div className={`grid min-h-0 min-w-0 flex-1 ${gridClass}`}>
            {panes.map((pane, index) => (
              <ChartPane
                key={pane.id}
                goldMetalFrame
                ticker={pane.ticker}
                interval={pane.interval}
                period={RANGE_PRESETS.find((item) => item.id === pane.range)?.period ?? "10y"}
                indicators={pane.indicators}
                indicatorSettings={pane.indicatorSettings}
                builtIndicators={[...pane.builtIndicators]}
                enabledBuilderScripts={scriptLibrary
                  .filter((script) => (pane.scriptIds ?? []).includes(script.id))
                  .map((script) => ({
                    id: script.id,
                    name: script.name,
                    source: script.source,
                    plots: script.plots,
                  }))}
                oakScripts={oakJobsForScripts(scriptLibrary, pane.scriptIds ?? [])}
                builderVisuals={visualsForScripts(scriptLibrary, pane.scriptIds ?? [])}
                drawings={drawings}
                autoSR={autoSR}
                autoPatterns={autoPatterns}
                theme={pane.theme}
                drawTool={drawTool}
                activeEmoji={activeEmoji}
                activePattern={activePattern}
                magnet={magnet}
                locked={locked}
                userDrawings={index === focus ? userDrawings : []}
                onUserDrawings={setUserDrawings}
                focused={index === focus}
                onFocus={() => setFocus(index)}
                onQuote={setQuote}
                onEngineLabels={index === focus ? setEngineLabels : undefined}
                chartType={pane.chartType ?? "candles"}
                onToggleIndicator={
                  index === focus
                    ? (id) => patchFocus({ indicators: Array.from(toggleSet(new Set(pane.indicators), id)) })
                    : undefined
                }
                onPatchIndicatorSettings={
                  index === focus
                    ? (id, patch) =>
                        patchFocus({
                          indicatorSettings: {
                            ...pane.indicatorSettings,
                            [id]: mergeIndicatorPatch(pane.indicatorSettings[id], patch),
                          },
                        })
                    : undefined
                }
                activeScripts={scriptLibrary
                  .filter((script) => (pane.scriptIds ?? []).includes(script.id))
                  .map((script) => ({ id: script.id, name: script.name }))}
                savedScripts={scriptLibrary.map((script) => ({ id: script.id, name: script.name }))}
                onToggleScript={index === focus ? (id) => {
                  const library = syncCustomIndicatorsToScriptLibrary();
                  setScriptLibrary(library);
                  const prev = new Set(pane.scriptIds ?? []);
                  const next = toggleSet(prev, id);
                  if (!next.has(id)) {
                    dropPendingScript(id);
                    const chart = getAvizorChart()?.chart;
                    if (chart) {
                      clearBuilderRuntimeSeries(chart, id);
                    }
                  } else {
                    markPendingScript(id);
                    const script = library.find((item) => item.id === id);
                    if (script) {
                      enableBuilderScriptOnChart(script);
                    }
                  }
                  patchFocus({ scriptIds: Array.from(next) });
                } : undefined}
                favorites={favorites}
                onToggleFavorite={index === focus ? onToggleFavorite : undefined}
              />
            ))}
          </div>
        </div>

        {chartImmersive ? null : chartDock}
        {chartImmersive ? null : rightRail}
        {chartImmersive
          ? wrapImmersiveChrome(
              "right",
              "absolute top-0 bottom-0 right-0 z-[55] flex flex-row-reverse items-stretch",
              <>
                {chartDock}
                {rightRail}
              </>,
            )
          : null}
      </div>
    </div>
  );
}
