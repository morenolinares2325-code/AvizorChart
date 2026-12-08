"use client";

import { Braces, Moon, Search, Sun, UsersRound } from "lucide-react";
import Link from "next/link";
import { ChartLayoutMenu } from "@/components/chart/ChartLayoutMenu";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChartAutoSRMenu, type AutoSROptions } from "@/components/chart/ChartAutoSRMenu";
import { ChartPatternMenu } from "@/components/chart/ChartPatternMenu";
import type { AutoPatternId } from "@/components/chart/chartAutoPatterns";
import { ChartIndicatorsMenu } from "@/components/chart/ChartIndicatorsMenu";
import { ChartStyleMenu } from "@/components/chart/ChartStyleMenu";
import { ChartTimeframeMenu } from "@/components/chart/ChartTimeframeMenu";
import type { ChartPriceType } from "@/components/chart/chartPriceTypes";
import type { SavedScript } from "@/lib/scriptLibrary";
import type { IndicatorSettingsMap, IndicatorStyle } from "@/components/chart/chartIndicatorSettings";
import {
  INTERVALS,
  QUICK_CHART_INTERVALS,
  type IndicatorId,
  type RangePresetId,
  type SplitMode,
} from "@/components/chart/chartTypes";
import { screenerMesaPathForTicker } from "@/lib/screenerResultsSession";
import { useIndicatorFavorites } from "@/components/chart/chartIndicatorFavorites";
import { useTimeframeFavorites } from "@/components/chart/chartTimeframeFavorites";
import { groupLabel, searchChartUniverse } from "@/lib/chartUniverse";
import { parseChartInterval, type CandlePayload, type ChartInterval } from "@/lib/marketApi";
import type { ChartScheme } from "@/components/chart/chartVisualTheme";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";
import {
  CHART_BAR_CONTROL,
  CHART_BAR_DIVIDER,
  CHART_BAR_ZONE,
  CHART_CHROME_CHIP,
  TICKER_METAL,
} from "@/lib/uiClasses";

interface ChartToolbarProps {
  ticker: string;
  onTicker: (ticker: string) => void;
  interval: ChartInterval;
  onInterval: (interval: ChartInterval) => void;
  range: RangePresetId;
  onRange: (range: RangePresetId) => void;
  chartType: ChartPriceType;
  onChartType: (type: ChartPriceType) => void;
  indicators: Set<IndicatorId>;
  onToggleIndicator: (id: IndicatorId) => void;
  indicatorSettings: IndicatorSettingsMap;
  onPatchIndicatorSettings: (id: IndicatorId, patch: Partial<IndicatorStyle>) => void;
  savedScripts: SavedScript[];
  scriptIds: Set<string>;
  onToggleScript: (id: string) => void;
  onRemoveScript: (id: string) => void;
  onPatchScript?: (id: string, plots: SavedScript["plots"]) => void;
  favorites?: string[];
  onToggleFavorite?: (id: string) => void;
  quote: CandlePayload | null;
  assetName?: string;
  autoSR: AutoSROptions;
  onAutoSR: (next: AutoSROptions) => void;
  autoPatterns?: Set<AutoPatternId>;
  onAutoPatterns?: (next: Set<AutoPatternId>) => void;
  split: SplitMode;
  onSplit: (mode: SplitMode) => void;
  /** Sin hueco ImmersiveMark (modo gráfico a pantalla completa). */
  flushImmersive?: boolean;
  onUndock: () => void;
  onAnyMenuOpen?: (open: boolean) => void;
  labMode?: boolean;
  scheme?: ChartScheme;
  onScheme?: (scheme: ChartScheme) => void;
}

