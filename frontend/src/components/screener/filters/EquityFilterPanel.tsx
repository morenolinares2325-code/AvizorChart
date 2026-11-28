"use client";
import Link from "next/link";

import {
  Bookmark,
  RotateCcw,
  ScanLine,
  ChevronDown,
  FolderOpen,
  Save,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ScreenerScanSummary } from "@/hooks/useScreenerScan";
import {
  ANY,
  ADX_OPTIONS,
  ANALYST_OPTIONS,
  ATR_BAND_OPTIONS,
  AVG_VOLUME_OPTIONS,
  BB_OPTIONS,
  BETA_OPTIONS,
  CAP_OPTIONS,
  CANDLE_OPTIONS,
  CCI_OPTIONS,
  CHANGE_FROM_OPEN_OPTIONS,
  CHANGE_TODAY_OPTIONS,
  CHART_PATTERN_OPTIONS,
  COUNTRY_OPTIONS,
  CURRENT_RATIO_OPTIONS,
  DAILY_LOSS_LIMIT_OPTIONS,
  DAILY_PROFIT_TARGET_OPTIONS,
  DEBT_EQUITY_OPTIONS,
  DIVERGENCE_OPTIONS,
  DIVIDEND_OPTIONS,
  EARNINGS_OPTIONS,
  EMA50200_OPTIONS,
  EMA921_OPTIONS,
  EPS_GROWTH_OPTIONS,
  FIBONACCI_OPTIONS,
  FLOAT_OPTIONS,
  FORWARD_PE_OPTIONS,
  GAP_OPTIONS,
  GROSS_MARGIN_OPTIONS,
  ICHIMOKU_OPTIONS,
  INDUSTRY_OPTIONS,
  INSIDER_OPTIONS,
  INSIDER_TRANS_OPTIONS,
  LEVERAGE_OPTIONS,
  MACD_OPTIONS,
  MARKET_STRUCTURE_OPTIONS,
  MAX_POSITIONS_OPTIONS,
  MAX_TRADES_PER_DAY_OPTIONS,
  NET_MARGIN_OPTIONS,
  ORDER_BLOCK_OPTIONS,
  PAYOUT_RATIO_OPTIONS,
  PB_OPTIONS,
  PE_OPTIONS,
  PEG_OPTIONS,
  PERFORMANCE_PERIOD_OPTIONS,
  PS_OPTIONS,
  QUICK_SIDE_OPTIONS,
  QUICK_SMA_OPTIONS,
  QUICK_MOVE_MIN_OPTIONS,
  QUICK_MOVE_WINDOW_OPTIONS,
  QUICK_VOLUME_OPTIONS,
  ROA_OPTIONS,
  ROE_OPTIONS,
  ROI_OPTIONS,
  RSI_OPTIONS,
  RVOL_OPTIONS,
  RISK_OPTIONS,
  RR_OPTIONS,
  SALES_GROWTH_OPTIONS,
  SECTOR_OPTIONS,
  SHORT_FLOAT_OPTIONS,
  SQUEEZE_OPTIONS,
  STOCH_OPTIONS,
  SUPERTREND_OPTIONS,
  TARGET_PRICE_OPTIONS,
  TRAILING_DRAWDOWN_OPTIONS,
  MULTI_UNIVERSE_OPTIONS,
  UNIVERSE_OPTIONS,
  SHARES_OUTSTANDING_OPTIONS,
  VOLATILITY_OPTIONS,
  VWAP_OPTIONS,
  WILLIAMS_OPTIONS,
} from "@/lib/screenerFilterOptions";
import type { FilterVariant } from "@/lib/mockScreenerData";
import {
  DEFAULT_SCREENER_FILTERS,
  normalizeScreenerFilters,
  type ScreenerFilters,
} from "@/lib/screenerEngine";
import {
  deleteScreenerProfile,
  listSavedScreenerProfiles,
  saveScreenerProfile,
  type SavedScreenerProfile,
} from "@/lib/screenerSavedProfiles";
import {
  filterCellButtonClass,
  isScreenerFilterEngaged,
} from "@/components/screener/filters/filterUi";
import { IndicatorFilterCell } from "@/components/screener/filters/IndicatorFilterCell";
import { PriceUsdRangeSlider } from "@/components/screener/filters/PriceUsdRangeSlider";
import { TechnicalModuleCompactFields } from "@/components/screener/filters/TechnicalModuleCompactFields";
import {
  ensureTechnicalModule,
  formatTechnicalModuleSubtitle,
  getTechnicalByKind,
  patchTechnicalModule,
} from "@/lib/screenerTechnicalPatch";
import { BTN_GOLD_METAL, TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import {
  SCREENER_SCAN_TIMEFRAMES,
  SCREENER_TIMEFRAME_LABELS,
  type ScreenerScanTimeframe,
  type TechnicalKind,
  type TechnicalModule,
} from "@/lib/screenerEngine";

// ─── Props ────────────────────────────────────────────────────────────────────

interface EquityFilterPanelProps {
  variant: FilterVariant;
  filters: ScreenerFilters;
  onChange: (next: ScreenerFilters) => void;
  scanning: boolean;
  onScan: () => void;
  activeFilterCount: number;
  previewCount: number;
  scanSummary: ScreenerScanSummary;
  headerExtra?: ReactNode;
  /** Tras cribado: colapsa criterios para dejar sitio al listado. */
  postScanFocus?: boolean;
}

// ─── Tab types ────────────────────────────────────────────────────────────────

type FilterTab = "descriptivo" | "fundamental" | "tecnico" | "patrones";

const TABS: { id: FilterTab; label: string }[] = [
  { id: "descriptivo", label: "Descriptivo" },
  { id: "fundamental", label: "Fundamental" },
  { id: "tecnico", label: "Técnico" },
  { id: "patrones", label: "Patrones" },
];

// ─── Micro-componentes ────────────────────────────────────────────────────────

function FvSelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const isActive = isScreenerFilterEngaged(value);
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full cursor-pointer appearance-none rounded border px-2 py-1.5 pr-6 text-[12px] outline-none transition-colors ${TEXT_GOLD_HOVER} ${filterCellButtonClass(isActive)}`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-[#13131a] text-zinc-300">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 ${isActive ? "text-[#00ff87]" : "text-zinc-500"}`}
      />
    </div>
  );
}

