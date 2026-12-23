"use client";

import { TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import {
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Loader2,
  RotateCcw,
  Save,
  ScanLine,
  Search,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useState, useRef, type ReactNode } from "react";
import type { ScreenerScanSummary } from "@/hooks/useScreenerScan";
import { captureAppReturnHref, chartUrlForTicker } from "@/lib/screenerResultsSession";
import { DualInput } from "@/components/screener/filters/DualInput";
import type { FilterVariant } from "@/lib/mockScreenerData";
import {
  ANY,
  ANALYST_OPTIONS,
  BETA_OPTIONS,
  BB_OPTIONS,
  CANDLE_OPTIONS,
  CAP_OPTIONS,
  CHANGE_FROM_OPEN_OPTIONS,
  CHANGE_TODAY_OPTIONS,
  CHART_PATTERN_OPTIONS,
  COUNTRY_OPTIONS,
  CURRENT_RATIO_OPTIONS,
  DAILY_LOSS_LIMIT_OPTIONS,
  DAILY_PROFIT_TARGET_OPTIONS,
  DEBT_EQUITY_OPTIONS,
  DIVIDEND_OPTIONS,
  DIVERGENCE_OPTIONS,
  EARNINGS_OPTIONS,
  EMA50200_OPTIONS,
  EMA921_OPTIONS,
  EPS_GROWTH_OPTIONS,
  FIBONACCI_OPTIONS,
  FLOAT_OPTIONS,
  FORWARD_PE_OPTIONS,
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
  RR_OPTIONS,
  RISK_OPTIONS,
  ROA_OPTIONS,
  ROE_OPTIONS,
  ROI_OPTIONS,
  RSI_OPTIONS,
  STOCH_OPTIONS,
  ADX_OPTIONS,
  CCI_OPTIONS,
  WILLIAMS_OPTIONS,
  RVOL_OPTIONS,
  SALES_GROWTH_OPTIONS,
  SECTOR_OPTIONS,
  SHORT_FLOAT_OPTIONS,
  SQUEEZE_OPTIONS,
  SUPERTREND_OPTIONS,
  TARGET_PRICE_OPTIONS,
  TRAILING_DRAWDOWN_OPTIONS,
  QUICK_MOVE_MIN_OPTIONS,
  QUICK_MOVE_WINDOW_OPTIONS,
  QUICK_SIDE_OPTIONS,
  QUICK_SMA_OPTIONS,
  QUICK_VOLUME_OPTIONS,
  UNIVERSE_OPTIONS,
  VOLATILITY_OPTIONS,
  VWAP_OPTIONS,
} from "@/lib/screenerFilterOptions";
import { syncQuickMoveFields, isQuickMoveFilterActive } from "@/lib/screenerQuickFilters";
import {
  DEFAULT_SCREENER_FILTERS,
  normalizeScreenerFilters,
  parseAccountBalanceUsd,
  PRESET_STORAGE_KEY,
  type AccountMode,
  type AccountRiskCaps,
  type AvizorStateFilter,
  type RewardRiskOption,
  type RiskPerTradeOption,
  type ScreenerFilters,
  type QuickMoveWindow,
  type QuickSmaFilter,
  type QuickTradeSide,
  type ScreenerDeliveryCount,
  coerceDeliveryCount,
  screenerTimeframesPorVariante,
} from "@/lib/screenerEngine";

// ─── Props ────────────────────────────────────────────────────────────────────

interface EquityFilterSidebarProps {
  variant: FilterVariant;
  filters: ScreenerFilters;
  onChange: (next: ScreenerFilters) => void;
  scanning: boolean;
  onScan: () => void;
  activeFilterCount: number;
  previewCount: number;
  timeframe: ScreenerFilters["timeframe"];
  scanSummary: ScreenerScanSummary;
  headerExtra?: ReactNode;
}

// ─── Micro componentes ────────────────────────────────────────────────────────

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative shrink-0 rounded-full transition-colors ${
        checked ? "bg-emerald-600" : "bg-[var(--border)]"
      }`}
      style={{ width: 28, height: 16 }}
    >
      <span
        className="absolute rounded-full bg-white shadow transition-transform"
        style={{
          width: 12,
          height: 12,
          top: 2,
          left: checked ? 14 : 2,
          transition: "left 0.15s",
        }}
      />
    </button>
  );
}

function CompactSelect({
  value,
  options,
  onChange,
  disabled,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="h-7 w-full cursor-pointer appearance-none rounded border border-[#ddd8c4]/60 bg-[var(--background)] px-2 text-[11px] text-[#2a2418] outline-none transition hover:border-[#ddd8c4] focus:border-zinc-500 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 py-[3px]">
      <span className="min-w-0 flex-1 truncate text-[11px] text-zinc-500">{label}</span>
      <div className="w-[118px] shrink-0">{children}</div>
    </div>
  );
}

function SectionHeader({
  label,
  count,
  open,
  onToggle,
  colorClass,
  dotClass,
}: {
  label: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  colorClass: string;
  dotClass: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center gap-2 py-2 text-left"
    >
      <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
      <span className={`flex-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${colorClass}`}>
        {label}
      </span>
      {count > 0 && (
        <span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold ${colorClass}`} style={{ borderColor: "currentColor", opacity: 0.8 }}>
          {count}
        </span>
      )}
      {open ? (
        <ChevronDown className={`h-3.5 w-3.5 ${colorClass} opacity-70`} />
      ) : (
        <ChevronRight className={`h-3.5 w-3.5 ${colorClass} opacity-70`} />
      )}
    </button>
  );
}

