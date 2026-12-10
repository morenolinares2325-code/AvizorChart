"use client";

import {
  defaultArenaSlTp,
  fmtArenaPrice,
  parseArenaPriceInput,
} from "@/lib/arenaTradeLevels";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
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
import {
  arenaMaxOrderQty,
  clampArenaOrderQty,
  periodForInterval,
  riskCapsForTournament,
} from "@/lib/tradingLeagueMatch";
import {
  hitStopOrTarget,
  signedPnl,
  sliceCandles,
  type OpenPosition,
  type OrderSide,
  type ReplaySpeed,
} from "@/lib/replayEngine";
import {
  rivalHadNewTrade,
  rerank,
  arenaRosterSize,
  seedParticipants,
  tickBots,
} from "@/lib/tradingLeagueArenaEngine";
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
import { MkFightResultOverlay } from "@/components/league/battle/MkFightResultOverlay";
import { BattleFightResultOverlay } from "@/components/league/battle/BattleFightResultOverlay";
import { TournamentWinPanel } from "@/components/league/battle/TournamentWinPanel";
import { BattleDuelCountdownHud } from "@/components/league/battle/BattleDuelCountdownHud";
import { BattleGoSplash } from "@/components/league/battle/BattleGoSplash";
import { MkArenaStageBackdrop } from "@/components/league/battle/MkArenaStageBackdrop";
import { MkDuelVitalityBars } from "@/components/league/battle/MkHpRulesPanel";
import {
  mkArenaBackgroundForRank,
  mkFightNumberForRank,
} from "@/lib/mkArenaStages";
import { mkArenaOpponentProfile } from "@/lib/mkLadderProgress";
import { computeFighterHp } from "@/lib/mkDuelCombat";
import type { ArenaExitOptions } from "@/components/league/LeagueWorkspace";
import { TradingArenaLeaderboard } from "@/components/league/TradingArenaLeaderboard";
import { MORTAL_KOMBAT_TOURNAMENT_ID } from "@/lib/mortalKombatTradingBracket";
import { TRADING_BATTLE_TOURNAMENT_ID } from "@/lib/tradingBattleBracket";
import { getBattleCurrentRound, TRADING_BATTLE_DUEL_MS } from "@/lib/tradingBattleProgress";
import {
  MK_BURST_DAMAGE_TO_RIVAL,
  MK_HEAL_ON_BIG_RUN,
  qualifiesMkBigRun,
  resolveMkDuelOutcome,
  type MkVitalityAdjustments,
} from "@/lib/mkDuelCombat";
import { applyMkArenaChartTheme, applyLeagueIvoryChrome } from "@/lib/mkArenaVisualTheme";
import {
  beginArenaNativeSession,
  endArenaNativeSession,
  flushNativeQueue,
} from "@/lib/builderNativeRuntime";
import { useLeaderboardResize } from "@/components/league/useLeaderboardResize";
import { ImmersiveMark } from "@/components/layout/ImmersiveMark";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";
import { ArrowLeft } from "lucide-react";
import { ArenaSummaryOverlay } from "@/components/league/ArenaSummaryOverlay";

const EMPTY_DRAWINGS = new Set<DrawingId>();

/** Duración aleatoria de partida basada en la seed del match: 400-1000 velas */
function arenaLengthFromSeed(seed: string): number {
  const n = parseInt(seed, 36) >>> 0;
  return 400 + (n % 601); // 400 a 1000 velas
}
const LAB_INDICATORS: IndicatorId[] = [];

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
  onExit: (options?: ArenaExitOptions) => void;
}


function getDisplayName(): string {
  if (typeof window === "undefined") return "Tú";
  try {
    return localStorage.getItem("avizor_profile_name") ?? "Tú";
  } catch {
    return "Tú";
  }
}

