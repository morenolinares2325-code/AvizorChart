"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChartDock } from "@/components/chart/ChartDock";
import { ChartLeftRail } from "@/components/chart/ChartLeftRail";
import { ChartPane } from "@/components/chart/ChartPane";
import { requestChartCapture } from "@/components/chart/chartCapture";
import { requestChartCenter, requestChartRightPad } from "@/components/chart/chartScaleInteraction";
import { ChartRightRail } from "@/components/chart/ChartRightRail";
import { ChartToolbar } from "@/components/chart/ChartToolbar";
import { ChartAlertToasts } from "@/components/chart/ChartAlertToasts";
import { useChartAlertEngine } from "@/components/chart/chartAlertEngine";
import { buildAgentBrief } from "@/components/chart/chartAutoPatterns";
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
import { parseChartInterval, type CandlePayload, type ChartInterval } from "@/lib/marketApi";
import { CUSTOM_INDICATORS_EVENT } from "@/lib/customIndicatorsLibrary";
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
  oakJobsForScripts,
  visualsForScripts,
  SCRIPTS_EVENT,
  type SavedScript,
} from "@/lib/scriptLibrary";
import { findChartSymbol } from "@/lib/chartUniverse";
import { findAsset } from "@/lib/mockScreenerData";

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
    indicators: [],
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
  const ids: RightUtilId[] = [
    "watchlist",
    "news",
    "editor",
    "profiles",
    "alerts",
    "fundamentals",
    "chat",
    "orders",
    "settings",
  ];
  return ids.find((id) => id === value) ?? null;
}

export function MegaChartWorkspace() {
  const params = useSearchParams();
  const initial = (params.get("symbol") ?? params.get("ticker") ?? "NVDA").toUpperCase();
  const initialInterval = parseChartInterval(params.get("interval") ?? "1d") ?? "1d";

  const [split, setSplit] = useState<SplitMode>(() => asSplit(params.get("split")));
  const [panes, setPanes] = useState<ChartSlot[]>(() =>
    seedPanes(initial, initialInterval, asSplit(params.get("split"))),
  );
  const [focus, setFocus] = useState(0);
  const [quote, setQuote] = useState<CandlePayload | null>(null);
  const [drawTool, setDrawTool] = useState<DrawToolId>("cursor");
  const [drawings] = useState<Set<DrawingId>>(new Set());
  const [userDrawings, setUserDrawings] = useState<UserDrawing[]>([]);
  const [openGroup, setOpenGroup] = useState<DrawGroupId | null>(null);
  const [magnet, setMagnet] = useState(false);
  const [locked, setLocked] = useState(false);
  const [rightTool, setRightTool] = useState<RightUtilId | null>(() => asDock(params.get("dock")));
  const [autoSR, setAutoSR] = useState<AutoSROptions>({ horizontal: false, diagonal: false });
  const [engineLabels, setEngineLabels] = useState<string[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistId>("core");
  const [scriptLibrary, setScriptLibrary] = useState<SavedScript[]>([]);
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
  }, []);

  useEffect(() => {
    document.documentElement.dataset.avizorScheme = scheme;
    return () => {
      delete document.documentElement.dataset.avizorScheme;
    };
  }, [scheme]);

  useEffect(() => {
    function refresh() {
      const library = syncCustomIndicatorsToScriptLibrary();
      setScriptLibrary(library);
      const enable = loadPendingScripts();
      if (enable.length === 0) {
        return;
      }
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
    refresh();
    window.addEventListener(SCRIPTS_EVENT, refresh);
    window.addEventListener(CUSTOM_INDICATORS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener(SCRIPTS_EVENT, refresh);
      window.removeEventListener(CUSTOM_INDICATORS_EVENT, refresh);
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

  return (
    <div
      className="avizor-terminal flex h-full w-full flex-col overflow-hidden"
      data-scheme={scheme}
      style={
        {
          ...chromeVars(theme),
          backgroundColor: scheme === "light" ? "rgba(255,255,255,0.92)" : "rgba(11,14,20,0.92)",
        } as CSSProperties
      }
    >
      <ChartToolbar
        ticker={ticker}
        onTicker={(next) => patchFocus({ ticker: next, indicators: [] })}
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
        favorites={favorites}
        onToggleFavorite={onToggleFavorite}
        quote={quote}
        assetName={assetName}
        autoSR={autoSR}
        onAutoSR={setAutoSR}
        agentBrief={agentBrief}
        watchlist={watchlist}
        onWatchlist={setWatchlist}
        split={split}
        onSplit={applySplit}
        onUndock={() => undock("chart")}
      />

      <div className="flex min-h-0 flex-1">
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
        />

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <ChartAlertToasts />
          <div className={`grid min-h-0 min-w-0 flex-1 ${gridClass}`}>
            {panes.map((pane, index) => (
              <ChartPane
                key={pane.id}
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
                theme={pane.theme}
                drawTool={drawTool}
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

        {rightTool ? (
          <ChartDock
            tab={rightTool}
            ticker={ticker}
            watchlist={watchlist}
            onTicker={(next) => patchFocus({ ticker: next, indicators: [] })}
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
          />
        ) : null}

        <ChartRightRail
          active={rightTool}
          onActive={(id) => setRightTool((current) => (current === id ? null : id))}
          scheme={scheme}
          onScheme={applyScheme}
          onCapture={requestChartCapture}
        />
      </div>
    </div>
  );
}
