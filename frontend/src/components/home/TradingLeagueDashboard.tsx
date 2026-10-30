"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ACTIVE_TOURNAMENTS,
  findTournament,
  UPCOMING_CHALLENGES,
  type ActiveTournament,
  type UpcomingChallenge,
} from "@/lib/tradingLeagueData";
import {
  ArrowLeft,
  Bot,
  Clock,
  Crown,
  Shield,
  Swords,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";

type LobbyTab = "active" | "upcoming";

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
    return "border-emerald-500/40 bg-emerald-500/10 text-emerald-300";
  }
  if (d === "Élite") {
    return "border-amber-500/40 bg-amber-500/10 text-amber-200";
  }
  return "border-sky-500/40 bg-sky-500/10 text-sky-200";
}

function Countdown({ target }: { target: Date }) {
  const mounted = useIsMounted();
  const [now, setNow] = useState(0);

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const diff = Math.max(0, target.getTime() - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  if (!mounted) {
    return (
      <div className="flex gap-2 font-mono text-sm tabular-nums text-zinc-100" suppressHydrationWarning>
        {["d", "h", "m", "s"].map((label) => (
          <span
            key={label}
            className="min-w-[2.5rem] rounded-md border border-zinc-800 bg-zinc-950/80 px-2 py-1 text-center"
          >
            00<span className="ml-0.5 text-[10px] text-zinc-500">{label}</span>
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="flex gap-2 font-mono text-sm tabular-nums text-zinc-100">
      {[
        { label: "d", value: days },
        { label: "h", value: hours },
        { label: "m", value: minutes },
        { label: "s", value: seconds },
      ].map((part) => (
        <span
          key={part.label}
          className="min-w-[2.5rem] rounded-md border border-zinc-800 bg-zinc-950/80 px-2 py-1 text-center"
        >
          {String(part.value).padStart(2, "0")}
          <span className="ml-0.5 text-[10px] text-zinc-500">{part.label}</span>
        </span>
      ))}
    </div>
  );
}

function TournamentCard({
  tournament,
  enrolled,
  mounted,
  onEnroll,
  onOpen,
}: {
  tournament: ActiveTournament;
  enrolled: boolean;
  mounted: boolean;
  onEnroll: () => void;
  onOpen: () => void;
}) {
  const fill = Math.min(100, (tournament.participants / tournament.maxParticipants) * 100);

  return (
    <article className="flex flex-col rounded-xl border border-zinc-800/90 bg-zinc-950/70 p-5 shadow-terminal transition hover:border-bull/30">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span
            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${difficultyTone(tournament.difficulty)}`}
          >
            {tournament.difficulty}
          </span>
          <h3 className="mt-2 text-lg font-semibold text-zinc-50">{tournament.title}</h3>
          <p className="mt-1 text-sm text-zinc-400">{tournament.subtitle}</p>
        </div>
        <Trophy className="h-5 w-5 shrink-0 text-bull" aria-hidden />
      </div>

      <ul className="mt-4 space-y-1.5 text-xs text-zinc-400">
        {tournament.rules.slice(0, 2).map((rule) => (
          <li key={rule} className="flex gap-2">
            <span className="text-bull">·</span>
            <span>{rule}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2">
          <p className="flex items-center gap-1 text-zinc-500">
            <Wallet className="h-3 w-3" aria-hidden />
            Capital inicial
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-zinc-100" suppressHydrationWarning>
            {fmtMoney(tournament.capital, mounted)}
          </p>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2">
          <p className="flex items-center gap-1 text-zinc-500">
            <Clock className="h-3 w-3" aria-hidden />
            Duración
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-zinc-100">{tournament.durationDays} días</p>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex justify-between text-[10px] text-zinc-500">
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3" aria-hidden />
            {fmtInteger(tournament.participants, mounted)} / {fmtInteger(tournament.maxParticipants, mounted)}
          </span>
          <span>{tournament.status === "live" ? "En curso" : "Inscripción abierta"}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-bull" style={{ width: `${fill}%` }} />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onOpen}
          className="flex-1 rounded-md border border-zinc-700 px-3 py-2 text-sm font-medium text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-900"
        >
          Ver detalle
        </button>
        <button
          type="button"
          onClick={onEnroll}
          disabled={enrolled}
          className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold transition ${
            enrolled
              ? "cursor-default bg-zinc-800 text-zinc-400"
              : "bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-500 hover:to-emerald-400"
          }`}
        >
          {enrolled ? "Inscrito" : "Inscribirse"}
        </button>
      </div>
    </article>
  );
}

function UpcomingCard({ challenge, mounted }: { challenge: UpcomingChallenge; mounted: boolean }) {
  return (
    <article className="rounded-xl border border-dashed border-zinc-700/80 bg-zinc-950/40 p-5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">En recámara</p>
      <h3 className="mt-2 text-lg font-semibold text-zinc-100">{challenge.title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-zinc-400">{challenge.teaser}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Apertura en</p>
          <div className="mt-2">
            <Countdown target={challenge.opensAt} />
          </div>
        </div>
        <div className="text-right text-xs text-zinc-400">
          <p>{challenge.format}</p>
          <p className="mt-1 font-mono text-sm text-zinc-200" suppressHydrationWarning>
            {fmtMoney(challenge.capital, mounted)}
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
  enrolled,
}: {
  tournament: ActiveTournament;
  mounted: boolean;
  onBack: () => void;
  onStartCombat?: (tournamentId: string) => void;
  enrolled: boolean;
}) {
  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-zinc-400 transition hover:text-bull"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Volver al lobby
      </button>

      <header className="rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-950 via-zinc-950 to-emerald-950/20 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${difficultyTone(tournament.difficulty)}`}
            >
              {tournament.difficulty}
            </span>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">{tournament.title}</h3>
            <p className="mt-1 text-sm text-zinc-400">{tournament.universe}</p>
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
        <section className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-5">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Crown className="h-4 w-4 text-amber-400" aria-hidden />
            Leaderboard en vivo
          </h4>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-500">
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
                    className={`border-b border-zinc-800/70 ${row.isYou ? "bg-bull/5" : ""}`}
                  >
                    <td className="py-2.5 pr-3 font-mono text-zinc-400">{row.rank}</td>
                    <td className="py-2.5 pr-3">
                      <span className="flex items-center gap-2 font-medium text-zinc-100">
                        {row.isBot ? (
                          <Bot className="h-3.5 w-3.5 text-sky-400" aria-hidden />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-bull" aria-hidden />
                        )}
                        {row.trader}
                      </span>
                    </td>
                    <td
                      className={`py-2.5 pr-3 text-right font-mono font-semibold ${row.pnlPct >= 0 ? "text-bull" : "text-bear"}`}
                    >
                      {row.pnlPct >= 0 ? "+" : ""}
                      {row.pnlPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-zinc-300">{row.winRate}%</td>
                    <td className="py-2.5 text-right font-mono text-zinc-400">{row.trades}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-5">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Shield className="h-4 w-4 text-emerald-400" aria-hidden />
              Reglas del torneo
            </h4>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-400">
              {tournament.rules.map((rule) => (
                <li key={rule} className="flex gap-2">
                  <span className="text-bull">▸</span>
                  {rule}
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-5">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Swords className="h-4 w-4 text-amber-400" aria-hidden />
              Directrices de combate
            </h4>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-400">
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

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onStartCombat?.(tournament.id)}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-gradient-to-r from-emerald-600 to-emerald-500 px-5 py-3 text-sm font-semibold text-white transition hover:from-emerald-500 hover:to-emerald-400 sm:flex-none"
        >
          <Swords className="h-4 w-4" aria-hidden />
          Iniciar combate
        </button>
        {!enrolled ? (
          <p className="self-center text-xs text-zinc-500">Recomendado: inscríbete antes de entrar a la arena.</p>
        ) : null}
      </div>
    </div>
  );
}

export function TradingLeagueDashboard({ onStartCombat }: { onStartCombat?: (id: string) => void }) {
  const mounted = useIsMounted();
  const [tab, setTab] = useState<LobbyTab>("active");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState<Set<string>>(() => new Set());

  const selected = useMemo(
    () => (selectedId ? findTournament(selectedId) : undefined),
    [selectedId],
  );

  function toggleEnroll(id: string) {
    setEnrolled((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  return (
    <div className="mt-10">
      {selected ? (
        <TournamentDetail
          tournament={selected}
          mounted={mounted}
          enrolled={enrolled.has(selected.id)}
          onBack={() => setSelectedId(null)}
          onStartCombat={onStartCombat}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-1">
            <button
              type="button"
              onClick={() => setTab("active")}
              className={`rounded-t-md px-4 py-2 text-sm font-semibold transition ${
                tab === "active"
                  ? "border-b-2 border-bull text-bull"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
            >
              Torneos disponibles
            </button>
            <button
              type="button"
              onClick={() => setTab("upcoming")}
              className={`rounded-t-md px-4 py-2 text-sm font-semibold transition ${
                tab === "upcoming"
                  ? "border-b-2 border-bull text-bull"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
            >
              Próximamente
            </button>
          </div>

          {tab === "active" ? (
            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {ACTIVE_TOURNAMENTS.map((t) => (
                <TournamentCard
                  key={t.id}
                  tournament={t}
                  mounted={mounted}
                  enrolled={enrolled.has(t.id)}
                  onEnroll={() => toggleEnroll(t.id)}
                  onOpen={() => setSelectedId(t.id)}
                />
              ))}
            </div>
          ) : (
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {UPCOMING_CHALLENGES.map((c) => (
                <UpcomingCard key={c.id} challenge={c} mounted={mounted} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
