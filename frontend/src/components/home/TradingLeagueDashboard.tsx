"use client";

import { BTN_LEAGUE_START, CARD_GOLD_METAL, TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  ACTIVE_TOURNAMENTS,
  findTournament,
  type ActiveTournament,
} from "@/lib/tradingLeagueData";
import { TRADING_BATTLE_TOURNAMENT_ID } from "@/lib/tradingBattleBracket";
import { MORTAL_KOMBAT_TOURNAMENT_ID } from "@/lib/mortalKombatTradingBracket";
import { isBracketDuelTournament } from "@/lib/bracketTournaments";
import { TradingBattleTournament } from "@/components/league/battle/TradingBattleTournament";
import { MortalKombatTradingTournament } from "@/components/league/battle/MortalKombatTradingTournament";
import { LeagueTraderCell } from "@/components/league/LeagueTraderCell";
import {
  ArrowLeft,
  Clock,
  Crown,
  GitBranch,
  Shield,
  Swords,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";

type LobbyTab = "active" | "battle" | "mk";

function useIsMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

/** Evita mismatch SSR: sin separadores hasta montar en cliente. */
function fmtMoney(value: number, mounted: boolean): string {
  if (!mounted) {
    return `$${value}`;
  }
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function fmtInteger(value: number, mounted: boolean): string {
  if (!mounted) {
    return String(value);
  }
  return value.toLocaleString("en-US");
}

function difficultyTone(d: ActiveTournament["difficulty"]): string {
  if (d === "Novato") {
    return "border-accent-500/40 bg-accent-500/10 text-accent-300";
  }
  if (d === "Élite") {
    return "border-amber-500/40 bg-amber-500/10 text-amber-200";
  }
  return "border-sky-500/40 bg-sky-500/10 text-sky-200";
}

function TournamentCard({
  tournament,
  enrolled,
  mounted,
  onEnroll,
  onOpen,
  onStart,
}: {
  tournament: ActiveTournament;
  enrolled: boolean;
  mounted: boolean;
  onEnroll: () => void;
  onOpen: () => void;
  onStart?: () => void;
}) {
  function handleStart() {
    if (!enrolled) {
      onEnroll();
    }
    if (onStart) {
      onStart();
    } else {
      onOpen();
    }
  }
  const fill = Math.min(100, (tournament.participants / tournament.maxParticipants) * 100);
  const isBattle = isBracketDuelTournament(tournament.id);

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-2xl bg-[var(--panel)] shadow-[0_4px_20px_rgba(42,36,24,0.08)] transition hover:bg-[var(--panel)] ${CARD_GOLD_METAL}`}
    >
      <div className="relative aspect-video w-full">
        <Image
          src={tournament.coverImage}
          alt=""
          fill
          className="object-cover object-center"
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          priority={false}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/75 via-zinc-950/10 to-transparent" />
        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span
            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm ${difficultyTone(tournament.difficulty)}`}
          >
            {tournament.difficulty}
          </span>
          {tournament.status === "live" ? (
            <span className="rounded-full border border-bull/40 bg-bull/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-bull">
              En vivo
            </span>
          ) : null}
          {isBattle ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-100">
              <GitBranch className="h-3 w-3" aria-hidden />
              Bracket 1v1
            </span>
          ) : null}
        </div>
        <Trophy className="absolute right-3 top-3 h-5 w-5 text-bull drop-shadow" aria-hidden />
      </div>

      <div className="flex flex-1 flex-col p-5">
      <div>
          <button
            type="button"
            onClick={onOpen}
            className={`text-left text-lg font-semibold text-[#2a2418] ${TEXT_GOLD_HOVER}`}
          >
            {tournament.title}
          </button>
          <p className="mt-1 text-sm text-[#8a7a60]">{tournament.subtitle}</p>
      </div>

      <ul className="mt-4 space-y-1.5 text-xs text-[#8a7a60]">
        {tournament.rules.slice(0, isBattle ? 3 : 2).map((rule) => (
          <li key={rule} className="flex gap-2">
            <span className="text-bull">·</span>
            <span>{rule}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg border border-[#ddd8c4]/60 bg-[var(--background)] px-3 py-2">
          <p className="flex items-center gap-1 text-[#2a2418]0">
            <Wallet className="h-3 w-3" aria-hidden />
            {isBattle ? "Capital por duelo" : "Capital inicial"}
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-[#2a2418]" suppressHydrationWarning>
            {fmtMoney(tournament.capital, mounted)}
          </p>
        </div>
        <div className="rounded-lg border border-[#ddd8c4]/60 bg-[var(--background)] px-3 py-2">
          <p className="flex items-center gap-1 text-[#2a2418]0">
            {isBattle ? <Swords className="h-3 w-3" aria-hidden /> : <Clock className="h-3 w-3" aria-hidden />}
            {isBattle ? "Formato" : "Duración"}
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-[#2a2418]">
            {isBattle ? "2 / arena" : `${tournament.durationDays} días`}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex justify-between text-[10px] text-[#2a2418]0">
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3" aria-hidden />
            {isBattle
              ? `${fmtInteger(tournament.participants, mounted)} en cuadro · duelos paralelos`
              : `${fmtInteger(tournament.participants, mounted)} / ${fmtInteger(tournament.maxParticipants, mounted)}`}
          </span>
          <span>{tournament.status === "live" ? "En curso" : "Inscripción abierta"}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
          <div className="h-full rounded-full bg-gradient-to-r from-accent-600 to-bull" style={{ width: `${fill}%` }} />
        </div>
      </div>

      <div className="mt-5">
        <button
          type="button"
          onClick={handleStart}
          className={`${BTN_LEAGUE_START} flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm`}
        >
          <Swords className="h-4 w-4" aria-hidden />
          Start
        </button>
        <p className="mt-2 text-center text-[10px] text-[#2a2418]0">
          {onStart ? "Briefing y arena" : "Pulsa el título para reglas y ranking"}
        </p>
      </div>
      </div>
    </article>
  );
}

function TournamentDetail({
  tournament,
  mounted,
  onBack,
  onStartCombat,
  onEnroll,
  enrolled,
}: {
  tournament: ActiveTournament;
  mounted: boolean;
  onBack: () => void;
  onStartCombat?: (tournamentId: string) => void;
  onEnroll?: () => void;
  enrolled: boolean;
}) {
  function handleStart() {
    if (!enrolled) {
      onEnroll?.();
    }
    onStartCombat?.(tournament.id);
  }
  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#8a7a60] transition hover:text-[#1a7a40]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Volver al lobby
      </button>

      <header className="overflow-hidden rounded-xl border border-[#ddd8c4]/60 bg-gradient-to-br from-zinc-950 via-zinc-950 to-accent-950/20">
        <div className="relative aspect-[21/9] w-full">
          <Image
            src={tournament.coverImage}
            alt=""
            fill
            className="object-cover object-center"
            sizes="(max-width: 1024px) 100vw, 70vw"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/85 via-transparent to-transparent" />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4 p-6">
          <div>
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${difficultyTone(tournament.difficulty)}`}
            >
              {tournament.difficulty}
            </span>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[#2a2418]">{tournament.title}</h3>
            <p className="mt-1 text-sm text-[#8a7a60]">{tournament.universe}</p>
          </div>
          <div className="rounded-lg border border-bull/30 bg-bull/10 px-4 py-2 text-right">
            <p className="text-[10px] uppercase tracking-wider text-bull/80">Capital simulado</p>
            <p className="font-mono text-xl font-bold text-bull" suppressHydrationWarning>
              {fmtMoney(tournament.capital, mounted)}
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-5">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-[#2a2418]">
            <Crown className="h-4 w-4 text-amber-400" aria-hidden />
            Leaderboard en vivo
          </h4>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#ddd8c4]/60 text-[10px] uppercase tracking-wider text-[#2a2418]0">
                  <th className="pb-2 pr-3">#</th>
                  <th className="pb-2 pr-3">Operador</th>
                  <th className="pb-2 pr-3 text-right">PnL %</th>
                  <th className="pb-2 pr-3 text-right">Win</th>
                  <th className="pb-2 text-right">Trades</th>
                </tr>
              </thead>
              <tbody>
                {tournament.leaderboard.map((row) => (
                  <tr
                    key={`${row.rank}-${row.trader}`}
                    className={`border-b border-[#ddd8c4]/60/70 ${row.isYou ? "bg-bull/5" : ""}`}
                  >
                    <td className="py-2.5 pr-3 font-mono text-[#8a7a60]">{row.rank}</td>
                    <td className="py-2.5 pr-3">
                      <LeagueTraderCell
                        name={row.trader}
                        country={row.country}
                        gender={row.gender}
                        isYou={row.isYou}
                      />
                    </td>
                    <td
                      className={`py-2.5 pr-3 text-right font-mono font-semibold ${row.pnlPct >= 0 ? "text-bull" : "text-bear"}`}
                    >
                      {row.pnlPct >= 0 ? "+" : ""}
                      {row.pnlPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#5a4a35]">{row.winRate}%</td>
                    <td className="py-2.5 text-right font-mono text-[#8a7a60]">{row.trades}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-5">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#2a2418]">
              <Shield className="h-4 w-4 text-accent-400" aria-hidden />
              Reglas del torneo
            </h4>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#8a7a60]">
              {tournament.rules.map((rule) => (
                <li key={rule} className="flex gap-2">
                  <span className="text-bull">▸</span>
                  {rule}
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-5">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#2a2418]">
              <Swords className="h-4 w-4 text-amber-400" aria-hidden />
              Directrices de combate
            </h4>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#8a7a60]">
              {tournament.combatGuidelines.map((line) => (
                <li key={line} className="flex gap-2">
                  <span className="text-amber-400/90">⚡</span>
                  {line}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <button
        type="button"
        onClick={handleStart}
        disabled={!onStartCombat}
        className={`${BTN_LEAGUE_START} inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm sm:w-auto sm:min-w-[220px]`}
      >
        <Swords className="h-4 w-4" aria-hidden />
        Start
      </button>
    </div>
  );
}

export function TradingLeagueDashboard({
  onStartCombat,
  openMkTab,
  onMkTabOpened,
  openBattleTab,
  onBattleTabOpened,
}: {
  onStartCombat?: (id: string) => void;
  openMkTab?: boolean;
  onMkTabOpened?: () => void;
  openBattleTab?: boolean;
  onBattleTabOpened?: () => void;
}) {
  const mounted = useIsMounted();
  const [tab, setTab] = useState<LobbyTab>(() =>
    openMkTab ? "mk" : openBattleTab ? "battle" : "active",
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState<Set<string>>(() => new Set());

  const selected = useMemo(
    () => (selectedId ? findTournament(selectedId) : undefined),
    [selectedId],
  );

  useEffect(() => {
    if (openMkTab) {
      setTab("mk");
      onMkTabOpened?.();
    }
  }, [openMkTab, onMkTabOpened]);

  useEffect(() => {
    if (openBattleTab) {
      setTab("battle");
      onBattleTabOpened?.();
    }
  }, [openBattleTab, onBattleTabOpened]);

  function toggleEnroll(id: string) {
    setEnrolled((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  return (
    <div className="mt-10">
      {!selected ? (
        <div className="mb-8 flex flex-wrap items-end gap-3 border-b border-amber-900/25 pb-0">
          <button
            type="button"
            onClick={() => setTab("active")}
            data-active={tab === "active" ? "true" : "false"}
            className="avizor-league-lobby-tab"
          >
            Tournaments
          </button>
          <button
            type="button"
            onClick={() => setTab("battle")}
            data-active={tab === "battle" ? "true" : "false"}
            className="avizor-league-lobby-tab"
          >
            Trading Battle Arena
          </button>
          <button
            type="button"
            onClick={() => setTab("mk")}
            data-active={tab === "mk" ? "true" : "false"}
            className="avizor-league-lobby-tab"
          >
            Mortal Kombat Trading
          </button>
        </div>
      ) : null}

      {selected ? (
        <TournamentDetail
          tournament={selected}
          mounted={mounted}
          enrolled={enrolled.has(selected.id)}
          onBack={() => setSelectedId(null)}
          onStartCombat={onStartCombat}
          onEnroll={() => toggleEnroll(selected.id)}
        />
      ) : tab === "battle" ? (
        <TradingBattleTournament
          onBack={() => setTab("active")}
          onStartCombat={
            onStartCombat ? () => onStartCombat(TRADING_BATTLE_TOURNAMENT_ID) : undefined
          }
        />
      ) : tab === "mk" ? (
        <MortalKombatTradingTournament
          onBack={() => setTab("active")}
          onStartCombat={
            onStartCombat ? () => onStartCombat(MORTAL_KOMBAT_TOURNAMENT_ID) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ACTIVE_TOURNAMENTS.filter((t) => !isBracketDuelTournament(t.id)).map((t) => (
            <TournamentCard
              key={t.id}
              tournament={t}
              mounted={mounted}
              enrolled={enrolled.has(t.id)}
              onEnroll={() => toggleEnroll(t.id)}
              onOpen={() => setSelectedId(t.id)}
              onStart={onStartCombat ? () => onStartCombat(t.id) : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