function FvField({
  label,
  children,
  active,
}: {
  label: string;
  children: ReactNode;
  active?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className={`text-[10px] font-medium uppercase tracking-wide ${active ? "text-[#00ff87]" : "text-zinc-500"}`}>
        {label}
      </span>
      {children}
    </div>
  );
}

// ─── Grid de filtros por tab ──────────────────────────────────────────────────

function DescriptivoTab({
  variant,
  filters,
  onChange,
  patchFilters,
}: {
  variant: FilterVariant;
  filters: ScreenerFilters;
  onChange: (k: keyof ScreenerFilters, v: string) => void;
  patchFilters: (partial: Partial<ScreenerFilters>) => void;
}) {
  const f = (k: keyof ScreenerFilters) => (v: string) => onChange(k, v);
  const isActive = (v: string) => v !== ANY && v !== "" && v !== "any";
  const universeOptions = variant === "multi" ? MULTI_UNIVERSE_OPTIONS : UNIVERSE_OPTIONS;

  const priceEngaged =
    (filters.minPrice?.trim() ?? "") !== "" || (filters.maxPrice?.trim() ?? "") !== "";

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      <div className="col-span-2">
        <FvField label="Precio USD" active={priceEngaged}>
          <PriceUsdRangeSlider
            minPrice={filters.minPrice}
            maxPrice={filters.maxPrice}
            onChange={(min, max) => patchFilters({ minPrice: min, maxPrice: max })}
          />
        </FvField>
      </div>
      <IndicatorFilterCell name="Universo" value={filters.uiUniverse ?? ANY} options={universeOptions} onChange={f("uiUniverse")} />
      {variant !== "multi" ? (
        <>
          <IndicatorFilterCell name="Sector" value={filters.uiSector ?? ANY} options={SECTOR_OPTIONS} onChange={f("uiSector")} />
          <IndicatorFilterCell name="Industria" value={filters.uiIndustry ?? ANY} options={INDUSTRY_OPTIONS} onChange={f("uiIndustry")} />
          <IndicatorFilterCell name="País" value={filters.uiCountry ?? ANY} options={COUNTRY_OPTIONS} onChange={f("uiCountry")} />
          <IndicatorFilterCell name="Capitalización" value={filters.uiCapBand ?? ANY} options={CAP_OPTIONS} onChange={f("uiCapBand")} />
        </>
      ) : null}
      <IndicatorFilterCell name="Cambio hoy" value={filters.uiChangeToday ?? ANY} options={CHANGE_TODAY_OPTIONS} onChange={f("uiChangeToday")} />
      <IndicatorFilterCell name="Gap apertura" value={filters.uiGap ?? ANY} options={GAP_OPTIONS} onChange={f("uiGap")} />
      <IndicatorFilterCell name="Volumen hoy" value={filters.uiQuickVolume ?? ANY} options={QUICK_VOLUME_OPTIONS} onChange={f("uiQuickVolume")} />
      <IndicatorFilterCell name="Vol. medio" value={filters.uiAvgVolume ?? ANY} options={AVG_VOLUME_OPTIONS} onChange={f("uiAvgVolume")} />
      <IndicatorFilterCell name="RVOL" value={filters.uiRvol ?? ANY} options={RVOL_OPTIONS} onChange={f("uiRvol")} />
      <IndicatorFilterCell name="Ventana movim." value={filters.uiQuickMoveWindow ?? ANY} options={QUICK_MOVE_WINDOW_OPTIONS} onChange={f("uiQuickMoveWindow")} />
      <IndicatorFilterCell name="Mov. mínimo" value={filters.uiQuickMoveMinPct ?? ANY} options={QUICK_MOVE_MIN_OPTIONS} onChange={f("uiQuickMoveMinPct")} />
      <IndicatorFilterCell name="Movimiento" value={filters.uiQuickSide ?? ANY} options={QUICK_SIDE_OPTIONS} onChange={f("uiQuickSide")} />
      {variant !== "multi" ? (
        <>
          <IndicatorFilterCell name="Earnings" value={filters.uiEarnings ?? ANY} options={EARNINGS_OPTIONS} onChange={f("uiEarnings")} />
          <IndicatorFilterCell name="Float" value={filters.uiFloat ?? ANY} options={FLOAT_OPTIONS} onChange={f("uiFloat")} />
          <IndicatorFilterCell
            name="Acciones circ."
            value={filters.uiSharesOutstanding ?? ANY}
            options={SHARES_OUTSTANDING_OPTIONS}
            onChange={f("uiSharesOutstanding")}
          />
        </>
      ) : null}
    </div>
  );
}

