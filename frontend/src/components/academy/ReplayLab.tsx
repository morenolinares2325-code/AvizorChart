"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Pause, Play, SkipForward, Square, TrendingDown, TrendingUp } from "lucide-react";
import { ChartLeftRail } from "@/components/chart/ChartLeftRail";
import { ChartPane } from "@/components/chart/ChartPane";
import { ChartToolbar } from "@/components/chart/ChartToolbar";
import { requestChartCenter, requestChartRightPad } from "@/components/chart/chartScaleInteraction";
import { buildAgentBrief } from "@/components/chart/chartAutoPatterns";
import type { DrawGroupId, DrawToolId, UserDrawing } from "@/components/chart/chartDrawTools";
import { mergeIndicatorPatch, type IndicatorSettingsMap, type IndicatorStyle } from "@/components/chart/chartIndicatorSettings";
import { useIndicatorFavorites } from "@/components/chart/chartIndicatorFavorites";
import type { ChartPriceType } from "@/components/chart/chartPriceTypes";
import {
  RANGE_PRESETS,
  type DrawingId,
  type IndicatorId,
  type RangePresetId,
} from "@/components/chart/chartTypes";
import type { AutoSROptions } from "@/components/chart/ChartAutoSRMenu";
import {
  chromeVars,
  DEFAULT_CHART_THEME,
  normalizeChartTheme,
  saveChartScheme,
  themeForSchemeSwitch,
  type ChartScheme,
  type ChartVisualTheme,
} from "@/components/chart/chartVisualTheme";
import type { TradeChartMarker } from "@/components/chart/lw/trade";
import { applyIvoryChrome } from "@/lib/mkArenaVisualTheme";
import { fetchCandles, type CandlePayload, type ChartInterval } from "@/lib/marketApi";
import { findAsset } from "@/lib/mockScreenerData";
import {
  loadSavedScripts,
  oakJobsForScripts,
  plotsForScripts,
  removeSavedScript,
  dropPendingScript,
  visualsForScripts,
  type SavedScript,
} from "@/lib/scriptLibrary";
import {
  askCoach,
  emptySenseiMemory,
  idleSensei,
  localCoach,
  rememberSensei,
  type CoachRequest,
} from "@/lib/academyCoach";
import { atrPct, losingStreak, type SenseiMemory, type SenseiTone } from "@/lib/senseiBank";
import {
  hitStopOrTarget,
  REPLAY_SPEEDS,
  riskCash,
  signedPnl,
  sliceCandles,
  START_BALANCE,
  type ClosedTrade,
  type ExitReason,
  type OpenPosition,
  type OrderSide,
  type ReplaySpeed,
  type SizeUnit,
} from "@/lib/replayEngine";
import { SessionResults } from "@/components/academy/SessionResults";
import { SenseiBanner } from "@/components/academy/SenseiBanner";
import { collapseTradeBoxDrawings, latestTradeBoxPlan } from "@/lib/tradeBoxPlan";
import {
  defaultArenaSlTp,
  fmtArenaPrice,
  parseArenaPriceInput,
} from "@/lib/arenaTradeLevels";
import { LevelToggle } from "@/components/league/LevelToggle";
import { buildSenseiMarketContext } from "@/lib/senseiMarketContext";
import { CARD_GREY_METAL, TICKER_METAL } from "@/lib/uiClasses";
import type { CSSProperties } from "react";

const EMPTY_DRAWINGS = new Set<DrawingId>();
const LAB_INDICATORS: IndicatorId[] = [];