function AccountRow({
  label,
  enabled,
  onToggle,
  children,
}: {
  label: string;
  enabled: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className={`flex items-center gap-2 py-[3px] transition-opacity ${enabled ? "" : "opacity-40"}`}>
      <Toggle checked={enabled} onChange={onToggle} />
      <span className="w-[68px] shrink-0 text-[11px] text-zinc-500">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isActive(value: string): boolean {
  return value !== ANY && value !== "" && value !== "any";
}

function formatUsdCompact(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(0)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

const DELIVERY_OPTIONS = [5, 7, 10, 15, 20] as const;


const NAMED_PRESETS: { id: string; label: string; filters: Partial<import("@/lib/screenerEngine").ScreenerFilters> }[] = [
  { id: "pre-breakout", label: "Pre-Breakout", filters: { uiSqueeze: "on", uiEma50200: "over200", uiRsi: "near-ob", avizorState: "pre-alert" } },
  { id: "golden-cross", label: "Golden Cross", filters: { uiEma50200: "golden", uiRsi: "neutral", uiCapBand: "large" } },
  { id: "rebote", label: "Rebote", filters: { uiRsi: "os", uiSupertrend: "near-up", avizorState: "pre-alert" } },
  { id: "squeeze", label: "Squeeze", filters: { uiSqueeze: "fire", uiRvol: "2", uiEma921: "9over21" } },
];

// ─── Componente principal ─────────────────────────────────────────────────────

export function EquityFilterSidebar({
  variant,
  filters,
  onChange,
  scanning,
  onScan,
  activeFilterCount,
  previewCount,
  timeframe,
  scanSummary,
  headerExtra,
}: EquityFilterSidebarProps) {
  const [openBasico, setOpenBasico] = useState(true);
  const [openTecnico, setOpenTecnico] = useState(true);
  const [openFundamental, setOpenFundamental] = useState(false);
  const [openPatrones, setOpenPatrones] = useState(false);
  const [openCuenta, setOpenCuenta] = useState(false);

  const [moreBasico, setMoreBasico] = useState(false);
  const [moreTecnico, setMoreTecnico] = useState(false);
  const [moreFundamental, setMoreFundamental] = useState(false);

  const [enableSaldo, setEnableSaldo] = useState(true);
  const [enableRR, setEnableRR] = useState(filters.minRR !== "1:1");
  const [enableRisk, setEnableRisk] = useState(filters.riskPerTradePct !== 5);
  const [enablePositions, setEnablePositions] = useState(
    filters.maxConcurrentPositions !== "unlimited",
  );
  const [enableDailyLoss, setEnableDailyLoss] = useState(false);
  const [enableTrades, setEnableTrades] = useState(false);
  const [enableDailyTarget, setEnableDailyTarget] = useState(false);
  const [enableLeverage, setEnableLeverage] = useState(false);
  const [enableTrailing, setEnableTrailing] = useState(false);
  const [moreTecnicoExt, setMoreTecnicoExt] = useState(false);
  const [moreFundamentalExt, setMoreFundamentalExt] = useState(false);

  const [search, setSearch] = useState("");
  const [presetNote, setPresetNote] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  function patch(partial: Partial<ScreenerFilters>) {
    onChange({ ...filters, ...partial });
  }

  function savePreset() {
    window.localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(filters));
    setPresetNote("✓ Guardado");
    setTimeout(() => setPresetNote(null), 1800);
  }

  function loadPreset() {
    const raw = window.localStorage.getItem(PRESET_STORAGE_KEY);
    if (!raw) { setPresetNote("Sin preset"); setTimeout(() => setPresetNote(null), 1800); return; }
    try {
      onChange(normalizeScreenerFilters(JSON.parse(raw) as ScreenerFilters));
      setPresetNote("✓ Cargado");
    } catch { setPresetNote("Preset inválido"); }
    setTimeout(() => setPresetNote(null), 1800);
  }

  function reset() {
    onChange(DEFAULT_SCREENER_FILTERS);
    setActivePreset(null);
    setPresetNote("↺ Reset");
    setTimeout(() => setPresetNote(null), 1800);
  }

  function applyPreset(preset: typeof NAMED_PRESETS[0]) {
    const next = normalizeScreenerFilters({ ...filters, ...preset.filters });
    onChange(next);
    setActivePreset(preset.id);
  }

  function patchFundedRisk(next: AccountRiskCaps) {
    patch({ fundedRisk: next });
  }

  const balanceRaw =
    filters.accountMode === "funded"
      ? filters.fundedAccountBalance
      : filters.personalAccountBalance;

  const balanceNum = parseAccountBalanceUsd(balanceRaw);

  function setBalance(value: string) {
    if (filters.accountMode === "funded") {
      patch({ fundedAccountBalance: value });
    } else {
      patch({ personalAccountBalance: value });
    }
  }

  const priceMin = filters.minPrice.trim() === "" ? null : Number(filters.minPrice);
  const priceMax = filters.maxPrice.trim() === "" ? null : Number(filters.maxPrice);

  const countBasico = [
    filters.minPrice !== "" || filters.maxPrice !== "",
    isActive(filters.uiQuickVolume),
    isActive(filters.uiUniverse),
    isActive(filters.uiSector),
    isActive(filters.uiCapBand),
    isActive(filters.uiChangeToday),
    isActive(filters.uiQuickSide),
    isActive(filters.uiQuickSma),
    isQuickMoveFilterActive(filters),
  ].filter(Boolean).length;

  const countTecnico = [
    isActive(filters.uiRsi),
    isActive(filters.uiSupertrend),
    isActive(filters.uiEma921),
    isActive(filters.uiEma50200),
    isActive(filters.uiQuickSma),
    isActive(filters.uiBollinger),
    isActive(filters.uiStoch),
    isActive(filters.uiWilliams),
    isActive(filters.uiCci),
    isActive(filters.uiAdx),
    isActive(filters.uiRvol),
    isActive(filters.uiMacd),
    isActive(filters.uiVwap),
    isActive(filters.uiIchimoku),
    isActive(filters.uiVolatility),
    isActive(filters.uiMarketStructure),
    isActive(filters.uiOrderBlock),
  ].filter(Boolean).length;

  const countFundamental = [
    isActive(filters.uiBeta),
    isActive(filters.uiSqueeze),
    isActive(filters.uiPerformancePeriod),
    isActive(filters.uiPe),
    isActive(filters.uiForwardPe),
    isActive(filters.uiPeg),
    isActive(filters.uiPs),
    isActive(filters.uiPb),
    isActive(filters.uiRoe),
    isActive(filters.uiRoa),
    isActive(filters.uiGrossMargin),
    isActive(filters.uiNetMargin),
    isActive(filters.uiDebtEquity),
    isActive(filters.uiEpsGrowth),
    isActive(filters.uiSalesGrowth),
    isActive(filters.uiFloat),
    isActive(filters.uiEarnings),
    isActive(filters.uiShortFloat),
    isActive(filters.uiTargetPrice),
    isActive(filters.uiDividend),
    isActive(filters.uiAnalyst),
  ].filter(Boolean).length;

  const countPatrones = [
    isActive(filters.uiChartPattern),
    isActive(filters.uiDivergence),
    isActive(filters.uiCandle),
    filters.avizorState !== "any",
  ].filter(Boolean).length;

  const q = search.toLowerCase().trim();
  function matches(label: string): boolean {
    return q === "" || label.toLowerCase().includes(q);
  }

  // Multiactivo (24 h) ofrece además 6H y 12H; en acciones esas velas serían
  // idénticas al 4H porque la sesión USA dura solo 6,5 horas.
  const TF_PILLS = screenerTimeframesPorVariante(variant);

  return (
    <aside className="flex h-full w-full min-h-0 flex-col overflow-hidden bg-[var(--background)] text-sm">
      {/* ── CABECERA ────────────────────────────────────── */}
      <div className="shrink-0 border-b border-[#ddd8c4]/50 bg-[var(--panel)] px-3 pt-3 pb-2">
        <div className="mb-2 flex items-center gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-accent-500/60">
            Avizor · Screener
          </span>
          <div className="ml-auto flex gap-1">
            {[
              { icon: <Save className="h-3 w-3" />, action: savePreset, title: "Guardar preset" },
              { icon: <FolderOpen className="h-3 w-3" />, action: loadPreset, title: "Cargar preset" },
              { icon: <RotateCcw className="h-3 w-3" />, action: reset, title: "Reset filtros" },
            ].map((btn, i) => (
              <button
                key={i}
                type="button"
                onClick={btn.action}
                title={btn.title}
                className="flex h-6 w-6 items-center justify-center rounded border border-[#ddd8c4]/60 bg-[var(--panel)] text-zinc-600 transition hover:border-[#ddd8c4] hover:text-[#2a2418]"
              >
                {btn.icon}
              </button>
            ))}
          </div>
        </div>

        {presetNote && (
          <p className="mb-1.5 text-center text-[10px] text-accent-400">{presetNote}</p>
        )}

        {/* Búsqueda */}
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-600" />
          <input
            type="text"
            placeholder="Buscar filtro…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-full rounded border border-[#ddd8c4]/60 bg-[var(--background)] pl-8 pr-7 text-[11px] text-[#8a7a60] placeholder-zinc-700 outline-none transition focus:border-[#ddd8c4]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-[#8a7a60]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Pills preset */}
        <div className="mb-2 flex flex-wrap gap-1">
          {NAMED_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className={`h-6 rounded px-2 text-[9px] font-semibold transition ${
                activePreset === p.id
                  ? "bg-emerald-100 text-emerald-700 border border-emerald-500/40"
                  : "border border-[#ddd8c4]/60 bg-[var(--panel)]/50 text-zinc-600 hover:border-[#ddd8c4] hover:text-[#8a7a60]"
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={savePreset}
            title="Guardar filtros actuales como preset"
            className="h-6 rounded border border-dashed border-[#ddd8c4]/60 px-2 text-[9px] text-zinc-700 hover:border-[#ddd8c4] hover:text-[#8a7a60] transition"
          >
            + Guardar
          </button>
        </div>

        {/* Pills timeframe */}
        <div className="flex gap-1">
          {TF_PILLS.map((tf) => {
            const active = filters.timeframe === tf;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => patch({ timeframe: tf })}
                className={`h-6 flex-1 rounded text-[10px] font-semibold transition ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "bg-[var(--panel)] text-zinc-600 hover:bg-[var(--border)] hover:text-[#8a7a60]"
                }`}
              >
                {tf}
              </button>
            );
          })}
        </div>

        {headerExtra ? <div className="mt-2">{headerExtra}</div> : null}
      </div>

      {/* ── SECCIONES SCROLLABLES ──────────────────────── */}
      <div className="scrollbar-thin scrollbar-track-transparent scrollbar-thumb-zinc-800/60 min-h-0 flex-1 overflow-y-auto">

        {/* ══ CUENTA / FONDEO ═════════════════════════════ */}
        <div className="border-b border-[#ddd8c4]/50 px-3">
          <button
            type="button"
            onClick={() => setOpenCuenta((v) => !v)}
            className="flex w-full items-center gap-2 py-2 text-left"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#8a7a60]" />
            <span className="flex-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              Cuenta / Fondeo
            </span>
            <span className="text-[10px] text-zinc-600">
              {filters.accountMode === "personal" ? "Personal" : "Fondeo"}
            </span>
            {openCuenta ? (
              <ChevronDown className="h-3.5 w-3.5 text-zinc-600" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
            )}
          </button>

          {openCuenta && (
            <div className="pb-3">
              <div className="mb-3 flex gap-1">
                {(["personal", "funded"] as const).map((mode) => {
                  const active = filters.accountMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => patch({ accountMode: mode })}
                      className={`h-7 flex-1 rounded border text-[10px] font-medium transition ${
                        active
                          ? "border-emerald-500/40 bg-emerald-600/10 text-emerald-700"
                          : "border-[#ddd8c4]/60 bg-[var(--panel)]/50 text-zinc-600 hover:text-[#8a7a60]"
                      }`}
                    >
                      {mode === "personal" ? "Personal" : "Fondeo"}
                    </button>
                  );
                })}
              </div>

              <AccountRow label="Saldo" enabled={enableSaldo} onToggle={() => setEnableSaldo((v) => !v)}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-600">$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={balanceRaw}
                    onChange={(e) => setBalance(e.target.value)}
                    disabled={!enableSaldo}
                    className="h-7 w-full rounded border border-[#ddd8c4]/60 bg-[var(--background)] pl-5 pr-2 text-[11px] text-[#2a2418] outline-none transition focus:border-[#ddd8c4] disabled:opacity-40"
                  />
                </div>
                {enableSaldo && balanceNum != null && (
                  <p className="mt-0.5 text-[9px] text-zinc-700">1% = {formatUsdCompact(balanceNum * 0.01)}</p>
                )}
              </AccountRow>

              <AccountRow label="R:B mín." enabled={enableRR} onToggle={() => { const n = !enableRR; setEnableRR(n); if (!n) patch({ minRR: "1:1" }); }}>
                <CompactSelect value={filters.minRR} options={RR_OPTIONS} onChange={(v) => patch({ minRR: v as RewardRiskOption })} disabled={!enableRR} />
              </AccountRow>

              <AccountRow label="Riesgo/trade" enabled={enableRisk} onToggle={() => { const n = !enableRisk; setEnableRisk(n); if (!n) patch({ riskPerTradePct: 5 }); }}>
                <CompactSelect value={String(filters.riskPerTradePct)} options={RISK_OPTIONS} onChange={(v) => patch({ riskPerTradePct: Number(v) as RiskPerTradeOption })} disabled={!enableRisk} />
              </AccountRow>

              <AccountRow label="Posic. máx." enabled={enablePositions} onToggle={() => { const n = !enablePositions; setEnablePositions(n); if (!n) patch({ maxConcurrentPositions: "unlimited" }); }}>
                <CompactSelect value={filters.maxConcurrentPositions} options={MAX_POSITIONS_OPTIONS} onChange={(v) => patch({ maxConcurrentPositions: v })} disabled={!enablePositions} />
              </AccountRow>

              <label className="mt-2 flex cursor-pointer items-center gap-2 py-[3px]">
                <input
                  type="checkbox"
                  checked={filters.skipHighImpactNews}
                  onChange={(e) => patch({ skipHighImpactNews: e.target.checked })}
                  className="h-3.5 w-3.5 shrink-0 rounded border border-[#ddd8c4] accent-emerald-600"
                />
                <span className="text-[11px] text-zinc-600">Evitar noticias alto impacto</span>
              </label>

              {/* Campos adicionales cuenta */}
              <AccountRow label="Pérd./día máx." enabled={enableDailyLoss} onToggle={() => { const n = !enableDailyLoss; setEnableDailyLoss(n); if (!n) patch({ maxDailyLossPct: "any" }); }}>
                <CompactSelect value={filters.maxDailyLossPct} options={DAILY_LOSS_LIMIT_OPTIONS} onChange={(v) => patch({ maxDailyLossPct: v })} disabled={!enableDailyLoss} />
              </AccountRow>

              <AccountRow label="Ops. máx./día" enabled={enableTrades} onToggle={() => { const n = !enableTrades; setEnableTrades(n); if (!n) patch({ maxTradesPerDay: "any" }); }}>
                <CompactSelect value={filters.maxTradesPerDay} options={MAX_TRADES_PER_DAY_OPTIONS} onChange={(v) => patch({ maxTradesPerDay: v })} disabled={!enableTrades} />
              </AccountRow>

              <AccountRow label="Obj. diario" enabled={enableDailyTarget} onToggle={() => { const n = !enableDailyTarget; setEnableDailyTarget(n); if (!n) patch({ dailyProfitTargetPct: "any" }); }}>
                <CompactSelect value={filters.dailyProfitTargetPct} options={DAILY_PROFIT_TARGET_OPTIONS} onChange={(v) => patch({ dailyProfitTargetPct: v })} disabled={!enableDailyTarget} />
              </AccountRow>

              <AccountRow label="Apalancamiento" enabled={enableLeverage} onToggle={() => { const n = !enableLeverage; setEnableLeverage(n); if (!n) patch({ maxLeverage: "1" }); }}>
                <CompactSelect value={filters.maxLeverage} options={LEVERAGE_OPTIONS} onChange={(v) => patch({ maxLeverage: v })} disabled={!enableLeverage} />
              </AccountRow>

              <AccountRow label="Trailing DD" enabled={enableTrailing} onToggle={() => { const n = !enableTrailing; setEnableTrailing(n); if (!n) patch({ trailingDrawdownPct: "any" }); }}>
                <CompactSelect value={filters.trailingDrawdownPct} options={TRAILING_DRAWDOWN_OPTIONS} onChange={(v) => patch({ trailingDrawdownPct: v })} disabled={!enableTrailing} />
              </AccountRow>

              {filters.accountMode === "funded" && (
                <div className="mt-3 rounded border border-[#ddd8c4]/60 bg-[var(--panel)]/20 px-2.5 py-2">
                  <p className="mb-2 text-[9px] uppercase tracking-widest text-zinc-700">Reglas fondeo</p>
                  <div className="space-y-3">
                    {[
                      {
                        key: "enforceTotalDrawdown" as const,
                        label: "DD máx. total",
                        valueKey: "maxDrawdownPct" as const,
                        min: 1, max: 20, step: 0.5,
                      },
                      {
                        key: "enforceDailyDrawdown" as const,
                        label: "DD máx. diario",
                        valueKey: "maxDailyDrawdownPct" as const,
                        min: 0.5, max: 10, step: 0.5,
                      },
                      {
                        key: "enforceMaxProfit" as const,
                        label: "Ganancia objetivo",
                        valueKey: "maxProfitPct" as const,
                        min: 2, max: 20, step: 0.5,
                      },
                    ].map((rule) => (
                      <div key={rule.key} className={`transition-opacity ${filters.fundedRisk[rule.key] ? "" : "opacity-40"}`}>
                        <div className="mb-1 flex items-center gap-2">
                          <Toggle
                            checked={filters.fundedRisk[rule.key]}
                            onChange={(v) => patchFundedRisk({ ...filters.fundedRisk, [rule.key]: v })}
                          />
                          <span className="flex-1 text-[10px] text-zinc-600">{rule.label}</span>
                          <span className="font-mono text-[10px] text-emerald-700">
                            {filters.fundedRisk[rule.valueKey]}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={rule.min}
                          max={rule.max}
                          step={rule.step}
                          value={filters.fundedRisk[rule.valueKey]}
                          disabled={!filters.fundedRisk[rule.key]}
                          onChange={(e) =>
                            patchFundedRisk({ ...filters.fundedRisk, [rule.key]: true, [rule.valueKey]: Number(e.target.value) })
                          }
                          className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[var(--border)] accent-emerald-600"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ══ BÁSICO ══════════════════════════════════════ */}
        <div className="border-b border-[#ddd8c4]/50 px-3">
          <SectionHeader
            label="Básico"
            count={countBasico}
            open={openBasico}
            onToggle={() => setOpenBasico((v) => !v)}
            colorClass="text-blue-400"
            dotClass="bg-blue-500"
          />
          {openBasico && (
            <div className="pb-3">
              {matches("precio") && (
                <div className="mb-2">
                  <p className="mb-1 text-[10px] text-zinc-700">Precio (USD)</p>
                  <DualInput
                    label=""
                    prefix="$"
                    min={priceMin}
                    max={priceMax}
                    onMinChange={(v) => patch({ minPrice: v == null ? "" : String(v) })}
                    onMaxChange={(v) => patch({ maxPrice: v == null ? "" : String(v) })}
                  />
                </div>
              )}
              {matches("volumen") && (
                <FilterRow label="Volumen mín.">
                  <CompactSelect value={filters.uiQuickVolume} options={QUICK_VOLUME_OPTIONS} onChange={(v) => patch({ uiQuickVolume: v })} />
                </FilterRow>
              )}
              {matches("sector") && (
                <FilterRow label="Sector">
                  <CompactSelect value={filters.uiSector} options={SECTOR_OPTIONS} onChange={(v) => patch({ uiSector: v })} />
                </FilterRow>
              )}
              {matches("capitalización") && (
                <FilterRow label="Capitalización">
                  <CompactSelect value={filters.uiCapBand} options={CAP_OPTIONS} onChange={(v) => patch({ uiCapBand: v })} />
                </FilterRow>
              )}
              {matches("mercado") && (
                <FilterRow label="Mercado (USA)">
                  <CompactSelect value={filters.uiUniverse} options={UNIVERSE_OPTIONS} onChange={(v) => patch({ uiUniverse: v })} />
                </FilterRow>
              )}

              {moreBasico || isActive(filters.uiChangeToday) ? (
                matches("cambio") && (
                  <FilterRow label="Cambio hoy">
                    <CompactSelect value={filters.uiChangeToday} options={CHANGE_TODAY_OPTIONS} onChange={(v) => patch({ uiChangeToday: v })} />
                  </FilterRow>
                )
              ) : null}

              {moreBasico || isActive(filters.uiQuickSide) ? (
                matches("sesgo") && (
                  <FilterRow label="Sesgo operativo">
                    <CompactSelect value={filters.uiQuickSide} options={QUICK_SIDE_OPTIONS} onChange={(v) => patch({ uiQuickSide: v as QuickTradeSide })} />
                  </FilterRow>
                )
              ) : null}

              {moreBasico || isActive(filters.uiQuickSma) ? (
                matches("sma") && (
                  <FilterRow label="SMA / medias">
                    <CompactSelect value={filters.uiQuickSma} options={QUICK_SMA_OPTIONS} onChange={(v) => patch({ uiQuickSma: v as QuickSmaFilter })} />
                  </FilterRow>
                )
              ) : null}

              {moreBasico || isQuickMoveFilterActive(filters) ? (
                matches("movimiento") && (
                  <div className="py-[3px]">
                    <p className="mb-1 text-[10px] text-zinc-700">Movimiento · ventana + mín.</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <CompactSelect
                        value={filters.uiQuickMoveWindow}
                        options={QUICK_MOVE_WINDOW_OPTIONS}
                        onChange={(v) => patch(syncQuickMoveFields(filters, { window: v as QuickMoveWindow }))}
                      />
                      <CompactSelect
                        value={filters.uiQuickMoveMinPct}
                        options={QUICK_MOVE_MIN_OPTIONS}
                        onChange={(v) => patch(syncQuickMoveFields(filters, { minPct: v }))}
                      />
                    </div>
                    {isQuickMoveFilterActive(filters) && (
                      <p className="mt-1 text-[9px] text-blue-400/70">
                        |Δ| ≥ {filters.uiQuickMoveMinPct}% en {filters.uiQuickMoveWindow.toUpperCase()}
                      </p>
                    )}
                  </div>
                )
              ) : null}

              {!moreBasico && q === "" && (
                <button type="button" onClick={() => setMoreBasico(true)} className="mt-1 w-full rounded py-1 text-[10px] text-zinc-700 hover:text-blue-400 transition">
                  + Más filtros básicos (Cambio, Sesgo, SMA, Movimiento)
                </button>
              )}
            </div>
          )}
        </div>

        {/* ══ TÉCNICO ═════════════════════════════════════ */}
        <div className="border-b border-[#ddd8c4]/50 px-3">
          <SectionHeader
            label="Técnico"
            count={countTecnico}
            open={openTecnico}
            onToggle={() => setOpenTecnico((v) => !v)}
            colorClass="text-accent-400"
            dotClass="bg-accent-500"
          />
          {openTecnico && (
            <div className="pb-3">
              {matches("rsi") && (
                <FilterRow label="RSI (14)">
                  <CompactSelect value={filters.uiRsi} options={RSI_OPTIONS} onChange={(v) => patch({ uiRsi: v })} />
                </FilterRow>
              )}
              {matches("supertrend") && (
                <FilterRow label="Supertrend">
                  <CompactSelect value={filters.uiSupertrend} options={SUPERTREND_OPTIONS} onChange={(v) => patch({ uiSupertrend: v })} />
                </FilterRow>
              )}
              {matches("ema 9") && (
                <FilterRow label="EMA 9/21">
                  <CompactSelect value={filters.uiEma921} options={EMA921_OPTIONS} onChange={(v) => patch({ uiEma921: v })} />
                </FilterRow>
              )}
              {matches("ema 5") && (
                <FilterRow label="EMA 50/200">
                  <CompactSelect value={filters.uiEma50200} options={EMA50200_OPTIONS} onChange={(v) => patch({ uiEma50200: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiQuickSma)) && matches("sma") && (
                <FilterRow label="SMA / medias">
                  <CompactSelect value={filters.uiQuickSma} options={QUICK_SMA_OPTIONS} onChange={(v) => patch({ uiQuickSma: v as QuickSmaFilter })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiBollinger)) && matches("bollinger") && (
                <FilterRow label="Bandas Bollinger">
                  <CompactSelect value={filters.uiBollinger} options={BB_OPTIONS} onChange={(v) => patch({ uiBollinger: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiStoch)) && matches("estoc") && (
                <FilterRow label="Estocástico">
                  <CompactSelect value={filters.uiStoch} options={STOCH_OPTIONS} onChange={(v) => patch({ uiStoch: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiWilliams)) && matches("williams") && (
                <FilterRow label="Williams %R">
                  <CompactSelect value={filters.uiWilliams} options={WILLIAMS_OPTIONS} onChange={(v) => patch({ uiWilliams: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiCci)) && matches("cci") && (
                <FilterRow label="CCI">
                  <CompactSelect value={filters.uiCci} options={CCI_OPTIONS} onChange={(v) => patch({ uiCci: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiAdx)) && matches("adx") && (
                <FilterRow label="ADX">
                  <CompactSelect value={filters.uiAdx} options={ADX_OPTIONS} onChange={(v) => patch({ uiAdx: v })} />
                </FilterRow>
              )}

              {(moreTecnico || isActive(filters.uiRvol)) && matches("rvol") && (
                <FilterRow label="RVOL">
                  <CompactSelect value={filters.uiRvol} options={RVOL_OPTIONS} onChange={(v) => patch({ uiRvol: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiMacd)) && matches("macd") && (
                <FilterRow label="MACD">
                  <CompactSelect value={filters.uiMacd} options={MACD_OPTIONS} onChange={(v) => patch({ uiMacd: v })} />
                </FilterRow>
              )}

              {(moreTecnico || isActive(filters.uiVwap)) && matches("vwap") && (
                <FilterRow label="VWAP">
                  <CompactSelect value={filters.uiVwap} options={VWAP_OPTIONS} onChange={(v) => patch({ uiVwap: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiIchimoku)) && matches("ichimoku") && (
                <FilterRow label="Ichimoku">
                  <CompactSelect value={filters.uiIchimoku} options={ICHIMOKU_OPTIONS} onChange={(v) => patch({ uiIchimoku: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiVolatility)) && matches("volatilidad") && (
                <FilterRow label="Volatilidad">
                  <CompactSelect value={filters.uiVolatility} options={VOLATILITY_OPTIONS} onChange={(v) => patch({ uiVolatility: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiMarketStructure)) && matches("estructura") && (
                <FilterRow label="Estructura mercado">
                  <CompactSelect value={filters.uiMarketStructure} options={MARKET_STRUCTURE_OPTIONS} onChange={(v) => patch({ uiMarketStructure: v })} />
                </FilterRow>
              )}
              {(moreTecnico || isActive(filters.uiOrderBlock)) && matches("order block") && (
                <FilterRow label="Order Block">
                  <CompactSelect value={filters.uiOrderBlock} options={ORDER_BLOCK_OPTIONS} onChange={(v) => patch({ uiOrderBlock: v })} />
                </FilterRow>
              )}
              {!moreTecnico && q === "" && (
                <button type="button" onClick={() => setMoreTecnico(true)} className="mt-1 w-full rounded py-1 text-[10px] text-zinc-700 hover:text-accent-400 transition">
                  + Más técnicos (RVOL, MACD, VWAP, Ichimoku, Estructura…)
                </button>
              )}
            </div>
          )}
        </div>

        {/* ══ FUNDAMENTAL ═════════════════════════════════ */}
        <div className="border-b border-[#ddd8c4]/50 px-3">
          <SectionHeader
            label="Fundamental"
            count={countFundamental}
            open={openFundamental}
            onToggle={() => setOpenFundamental((v) => !v)}
            colorClass="text-orange-400"
            dotClass="bg-orange-500"
          />
          {openFundamental && (
            <div className="pb-3">
              {matches("beta") && (
                <FilterRow label="Beta">
                  <CompactSelect value={filters.uiBeta} options={BETA_OPTIONS} onChange={(v) => patch({ uiBeta: v })} />
                </FilterRow>
              )}
              {matches("squeeze") && (
                <FilterRow label="Squeeze (BB/KC)">
                  <CompactSelect value={filters.uiSqueeze} options={SQUEEZE_OPTIONS} onChange={(v) => patch({ uiSqueeze: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiPerformancePeriod)) && matches("rendimiento") && (
                <FilterRow label="Rendimiento">
                  <CompactSelect
                    value={filters.uiPerformancePeriod}
                    options={PERFORMANCE_PERIOD_OPTIONS}
                    onChange={(v) => patch({ uiPerformancePeriod: v })}
                  />
                </FilterRow>
              )}
              {matches("p/e") && (
                <FilterRow label="P/E ratio">
                  <CompactSelect value={filters.uiPe} options={PE_OPTIONS} onChange={(v) => patch({ uiPe: v })} />
                </FilterRow>
              )}
              {matches("earnings") && (
                <FilterRow label="Earnings próx.">
                  <CompactSelect value={filters.uiEarnings} options={EARNINGS_OPTIONS} onChange={(v) => patch({ uiEarnings: v })} />
                </FilterRow>
              )}
              {matches("short float") && (
                <FilterRow label="Short float">
                  <CompactSelect value={filters.uiShortFloat} options={SHORT_FLOAT_OPTIONS} onChange={(v) => patch({ uiShortFloat: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiDividend)) && matches("dividendo") && (
                <FilterRow label="Dividendo">
                  <CompactSelect value={filters.uiDividend} options={DIVIDEND_OPTIONS} onChange={(v) => patch({ uiDividend: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiAnalyst)) && matches("analistas") && (
                <FilterRow label="Analistas">
                  <CompactSelect value={filters.uiAnalyst} options={ANALYST_OPTIONS} onChange={(v) => patch({ uiAnalyst: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiForwardPe)) && matches("forward p/e") && (
                <FilterRow label="Forward P/E">
                  <CompactSelect value={filters.uiForwardPe} options={FORWARD_PE_OPTIONS} onChange={(v) => patch({ uiForwardPe: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiPeg)) && matches("peg") && (
                <FilterRow label="PEG Ratio">
                  <CompactSelect value={filters.uiPeg} options={PEG_OPTIONS} onChange={(v) => patch({ uiPeg: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiPs)) && matches("precio ventas") && (
                <FilterRow label="P/S (Precio/Ventas)">
                  <CompactSelect value={filters.uiPs} options={PS_OPTIONS} onChange={(v) => patch({ uiPs: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiPb)) && matches("precio libro") && (
                <FilterRow label="P/B (Precio/Libro)">
                  <CompactSelect value={filters.uiPb} options={PB_OPTIONS} onChange={(v) => patch({ uiPb: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiRoe)) && matches("roe") && (
                <FilterRow label="ROE">
                  <CompactSelect value={filters.uiRoe} options={ROE_OPTIONS} onChange={(v) => patch({ uiRoe: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiRoa)) && matches("roa") && (
                <FilterRow label="ROA">
                  <CompactSelect value={filters.uiRoa} options={ROA_OPTIONS} onChange={(v) => patch({ uiRoa: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiGrossMargin)) && matches("margen bruto") && (
                <FilterRow label="Margen bruto">
                  <CompactSelect value={filters.uiGrossMargin} options={GROSS_MARGIN_OPTIONS} onChange={(v) => patch({ uiGrossMargin: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiNetMargin)) && matches("margen neto") && (
                <FilterRow label="Margen neto">
                  <CompactSelect value={filters.uiNetMargin} options={NET_MARGIN_OPTIONS} onChange={(v) => patch({ uiNetMargin: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiDebtEquity)) && matches("deuda") && (
                <FilterRow label="Deuda/Capital">
                  <CompactSelect value={filters.uiDebtEquity} options={DEBT_EQUITY_OPTIONS} onChange={(v) => patch({ uiDebtEquity: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiEpsGrowth)) && matches("eps crecimiento") && (
                <FilterRow label="EPS Crecimiento">
                  <CompactSelect value={filters.uiEpsGrowth} options={EPS_GROWTH_OPTIONS} onChange={(v) => patch({ uiEpsGrowth: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiSalesGrowth)) && matches("ventas crecimiento") && (
                <FilterRow label="Ventas Crecimiento">
                  <CompactSelect value={filters.uiSalesGrowth} options={SALES_GROWTH_OPTIONS} onChange={(v) => patch({ uiSalesGrowth: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiFloat)) && matches("float") && (
                <FilterRow label="Float">
                  <CompactSelect value={filters.uiFloat} options={FLOAT_OPTIONS} onChange={(v) => patch({ uiFloat: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiTargetPrice)) && matches("precio objetivo") && (
                <FilterRow label="Precio objetivo">
                  <CompactSelect value={filters.uiTargetPrice} options={TARGET_PRICE_OPTIONS} onChange={(v) => patch({ uiTargetPrice: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiDividend)) && matches("dividendo") && (
                <FilterRow label="Dividendo">
                  <CompactSelect value={filters.uiDividend} options={DIVIDEND_OPTIONS} onChange={(v) => patch({ uiDividend: v })} />
                </FilterRow>
              )}
              {(moreFundamental || isActive(filters.uiAnalyst)) && matches("analistas") && (
                <FilterRow label="Analistas">
                  <CompactSelect value={filters.uiAnalyst} options={ANALYST_OPTIONS} onChange={(v) => patch({ uiAnalyst: v })} />
                </FilterRow>
              )}
              {!moreFundamental && q === "" && (
                <button type="button" onClick={() => setMoreFundamental(true)} className="mt-1 w-full rounded py-1 text-[10px] text-zinc-700 hover:text-orange-400 transition">
                  + Más fundamentales (ROE, PEG, Márgenes, Dividendo…)
                </button>
              )}
            </div>
          )}
        </div>

        {/* ══ PATRONES ════════════════════════════════════ */}
        <div className="border-b border-[#ddd8c4]/50 px-3">
          <SectionHeader
            label="Patrones"
            count={countPatrones}
            open={openPatrones}
            onToggle={() => setOpenPatrones((v) => !v)}
            colorClass="text-purple-400"
            dotClass="bg-purple-500"
          />
          {openPatrones && (
            <div className="pb-3">
              {matches("figura") && (
                <FilterRow label="Figura chartista">
                  <CompactSelect value={filters.uiChartPattern} options={CHART_PATTERN_OPTIONS} onChange={(v) => patch({ uiChartPattern: v })} />
                </FilterRow>
              )}
              {matches("divergencia") && (
                <FilterRow label="Divergencias">
                  <CompactSelect value={filters.uiDivergence} options={DIVERGENCE_OPTIONS} onChange={(v) => patch({ uiDivergence: v })} />
                </FilterRow>
              )}
              {matches("vela") && (
                <FilterRow label="Vela japonesa">
                  <CompactSelect value={filters.uiCandle} options={CANDLE_OPTIONS} onChange={(v) => patch({ uiCandle: v })} />
                </FilterRow>
              )}
              {matches("avizor") && (
                <div className="mt-2 pb-1">
                  <p className="mb-1.5 text-[10px] text-zinc-700">Estado Avizor</p>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      (
                        [
                          { id: "any", label: "Todos", icon: "∞", activeColor: "border-zinc-500 bg-white/5 text-[#2a2418]" },
                          { id: "pre-alert", label: "Pre-aviso", icon: "●", activeColor: "border-amber-500/50 bg-amber-500/10 text-amber-400" },
                          { id: "detonated", label: "Detonado", icon: "⚡", activeColor: "border-accent-500/50 bg-accent-500/10 text-accent-400" },
                        ] as { id: AvizorStateFilter; label: string; icon: string; activeColor: string }[]
                      )
                    ).map((item) => {
                      const on = filters.avizorState === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => patch({ avizorState: item.id })}
                          className={`flex flex-col items-center gap-0.5 rounded border py-1.5 text-[9px] font-medium transition ${
                            on
                              ? (item.activeColor ?? "border-zinc-500 bg-white/5 text-[#2a2418]")
                              : "border-[#ddd8c4]/60 bg-[var(--panel)]/50 text-zinc-600 hover:border-[#ddd8c4]"
                          }`}
                        >
                          <span className="text-sm leading-none">{item.icon}</span>
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>


        <div className="h-4" />
      </div>

      {/* ── FOOTER STICKY ────────────────────────────────── */}
      <div className="shrink-0 border-t border-[#ddd8c4]/50 bg-[var(--panel)] px-3 py-3">
        {/* Selector entrega */}
        <div className="mb-2.5 flex items-center gap-1.5">
          <span className="text-[10px] text-zinc-700">Máx. resultados</span>
          <div className="flex flex-1 justify-end gap-1">
            {DELIVERY_OPTIONS.map((n) => {
              const active = Number(filters.scanDeliveryCount) === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => patch({ scanDeliveryCount: coerceDeliveryCount(n) as ScreenerDeliveryCount })}
                  className={`h-6 min-w-[26px] rounded px-1 text-[10px] font-semibold transition ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "bg-[var(--panel)] text-zinc-600 hover:bg-[var(--border)] hover:text-[#8a7a60]"
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ejecutar */}
        <button
          type="button"
          disabled={scanning}
          onClick={onScan}
          className="flex h-10 w-full items-center justify-center gap-2 rounded bg-emerald-600 text-[13px] font-bold text-white transition hover:brightness-110 hover:shadow-[0_0_20px_rgba(0,255,135,0.3)] disabled:opacity-60"
        >
          {scanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Escaneando…
            </>
          ) : (
            <>
              <ScanLine className="h-4 w-4" />
              Ejecutar Cribado
            </>
          )}
        </button>

        {/* Stats */}
        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-[10px] text-zinc-700">
            {activeFilterCount > 0 ? (
              <span className="text-zinc-500">{activeFilterCount} filtros</span>
            ) : (
              "Sin filtros"
            )}
            {" · "}
            <span className="font-mono text-zinc-500">{previewCount}</span>
            {" preview"}
          </span>
          {scanSummary.hasScanned && scanSummary.leadTicker ? (
            <Link
              href={chartUrlForTicker(scanSummary.leadTicker)}
              onClick={() => captureAppReturnHref()}
              className="text-[10px] text-accent-500/70 transition hover:text-accent-400"
            >
              ✓ {scanSummary.elegidasCount} · {scanSummary.leadTicker} →
            </Link>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