function FundamentalTab({
  filters,
  onChange,
}: {
  filters: ScreenerFilters;
  onChange: (k: keyof ScreenerFilters, v: string) => void;
}) {
  const f = (k: keyof ScreenerFilters) => (v: string) => onChange(k, v);
  const isActive = (v: string | undefined) => !!v && v !== ANY && v !== "" && v !== "any";

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      <IndicatorFilterCell name="P/E" value={filters.uiPe ?? ANY} options={PE_OPTIONS} onChange={f("uiPe")} />
      <IndicatorFilterCell name="P/E Forward" value={filters.uiForwardPe ?? ANY} options={FORWARD_PE_OPTIONS} onChange={f("uiForwardPe")} />
      <IndicatorFilterCell name="PEG" value={filters.uiPeg ?? ANY} options={PEG_OPTIONS} onChange={f("uiPeg")} />
      <IndicatorFilterCell name="P/S" value={filters.uiPs ?? ANY} options={PS_OPTIONS} onChange={f("uiPs")} />
      <IndicatorFilterCell name="P/B" value={filters.uiPb ?? ANY} options={PB_OPTIONS} onChange={f("uiPb")} />
      <IndicatorFilterCell name="ROE" value={filters.uiRoe ?? ANY} options={ROE_OPTIONS} onChange={f("uiRoe")} />
      <IndicatorFilterCell name="ROA" value={filters.uiRoa ?? ANY} options={ROA_OPTIONS} onChange={f("uiRoa")} />
      <IndicatorFilterCell name="ROI" value={filters.uiRoi ?? ANY} options={ROI_OPTIONS} onChange={f("uiRoi")} />
      <IndicatorFilterCell name="Margen bruto" value={filters.uiGrossMargin ?? ANY} options={GROSS_MARGIN_OPTIONS} onChange={f("uiGrossMargin")} />
      <IndicatorFilterCell name="Margen neto" value={filters.uiNetMargin ?? ANY} options={NET_MARGIN_OPTIONS} onChange={f("uiNetMargin")} />
      <IndicatorFilterCell name="Deuda/Capital" value={filters.uiDebtEquity ?? ANY} options={DEBT_EQUITY_OPTIONS} onChange={f("uiDebtEquity")} />
      <IndicatorFilterCell name="Ratio corriente" value={filters.uiCurrentRatio ?? ANY} options={CURRENT_RATIO_OPTIONS} onChange={f("uiCurrentRatio")} />
      <IndicatorFilterCell name="Crecim. EPS" value={filters.uiEpsGrowth ?? ANY} options={EPS_GROWTH_OPTIONS} onChange={f("uiEpsGrowth")} />
      <IndicatorFilterCell name="Crecim. Ventas" value={filters.uiSalesGrowth ?? ANY} options={SALES_GROWTH_OPTIONS} onChange={f("uiSalesGrowth")} />
      <IndicatorFilterCell name="Precio objetivo" value={filters.uiTargetPrice ?? ANY} options={TARGET_PRICE_OPTIONS} onChange={f("uiTargetPrice")} />
      <IndicatorFilterCell name="Insider Tx" value={filters.uiInsiderTrans ?? ANY} options={INSIDER_TRANS_OPTIONS} onChange={f("uiInsiderTrans")} />
      <IndicatorFilterCell name="Insiders %" value={filters.uiInsider ?? ANY} options={INSIDER_OPTIONS} onChange={f("uiInsider")} />
      <IndicatorFilterCell name="Short float" value={filters.uiShortFloat ?? ANY} options={SHORT_FLOAT_OPTIONS} onChange={f("uiShortFloat")} />
      <IndicatorFilterCell name="Dividendo" value={filters.uiDividend ?? ANY} options={DIVIDEND_OPTIONS} onChange={f("uiDividend")} />
      <IndicatorFilterCell name="Ratio pago Div." value={filters.uiPayoutRatio ?? ANY} options={PAYOUT_RATIO_OPTIONS} onChange={f("uiPayoutRatio")} />
      <IndicatorFilterCell name="Análisis" value={filters.uiAnalyst ?? ANY} options={ANALYST_OPTIONS} onChange={f("uiAnalyst")} />
      <IndicatorFilterCell name="Beta" value={filters.uiBeta ?? ANY} options={BETA_OPTIONS} onChange={f("uiBeta")} />
      <IndicatorFilterCell name="Squeeze (BB/KC)" value={filters.uiSqueeze ?? ANY} options={SQUEEZE_OPTIONS} onChange={f("uiSqueeze")} />
      <IndicatorFilterCell name="Rendimiento" value={filters.uiPerformancePeriod ?? ANY} options={PERFORMANCE_PERIOD_OPTIONS} onChange={f("uiPerformancePeriod")} />
    </div>
  );
}