export function TradingArenaLayout({ tournament, match, onExit }: TradingArenaLayoutProps) {
  const mounted = useIsMounted();
  const isMkTournament = tournament.id === MORTAL_KOMBAT_TOURNAMENT_ID;
  const isBattleTournament = tournament.id === TRADING_BATTLE_TOURNAMENT_ID;

  const exitToClassification = useCallback(
    (options?: Pick<ArenaExitOptions, "mkVictory" | "battleVictory">) => {
      if (isMkTournament) {
        onExit({ returnMkTournament: true, ...options });
        return;
      }
      if (isBattleTournament) {
        onExit({ returnBattleTournament: true, ...options });
        return;
      }
      onExit();
    },
    [isBattleTournament, isMkTournament, onExit],
  );

  useLayoutEffect(() => {
    beginArenaNativeSession();
    return () => {
      endArenaNativeSession();
    };
  }, []);

  useEffect(() => {
    document.body.classList.add("avizor-league-arena");
    if (isMkTournament) {
      document.body.classList.add("avizor-league-arena-mk");
    }
    return () => {
      document.body.classList.remove("avizor-league-arena");
      document.body.classList.remove("avizor-league-arena-mk");
    };
  }, [isMkTournament]);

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
  const [slInput, setSlInput] = useState("");
  const [tpInput, setTpInput] = useState("");
  const [slEnabled, setSlEnabled] = useState(true);
  const [tpEnabled, setTpEnabled] = useState(true);
  const [riskBlocked, setRiskBlocked] = useState<string | null>(null);
  const pendingSideRef = useRef<OrderSide>("buy");
  const rosterSize = useMemo(() => arenaRosterSize(tournament), [tournament]);
  const [participants, setParticipants] = useState<ArenaParticipant[]>(() =>
    seedParticipants(tournament, startBalance, getDisplayName(), arenaRosterSize(tournament)),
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
  const [theme, setTheme] = useState<ChartVisualTheme>(() => {
    const base = { ...DEFAULT_CHART_THEME, scheme: "dark" as const };
    return normalizeChartTheme(
      isMkTournament ? applyMkArenaChartTheme(base) : applyLeagueIvoryChrome(base),
    );
  });
  const { favorites, onToggleFavorite } = useIndicatorFavorites();
  const prevRankRef = useRef(participants);
  const sessionBaselineCursor = useRef<number | null>(null);

  const visible = useMemo(() => (full ? sliceCandles(full, cursor) : null), [cursor, full]);
  const chartColumnRef = useRef<HTMLDivElement>(null);

  const mkStage = useMemo(() => {
    if (!isMkTournament) return null;
    const opp = mkArenaOpponentProfile();
    return {
      url: mkArenaBackgroundForRank(opp.rank),
      fight: mkFightNumberForRank(opp.rank),
      rival: opp.name,
    };
  }, [isMkTournament, match.ticker, match.interval]);

  const bumpChartLayout = useCallback(() => {
    requestChartCenter();
    requestChartRightPad();
  }, []);

  const { width: leaderboardWidth, onSeparatorPointerDown } = useLeaderboardResize(bumpChartLayout);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      flushNativeQueue();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const id = window.setTimeout(bumpChartLayout, 80);
    const id2 = window.setTimeout(bumpChartLayout, 320);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(id2);
    };
  }, [isMkTournament, leaderboardWidth, bumpChartLayout]);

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
  const userTradeCount = useMemo(
    () => markers.filter((m) => m.kind === "entry").length,
    [markers],
  );
  const userWins = useMemo(
    () => markers.filter((m) => m.kind === "exit" && m.win === true).length,
    [markers],
  );
  const userLosses = useMemo(
    () => markers.filter((m) => m.kind === "exit" && m.win === false).length,
    [markers],
  );
  const userHasTraded = userTradeCount > 0 || position !== null;
  const displayUserPnlPct = userHasTraded ? userPnlPct : 0;
  const displayUserPnlCash = userHasTraded ? equity - startBalance : 0;

  const [mkFightLocked, setMkFightLocked] = useState(false);
  const [mkFinale, setMkFinale] = useState<"you-win" | "you-lose" | null>(null);
  const [battleFinale, setBattleFinale] = useState<"you-win" | "you-lose" | null>(null);
  const [battleFightLocked, setBattleFightLocked] = useState(false);
  const [showWinPanel, setShowWinPanel] = useState(false);
  const [goKey, setGoKey] = useState(0);
  const [duelMsLeft, setDuelMsLeft] = useState<number | null>(null);
  const duelEndsAtRef = useRef<number | null>(null);
  // Arena candle countdown
  const [gameEndCursor, setGameEndCursor] = useState<number | null>(null);
  const [arenaFinished, setArenaFinished] = useState(false);
  const [showArenaSummary, setShowArenaSummary] = useState(false);
  const arenaLen = useMemo(() => arenaLengthFromSeed(match.seed), [match.seed]);
  const duelLocked = mkFightLocked || battleFightLocked;
  const candlesLeft = gameEndCursor !== null ? Math.max(0, gameEndCursor - cursor) : null;
  const [mkYouVitality, setMkYouVitality] = useState<MkVitalityAdjustments>({ heal: 0, burstFromOpponent: 0 });
  const [mkRivalVitality, setMkRivalVitality] = useState<MkVitalityAdjustments>({ heal: 0, burstFromOpponent: 0 });

  const applyMkBigRunBonus = useCallback(
    (closed: { entry: number; qty: number; openedIndex?: number }, pnl: number) => {
      if (!isMkTournament || pnl <= 0) return;
      const barsHeld = Math.max(0, cursor - (closed.openedIndex ?? cursor));
      if (!qualifiesMkBigRun(barsHeld, pnl, closed.entry, closed.qty)) return;
      setMkYouVitality((v) => ({ ...v, heal: (v.heal ?? 0) + MK_HEAL_ON_BIG_RUN }));
      setMkRivalVitality((v) => ({
        ...v,
        burstFromOpponent: (v.burstFromOpponent ?? 0) + MK_BURST_DAMAGE_TO_RIVAL,
      }));
      setNarrator((lines) =>
        pushCall(lines, {
          text: `Racha ${barsHeld} velas · +${MK_HEAL_ON_BIG_RUN} HP y ${MK_BURST_DAMAGE_TO_RIVAL} de daño extra al rival.`,
          tone: "hype",
        }),
      );
    },
    [isMkTournament, cursor],
  );

  const ranked = useMemo(() => {
    const withYou = participants.map((p) =>
      p.isYou
        ? {
            ...p,
            pnlPct: displayUserPnlPct,
            pnlCash: displayUserPnlCash,
            trades: userTradeCount,
            wins: userWins,
            losses: userLosses,
          }
        : p.trades > 0
          ? p
          : { ...p, pnlPct: 0, pnlCash: 0, trades: 0, wins: 0, losses: 0 },
    );
    return rerank(withYou);
  }, [participants, displayUserPnlPct, displayUserPnlCash, userTradeCount, userWins, userLosses]);

  const mkRival = useMemo(() => ranked.find((p) => !p.isYou), [ranked]);
  const mkYou = useMemo(() => ranked.find((p) => p.isYou), [ranked]);

  const mkOutcome = useMemo(() => {
    if (!isMkTournament || !mkYou || !mkRival) return "pending" as const;
    return resolveMkDuelOutcome(
      { wins: mkYou.wins, losses: mkYou.losses },
      { wins: mkRival.wins, losses: mkRival.losses },
      { you: mkYouVitality, rival: mkRivalVitality },
    );
  }, [isMkTournament, mkYou, mkRival, mkYouVitality, mkRivalVitality]);

  useEffect(() => {
    if (!isMkTournament || mkOutcome === "pending" || mkFinale) return;
    setMkFinale(mkOutcome);
    if (mkOutcome === "you-win") setShowWinPanel(true);
    setMkFightLocked(true);
    setPlaying(false);
    const rivalLabel = mkRival?.name ?? "Tu rival";
    setNarrator((lines) =>
      pushNarrator(
        lines,
        mkOutcome === "you-win"
          ? `FATALITY — ${rivalLabel} eliminado. YOU WIN. Avanzas de fase.`
          : `YOU LOSE — tu vitalidad llegó a cero ante ${rivalLabel}.`,
        mkOutcome === "you-win" ? "hype" : "warning",
      ),
    );
  }, [isMkTournament, mkOutcome, mkFinale, mkRival?.name]);

  useEffect(() => {
    if (!isBattleTournament || !full) return;
    setBattleFinale(null);
    setBattleFightLocked(false);
    const endsAt = Date.now() + TRADING_BATTLE_DUEL_MS;
    duelEndsAtRef.current = endsAt;
    setDuelMsLeft(TRADING_BATTLE_DUEL_MS);
    setGoKey((k) => k + 1);
    setPlaying(true);
    setSpeed(5);
    const id = window.setInterval(() => {
      const left = Math.max(0, (duelEndsAtRef.current ?? endsAt) - Date.now());
      setDuelMsLeft(left);
    }, 200);
    return () => window.clearInterval(id);
  }, [isBattleTournament, full, match.interval, match.ticker]);

  const battleTimeUpRef = useRef(false);

  useEffect(() => {
    if (!isBattleTournament || battleFinale || duelMsLeft === null || duelMsLeft > 0) {
      battleTimeUpRef.current = false;
      return;
    }
    if (!mkYou || !mkRival || battleTimeUpRef.current) return;
    battleTimeUpRef.current = true;
    setPlaying(false);
    setBattleFightLocked(true);

    let userPct = displayUserPnlPct;
    if (position) {
      const pnl = signedPnl(position.side, position.entry, last, position.qty, "shares");
      const eq = balance + pnl;
      userPct = startBalance > 0 ? ((eq - startBalance) / startBalance) * 100 : 0;
      setBalance((b) => b + pnl);
      setMarkers((m) => [
        ...m,
        {
          date: lastDate,
          price: last,
          kind: "exit",
          side: position.side,
          win: pnl >= 0,
          label: `TIME ${pnl >= 0 ? "+" : ""}${pnl.toFixed(0)}`,
        },
      ]);
      setPosition(null);
      setSlInput("");
      setTpInput("");
    }

    const rivalPct = mkRival.pnlPct;
    const outcome =
      // Empate exacto de PnL% cuenta como victoria del jugador (igual criterio que el doble KO en Mortal Kombat Trading).
      userPct >= rivalPct ? "you-win" : "you-lose";
    setBattleFinale(outcome);
    if (outcome === "you-win") setShowWinPanel(true);
    const rivalLabel = mkRival.name;
    setNarrator((lines) =>
      pushNarrator(
        lines,
        outcome === "you-win"
          ? `TIME — PnL superior a ${rivalLabel}. YOU WIN. Avanzas de ronda.`
          : `YOU LOSE — ${rivalLabel} cierra el duelo de 5 min por delante en PnL.`,
        outcome === "you-win" ? "hype" : "warning",
      ),
    );
  }, [
    balance,
    battleFinale,
    displayUserPnlPct,
    duelMsLeft,
    isBattleTournament,
    last,
    lastDate,
    mkRival,
    mkYou,
    position,
    startBalance,
  ]);

  useEffect(() => {
    const controller = new AbortController();
    setFull(null);
    setError(null);
    if (!isBattleTournament) {
      setPlaying(false);
    }
    void fetchCandles(match.ticker, match.interval, controller.signal, period)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setFull(payload);
        const startC = Math.max(36, Math.floor(payload.values.length * 0.42));
        setCursor(startC);
        setArenaFinished(false);
        setGameEndCursor(Math.min(payload.values.length, startC + arenaLengthFromSeed(match.seed)));
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "No se pudo cargar el histórico.");
      });
    return () => controller.abort();
  }, [isBattleTournament, match.interval, match.ticker, period]);

  useEffect(() => {
    if (full && sessionBaselineCursor.current === null) {
      sessionBaselineCursor.current = cursor;
    }
  }, [full, cursor]);

  useEffect(() => {
    if (!playing || !full) return;
    const ms = Math.max(120, 650 / speed);
    const id = window.setInterval(() => {
      setCursor((c) => Math.min(full.values.length, c + 1));
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, speed, full]);

  // Arena candle countdown — trigger finish when cursor reaches gameEndCursor
  useEffect(() => {
    if (!full || !gameEndCursor || arenaFinished || isBattleTournament || isMkTournament) return;
    if (cursor < gameEndCursor) return;
    // Cierre forzado de posición al llegar al final
    setPlaying(false);
    setArenaFinished(true);
    setPosition((pos) => {
      if (!pos) return null;
      const pnl = signedPnl(pos.side, pos.entry, last, pos.qty, "shares");
      setBalance((b) => b + pnl);
      setMarkers((m) => [
        ...m,
        {
          date: lastDate,
          price: last,
          kind: "exit" as const,
          side: pos.side,
          win: pnl >= 0,
          label: `FIN ${pnl >= 0 ? "+" : ""}${pnl.toFixed(0)}`,
        },
      ]);
      setSlInput("");
      setTpInput("");
      return null;
    });
  }, [cursor, gameEndCursor, arenaFinished, full, isBattleTournament, isMkTournament, last, lastDate]);

  // Mostrar resumen 2.5s después de que arenaFinished sea true (tras el splash FINISH!)
  useEffect(() => {
    if (!arenaFinished) return;
    const id = window.setTimeout(() => setShowArenaSummary(true), 2500);
    return () => window.clearTimeout(id);
  }, [arenaFinished]);

  useEffect(() => {
    if (duelLocked || !position || !lastBar) return;
    const hit = hitStopOrTarget(lastBar, position);
    if (hit) {
      const exitPrice =
        hit === "sl"
          ? (position.sl as number)
          : hit === "tp"
            ? (position.tp as number)
            : last;
      const pnl = signedPnl(position.side, position.entry, exitPrice, position.qty, "shares");
      setBalance((b) => b + pnl);
      applyMkBigRunBonus(position, pnl);
      setMarkers((m) => [
        ...m,
        {
          date: lastDate,
          price: exitPrice,
          kind: "exit",
          side: position.side,
          win: pnl >= 0,
          label: `${hit.toUpperCase()} ${pnl >= 0 ? "+" : ""}${pnl.toFixed(0)}`,
        },
      ]);
      setNarrator((lines) => pushCall(lines, callUserExit(pnl, position.side)));
      setPosition(null);
      setSlInput("");
      setTpInput("");
    }
  }, [cursor, last, lastBar, lastDate, position, duelLocked, applyMkBigRunBonus]);

  const applyLevels = useCallback(
    (sl: number | null, tp: number | null) => {
      const nextSl = slEnabled ? sl : null;
      const nextTp = tpEnabled ? tp : null;
      setSlInput(nextSl != null ? fmtArenaPrice(nextSl) : "");
      setTpInput(nextTp != null ? fmtArenaPrice(nextTp) : "");
      setPosition((pos) => (pos ? { ...pos, sl: nextSl, tp: nextTp } : pos));
    },
    [slEnabled, tpEnabled],
  );

  const onTradeGuideChange = useCallback(
    (next: { sl: number | null; tp: number | null }) => {
      applyLevels(slEnabled ? next.sl : null, tpEnabled ? next.tp : null);
    },
    [applyLevels, slEnabled, tpEnabled],
  );

  function handleSlInput(value: string) {
    if (!slEnabled) return;
    setSlInput(value);
    const parsed = parseArenaPriceInput(value);
    setPosition((pos) => (pos ? { ...pos, sl: parsed } : pos));
  }

  function handleTpInput(value: string) {
    if (!tpEnabled) return;
    setTpInput(value);
    const parsed = parseArenaPriceInput(value);
    setPosition((pos) => (pos ? { ...pos, tp: parsed } : pos));
  }

  function toggleSlEnabled() {
    setSlEnabled((was) => {
      const next = !was;
      if (!next) {
        setSlInput("");
        setPosition((p) => (p ? { ...p, sl: null } : p));
      } else {
        setPosition((p) => {
          if (!p) return p;
          const price =
            parseArenaPriceInput(slInput) ?? defaultArenaSlTp(p.side, p.entry).sl;
          setSlInput(fmtArenaPrice(price));
          return { ...p, sl: price };
        });
      }
      return next;
    });
  }

  function toggleTpEnabled() {
    setTpEnabled((was) => {
      const next = !was;
      if (!next) {
        setTpInput("");
        setPosition((p) => (p ? { ...p, tp: null } : p));
      } else {
        setPosition((p) => {
          if (!p) return p;
          const price =
            parseArenaPriceInput(tpInput) ?? defaultArenaSlTp(p.side, p.entry).tp;
          setTpInput(fmtArenaPrice(price));
          return { ...p, tp: price };
        });
      }
      return next;
    });
  }

  function presetSlTp() {
    const refPrice = position?.entry ?? last;
    if (!refPrice) return;
    const side = position?.side ?? pendingSideRef.current;
    const { sl, tp } = defaultArenaSlTp(side, refPrice);
    applyLevels(slEnabled ? sl : null, tpEnabled ? tp : null);
  }

  useEffect(() => {
    if (!visible || visible.values.length < 2) return;
    const baseline = sessionBaselineCursor.current;
    if (baseline === null || cursor <= baseline) return;
    const prev = visible.values[visible.values.length - 2];
    const cur = visible.values[visible.values.length - 1];
    const open = prev[1];
    const close = cur[1];
    const deltaPct = open ? ((close - open) / open) * 100 : 0;

    setParticipants((prevP) => {
      const ticked = tickBots(prevP, deltaPct, cursor, startBalance);
      const merged = ticked.map((p) =>
        p.isYou
          ? {
              ...p,
              pnlPct: displayUserPnlPct,
              pnlCash: displayUserPnlCash,
              trades: userTradeCount,
              wins: userWins,
              losses: userLosses,
            }
          : p.trades > 0
            ? p
            : { ...p, pnlPct: 0, pnlCash: 0, trades: 0, wins: 0, losses: 0 },
      );
      const newTraders = rivalHadNewTrade(prevP, ticked);
      for (const rival of newTraders) {
        const side: OrderSide = Math.random() > 0.5 ? "buy" : "sell";
        setNarrator((lines) => pushCall(lines, callBotEntry(rival.name, side, match.ticker)));
        if (lastDate) {
          setBotMarkers((bm) =>
            [
              ...bm,
              {
                date: lastDate,
                price: last,
                kind: "entry" as const,
                side,
                label: rival.name.slice(0, 12),
              },
            ].slice(-40),
          );
        }
      }
      const next = rerank(merged);
      const playCall = callFromRankDelta(prevRankRef.current, next);
      if (playCall) {
        setNarrator((lines) => pushCall(lines, playCall));
      }
      prevRankRef.current = next;
      return merged;
    });
  }, [
    cursor,
    visible,
    last,
    lastDate,
    displayUserPnlPct,
    displayUserPnlCash,
    userTradeCount,
    userWins,
    userLosses,
    startBalance,
    match.ticker,
  ]);

  const maxOrderQty = useMemo(
    () => arenaMaxOrderQty(startBalance, riskCaps, last),
    [startBalance, riskCaps, last],
  );

  useEffect(() => {
    setQty((current) => clampArenaOrderQty(current, maxOrderQty));
  }, [maxOrderQty]);

  const openOrder = useCallback(
    (side: OrderSide) => {
      if (duelLocked || !visible || !lastBar || position) return;
      const allowed = arenaMaxOrderQty(startBalance, riskCaps, last);
      const size = Math.min(qty, allowed);
      if (size < 1) {
        setRiskBlocked("Size supera el tope de riesgo del torneo.");
        return;
      }
      setRiskBlocked(null);
      pendingSideRef.current = side;
      const stop = slEnabled ? parseArenaPriceInput(slInput) : null;
      const take = tpEnabled ? parseArenaPriceInput(tpInput) : null;
      const id = `u-${Date.now()}`;
      setPosition({
        id,
        side,
        qty: size,
        unit: "shares",
        entry: last,
        sl: stop,
        tp: take,
        openedAt: lastDate,
        openedIndex: cursor,
      });
      setMarkers((m) => [
        ...m,
        { date: lastDate, price: last, kind: "entry", side, label: side.toUpperCase() },
      ]);
      setNarrator((lines) => pushCall(lines, callUserEntry(side, match.ticker, last, size)));
    },
    [
      visible,
      lastBar,
      position,
      last,
      qty,
      slInput,
      tpInput,
      slEnabled,
      tpEnabled,
      lastDate,
      cursor,
      match.ticker,
      startBalance,
      riskCaps,
      duelLocked,
    ],
  );

  function closeManual() {
    if (duelLocked || !position) return;
    const pnl = signedPnl(position.side, position.entry, last, position.qty, "shares");
    setBalance((b) => b + pnl);
    applyMkBigRunBonus(position, pnl);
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
    setSlInput("");
    setTpInput("");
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

  const allMarkers = useMemo(() => [...markers, ...botMarkers], [markers, botMarkers]);

  return (
    <>
      <ImmersiveMark />
      <div
        className={[
          "avizor-terminal avizor-league-terminal relative flex h-full min-h-0 w-full flex-col overflow-hidden",
          isMkTournament ? "avizor-mk-arena-terminal" : "",
        ].join(" ")}
        data-mk-arena={isMkTournament ? "true" : undefined}
        data-scheme={theme.scheme}
        style={chromeVars(theme) as CSSProperties}
      >
      <div
        className={`avizor-arena-topbar flex h-10 shrink-0 items-center gap-3 border-b px-3 ${PL_IMMERSIVE} ${
          isMkTournament
            ? "border-orange-950/80 bg-gradient-to-r from-[#1a0608] via-[#2d0c0c] to-[#1a0508]"
            : "border-[#ddd8c4] bg-[var(--panel)]"
        }`}
      >
        <button
          type="button"
          onClick={() => exitToClassification()}
          className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${
            isMkTournament ? "text-orange-200/70 hover:text-amber-200" : "text-[#8a7a60] hover:text-[#6b4a12]"
          }`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isMkTournament ? "Clasificación" : "Lobby"}
        </button>
        <span className="font-mono text-[11px] text-[#8a7a60]">|</span>
        <span
          className={`truncate font-mono text-[11px] ${
            isMkTournament ? "font-semibold text-amber-100" : "text-[#2a2418]"
          }`}
        >
          {tournament.title}
        </span>
        <span
          className={`ml-auto font-mono text-[11px] ${isMkTournament ? "text-amber-300" : "text-bull"}`}
          suppressHydrationWarning
        >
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
        split={1}
        onSplit={() => undefined}
        onUndock={() => undefined}
        labMode
        scheme={theme.scheme}
        onScheme={applyScheme}
      />

      <div className="flex min-h-0 w-full min-w-0 flex-1 overflow-hidden">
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

        <div
          ref={chartColumnRef}
          className={`relative min-h-0 min-w-0 flex-1 overflow-hidden ${
            isMkTournament ? "bg-transparent" : "bg-[var(--avizor-chrome,#0b0e14)]"
          }`}
        >
          {isMkTournament && mkStage ? (
            <MkArenaStageBackdrop
              src={mkStage.url}
              fightNumber={mkStage.fight}
              label={`Escenario ${mkStage.fight}: ${mkStage.rival}`}
            />
          ) : null}
          {isMkTournament && mkYou && mkRival && !mkFinale ? (
            <MkDuelVitalityBars
              variant="hud"
              className="absolute left-1/2 top-4 z-[55] w-[min(97%,50rem)] -translate-x-1/2 sm:top-5"
              youName="Tú"
              rivalName={mkRival.name}
              youHp={computeFighterHp(mkYou.wins, mkYou.losses, mkRival.wins, mkYouVitality)}
              rivalHp={computeFighterHp(mkRival.wins, mkRival.losses, mkYou.wins, mkRivalVitality)}
            />
          ) : null}
          {/* GO! y FINISH! splash — todos los torneos */}
          {!mkFinale && (
            <BattleGoSplash
              key={goKey}
              msLeft={duelMsLeft}
              isBattleDuel={isBattleTournament}
              arenaFinished={arenaFinished}
            />
          )}
          {isBattleTournament && duelMsLeft !== null && !battleFinale && mkRival ? (
            <BattleDuelCountdownHud
              msLeft={duelMsLeft}
              round={getBattleCurrentRound()}
              rivalName={mkRival.name}
            />
          ) : null}
          {showWinPanel ? (
            <TournamentWinPanel
              tournamentName={tournament.title}
              rivalName={mkRival?.name ?? "Rival"}
              finalPnlPct={displayUserPnlPct}
              finalPnlCash={displayUserPnlCash}
              markers={markers}
              style={isMkTournament ? "mk" : "battle"}
              onClose={() => {
                setShowWinPanel(false);
                if (battleFinale === "you-win") exitToClassification({ battleVictory: true });
                else if (mkFinale === "you-win") exitToClassification({ mkVictory: true });
              }}
            />
          ) : null}
          {battleFinale && !showWinPanel ? (
            <BattleFightResultOverlay
              outcome={battleFinale}
              rivalName={mkRival?.name ?? "Rival"}
              round={getBattleCurrentRound()}
              onReturnToTournament={() =>
                exitToClassification({ battleVictory: battleFinale === "you-win" })
              }
            />
          ) : null}
          {mkFinale && !showWinPanel ? (
            <MkFightResultOverlay
              outcome={mkFinale}
              rivalName={mkRival?.name ?? "Rival"}
              onReturnToTournament={() =>
                exitToClassification({ mkVictory: mkFinale === "you-win" })
              }
            />
          ) : null}
          {/* Arena candle-countdown summary overlay */}
          {showArenaSummary ? (
            <ArenaSummaryOverlay
              tournament={tournament}
              ticker={match.ticker}
              interval={match.interval}
              startBalance={startBalance}
              finalEquity={equity}
              markers={markers}
              ranked={ranked}
              onExit={() => exitToClassification()}
            />
          ) : null}
          <div className="absolute inset-0 z-[2] min-h-[200px]">
          {visible ? (
            <ChartPane
              goldMetalFrame={!isMkTournament}
              mkStageFrame={isMkTournament}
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
              locked={locked || Boolean(position)}
              userDrawings={userDrawings}
              onUserDrawings={setUserDrawings}
              focused
              onFocus={() => undefined}
              dataOverride={visible}
              tradeGuide={tradeGuide}
              tradeGuideDraggable={Boolean(position)}
              tradeSlEnabled={slEnabled}
              tradeTpEnabled={tpEnabled}
              onTradeGuideChange={onTradeGuideChange}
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
            <div className="flex h-full flex-1 items-center justify-center font-mono text-xs text-[#8a7a60]">
              {error ?? "Cargando arena…"}
            </div>
          )}
          </div>
          <TradingArenaCommentator lines={narrator} />
        </div>

        {!isMkTournament ? (
          <div
            className="relative flex h-full shrink-0 flex-col"
            style={{ width: leaderboardWidth }}
          >
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Redimensionar panel de clasificación"
              title="Arrastrar para cambiar ancho"
              className="absolute left-0 top-0 z-20 h-full w-2 -translate-x-1/2 cursor-col-resize touch-none bg-transparent hover:bg-amber-400/20 active:bg-amber-400/35"
              onPointerDown={onSeparatorPointerDown}
            />
            <TradingArenaLeaderboard
              rows={ranked}
              mounted={mounted}
              rosterCap={rosterSize}
              tournamentId={tournament.id}
            />
          </div>
        ) : null}
      </div>

      <TradingArenaBottomBar
        mkArena={isMkTournament}
        barOpen={barOpen}
        onToggleBar={() => setBarOpen((v) => !v)}
        playing={playing}
        onPlayToggle={() => setPlaying((v) => !v)}
        onStep={step}
        speed={speed}
        onSpeed={setSpeed}
        cursor={visible?.count ?? 0}
        total={full?.values.length ?? 0}
        canTrade={Boolean(visible) && !duelLocked && !arenaFinished && (isBattleTournament ? (duelMsLeft ?? 1) > 0 : true)}
        hasPosition={Boolean(position)}
        onBuy={() => {
          pendingSideRef.current = "buy";
          openOrder("buy");
        }}
        onSell={() => {
          pendingSideRef.current = "sell";
          openOrder("sell");
        }}
        onClose={closeManual}
        qty={qty}
        maxQty={maxOrderQty}
        onQty={(n) => setQty(clampArenaOrderQty(n, maxOrderQty))}
        sl={slInput}
        tp={tpInput}
        onSl={handleSlInput}
        onTp={handleTpInput}
        slPlaceholder={slPlaceholder}
        tpPlaceholder={tpPlaceholder}
        onPresetLevels={last ? presetSlTp : undefined}
        slEnabled={slEnabled}
        tpEnabled={tpEnabled}
        onToggleSl={toggleSlEnabled}
        onToggleTp={toggleTpEnabled}
        riskCaps={riskCaps}
        riskBlocked={riskBlocked}
        candlesLeft={candlesLeft}
        arenaLen={arenaLen}
        arenaFinished={arenaFinished}
      />
      </div>
    </>
  );
}
