"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChartLeftRail } from "@/components/chart/ChartLeftRail";
import { ChartPane } from "@/components/chart/ChartPane";
import { ChartToolbar } from "@/components/chart/ChartToolbar";
import { requestChartCenter, requestChartRightPad } from "@/components/chart/chartScaleInteraction";
import { buildAgentBrief } from "@/components/chart/chartAutoPatterns";
import type { DrawGroupId, DrawToolId, UserDrawing } from "@/components/chart/chartDrawTools";
import { mergeIndicatorPatch, type IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";
import { useIndicatorFavorites } from "@/components/chart/chartIndicatorFavorites";
import type { ChartPriceType } from "@/components/chart/chartPriceTypes";
import {
  type DrawingId,
  type IndicatorId,
  type WatchlistId,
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
import { fetchCandles, type CandlePayload } from "@/lib/marketApi";
import { findAsset } from "@/lib/mockScreenerData";
import type { ActiveTournament } from "@/lib/tradingLeagueData";
import type { ArenaMatchRoll, ArenaParticipant, NarratorLine } from "@/lib/tradingLeagueTypes";
import { periodForInterval, riskCapsForTournament } from "@/lib/tradingLeagueMatch";
import {
  hitStopOrTarget,
  multiplier,
  signedPnl,
  sliceCandles,
  type OpenPosition,
  type OrderSide,
  type ReplaySpeed,
} from "@/lib/replayEngine";
import { rerank, seedParticipants, tickBots } from "@/lib/tradingLeagueArenaEngine";
import {
  callBotEntry,
  callFromRankDelta,
  callUserEntry,
  callUserExit,
  callWelcome,
  type NarratorTone,
} from "@/lib/tradingLeagueNarrator";
import { TradingArenaBottomBar } from "@/components/league/TradingArenaBottomBar";
import { TradingArenaCommentator } from "@/components/league/TradingArenaCommentator";
import { TradingArenaLeaderboard } from "@/components/league/TradingArenaLeaderboard";
import { ArrowLeft } from "lucide-react";

const EMPTY_DRAWINGS = new Set<DrawingId>();
const LAB_INDICATORS: IndicatorId[] = ["ema20", "ema50", "vol_hist"];

function toggleSet<T>(current: Set<T>, id: T): Set<T> {
  const next = new Set(current);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

function useIsMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

function pushNarrator(lines: NarratorLine[], text: string, tone: NarratorTone = "neutral"): NarratorLine[] {
  return [...lines, { id: `n-${Date.now()}-${Math.random()}`, at: Date.now(), text, tone }].slice(-24);
}

function pushCall(lines: NarratorLine[], call: { text: string; tone: NarratorTone }): NarratorLine[] {
  return pushNarrator(lines, call.text, call.tone);
}

interface TradingArenaLayoutProps {
  tournament: ActiveTournament;
  match: ArenaMatchRoll;
  onExit: () => void;
}

export function TradingArenaLayout({ tournament, match, onExit }: TradingArenaLayoutProps) {
  const mounted = useIsMounted();
  const startBalance = tournament.capital;
  const riskCaps = riskCapsForTournament(tournament.id);
  const period = periodForInterval(match.interval);

  const [indicators, setIndicators] = useState<IndicatorId[]>(LAB_INDICATORS);
  const [indicatorSettings, setIndicatorSettings] = useState<IndicatorSettingsMap>({});
  const [chartType, setChartType] = useState<ChartPriceType>("candles");
  const [full, setFull] = useState<CandlePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState(40);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<ReplaySpeed>(1);
  const [barOpen, setBarOpen] = useState(true);
  const [balance, setBalance] = useState(startBalance);
  const [position, setPosition] = useState<OpenPosition | null>(null);
  const [markers, setMarkers] = useState<TradeChartMarker[]>([]);
  const [botMarkers, setBotMarkers] = useState<TradeChartMarker[]>([]);
  const [qty, setQty] = useState(10);
  const [riskBlocked, setRiskBlocked] = useState<string | null>(null);
  const [participants, setParticipants] = useState<ArenaParticipant[]>(() =>
    seedParticipants(tournament, startBalance),
  );
  const [narrator, setNarrator] = useState<NarratorLine[]>(() =>
    pushCall([], callWelcome(tournament.title, match.ticker, match.interval)),
  );
  const [drawTool, setDrawTool] = useState<DrawToolId>("cursor");
  const [openGroup, setOpenGroup] = useState<DrawGroupId | null>(null);
  const [magnet, setMagnet] = useState(false);
  const [locked, setLocked] = useState(false);
  const [userDrawings, setUserDrawings] = useState<UserDrawing[]>([]);
  const [autoSR, setAutoSR] = useState<AutoSROptions>({ horizontal: false, diagonal: false });
  const [watchlist, setWatchlist] = useState<WatchlistId>("core");
  const [theme, setTheme] = useState<ChartVisualTheme>(() =>
    normalizeChartTheme({ ...DEFAULT_CHART_THEME, scheme: "dark" }),
  );
  const { favorites, onToggleFavorite } = useIndicatorFavorites();
  const prevRankRef = useRef(participants);

  const visible = useMemo(() => (full ? sliceCandles(full, cursor) : null), [cursor, full]);
  const last = visible?.last ?? 0;
  const lastBar = visible?.values[visible.values.length - 1];
  const lastDate = visible?.dates[visible.dates.length - 1] ?? "";
  const floating = position ? signedPnl(position.side, position.entry, last, position.qty, "shares") : 0;
  const equity = balance + floating;
  const indicatorSet = useMemo(() => new Set(indicators), [indicators]);
  const agentBrief = useMemo(
    () => (visible ? buildAgentBrief(match.ticker, visible.values, visible.volumes, []) : null),
    [match.ticker, visible],
  );
  const assetName = useMemo(() => findAsset(match.ticker)?.name, [match.ticker]);

  const userPnlPct = startBalance > 0 ? ((equity - startBalance) / startBalance) * 100 : 0;

  const ranked = useMemo(() => {
    const withYou = participants.map((p) =>
      p.isYou ? { ...p, pnlPct: userPnlPct, pnlCash: equity - startBalance } : p,
    );
    return rerank(withYou);
  }, [participants, userPnlPct, equity, startBalance]);

  useEffect(() => {
    const controller = new AbortController();
    setFull(null);
    setError(null);
    setPlaying(false);
    void fetchCandles(match.ticker, match.interval, controller.signal, period)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setFull(payload);
        setCursor(Math.max(36, Math.floor(payload.values.length * 0.42)));
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "No se pudo cargar el histórico.");
      });
    return () => controller.abort();
  }, [match.interval, match.ticker, period]);

  useEffect(() => {
    if (!playing || !full) return;
    const ms = Math.max(120, 650 / speed);
    const id = window.setInterval(() => {
      setCursor((c) => Math.min(full.values.length, c + 1));
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, speed, full]);

  useEffect(() => {
    if (!position || !lastBar) return;
    const hit = hitStopOrTarget(lastBar, position);
    if (hit) {
      const pnl = signedPnl(position.side, position.entry, last, position.qty, "shares");
      setBalance((b) => b + pnl);
      setMarkers((m) => [
        ...m,
        {
          date: lastDate,
          price: last,
          kind: "exit",
          side: position.side,
          win: pnl >= 0,
          label: `OUT ${pnl >= 0 ? "+" : ""}${pnl.toFixed(0)}`,
        },
      ]);
      setNarrator((lines) => pushCall(lines, callUserExit(pnl, position.side)));
      setPosition(null);
    }
  }, [cursor, last, lastBar, lastDate, position]);

  useEffect(() => {
    if (!visible || visible.values.length < 2) return;
    const prev = visible.values[visible.values.length - 2];
    const cur = visible.values[visible.values.length - 1];
    const open = prev[1];
    const close = cur[1];
    const deltaPct = open ? ((close - open) / open) * 100 : 0;

    setParticipants((prevP) => {
      const ticked = tickBots(prevP, deltaPct, cursor);
      const next = rerank(
        ticked.map((p) => (p.isYou ? { ...p, pnlPct: userPnlPct, pnlCash: equity - startBalance } : p)),
      );
      const playCall = callFromRankDelta(prevRankRef.current, next);
      if (playCall) {
        setNarrator((lines) => pushCall(lines, playCall));
      }
      prevRankRef.current = next;

      if (Math.random() < 0.14 && lastDate) {
        const bot = next.find((b) => b.isBot && Math.random() < 0.5) ?? next.find((b) => b.isBot);
        if (bot) {
          const side: OrderSide = Math.random() > 0.5 ? "buy" : "sell";
          setNarrator((lines) => pushCall(lines, callBotEntry(bot.name, side, match.ticker)));
          setBotMarkers((bm) =>
            [
              ...bm,
              {
                date: lastDate,
                price: last,
                kind: "entry" as const,
                side,
                label: bot.name.slice(0, 8),
              },
            ].slice(-40),
          );
        }
      }
      return next;
    });
  }, [cursor, visible, last, lastDate, userPnlPct, equity, startBalance]);

  function maxAllowedQty(price: number): number {
    const cap = startBalance * riskCaps.maxPositionPct * riskCaps.maxLeverage;
    if (price <= 0) return 0;
    return Math.floor(cap / (price * multiplier("shares")));
  }

  const openOrder = useCallback(
    (side: OrderSide) => {
      if (!visible || !lastBar || position) return;
      const allowed = maxAllowedQty(last);
      const size = Math.min(qty, allowed);
      if (size < 1) {
        setRiskBlocked("Size supera el tope de riesgo del torneo.");
        return;
      }
      setRiskBlocked(null);
      const id = `u-${Date.now()}`;
      setPosition({
        id,
        side,
        qty: size,
        unit: "shares",
        entry: last,
        sl: null,
        tp: null,
        openedAt: lastDate,
        openedIndex: cursor,
      });
      setMarkers((m) => [
        ...m,
        { date: lastDate, price: last, kind: "entry", side, label: side.toUpperCase() },
      ]);
      setNarrator((lines) => pushCall(lines, callUserEntry(side, match.ticker, last, size)));
    },
    [visible, lastBar, position, last, qty, lastDate, cursor, match.ticker],
  );

  function closeManual() {
    if (!position) return;
    const pnl = signedPnl(position.side, position.entry, last, position.qty, "shares");
    setBalance((b) => b + pnl);
    setMarkers((m) => [
      ...m,
      {
        date: lastDate,
        price: last,
        kind: "exit",
        side: position.side,
        win: pnl >= 0,
        label: `OUT ${pnl >= 0 ? "+" : ""}${pnl.toFixed(0)}`,
      },
    ]);
    setNarrator((lines) => pushCall(lines, callUserExit(pnl, position.side)));
    setPosition(null);
  }

  function step() {
    if (!full) return;
    setCursor((c) => Math.min(full.values.length, c + 1));
  }

  function applyScheme(next: ChartScheme) {
    saveChartScheme(next);
    setTheme((current) => themeForSchemeSwitch(current, next));
  }

  const tradeGuide = position
    ? { entry: position.entry, sl: position.sl, tp: position.tp, side: position.side }
    : null;

  const allMarkers = useMemo(() => [...markers, ...botMarkers], [markers, botMarkers]);

  return (
    <div
      className="avizor-terminal flex min-h-[calc(100vh-3.5rem)] flex-col overflow-hidden"
      data-scheme={theme.scheme}
      style={chromeVars(theme) as CSSProperties}
    >
      <div className="flex h-10 shrink-0 items-center gap-3 border-b border-[#1F1F2E] bg-[#0A0A0F] px-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-400 hover:text-[#00FF66]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Lobby
        </button>
        <span className="font-mono text-[11px] text-zinc-500">|</span>
        <span className="truncate font-mono text-[11px] text-zinc-200">{tournament.title}</span>
        <span className="ml-auto font-mono text-[11px] text-bull" suppressHydrationWarning>
          Equity {mounted ? equity.toLocaleString("en-US", { maximumFractionDigits: 0 }) : equity.toFixed(0)}
        </span>
      </div>

      <ChartToolbar
        ticker={match.ticker}
        onTicker={() => undefined}
        interval={match.interval}
        onInterval={() => undefined}
        range="1y"
        onRange={() => undefined}
        chartType={chartType}
        onChartType={setChartType}
        indicators={indicatorSet}
        onToggleIndicator={(id) => setIndicators(Array.from(toggleSet(indicatorSet, id)))}
        indicatorSettings={indicatorSettings}
        onPatchIndicatorSettings={(id, patch) =>
          setIndicatorSettings((c) => ({ ...c, [id]: { ...(c[id] ?? {}), ...patch } }))
        }
        savedScripts={[]}
        scriptIds={new Set()}
        onToggleScript={() => undefined}
        onRemoveScript={() => undefined}
        favorites={favorites}
        onToggleFavorite={onToggleFavorite}
        quote={visible}
        assetName={assetName}
        autoSR={autoSR}
        onAutoSR={setAutoSR}
        agentBrief={agentBrief}
        watchlist={watchlist}
        onWatchlist={setWatchlist}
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
          onToggleMagnet={() => setMagnet((v) => !v)}
          onToggleLock={() => setLocked((v) => !v)}
          onClear={() => setUserDrawings([])}
          onCenter={requestChartCenter}
          onRightPad={requestChartRightPad}
        />

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <TradingArenaCommentator lines={narrator} />
          {visible ? (
            <ChartPane
              ticker={match.ticker}
              interval={match.interval}
              period={period}
              indicators={indicators}
              indicatorSettings={indicatorSettings}
              drawings={EMPTY_DRAWINGS}
              autoSR={autoSR}
              theme={theme}
              drawTool={drawTool}
              magnet={magnet}
              locked={locked}
              userDrawings={userDrawings}
              onUserDrawings={setUserDrawings}
              focused
              onFocus={() => undefined}
              dataOverride={visible}
              tradeGuide={tradeGuide}
              tradeMarkers={allMarkers}
              chartType={chartType}
              onToggleIndicator={(id) => setIndicators(Array.from(toggleSet(indicatorSet, id)))}
              onPatchIndicatorSettings={(id, patch) =>
                setIndicatorSettings((c) => ({ ...c, [id]: mergeIndicatorPatch(c[id], patch) }))
              }
              favorites={favorites}
              onToggleFavorite={onToggleFavorite}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center font-mono text-xs text-zinc-500">
              {error ?? "Cargando arena…"}
            </div>
          )}
        </div>

        <TradingArenaLeaderboard rows={ranked} mounted={mounted} />
      </div>

      <TradingArenaBottomBar
        barOpen={barOpen}
        onToggleBar={() => setBarOpen((v) => !v)}
        playing={playing}
        onPlayToggle={() => setPlaying((v) => !v)}
        onStep={step}
        speed={speed}
        onSpeed={setSpeed}
        cursor={visible?.count ?? 0}
        total={full?.values.length ?? 0}
        canTrade={Boolean(visible)}
        hasPosition={Boolean(position)}
        onBuy={() => openOrder("buy")}
        onSell={() => openOrder("sell")}
        onClose={closeManual}
        qty={qty}
        onQty={setQty}
        riskCaps={riskCaps}
        riskBlocked={riskBlocked}
      />
    </div>
  );
}