type TecnicoFilterKey = keyof Pick<
  ScreenerFilters,
  | "uiRsi"
  | "uiSupertrend"
  | "uiEma921"
  | "uiEma50200"
  | "uiQuickSma"
  | "uiBollinger"
  | "uiStoch"
  | "uiWilliams"
  | "uiCci"
  | "uiAdx"
  | "uiMacd"
  | "uiAtrBand"
  | "uiVwap"
  | "uiIchimoku"
  | "uiVolatility"
  | "uiChangeFromOpen"
  | "uiMarketStructure"
  | "uiOrderBlock"
>;

const TECNICO_GRID: {
  key: TecnicoFilterKey;
  name: string;
  options: { value: string; label: string }[];
  technicalKind?: TechnicalKind;
  technicalPreset?: (module: TechnicalModule) => TechnicalModule;
}[] = [
  { key: "uiRsi", name: "RSI", options: RSI_OPTIONS, technicalKind: "rsi" },
  { key: "uiSupertrend", name: "Supertrend", options: SUPERTREND_OPTIONS, technicalKind: "supertrend" },
  {
    key: "uiEma921",
    name: "EMA 9/21",
    options: EMA921_OPTIONS,
    technicalKind: "ma-cross",
    technicalPreset: (module) =>
      module.kind === "ma-cross" ? { ...module, fast: 9, slow: 21, type: "EMA" } : module,
  },
  {
    key: "uiEma50200",
    name: "EMA 50/200",
    options: EMA50200_OPTIONS,
    technicalKind: "ma-cross",
    technicalPreset: (module) =>
      module.kind === "ma-cross" ? { ...module, fast: 50, slow: 200, type: "EMA" } : module,
  },
  { key: "uiQuickSma", name: "SMA / medias", options: QUICK_SMA_OPTIONS },
  { key: "uiBollinger", name: "Bandas Bollinger", options: BB_OPTIONS, technicalKind: "bollinger" },
  { key: "uiStoch", name: "Estocástico", options: STOCH_OPTIONS, technicalKind: "stoch" },
  { key: "uiWilliams", name: "Williams %R", options: WILLIAMS_OPTIONS, technicalKind: "williams" },
  { key: "uiCci", name: "CCI", options: CCI_OPTIONS, technicalKind: "cci" },
  { key: "uiAdx", name: "ADX", options: ADX_OPTIONS, technicalKind: "adx" },
  { key: "uiMacd", name: "MACD", options: MACD_OPTIONS, technicalKind: "macd" },
  { key: "uiAtrBand", name: "ATR %", options: ATR_BAND_OPTIONS, technicalKind: "atr" },
  { key: "uiVwap", name: "VWAP", options: VWAP_OPTIONS },
  { key: "uiIchimoku", name: "Ichimoku", options: ICHIMOKU_OPTIONS },
  { key: "uiVolatility", name: "Volatilidad hist.", options: VOLATILITY_OPTIONS },
  { key: "uiChangeFromOpen", name: "Vs apertura", options: CHANGE_FROM_OPEN_OPTIONS },
  { key: "uiMarketStructure", name: "Estructura mercado", options: MARKET_STRUCTURE_OPTIONS },
  { key: "uiOrderBlock", name: "Order Block", options: ORDER_BLOCK_OPTIONS },
];