function toggleSet<T>(current: Set<T>, id: T): Set<T> {
  const next = new Set(current);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

function fmtPx(value: number): string {
  return value >= 100 ? value.toFixed(2) : value.toFixed(4);
}

export function ReplayLab() {
  const [ticker, setTicker] = useState("NVDA");
  const [interval, setInterval] = useState<ChartInterval>("1d");
  const [range, setRange] = useState<RangePresetId>("5y");
  const [chartType, setChartType] = useState<ChartPriceType>("candles");
  const [indicators, setIndicators] = useState<IndicatorId[]>(LAB_INDICATORS);
  const [indicatorSettings, setIndicatorSettings] = useState<IndicatorSettingsMap>({});
  const [scriptIds, setScriptIds] = useState<string[]>([]);
  const [scriptLibrary, setScriptLibrary] = useState<SavedScript[]>([]);
  const { favorites, onToggleFavorite } = useIndicatorFavorites();
  const [full, setFull] = useState<CandlePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState(40);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<ReplaySpeed>(1);
  const [barOpen, setBarOpen] = useState(true);
  const [balance, setBalance] = useState(START_BALANCE);
  const [position, setPosition] = useState<OpenPosition | null>(null);
  const [trades, setTrades] = useState<ClosedTrade[]>([]);
  const [markers, setMarkers] = useState<TradeChartMarker[]>([]);
  const [qty, setQty] = useState(10);
  const [unit, setUnit] = useState<SizeUnit>("shares");
  const [sl, setSl] = useState("");
  const [tp, setTp] = useState("");
  const [slEnabled, setSlEnabled] = useState(true);
  const [tpEnabled, setTpEnabled] = useState(true);
  const pendingSideRef = useRef<OrderSide>("buy");
  const [headline, setHeadline] = useState(
    "Hoy no busco héroes. Busco un plan, un stop y un size que no te rompa.",
  );
  const [headlineTone, setHeadlineTone] = useState<SenseiTone>("advise");
  const [results, setResults] = useState(false);
  const [drawTool, setDrawTool] = useState<DrawToolId>("cursor");
  const [openGroup, setOpenGroup] = useState<DrawGroupId | null>(null);
  const [magnet, setMagnet] = useState(false);
  const [locked, setLocked] = useState(false);
  const [userDrawings, setUserDrawings] = useState<UserDrawing[]>([]);
  const [autoSR, setAutoSR] = useState<AutoSROptions>({ horizontal: false, diagonal: false });
  const [theme, setTheme] = useState<ChartVisualTheme>(() =>
    normalizeChartTheme(applyIvoryChrome({ ...DEFAULT_CHART_THEME, scheme: "dark" })),
  );
  const positionRef = useRef(position);
  positionRef.current = position;
  const memoryRef = useRef<SenseiMemory>(emptySenseiMemory());

  const visible = useMemo(() => (full ? sliceCandles(full, cursor) : null), [cursor, full]);
  const last = visible?.last ?? 0;
  const lastBar = visible?.values[visible.values.length - 1];
  const lastDate = visible?.dates[visible.dates.length - 1] ?? "";
  const floating = position ? signedPnl(position.side, position.entry, last, position.qty, position.unit) : 0;
  const equity = balance + floating;
  const boxPlan = useMemo(() => latestTradeBoxPlan(userDrawings), [userDrawings]);
  const manualSl = sl.trim() ? Number(sl) : null;
  const manualTp = tp.trim() ? Number(tp) : null;
  const orderSl = position?.sl ?? (manualSl != null && Number.isFinite(manualSl) ? manualSl : null);
  const orderTp = position?.tp ?? (manualTp != null && Number.isFinite(manualTp) ? manualTp : null);
  const risk = last ? riskCash(last, orderSl, qty, unit) : null;
  const vol = visible ? atrPct(visible.values) : 0;
  const streak = losingStreak(trades.map((item) => item.pnl));
  const assetName = useMemo(() => findAsset(ticker)?.name, [ticker]);
  const indicatorSet = useMemo(() => new Set(indicators), [indicators]);
  const agentBrief = useMemo(
    () => (visible ? buildAgentBrief(ticker, visible.values, visible.volumes, []) : null),
    [ticker, visible],
  );
  const marketHints = useMemo(
    () =>
      visible && agentBrief
        ? buildSenseiMarketContext(agentBrief, visible.values, visible.volumes)
        : undefined,
    [agentBrief, visible],
  );

  const onLabDrawings = useCallback((next: UserDrawing[]) => {
    setUserDrawings(collapseTradeBoxDrawings(next));
  }, []);

  useEffect(() => {
    setScriptLibrary(loadSavedScripts());
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setFull(null);
    setError(null);
    setPlaying(false);
    const period = RANGE_PRESETS.find((item) => item.id === range)?.period ?? "1y";
    void fetchCandles(ticker, interval, controller.signal, period)
      .then((payload) => {
        if (controller.signal.aborted) {
          return;
        }
        setFull(payload);
        setCursor(Math.max(36, Math.floor(payload.values.length * 0.42)));
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(err instanceof Error ? err.message : "No se pudo cargar el histórico.");
      });
    return () => controller.abort();
  }, [interval, range, ticker]);

  const speak = useCallback((text: string, tone: SenseiTone, id?: string) => {
    const pick = { id: id ?? `line-${Date.now()}`, text, tone };
    memoryRef.current = rememberSensei(memoryRef.current, pick);
    setHeadline(text);
    setHeadlineTone(tone);
  }, []);

  const coachPayload = useCallback(
    (partial: Pick<CoachRequest, "kind"> & Partial<CoachRequest>): CoachRequest => ({
      kind: partial.kind,
      ticker,
      interval,
      side: partial.side ?? positionRef.current?.side ?? "buy",
      entry: partial.entry ?? positionRef.current?.entry ?? last,
      sl: partial.sl ?? positionRef.current?.sl ?? (sl.trim() ? Number(sl) : null),
      tp: partial.tp ?? positionRef.current?.tp ?? (tp.trim() ? Number(tp) : null),
      qty: partial.qty ?? positionRef.current?.qty ?? qty,
      unit: partial.unit ?? positionRef.current?.unit ?? unit,
      balance,
      thesis: partial.thesis ?? "",
      atrPct: vol,
      streak,
      pnl: partial.pnl,
      reason: partial.reason,
      market: marketHints,
    }),
    [balance, interval, last, marketHints, qty, sl, streak, ticker, tp, unit, vol],
  );

  const applyLevels = useCallback(
    (nextSl: number | null, nextTp: number | null) => {
      const slPrice = slEnabled ? nextSl : null;
      const tpPrice = tpEnabled ? nextTp : null;
      if (slEnabled) {
        setSl(slPrice != null ? fmtArenaPrice(slPrice) : "");
      }
      if (tpEnabled) {
        setTp(tpPrice != null ? fmtArenaPrice(tpPrice) : "");
      }
      setPosition((pos) => (pos ? { ...pos, sl: slPrice, tp: tpPrice } : pos));
    },
    [slEnabled, tpEnabled],
  );

  const onTradeGuideChange = useCallback(
    (next: { sl: number | null; tp: number | null }) => {
      applyLevels(next.sl, next.tp);
      if (positionRef.current) {
        const pos = positionRef.current;
        const pick = localCoach(
          coachPayload({
            kind: "levels",
            side: pos.side,
            entry: pos.entry,
            sl: slEnabled ? next.sl : null,
            tp: tpEnabled ? next.tp : null,
            qty: pos.qty,
            unit: pos.unit,
          }),
          memoryRef.current,
        );
        speak(pick.text, pick.tone, pick.id);
      }
    },
    [applyLevels, coachPayload, slEnabled, speak, tpEnabled],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      if (positionRef.current) {
        return;
      }
      const pick = idleSensei(
        { ticker, interval, atrPct: vol, streak, ...marketHints },
        memoryRef.current,
      );
      memoryRef.current = rememberSensei(memoryRef.current, pick);
      setHeadline(pick.text);
      setHeadlineTone(pick.tone);
    }, 13000);
    return () => window.clearInterval(id);
  }, [interval, marketHints, streak, ticker, vol]);

  const settle = useCallback(
    (open: OpenPosition, exit: number, reason: ExitReason, stamp: string) => {
      const pnl = signedPnl(open.side, open.entry, exit, open.qty, open.unit);
      const closed: ClosedTrade = {
        id: open.id,
        ticker,
        side: open.side,
        qty: open.qty,
        unit: open.unit,
        entry: open.entry,
        exit,
        sl: open.sl,
        tp: open.tp,
        pnl,
        reason,
        openedAt: open.openedAt,
        closedAt: stamp,
        thesis: "",
      };
      setTrades((current) => [closed, ...current]);
      setBalance((value) => value + pnl);
      setPosition(null);
      setDrawTool("cursor");
      setMarkers((current) => [
        ...current,
        {
          date: stamp,
          price: exit,
          kind: "exit",
          side: open.side,
          win: pnl >= 0,
          label: `${pnl >= 0 ? "OUT +" : "OUT "}${fmtPx(exit)}`,
        },
      ]);
      void askCoach(
        coachPayload({
          kind: "close",
          side: open.side,
          entry: open.entry,
          sl: open.sl,
          tp: open.tp,
          qty: open.qty,
          unit: open.unit,
          thesis: "",
          pnl,
          reason,
        }),
        memoryRef.current,
      ).then(({ reply, pick }) => speak(reply.text, reply.tone, pick.id));
    },
    [coachPayload, speak, ticker],
  );

  useEffect(() => {
    if (!position || !lastBar) {
      return;
    }
    const hit = hitStopOrTarget(lastBar, position);
    if (!hit) {
      return;
    }
    const exitPrice =
      hit === "sl"
        ? (position.sl as number)
        : hit === "tp"
          ? (position.tp as number)
          : last;
    settle(position, exitPrice, hit, lastDate);
  }, [cursor, last, lastBar, lastDate, position, settle]);

  const step = useCallback(() => {
    setCursor((current) => {
      if (!full || current >= full.values.length) {
        setPlaying(false);
        return current;
      }
      const next = current + 1;
      const bar = full.values[next - 1];
      const stamp = full.dates[next - 1] ?? "";
      if (next >= full.values.length) {
        setPlaying(false);
        window.setTimeout(() => setResults(true), 80);
      }
      return next;
    });
  }, [full, settle]);

  useEffect(() => {
    if (!playing) {
      return;
    }
    const id = window.setInterval(step, Math.max(80, 900 / speed));
    return () => window.clearInterval(id);
  }, [playing, speed, step]);

  const openOrder = useCallback(
    (side: OrderSide, levels?: { sl: number; tp: number }) => {
    if (!visible || position) {
      return;
    }
    pendingSideRef.current = side;
    const defaults = defaultArenaSlTp(side, last);
    const stop =
      levels?.sl ??
      (slEnabled ? parseArenaPriceInput(sl) ?? defaults.sl : null);
    const take =
      levels?.tp ??
      (tpEnabled ? parseArenaPriceInput(tp) ?? defaults.tp : null);
    if (stop != null && !Number.isFinite(stop)) {
      return;
    }
    if (take != null && !Number.isFinite(take)) {
      return;
    }
    const id = `t-${Date.now()}`;
    const next: OpenPosition = {
      id,
      side,
      qty: Math.max(0.01, qty),
      unit,
      entry: last,
      sl: stop,
      tp: take,
      openedAt: lastDate,
      openedIndex: cursor,
    };
    if (slEnabled && stop != null) {
      setSl(fmtArenaPrice(stop));
    }
    if (tpEnabled && take != null) {
      setTp(fmtArenaPrice(take));
    }
    setPosition(next);
    setMarkers((current) => [
      ...current,
      {
        date: lastDate,
        price: last,
        kind: "entry",
        side,
        label: `${side.toUpperCase()} ${fmtPx(last)}`,
      },
    ]);
    const pick = localCoach(
      coachPayload({
        kind: "open",
        side,
        entry: last,
        sl: stop,
        tp: take,
        thesis: "",
      }),
      memoryRef.current,
    );
    speak(pick.text, pick.tone, pick.id);
    void askCoach(
      coachPayload({
        kind: "open",
        side,
        entry: last,
        sl: stop,
        tp: take,
        thesis: "",
      }),
      memoryRef.current,
    ).then(({ reply, pick: aiPick }) => {
      memoryRef.current = rememberSensei(memoryRef.current, aiPick);
      setHeadline(reply.text);
      setHeadlineTone(reply.tone);
    });
  },
    [
      visible,
      position,
      sl,
      tp,
      slEnabled,
      tpEnabled,
      qty,
      unit,
      last,
      lastDate,
      cursor,
      coachPayload,
      speak,
    ],
  );

  function presetSlTp() {
    if (!last) {
      return;
    }
    const side = position?.side ?? pendingSideRef.current;
    const { sl: s, tp: t } = defaultArenaSlTp(side, position?.entry ?? last);
    applyLevels(slEnabled ? s : null, tpEnabled ? t : null);
  }

  function handleSlInput(value: string) {
    if (!slEnabled) {
      return;
    }
    setSl(value);
    const parsed = parseArenaPriceInput(value);
    setPosition((pos) => (pos ? { ...pos, sl: parsed } : pos));
  }

  function handleTpInput(value: string) {
    if (!tpEnabled) {
      return;
    }
    setTp(value);
    const parsed = parseArenaPriceInput(value);
    setPosition((pos) => (pos ? { ...pos, tp: parsed } : pos));
  }

  function applyBoxPlanToInputs() {
    if (!boxPlan) {
      return;
    }
    setSl(fmtPx(boxPlan.sl));
    setTp(fmtPx(boxPlan.tp));
  }

  function closeManual() {
    if (!position || !lastBar) {
      return;
    }
    settle(position, last, "manual", lastDate);
  }

  function endSession() {
    setPlaying(false);
    if (position && lastBar) {
      settle(position, last, "session", lastDate);
    }
    setResults(true);
  }

  function restart() {
    setBalance(START_BALANCE);
    setPosition(null);
    setTrades([]);
    setMarkers([]);
    setResults(false);
    memoryRef.current = emptySenseiMemory();
    setUserDrawings([]);
    setSl("");
    setTp("");
    setDrawTool("cursor");
    setHeadline("Otra sesión. Mismo oficio: plan, stop, size. Sin teatro.");
    setHeadlineTone("advise");
    if (full) {
      setCursor(Math.max(36, Math.floor(full.values.length * 0.42)));
    }
  }

  const tradeGuide = position
    ? {
        entry: position.entry,
        sl: slEnabled ? position.sl : null,
        tp: tpEnabled ? position.tp : null,
        side: position.side,
      }
    : null;
  const slPlaceholder = last
    ? fmtArenaPrice(defaultArenaSlTp(pendingSideRef.current, last).sl)
    : undefined;
  const tpPlaceholder = last
    ? fmtArenaPrice(defaultArenaSlTp(pendingSideRef.current, last).tp)
    : undefined;

  function applyScheme(next: ChartScheme) {
    saveChartScheme(next);
    setTheme((current) => themeForSchemeSwitch(current, next));
  }

  return (
    <div
      className="avizor-terminal relative flex min-h-0 flex-1 flex-col overflow-hidden"
      data-scheme={theme.scheme}
      style={chromeVars(theme) as CSSProperties}
    >
      <SenseiBanner headline={headline} headlineTone={headlineTone} />

      <ChartToolbar
        ticker={ticker}
        onTicker={(next) => {
          setTicker(next);
          setIndicators(LAB_INDICATORS);
        }}
        interval={interval}
        onInterval={setInterval}
        range={range}
        onRange={setRange}
        chartType={chartType}
        onChartType={setChartType}
        indicators={indicatorSet}
        onToggleIndicator={(id) => setIndicators(Array.from(toggleSet(indicatorSet, id)))}
        indicatorSettings={indicatorSettings}
        onPatchIndicatorSettings={(id: IndicatorId, patch: Partial<IndicatorStyle>) =>
          setIndicatorSettings((current) => ({
            ...current,
            [id]: { ...(current[id] ?? {}), ...patch },
          }))
        }
        savedScripts={scriptLibrary}
        scriptIds={new Set(scriptIds)}
        onToggleScript={(id: string) => setScriptIds(Array.from(toggleSet(new Set(scriptIds), id)))}
        onRemoveScript={(id: string) => {
          dropPendingScript(id);
          setScriptLibrary(removeSavedScript(id));
          setScriptIds((current) => current.filter((item) => item !== id));
        }}
        favorites={favorites}
        onToggleFavorite={onToggleFavorite}
        quote={visible}
        assetName={assetName}
        autoSR={autoSR}
        onAutoSR={setAutoSR}
        split={1}
        onSplit={() => undefined}
        onUndock={() => undefined}
        labMode
        scheme={theme.scheme}
        onScheme={applyScheme}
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
          {visible ? (
            <ChartPane
              goldMetalFrame
              ticker={ticker}
              interval={interval}
              period={RANGE_PRESETS.find((item) => item.id === range)?.period ?? "1y"}
              indicators={indicators}
              indicatorSettings={indicatorSettings}
              builtIndicators={plotsForScripts(scriptLibrary, scriptIds)}
              oakScripts={oakJobsForScripts(scriptLibrary, scriptIds)}
              builderVisuals={visualsForScripts(scriptLibrary, scriptIds)}
              drawings={EMPTY_DRAWINGS}
              autoSR={autoSR}
              theme={theme}
              drawTool={drawTool}
              magnet={magnet}
              locked={locked}
              userDrawings={userDrawings}
              onUserDrawings={onLabDrawings}
              focused
              onFocus={() => undefined}
              dataOverride={visible}
              tradeGuide={tradeGuide}
              tradeGuideDraggable={Boolean(position)}
              tradeSlEnabled={slEnabled}
              tradeTpEnabled={tpEnabled}
              onTradeGuideChange={onTradeGuideChange}
              tradeMarkers={markers}
              chartType={chartType}
              onToggleIndicator={(id) => setIndicators(Array.from(toggleSet(indicatorSet, id)))}
              onPatchIndicatorSettings={(id, patch) =>
                setIndicatorSettings((current) => ({
                  ...current,
                  [id]: mergeIndicatorPatch(current[id], patch),
                }))
              }
              activeScripts={scriptLibrary
                .filter((script) => scriptIds.includes(script.id))
                .map((script) => ({ id: script.id, name: script.name }))}
              savedScripts={scriptLibrary.map((script) => ({ id: script.id, name: script.name }))}
              onToggleScript={(id) => setScriptIds(Array.from(toggleSet(new Set(scriptIds), id)))}
              favorites={favorites}
              onToggleFavorite={onToggleFavorite}
            />
          ) : (
            <div className="flex h-full items-center justify-center font-mono text-xs text-[#8a7a60]">
              {error ?? "Cargando histórico…"}
            </div>
          )}
        </div>

        <aside className="flex w-[300px] shrink-0 flex-col gap-2 overflow-y-auto border-l border-[#ddd8c4]/40 bg-gradient-to-b from-[#fdf9f3] to-[#f3f0e6] p-2">
          <div className={`avizor-card-light relative shrink-0 overflow-hidden rounded-2xl p-3.5 ${CARD_GREY_METAL}`}>
            <p className="relative z-[2] font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#2a2418]">
              Balance
            </p>
            <p
              className={`relative z-[2] mt-1 font-mono text-3xl font-bold tabular-nums tracking-tight ${TICKER_METAL}`}
            >
              {equity.toFixed(2)}
            </p>
            <p className="relative z-[2] mt-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#8a7a60]">
              Cuenta simulada
            </p>
            <div className="relative z-[2] mt-3 grid grid-cols-2 gap-2 font-mono text-[11px]">
              <p className="text-[#8a7a60]">
                Realizado <span className="font-semibold text-[#2a2418]">{balance.toFixed(2)}</span>
              </p>
              <p className={floating >= 0 ? "font-semibold text-emerald-300" : "font-semibold text-rose-300"}>
                Flotante {floating >= 0 ? "+" : ""}
                {floating.toFixed(2)}
              </p>
            </div>
            <p className="relative z-[2] mt-2 font-mono text-[11px] font-medium text-[#2a2418]">
              {ticker} · {interval}
              {position ? (
                <span className="text-amber-200/95"> · {position.side.toUpperCase()} abierta</span>
              ) : null}
            </p>
          </div>

          <div className={`avizor-card-light relative min-h-0 flex-1 space-y-2 overflow-y-auto rounded-2xl p-3.5 ${CARD_GREY_METAL}`}>
            <p className="relative z-[2] font-mono text-[10px] font-medium leading-relaxed text-[#2a2418]">
              Pulsa <span className="text-[#8a5a10] font-semibold">BUY/SELL</span> para SL/TP automáticos en el gráfico (arrástralos
              con el ratón). El maestro reacciona a volumen, estructura y riesgo.
            </p>
            <div className="relative z-[2] grid grid-cols-2 gap-2">
              <label className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8a7a60]">
                Tamaño
                <input
                  type="number"
                  min={0.01}
                  step={1}
                  value={qty}
                  onChange={(event) => setQty(Number(event.target.value) || 1)}
                  className="mt-1 h-8 w-full rounded-lg border border-[#ddd8c4]/45 bg-[var(--background)] px-2 font-mono text-[12px] font-medium text-[#2a2418] outline-none focus:border-amber-400/45"
                />
              </label>
              <label className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8a7a60]">
                Unidad
                <select
                  value={unit}
                  onChange={(event) => setUnit(event.target.value as SizeUnit)}
                  className="mt-1 h-8 w-full rounded-lg border border-[#ddd8c4]/45 bg-[var(--background)] px-1 text-[11px] font-medium text-[#2a2418] outline-none focus:border-amber-400/45"
                >
                  <option value="shares">Acciones</option>
                  <option value="lots">Lotes (×100)</option>
                </select>
              </label>
              <label className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8a7a60]">
                <span className="mb-1 flex items-center justify-between gap-1">
                  Stop Loss
                  <LevelToggle label="SL" active={slEnabled} onToggle={() => setSlEnabled((v) => !v)} tone="sl" />
                </span>
                <input
                  value={sl}
                  onChange={(event) => handleSlInput(event.target.value)}
                  disabled={!slEnabled}
                  placeholder={slPlaceholder ?? (last ? fmtPx(last * 0.98) : "precio")}
                  className="mt-1 h-8 w-full rounded-lg border border-rose-400/40 bg-[var(--background)] px-2 font-mono text-[12px] font-medium text-[#2a2418] outline-none placeholder:text-[#8a7a60] focus:border-rose-400/55 disabled:opacity-40"
                />
              </label>
              <label className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8a7a60]">
                <span className="mb-1 flex items-center justify-between gap-1">
                  Take Profit
                  <LevelToggle label="TP" active={tpEnabled} onToggle={() => setTpEnabled((v) => !v)} tone="tp" />
                </span>
                <input
                  value={tp}
                  onChange={(event) => handleTpInput(event.target.value)}
                  disabled={!tpEnabled}
                  placeholder={tpPlaceholder ?? (last ? fmtPx(last * 1.04) : "precio")}
                  className="mt-1 h-8 w-full rounded-lg border border-emerald-400/40 bg-[var(--background)] px-2 font-mono text-[12px] font-medium text-[#2a2418] outline-none placeholder:text-[#8a7a60] focus:border-emerald-400/55 disabled:opacity-40"
                />
              </label>
            </div>
            {last ? (
              <button
                type="button"
                onClick={presetSlTp}
                className="relative z-[2] w-full rounded-lg border border-[#ddd8c4]/45 bg-[var(--panel)] py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2a2418] hover:border-amber-400/40 hover:text-[#8a5a10]"
              >
                Restaurar SL/TP sugeridos (−2% / +4%)
              </button>
            ) : null}
            {boxPlan ? (
              <button
                type="button"
                onClick={applyBoxPlanToInputs}
                className="relative z-[2] w-full rounded-lg border border-[#ddd8c4]/45 bg-[var(--panel)] py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2a2418] hover:border-amber-400/40 hover:text-[#8a5a10]"
              >
                Copiar SL/TP desde caja del gráfico
              </button>
            ) : null}
            {risk != null && last ? (
              <p className="relative z-[2] font-mono text-[10px] text-[#2a2418]">
                Riesgo ≈ <span className="font-semibold text-[#2a2418]">{risk.toFixed(2)}</span> (
                {((risk / START_BALANCE) * 100).toFixed(2)}%)
              </p>
            ) : (
              <p className="relative z-[2] font-mono text-[10px] font-medium text-amber-200/90">
                Sin SL el riesgo no se calcula; puedes operar igual.
              </p>
            )}
            <div className="relative z-[2] grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!visible || Boolean(position)}
                onClick={() => {
                  pendingSideRef.current = "buy";
                  openOrder("buy");
                }}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md bg-[#26A69A] font-mono text-[13px] font-bold tracking-[0.14em] text-black shadow-[0_0_14px_rgba(38,166,154,0.25)] disabled:opacity-40"
              >
                <TrendingUp className="h-4 w-4" />
                BUY
              </button>
              <button
                type="button"
                disabled={!visible || Boolean(position)}
                onClick={() => {
                  pendingSideRef.current = "sell";
                  openOrder("sell");
                }}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md bg-[#EF5350] font-mono text-[13px] font-bold tracking-[0.14em] text-white shadow-[0_0_14px_rgba(239,83,80,0.22)] disabled:opacity-40"
              >
                <TrendingDown className="h-4 w-4" />
                SELL
              </button>
            </div>
            <button
              type="button"
              disabled={!position}
              onClick={closeManual}
              className="relative z-[2] w-full rounded-md bg-orange-500 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wide text-black shadow-[0_0_16px_rgba(249,115,22,0.35)] hover:bg-orange-400 disabled:opacity-35 disabled:shadow-none"
            >
              Cerrar posición
            </button>
            {trades[0] ? (
              <p className="relative z-[2] font-mono text-[10px] text-[#2a2418]">
                Última: {trades[0].side.toUpperCase()}{" "}
                <span className={trades[0].pnl >= 0 ? "text-emerald-300" : "text-rose-300"}>
                  {trades[0].pnl >= 0 ? "+" : ""}
                  {trades[0].pnl.toFixed(2)}
                </span>{" "}
                · {trades[0].reason}
              </p>
            ) : null}
          </div>
        </aside>
      </div>

      <div className="shrink-0 border-t border-orange-500/40 bg-gradient-to-r from-[#fdf9f3] via-[#f3f0e6] to-[#fdf9f3]">
        <button
          type="button"
          onClick={() => setBarOpen((value) => !value)}
          className="flex h-8 w-full items-center justify-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-orange-700 hover:text-orange-800"
        >
          Replay · avance de velas
          <ChevronDown className={`h-3.5 w-3.5 transition ${barOpen ? "rotate-180" : ""}`} />
        </button>
        {barOpen ? (
          <div className="flex h-12 items-center gap-2 border-t border-orange-500/20 px-3 pb-2 pt-1">
            <button
              type="button"
              onClick={() => setPlaying((value) => !value)}
              disabled={!full}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-orange-500/50 bg-orange-500/15 text-orange-300 disabled:opacity-40"
              title={playing ? "Pausa" : "Play"}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={step}
              disabled={!full || playing}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-orange-500/35 bg-[var(--panel)] text-orange-700 disabled:opacity-40"
              title="Siguiente vela"
            >
              <SkipForward className="h-4 w-4" />
            </button>
            <div className="flex rounded-md border border-orange-500/35 bg-[var(--panel)] p-0.5">
              {REPLAY_SPEEDS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSpeed(item)}
                  className={`h-8 px-2 font-mono text-[11px] ${
                    speed === item ? "rounded bg-orange-500/20 text-orange-800" : "text-orange-700/55"
                  }`}
                >
                  {item}x
                </button>
              ))}
            </div>
            <p className="hidden font-mono text-[11px] text-orange-700/80 sm:block">
              Vela {visible?.count ?? 0}/{full?.values.length ?? 0}
            </p>
            <button
              type="button"
              onClick={endSession}
              className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-[#C8CCF0] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-black"
            >
              <Square className="h-3 w-3" />
              Cerrar sesión
            </button>
          </div>
        ) : null}
      </div>

      {results ? (
        <SessionResults trades={trades} balance={balance} onRestart={restart} onClose={() => setResults(false)} />
      ) : null}
    </div>
  );
}