export function ChartToolbar({
  ticker,
  onTicker,
  interval,
  onInterval,
  range,
  onRange,
  chartType,
  onChartType,
  indicators,
  onToggleIndicator,
  indicatorSettings,
  onPatchIndicatorSettings,
  savedScripts,
  scriptIds,
  onToggleScript,
  onRemoveScript,
  onPatchScript,
  favorites: favoritesProp,
  onToggleFavorite: onToggleFavoriteProp,
  quote: _quote,
  assetName: _assetName,
  autoSR,
  onAutoSR,
  autoPatterns = new Set() as Set<AutoPatternId>,
  onAutoPatterns = () => {},
  split,
  onSplit,
  onUndock,
  onAnyMenuOpen,
  labMode = false,
  scheme = "dark",
  onScheme,
  flushImmersive = false,
}: ChartToolbarProps) {
  const indicatorFavorites = useIndicatorFavorites();
  const favorites = favoritesProp ?? indicatorFavorites.favorites;
  const onToggleFavorite = onToggleFavoriteProp ?? indicatorFavorites.onToggleFavorite;
  const { favorites: tfFavorites, onToggleFavorite: onToggleTfFavorite } = useTimeframeFavorites();
  const [query, setQuery] = useState(ticker);
  const [openSuggest, setOpenSuggest] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tfOpen, setTfOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [srOpen, setSrOpen] = useState(false);
  const [patOpen, setPatOpen] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const intervalById = useMemo(() => new Map(INTERVALS.map((item) => [item.id, item])), []);
  const mesaHref = useMemo(() => screenerMesaPathForTicker(ticker), [ticker]);

  function closeMenus(except?: "tf" | "style" | "menu" | "sr" | "pat" | "split") {
    if (except !== "tf") {
      setTfOpen(false);
      setCustomOpen(false);
    }
    if (except !== "style") setStyleOpen(false);
    if (except !== "menu") setMenuOpen(false);
    if (except !== "sr") setSrOpen(false);
    if (except !== "pat") setPatOpen(false);
    if (except !== "split") setSplitOpen(false);
  }

  useEffect(() => {
    setQuery(ticker);
  }, [ticker]);

  // Notifica al padre cuando cualquier menú está abierto (para modo inmersivo)
  const anyMenuOpen = menuOpen || tfOpen || styleOpen || srOpen || splitOpen || customOpen || openSuggest;
  useEffect(() => {
    onAnyMenuOpen?.(anyMenuOpen);
  }, [anyMenuOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    function onDoc(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      if (target.closest("[data-chart-menu-root], [data-chart-menu-surface]")) {
        return;
      }
      if (target.closest("[data-chart-ticker-root]")) {
        return;
      }
      setOpenSuggest(false);
      closeMenus();
    }
    document.addEventListener("mousedown", onDoc, true);
    return () => document.removeEventListener("mousedown", onDoc, true);
  }, []);

  const suggestions = useMemo(() => searchChartUniverse(query), [query]);

  function submitTicker(next: string) {
    const clean = next.trim().toUpperCase();
    if (!clean) {
      return;
    }
    onTicker(clean);
    setQuery(clean);
    setOpenSuggest(false);
  }

  return (
    <div
      ref={boxRef}
      data-chrome="bar"
      className={`pointer-events-none relative z-[80] flex h-[var(--immersive-mark-height)] shrink-0 items-center gap-1.5 overflow-visible border-b border-[#38384a] bg-[#2e2e48] ${flushImmersive ? "pl-2" : PL_IMMERSIVE} pr-2 leading-none`}
    >
      <div className="pointer-events-auto flex min-h-8 min-w-0 flex-1 items-center gap-1 overflow-visible">
        <div className={`${CHART_BAR_ZONE} shrink-0`}>
          <form
            data-chart-ticker-root
            className="relative shrink-0"
            onSubmit={(event) => {
              event.preventDefault();
              submitTicker(query);
            }}
          >
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setOpenSuggest(true);
              }}
              onFocus={() => setOpenSuggest(true)}
              className={`h-8 w-[8.5rem] rounded-md bg-[#3a3a5c] pl-7 pr-1.5 font-mono text-xs outline-none ${CHART_BAR_CONTROL} ${TICKER_METAL} focus:border-[#f0b90b]/50`}
              placeholder="NVDA, EURUSD…"
              aria-label="Ticker"
            />
            {openSuggest && suggestions.length > 0 ? (
              <ul
                data-chrome="menu"
                className="absolute z-30 mt-1 w-72 overflow-hidden rounded-lg border border-[#38384a] bg-[#3a3a5c] shadow-lg"
              >
                {suggestions.map((item) => (
                  <li key={`${item.group}-${item.ticker}`}>
                    <button
                      type="button"
                      onClick={() => submitTicker(item.ticker)}
                      className="flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-xs hover:bg-[#38384a]"
                    >
                      <span className="font-mono text-white">{item.ticker}</span>
                      <span className="min-w-0 truncate text-[10px] text-zinc-500">{item.name}</span>
                      <span className="shrink-0 font-mono text-[9px] uppercase tracking-wide text-zinc-600">
                        {groupLabel(item.group)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </form>
        </div>

        <div className={`${CHART_BAR_ZONE} hidden shrink-0 md:flex`}>
          {QUICK_CHART_INTERVALS.map((id) => {
            const active = interval === id;
            return (
              <button
                key={id}
                type="button"
                title={intervalById.get(id)?.label ?? id}
                onClick={() => onInterval(id)}
                className={`h-8 shrink-0 rounded-md px-2 font-mono text-[10px] font-semibold tracking-tight ${CHART_BAR_CONTROL} ${
                  active
                    ? "!border-[#f0b90b]/55 bg-[#C8CCF0]/12 text-[#f0e7a8]"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                {id}
              </button>
            );
          })}
        </div>

        <div className={`${CHART_BAR_ZONE} shrink-0`}>
          <ChartTimeframeMenu
            open={tfOpen}
            onToggle={() => {
              const next = !tfOpen;
              closeMenus(next ? "tf" : undefined);
              setTfOpen(next);
            }}
            interval={interval}
            onInterval={(next) => {
              onInterval(next);
              setTfOpen(false);
              setCustomOpen(false);
            }}
            range={range}
            onRange={(next) => {
              onRange(next);
              setTfOpen(false);
            }}
            customOpen={customOpen}
            customDraft={customDraft}
            customError={customError}
            onCustomOpen={() => {
              setCustomOpen(true);
              setCustomDraft(INTERVALS.some((item) => item.id === interval) ? "" : interval);
              setCustomError(null);
            }}
            onCustomDraft={(value) => {
              setCustomDraft(value);
              setCustomError(null);
            }}
            onCustomSubmit={() => {
              const parsed = parseChartInterval(customDraft);
              if (!parsed) {
                setCustomError("30m, 2h…");
                return;
              }
              onInterval(parsed);
              setCustomOpen(false);
              setTfOpen(false);
              setCustomError(null);
            }}
            tfFavorites={tfFavorites}
            onToggleTfFavorite={onToggleTfFavorite}
          />

          <ChartStyleMenu
            open={styleOpen}
            onToggle={() => {
              const next = !styleOpen;
              closeMenus(next ? "style" : undefined);
              setStyleOpen(next);
            }}
            chartType={chartType}
            onChartType={(next) => {
              onChartType(next);
              setStyleOpen(false);
            }}
          />
        </div>

        {labMode ? null : (
          <>
            <div className={CHART_BAR_DIVIDER} aria-hidden />
            <div className={`${CHART_BAR_ZONE} mx-auto shrink-0`}>
              <Link
                href={mesaHref}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 font-mono text-[11px] font-semibold tracking-tight text-zinc-100 hover:text-white ${CHART_BAR_CONTROL} ${CHART_CHROME_CHIP}`}
                title={`Mesa de Analistas · ${ticker}`}
              >
                <UsersRound className="h-3.5 w-3.5 text-[#f0b90b]" strokeWidth={1.75} />
                <span className="hidden lg:inline">Mesa Analistas</span>
                <span className="lg:hidden">Mesa</span>
              </Link>
            </div>
            <div className={CHART_BAR_DIVIDER} aria-hidden />
          </>
        )}

        <div className={`${CHART_BAR_ZONE} ml-auto shrink-0`}>
          <ChartIndicatorsMenu
            open={menuOpen}
            onToggle={() => {
              const next = !menuOpen;
              closeMenus(next ? "menu" : undefined);
              setMenuOpen(next);
            }}
            onDismiss={() => setMenuOpen(false)}
            indicators={indicators}
            onToggleIndicator={onToggleIndicator}
            settings={indicatorSettings}
            onPatchSettings={onPatchIndicatorSettings}
            savedScripts={savedScripts}
            scriptIds={scriptIds}
            onToggleScript={onToggleScript}
            onRemoveScript={onRemoveScript}
            onPatchScript={onPatchScript}
            favorites={favorites}
            onToggleFavorite={onToggleFavorite}
            skipStapleNatives={labMode}
          />

          {labMode ? (
            <div className={`flex h-8 shrink-0 items-center rounded-md p-0.5 ${CHART_BAR_CONTROL}`}>
              <button
                type="button"
                title="Gráfico oscuro"
                onClick={() => onScheme?.("dark")}
                className={`inline-flex h-7 w-7 items-center justify-center rounded ${
                  scheme === "dark" ? "bg-[#C8CCF0]/15 text-[#C8CCF0]" : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                title="Gráfico claro"
                onClick={() => onScheme?.("light")}
                className={`inline-flex h-7 w-7 items-center justify-center rounded ${
                  scheme === "light" ? "bg-[#C8CCF0]/15 text-[#C8CCF0]" : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ) : (
            <Link
              href="/builder"
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] tracking-tight text-zinc-200 hover:text-white ${CHART_BAR_CONTROL} ${CHART_CHROME_CHIP}`}
              title="IDE Builder"
            >
              <Braces className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Builder</span>
            </Link>
          )}

          <ChartAutoSRMenu
            open={srOpen}
            onToggle={() => {
              const next = !srOpen;
              closeMenus(next ? "sr" : undefined);
              setSrOpen(next);
            }}
            value={autoSR}
            onChange={onAutoSR}
          />

          <ChartPatternMenu
            open={patOpen}
            onToggle={() => {
              const next = !patOpen;
              closeMenus(next ? "pat" : undefined);
              setPatOpen(next);
            }}
            value={autoPatterns}
            onChange={onAutoPatterns}
          />

          {labMode ? null : (
            <ChartLayoutMenu
              open={splitOpen}
              onToggle={() => {
                const next = !splitOpen;
                closeMenus(next ? "split" : undefined);
                setSplitOpen(next);
              }}
              split={split}
              onSplit={(mode) => {
                onSplit(mode);
                setSplitOpen(false);
              }}
              onUndock={onUndock}
            />
          )}
        </div>
      </div>
    </div>
  );
}