function TechnicalModuleEdit({
  filters,
  kind,
  preset,
  onPatch,
}: {
  filters: ScreenerFilters;
  kind: TechnicalKind;
  preset?: (module: TechnicalModule) => TechnicalModule;
  onPatch: (partial: Partial<ScreenerFilters>) => void;
}) {
  let module = getTechnicalByKind(filters, kind) ?? ensureTechnicalModule(filters, kind);
  if (preset) {
    module = preset(module);
  }
  return (
    <TechnicalModuleCompactFields
      module={module}
      onChange={(next) => onPatch(patchTechnicalModule(filters, next))}
    />
  );
}

function TecnicoTab({
  filters,
  onChange,
  patchFilters,
}: {
  filters: ScreenerFilters;
  onChange: (k: keyof ScreenerFilters, v: string) => void;
  patchFilters: (partial: Partial<ScreenerFilters>) => void;
}) {
  const f = (k: keyof ScreenerFilters) => (v: string) => onChange(k, v);

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {TECNICO_GRID.map((row) => {
        const value = String(filters[row.key] ?? ANY);
        const conditionActive = isScreenerFilterEngaged(value);
        const customModule = row.technicalKind ? getTechnicalByKind(filters, row.technicalKind) : null;
        const paramSubtitle = customModule ? formatTechnicalModuleSubtitle(customModule) : undefined;
        return (
          <IndicatorFilterCell
            key={row.key}
            name={row.name}
            value={value}
            options={row.options}
            onChange={f(row.key)}
            engaged={conditionActive || !!customModule}
            paramSubtitle={paramSubtitle}
            editPanel={
              row.technicalKind ? (
                <TechnicalModuleEdit
                  filters={filters}
                  kind={row.technicalKind}
                  preset={row.technicalPreset}
                  onPatch={patchFilters}
                />
              ) : undefined
            }
          />
        );
      })}
    </div>
  );
}

function PatronesTab({
  filters,
  onChange,
}: {
  filters: ScreenerFilters;
  onChange: (k: keyof ScreenerFilters, v: string) => void;
}) {
  const f = (k: keyof ScreenerFilters) => (v: string) => onChange(k, v);
  const isActive = (v: string | undefined) => !!v && v !== ANY && v !== "" && v !== "any";

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      <IndicatorFilterCell name="Patrón gráfico" value={filters.uiChartPattern ?? ANY} options={CHART_PATTERN_OPTIONS} onChange={f("uiChartPattern")} />
      <IndicatorFilterCell name="Divergencia" value={filters.uiDivergence ?? ANY} options={DIVERGENCE_OPTIONS} onChange={f("uiDivergence")} />
      <IndicatorFilterCell name="Velas" value={filters.uiCandle ?? ANY} options={CANDLE_OPTIONS} onChange={f("uiCandle")} />
      <IndicatorFilterCell name="Fibonacci" value={filters.uiFibonacci ?? ANY} options={FIBONACCI_OPTIONS} onChange={f("uiFibonacci")} />
    </div>
  );
}

function CuentaTab({
  filters,
  onChange,
}: {
  filters: ScreenerFilters;
  onChange: (k: keyof ScreenerFilters, v: string) => void;
}) {
  const f = (k: keyof ScreenerFilters) => (v: string) => onChange(k, v);
  const isActive = (v: string | undefined) => !!v && v !== ANY && v !== "" && v !== "any";

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      <IndicatorFilterCell
        name="Max. posiciones"
        value={filters.maxConcurrentPositions?.toString() ?? "unlimited"}
        options={MAX_POSITIONS_OPTIONS}
        onChange={(v) => onChange("maxConcurrentPositions", v)}
      />
      <IndicatorFilterCell
        name="Riesgo por trade"
        value={filters.riskPerTradePct?.toString() ?? ANY}
        options={RISK_OPTIONS}
        onChange={(v) => onChange("riskPerTradePct", v)}
      />
      <IndicatorFilterCell name="R/R mínimo" value={filters.minRR ?? ANY} options={RR_OPTIONS} onChange={f("minRR")} />
      <IndicatorFilterCell name="Lado sesgo" value={filters.uiQuickSide ?? ANY} options={QUICK_SIDE_OPTIONS} onChange={f("uiQuickSide")} />
      <IndicatorFilterCell name="Apalancamiento max." value={filters.maxLeverage ?? ANY} options={LEVERAGE_OPTIONS} onChange={f("maxLeverage")} />
      <IndicatorFilterCell name="Max. trades/día" value={filters.maxTradesPerDay ?? ANY} options={MAX_TRADES_PER_DAY_OPTIONS} onChange={f("maxTradesPerDay")} />
      <IndicatorFilterCell name="Obj. profit diario" value={filters.dailyProfitTargetPct ?? ANY} options={DAILY_PROFIT_TARGET_OPTIONS} onChange={f("dailyProfitTargetPct")} />
      <IndicatorFilterCell name="Pérd. max. diaria" value={filters.maxDailyLossPct ?? ANY} options={DAILY_LOSS_LIMIT_OPTIONS} onChange={f("maxDailyLossPct")} />
      <IndicatorFilterCell name="Trailing drawdown" value={filters.trailingDrawdownPct ?? ANY} options={TRAILING_DRAWDOWN_OPTIONS} onChange={f("trailingDrawdownPct")} />
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────

export function EquityFilterPanel({
  variant,
  filters,
  onChange,
  scanning,
  onScan,
  activeFilterCount,
  previewCount,
  scanSummary,
  headerExtra,
  postScanFocus = false,
}: EquityFilterPanelProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>("descriptivo");
  const [collapsed, setCollapsed] = useState(false);
  const [savedProfiles, setSavedProfiles] = useState<SavedScreenerProfile[]>([]);
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileNote, setProfileNote] = useState<string | null>(null);

  const refreshProfiles = useCallback(() => {
    setSavedProfiles(listSavedScreenerProfiles(variant));
  }, [variant]);

  useEffect(() => {
    refreshProfiles();
  }, [refreshProfiles]);

  useEffect(() => {
    if (postScanFocus) {
      setCollapsed(true);
    }
  }, [postScanFocus]);

  const filterTabs = useMemo(
    () => (variant === "multi" ? TABS.filter((tab) => tab.id !== "fundamental") : TABS),
    [variant],
  );

  useEffect(() => {
    if (variant === "multi" && activeTab === "fundamental") {
      setActiveTab("descriptivo");
    }
  }, [variant, activeTab]);

  function setField(k: keyof ScreenerFilters, v: string) {
    onChange({ ...filters, [k]: v } as ScreenerFilters);
    setActiveSavedId(null);
  }

  function patchFilters(partial: Partial<ScreenerFilters>) {
    onChange({ ...filters, ...partial } as ScreenerFilters);
    setActiveSavedId(null);
  }

  function loadSavedProfile(profile: SavedScreenerProfile) {
    onChange(normalizeScreenerFilters(profile.filters));
    setActiveSavedId(profile.id);
    setProfileName(profile.name);
    setProfileNote(`Cargado: ${profile.name}`);
    window.setTimeout(() => setProfileNote(null), 2200);
  }

  function handleSaveProfile() {
    const saved = saveScreenerProfile(variant, profileName, filters);
    if (!saved) {
      setProfileNote("Escribe un nombre");
      window.setTimeout(() => setProfileNote(null), 2200);
      return;
    }
    refreshProfiles();
    setActiveSavedId(saved.id);
    setProfileName(saved.name);
    setProfileNote(`Guardado: ${saved.name}`);
    window.setTimeout(() => setProfileNote(null), 2200);
  }

  function handleDeleteProfile() {
    if (!activeSavedId) {
      return;
    }
    deleteScreenerProfile(variant, activeSavedId);
    setActiveSavedId(null);
    refreshProfiles();
    setProfileNote("Búsqueda eliminada");
    window.setTimeout(() => setProfileNote(null), 2200);
  }

  function resetFilters() {
    onChange(DEFAULT_SCREENER_FILTERS);
    setActiveSavedId(null);
    setProfileName("");
  }

  const tabContent: Record<FilterTab, ReactNode> = {
    descriptivo: (
      <DescriptivoTab variant={variant} filters={filters} onChange={setField} patchFilters={patchFilters} />
    ),
    fundamental: <FundamentalTab filters={filters} onChange={setField} />,
    tecnico: <TecnicoTab filters={filters} onChange={setField} patchFilters={patchFilters} />,
    patrones: <PatronesTab filters={filters} onChange={setField} />,
  };

  const scanStatusLine = !scanSummary?.hasScanned ? (
    <span>
      Marco <span className="font-semibold text-zinc-300">{SCREENER_TIMEFRAME_LABELS[filters.timeframe]}</span>
      {" · "}
      <span className="text-zinc-500">{previewCount} pasarían ahora (estimación)</span>
      {" — pulsa "}
      <span className="font-semibold text-amber-200/90">Ejecutar Cribado</span>
    </span>
  ) : previewCount > 0 ? (
    <span className="text-zinc-400">
      <span className="font-bold text-[#00ff87]">{previewCount}</span> activos pasaron los filtros ·{" "}
      {scanSummary.elegidasCount} entregadas
    </span>
  ) : (
    <span>0 activos pasaron — ajusta criterios y vuelve a ejecutar</span>
  );

  return (
    <div className="w-full shrink-0 border-b border-white/[0.06] bg-[#0b0b0f]">

      {/* ── Arriba: perfiles + acciones ── */}
      <div className="border-b border-white/[0.08] bg-gradient-to-b from-[#0e0e14] to-[#0b0b0f] px-4 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.25)]">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl border border-[#6e6ea8]/40 bg-[#13131a]/80 p-2">
            <div className="flex min-w-0 flex-1 flex-col gap-2 md:flex-row md:items-center">
              <div className="flex shrink-0 items-center gap-2 md:border-r md:border-white/[0.06] md:pr-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md border border-amber-500/28 bg-amber-500/10 text-amber-200">
                  <Bookmark className="h-3.5 w-3.5" strokeWidth={2.25} />
                </span>
                <div className="leading-tight">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-300">Mis búsquedas</p>
                  <p className="text-[10px] text-zinc-600">Perfiles guardados</p>
                </div>
              </div>

              <div className="scrollbar-thin flex min-h-[1.75rem] min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
                {savedProfiles.length === 0 ? (
                  <span className="flex items-center gap-1.5 text-[11px] text-zinc-600">
                    <FolderOpen className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    Sin perfiles guardados
                  </span>
                ) : (
                  savedProfiles.map((profile) => {
                    const on = activeSavedId === profile.id;
                    return (
                      <button
                        key={profile.id}
                        type="button"
                        onClick={() => loadSavedProfile(profile)}
                        className={`shrink-0 truncate rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                          on
                            ? "max-w-[11rem] border-[#00ff87]/55 bg-[#00ff87]/12 text-[#b8ffe0]"
                            : `max-w-[9rem] border-[#6e6ea8]/55 bg-[#0b0b10] text-zinc-400 hover:border-zinc-500/80 ${TEXT_GOLD_HOVER}`
                        }`}
                        title={profile.name}
                      >
                        {profile.name}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveProfile();
                  }}
                  placeholder="Nombre del perfil…"
                  className="h-9 min-w-[8rem] flex-1 rounded-lg border border-[#6e6ea8]/55 bg-[#0b0b0f] px-2.5 text-[11px] text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-amber-500/40 sm:w-36 sm:flex-none"
                />
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  title="Guardar filtros actuales"
                  className="flex h-9 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 text-[11px] font-semibold text-amber-50"
                >
                  <Save className="h-3.5 w-3.5" strokeWidth={2.25} />
                  Guardar
                </button>
                {activeSavedId ? (
                  <button
                    type="button"
                    onClick={handleDeleteProfile}
                    title="Eliminar búsqueda guardada"
                    className="flex h-9 items-center justify-center rounded-lg border border-zinc-700/80 bg-[#0b0b0f] px-2.5 text-zinc-500 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
            {profileNote ? <p className="text-[10px] font-medium text-[#00ff87]/90">{profileNote}</p> : null}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 lg:shrink-0">
            <span
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tabular-nums ${
                activeFilterCount > 0
                  ? "border-[#00ff87]/40 bg-[#00ff87]/10 text-[#9dffd0]"
                  : "border-[#6e6ea8]/50 bg-[#131318] text-zinc-500"
              }`}
            >
              {activeFilterCount} filtros activos
            </span>
            <button
              type="button"
              onClick={resetFilters}
              title="Limpiar filtros"
              className={`flex h-9 items-center gap-1 rounded-lg border border-[#6e6ea8]/55 bg-[#131318] px-3 text-[11px] text-zinc-300 hover:border-zinc-500 ${TEXT_GOLD_HOVER}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpiar
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className={`flex h-9 items-center gap-1 rounded-lg border border-[#6e6ea8]/55 bg-[#131318] px-3 text-[11px] text-zinc-300 hover:border-zinc-500 ${TEXT_GOLD_HOVER}`}
            >
              {collapsed ? "▼ Expandir" : "▲ Colapsar"}
            </button>
          </div>
        </div>
      </div>

      {/* ── Marco temporal (fijo fuera de Cuenta) ── */}
      <div className="border-b border-white/[0.05] bg-[#0d0d12] px-4 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">Marco temporal</p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Marco temporal del cribado">
            {SCREENER_SCAN_TIMEFRAMES.map((tf) => {
              const on = filters.timeframe === tf;
              return (
                <button
                  key={tf}
                  type="button"
                  onClick={() => patchFilters({ timeframe: tf as ScreenerScanTimeframe })}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition ${
                    on
                      ? "border-[#00ff87]/50 bg-[#00ff87]/12 text-[#c8ffe8]"
                      : `border-[#6e6ea8]/45 bg-[#13131a] text-zinc-400 hover:border-zinc-500 ${TEXT_GOLD_HOVER}`
                  }`}
                  aria-pressed={on}
                >
                  {SCREENER_TIMEFRAME_LABELS[tf]}
                </button>
              );
            })}
          </div>
          <Link
            href="/perfil?tab=trading"
            className="ml-auto flex items-center gap-1.5 rounded-md border border-[#00ff87]/40 bg-[#00ff87]/8 px-3 py-1 text-[11px] font-bold text-[#00e87a] transition hover:border-[#00ff87]/70 hover:bg-[#00ff87]/15 hover:text-[#c8ffe8]"
            title="Configurar tu perfil de trading"
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
            Cuenta trading
          </Link>
        </div>
      </div>

      {/* ── Categorías de filtro ── */}
      <div className="border-b border-white/[0.05] bg-gradient-to-b from-[#14141c] to-[#0b0b0f] px-4 py-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/45">
            Criterios del cribado
          </p>
          {headerExtra ? <div className="flex items-center gap-1.5">{headerExtra}</div> : null}
        </div>
        <div
          className={`grid grid-cols-2 gap-1.5 sm:grid-cols-3 ${filterTabs.length >= 5 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}
          role="tablist"
          aria-label="Categorías de filtros"
        >
          {filterTabs.map((tab) => {
            const on = activeTab === tab.id && !collapsed;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setActiveTab(tab.id);
                  setCollapsed(false);
                }}
                className={`avizor-filter-galleta rounded-lg border px-2.5 py-2 text-left transition-[transform,box-shadow,border-color,background] duration-200 ease-out hover:z-[1] hover:scale-[1.03] active:scale-[0.99] ${
                  on
                    ? "border-[#00ff87]/50 bg-[#00ff87]/10 text-white shadow-[0_0_16px_rgba(0,255,135,0.1)] hover:border-[#00ff87]/70 hover:bg-[#00ff87]/16 hover:shadow-[0_0_28px_rgba(0,255,135,0.22)]"
                    : "border-amber-500/22 bg-gradient-to-b from-amber-500/[0.08] to-[#13131a] text-amber-100/65 hover:border-amber-400/45 hover:from-amber-500/[0.14] hover:to-[#1a1a24] hover:shadow-[0_0_24px_rgba(251,191,36,0.14)]"
                }`}
              >
                <span className={`block text-[12px] font-semibold tracking-wide ${on ? "text-[#d4ffe8]" : ""}`}>
                  {tab.label}
                </span>
                <span className={`mt-0.5 block text-[9px] ${on ? "text-[#00ff87]/75" : "text-amber-200/35"}`}>
                  {on ? "Activo" : "Configurar"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Grid de filtros (colapsable) ── */}
      {!collapsed ? (
        <div className="px-4 py-3">
          {tabContent[activeTab]}
        </div>
      ) : (
        <div className="px-4 py-2.5 text-center text-[11px] text-zinc-500">
          Panel colapsado — expande para editar criterios.
        </div>
      )}

      {/* ── Cribado centrado ── */}
      <div className="flex flex-col items-center border-t border-white/[0.06] bg-[#0a0a0e]/80 px-4 py-4">
        <button
          type="button"
          onClick={onScan}
          disabled={scanning}
          className={`${BTN_GOLD_METAL} flex h-12 min-w-[14rem] items-center justify-center gap-2 rounded-xl px-8 text-[14px] font-bold tracking-wide`}
        >
          {scanning ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-amber-950/25 border-t-amber-950/90" />
              Escaneando…
            </>
          ) : (
            <>
              <ScanLine className="h-5 w-5" strokeWidth={2.25} />
              Ejecutar Cribado
            </>
          )}
        </button>
        <p className="mt-2 max-w-lg text-center text-[11px] text-zinc-500">{scanStatusLine}</p>
      </div>
    </div>
  );
}
