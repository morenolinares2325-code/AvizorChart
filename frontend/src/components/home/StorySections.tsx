"use client";
import React from "react";
import { AvizorBotHomePromo } from "@/components/home/AvizorBotHomePromo";
import { SectionAgentBoost } from "@/components/home/SectionAgentBoost";
import { TeamSection } from "@/components/home/TeamSection";
import { MacroPulse } from "@/components/home/MacroPulse";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Activity,
  ArrowRight,
  ChartCandlestick,
  GraduationCap,
  Headphones,
  Mic2,
  Play,
  Radio,
  ScanLine,
  Table2,
  Triangle,
  Trophy,
  Users,
  Volume2,
  Zap,
} from "lucide-react";
import {
  SafeCarteraHomePreview,
  SafeEventsGalleryCarousel,
  SafeMegaGraficoHomePreviews,
  SafeNoticiasHomePreview,
  SafeSocialMediaBar,
} from "@/components/home/StoryClientBlocks";
import type { LucideIcon } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { ACTIVE_TOURNAMENTS, type ActiveTournament } from "@/lib/tradingLeagueData";
import { LIVE_CHANNELS } from "@/components/news/newsTheme";
import { CARD_GOLD_METAL, CARD_HOME_COOKIE, TEXT_GOLD_METAL } from "@/lib/uiClasses";

/* ─── Paleta base del proyecto ─────────────────────────────────────────────── */
// Paleta Marfil Dorado — bg:var(--background) panel:var(--panel) border:var(--border) accent:var(--accent)
// Todos los fondos son variantes gris-púrpura, sin azul.

/* ─── Card glassmorphism + marco oro metalizado ───────────────────────────── */
const cardClass = CARD_HOME_COOKIE;

/* shimmer decorativo en hover */
function Shimmer() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[.035] to-transparent transition-transform duration-500 group-hover:translate-x-full"
    />
  );
}

/* ─── Número de sección decorativo ───────────────────────────────────────── */
function SecNumber({ n }: { n: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 select-none font-black leading-none text-[#1a56a0]"
      style={{ fontSize: "clamp(100px, 14vw, 180px)", opacity: 0.03 }}
    >
      {n}
    </span>
  );
}

/* ─── Línea divisora antes del kicker ───────────────────────────────────── */
function DividerLine() {
  return (
    <div
      aria-hidden
      className="mb-5 h-[3px] w-12 rounded-full"
      style={{ background: "linear-gradient(90deg,var(--gold),rgba(184,134,11,0.15))" }}
    />
  );
}

/* ─── Tipografía ──────────────────────────────────────────────────────────── */
function SectionKicker({ children }: { children: string }) {
  return (
    <p
      className={`cursor-default text-xs font-semibold uppercase tracking-[0.2em] ${TEXT_GOLD_METAL}`}
    >
      {children}
    </p>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mt-3 max-w-3xl cursor-default text-3xl font-semibold tracking-tight text-[#2a2418] md:text-4xl">
      {children}
    </h2>
  );
}

function SectionLead({ children }: { children: string }) {
  return (
    <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#8a7a60] md:text-[15px]">
      {children}
    </p>
  );
}

function SectionHead({ children }: { children: ReactNode }) {
  return <div className="max-w-4xl">{children}</div>;
}

/* ─── Botones ─────────────────────────────────────────────────────────────── */
const btnSolid =
  "inline-flex items-center gap-2 rounded-full bg-[#1a56a0] px-5 py-2.5 text-sm font-bold text-white " +
  "shadow-[0_0_24px_rgba(26,86,160,0.25)] transition hover:-translate-y-0.5 hover:shadow-[0_0_36px_rgba(26,86,160,0.40)]";

const btnGhost =
  "inline-flex items-center gap-2 rounded-full border border-[#ddd8c4] px-5 py-2.5 text-sm font-medium " +
  "text-[#8a7a60] transition hover:border-[#1a56a0]/50 hover:text-[#1a56a0]";

/* ─── Datos ───────────────────────────────────────────────────────────────── */
const SCREEN_CARDS: { title: string; body: string; icon: LucideIcon; tag: string; num: string }[] = [
  {
    num: "01", title: "Pre-ruptura geométrica", tag: "Técnico", icon: Triangle,
    body: "Precio a menos de 1.5% del vértice de triángulos, canales y cuñas. El cribado marca la vela de detonación, no el follow-through.",
  },
  {
    num: "02", title: "Squeeze de volatilidad", tag: "Técnico", icon: Zap,
    body: "Bandas de Bollinger dentro de Keltner: compresión lista para expandirse. Filtro cuantitativo sobre el universo USA y multiactivo.",
  },
  {
    num: "03", title: "Volumen de ruptura", tag: "Volumen", icon: Volume2,
    body: "Clústeres de volumen relativo, desequilibrio de flujo y confirmación de absorción antes de cruzar el nivel clave.",
  },
  {
    num: "04", title: "Cruces y régimen", tag: "Técnico", icon: Activity,
    body: "Proximidad a EMA 9/21, 50/200 y giros de Supertrend evaluados en el mismo barrido que el score Avizor 0–100.",
  },
];

/* ─── Fondos de sección (variantes de la paleta gris-púrpura) ─────────────── */
const BG_DARK = "linear-gradient(160deg,#f3f0e6 0%,#faf8f2 55%,#ede9db 100%)";
const BG_MID  = "linear-gradient(160deg,#f8f6ef 0%,#fdf9f3 60%,#f2eee0 100%)";

const SECTION_INNER = "mx-auto max-w-[1600px] px-4 py-10 md:py-12 lg:py-14";
const SECTION_INNER_LEAGUE = "mx-auto max-w-[1600px] px-4 py-8 md:py-10 lg:py-12";

const LEAGUE_CHIP_TONES = [
  "border-emerald-500/30 bg-emerald-500/10 text-emerald-100/90",
  "border-sky-500/30 bg-sky-500/10 text-sky-100/90",
  "border-amber-500/30 bg-amber-500/10 text-amber-100/90",
  "border-violet-500/30 bg-violet-500/10 text-violet-100/90",
] as const;

function leagueVarietyChips(t: ActiveTournament): string[] {
  const map: Record<string, string[]> = {
    "trading-battle-64": ["Cuadro 32", "Duelo 5 min", "1v1 bracket"],
    "mortal-kombat-trading": ["Torre top 10", "Vitalidad HP", "KO por trades"],
    "nueva-york-trading-masters": ["NYSE · NASDAQ", "Mesa ranking", "Intradía USA"],
    "londres-market-cup": ["FTSE · LSE", "Swing / día", "Ranking EU"],
    "singapur-capital-clash": ["Asia-Pacífico", "Multi-activo", "Volatilidad"],
    "dubai-gold-league": ["Commodities", "Oro · FX", "Macro"],
    "tokio-trading-challenge": ["Nikkei", "Sesión Asia", "Momentum"],
    "madrid-trading-open": ["IBEX · BME", "Sesión EU", "Paper local"],
    "johannesburgo-market-summit": ["África", "Recursos", "Emergentes"],
    "sidney-pacific-cup": ["ASX", "Pacífico", "Commodities"],
    "toronto-trading-league": ["TSX", "Canadá", "Energy"],
    "sao-paulo-trading-arena": ["B3", "LatAm", "FX local"],
    "nvda-momentum-cup": ["Single-ticker", "Momentum", "Tech"],
    "crypto-volatility-arena": ["Cripto 24/7", "Alta vol.", "Sandbox"],
    "earnings-survivor": ["Earnings", "Event-driven", "Supervivencia"],
  };
  if (map[t.id]) return map[t.id];
  return [t.difficulty, "Ranking en vivo", "Paper trading"];
}
const SECTION_BORDER = "border-b border-[#ddd8c4]/40";

function TournamentCarousel({ tournaments, cardClass, leagueVarietyChips }: {
  tournaments: typeof ACTIVE_TOURNAMENTS;
  cardClass: string;
  leagueVarietyChips: (t: (typeof ACTIVE_TOURNAMENTS)[0]) => string[];
}) {
  const [idx, setIdx] = React.useState(0);
  const visible = 3;
  const total = tournaments.length;
  const prev = () => setIdx((i) => Math.max(0, i - 1));
  const next = () => setIdx((i) => Math.min(total - visible, i + 1));
  const canPrev = idx > 0;
  const canNext = idx < total - visible;

  return (
    <div className="mt-3">
      <div className="overflow-hidden">
        <div
          className="flex gap-3 transition-transform duration-500 ease-in-out"
          style={{ transform: `translateX(calc(-${idx} * (100% / ${visible} + 4px)))` }}
        >
          {tournaments.map((t) => {
            const chips = leagueVarietyChips(t);
            return (
              <Link
                key={t.id}
                href="/league"
                className={`${cardClass} group flex shrink-0 flex-col overflow-hidden p-0`}
                style={{ width: "calc(33.333% - 8px)", minWidth: "220px" }}
              >
                <Shimmer />
                <div
                  className="relative h-[5.25rem] w-full shrink-0 bg-[#ddd8c4] bg-cover bg-center sm:h-[5.75rem]"
                  style={{ backgroundImage: `url(${t.coverImage})` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)]/90 via-[var(--background)]/35 to-transparent" />
                  <span className="absolute left-2.5 top-2 rounded-full border border-bull/35 bg-[#0b0b14]/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-bull backdrop-blur-sm">
                    {t.status === "live" ? "En vivo" : "Inscripción"}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-3 sm:p-3.5">
                  <h3 className="line-clamp-2 text-sm font-bold leading-snug text-[#2a2418]">{t.title}</h3>
                  <p className="mt-1 line-clamp-1 text-[11px] leading-snug text-[#9a8a70]">{t.subtitle}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {chips.map((chip, i) => (
                      <span key={chip} className={`rounded-full border px-1.5 py-0.5 text-[9px] font-medium leading-tight ${LEAGUE_CHIP_TONES[i % LEAGUE_CHIP_TONES.length]}`}>{chip}</span>
                    ))}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button onClick={prev} disabled={!canPrev} className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${canPrev ? "border-[#ddd8c4] bg-[var(--panel)] text-[#8a7a60] hover:border-[#b8860b]" : "border-[#ddd8c4]/40 text-[#c0b090]/50 cursor-not-allowed"}`}>
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <span className="font-mono text-[10px] text-[#b0a090]">{idx + 1}–{Math.min(idx + visible, total)} / {total}</span>
        <button onClick={next} disabled={!canNext} className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${canNext ? "border-[#ddd8c4] bg-[var(--panel)] text-[#8a7a60] hover:border-[#b8860b]" : "border-[#ddd8c4]/40 text-[#c0b090]/50 cursor-not-allowed"}`}>
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 18l6-6-6-6"/></svg>
        </button>
      </div>
    </div>
  );
}



export function StorySections() {
  return (
    <>
      {/* ── SECCIÓN 00 · MacroPulse · Radar Macro & Forex ───────────────────── */}
      <MacroPulse />

      {/* ── SECCIÓN 01 · Equipo (presentación) ──────────────────────────────── */}
      <section
        id="equipo"
        className={`relative z-[1] scroll-mt-14 ${SECTION_BORDER}`}
        style={{ background: BG_MID }}
      >
        <SecNumber n="01" />
        <TeamSection />
      </section>

      {/* ── SECCIÓN 02 · AvizorBOT ───────────────────────────────────────────── */}
      <section
        id="avizorbot"
        className={`relative scroll-mt-14 ${SECTION_BORDER}`}
        style={{
          background:
            BG_MID,
        }}
      >
        <SecNumber n="02" />
        <div className={`relative ${SECTION_INNER}`}>
          <SectionHead>
            <DividerLine />
            <SectionKicker>Automatización · MQL5</SectionKicker>
            <SectionTitle>
              Avizor<span className="text-[#7EB2FF]">BOT</span>
            </SectionTitle>
            <SectionLead>
              Panel web, seguimiento por analistas y Expert Advisor para MetaTrader 5:
              configuras en el navegador y ejecutas en el terminal.
            </SectionLead>
          </SectionHead>
          <AvizorBotHomePromo />
        </div>
      </section>

      {/* ── SECCIÓN 03 · Screener ────────────────────────────────────────────── */}
      <section
        id="screener-cuantitativo"
        className={`relative scroll-mt-14 ${SECTION_BORDER}`}
        style={{ background: BG_DARK }}
      >
        <SecNumber n="03" />
        <div className={`relative ${SECTION_INNER}`}>
          <SectionHead>
            <DividerLine />
            <SectionKicker>Cribado</SectionKicker>
            <SectionTitle>Screener cuantitativo y detección de ruptura</SectionTitle>
            <SectionLead>
              Cuatro motores de barrido —técnico, volumen, patrones y fundamentales—
              sitúan el activo en acumulación o en la vela de detonación. El resultado
              viaja al Mega Gráfico y a la Mesa de Agentes sin recargar el terminal.
            </SectionLead>
          </SectionHead>

          <SectionAgentBoost
            href="/screener"
            photo="/team/david-chen.jpg"
            photoAlt="David Chen"
            kicker="Potenciador del screener"
            name="David Chen"
            agentLabel="Agente Ojeador"
            tagline="Head Scout — acota el universo antes del barrido cuantitativo."
            icon={ScanLine}
          />

          <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {SCREEN_CARDS.map((item) => (
              <article key={item.title} className={cardClass}>
                <Shimmer />
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-[.15em] text-[#1a56a0]/40">
                    {item.num} / {item.tag}
                  </span>
                  <item.icon className="h-5 w-5 text-[#1a56a0]/60" aria-hidden />
                </div>
                <h3 className="mt-5 text-base font-bold text-[#2a2418]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#8a7a60]">{item.body}</p>
                <p className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#1a56a0]/60 transition-all group-hover:gap-2 group-hover:text-[#1a56a0]">
                  Explorar <ArrowRight className="h-3.5 w-3.5" />
                </p>
              </article>
            ))}
          </div>

          <div className="mt-8">
            <Link href="/screener" className={btnSolid}>
              <ScanLine className="h-4 w-4" aria-hidden />
              Abrir los 3 screeners
            </Link>
          </div>
        </div>
      </section>

      {/* ── SECCIÓN 04 · Mega Gráfico ────────────────────────────────────────── */}
      <section
        id="mega-grafico"
        className={`relative scroll-mt-14 ${SECTION_BORDER}`}
        style={{ background: BG_MID }}
      >
        <SecNumber n="04" />
        <div className={`relative ${SECTION_INNER}`}>
          <SectionHead>
            <DividerLine />
            <SectionKicker>Motor ECharts</SectionKicker>
            <SectionTitle>Mega Gráfico multiactivo</SectionTitle>
            <SectionLead>
              Motor de charting propio con datos FastAPI (Yahoo Finance). En inicio ves el
              perfil bursátil 1D —línea de cierre y volumen por precio—; en el terminal,
              velas OHLCV, volumen e indicadores sin widgets de terceros.
            </SectionLead>
          </SectionHead>

          <SectionAgentBoost
            href="/grafico"
            photo="/team/marcus-vance.jpg"
            photoAlt="Marcus Vance"
            kicker="Potenciador del Mega Gráfico"
            name="Marcus Vance"
            agentLabel="Análisis técnico"
            tagline="Technical Analyst — velas, indicadores y niveles en el terminal."
            icon={ChartCandlestick}
          />

          <SafeMegaGraficoHomePreviews />
        </div>
      </section>

      {/* ── SECCIÓN 05 · Carteras ────────────────────────────────────────────── */}
      <section
        id="carteras-listas"
        className={`relative scroll-mt-14 ${SECTION_BORDER}`}
        style={{ background: BG_DARK }}
      >
        <SecNumber n="05" />
        <div className={`relative ${SECTION_INNER}`}>
          <SectionHead>
            <DividerLine />
            <SectionKicker>Carteras / Listas</SectionKicker>
            <SectionTitle>Ticker grid con lectura de la Mesa</SectionTitle>
            <SectionLead>
              Listas personalizables con columnas configurables (técnicas, fundamentales, precio
              objetivo). Señales iluminadas compra/venta/neutral, alertas por activo y acceso directo
              al gráfico o a la mesa de analistas desde cada fila.
            </SectionLead>
          </SectionHead>

          <SectionAgentBoost
            href="/cartera"
            photo="/team/adriana-vega.jpg"
            photoAlt="Adriana Vega"
            kicker="Potenciador de Carteras"
            name="Adriana Vega"
            agentLabel="Seguimiento"
            tagline="Head of Tracking — watchlists, alertas y lectura continua del grid."
            icon={Table2}
          />

          <SafeCarteraHomePreview />

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/cartera" className={btnSolid}>
              <Table2 className="h-4 w-4" aria-hidden />
              Abrir Carteras / Listas
            </Link>
            <Link href="/cartera" className={btnGhost}>
              Gestionar listas y alertas
            </Link>
          </div>
        </div>
      </section>

      {/* ── SECCIÓN 06 · Noticias / TV ───────────────────────────────────────── */}
      <section
        id="noticias"
        className={`relative scroll-mt-14 ${SECTION_BORDER}`}
        style={{ background: BG_MID }}
      >
        <SecNumber n="06" />
        <div className={`relative ${SECTION_INNER}`}>
          <SectionHead>
            <DividerLine />
            <SectionKicker>Telex y streaming</SectionKicker>
            <SectionTitle>Noticias / TV — escritorio único</SectionTitle>
            <SectionLead>
              Titulares por impacto y sesgo, teletipos filtrables y TV financiera global en el
              mismo módulo: mini, estándar o teatro, con autoplay silenciado y salto al Mega Gráfico.
            </SectionLead>
          </SectionHead>

          <SectionAgentBoost
            href="/noticias"
            photo="/team/richard-holt.jpg"
            photoAlt="Richard Holt"
            kicker="Potenciador Noticias / TV"
            name="Richard Holt"
            agentLabel="Noticias y macro"
            tagline="Macro & Events Analyst — impacto, sesgo y cruce con tu watchlist."
            icon={Radio}
          />

          <SafeNoticiasHomePreview />

          <div className="mt-14">
            <h3 className="text-sm font-semibold uppercase tracking-widest text-[#8a7a60]">
              TV financiera internacional
            </h3>
            <p className="mt-2 max-w-2xl text-sm text-[#8a7a60]">
              Acceso directo a canales desde el mismo escritorio — sin cambiar de sección en el terminal.
            </p>
            <div className="relative mt-6 overflow-hidden rounded-xl">
              {/* fade edges */}
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[var(--background)] to-transparent" />
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[var(--background)] to-transparent" />
              <div className="tv-ticker flex gap-4" style={{ width: "max-content", animation: "tvScroll 32s linear infinite" }}>
                {[...LIVE_CHANNELS, ...LIVE_CHANNELS].map((channel, i) => (
                  <Link
                    key={`${channel.id}-${i}`}
                    href={`/noticias?tv=${channel.id}`}
                    className="group relative flex w-52 shrink-0 flex-col overflow-hidden rounded-xl border border-[#ddd8c4]/50 bg-[var(--panel)] transition hover:border-[#b8860b]/30 hover:bg-[var(--background)]"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#ddd8c4]">
                      {"videoId" in channel && channel.videoId ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`https://i.ytimg.com/vi/${channel.videoId}/hqdefault.jpg`}
                          alt=""
                          className="h-full w-full object-cover opacity-65 transition duration-300 group-hover:scale-105 group-hover:opacity-85"
                        />
                      ) : (
                        <div className="h-full w-full" style={{ background: BG_DARK }} />
                      )}
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-bull/40 bg-[#0b0b14]/80 text-bull shadow-[0_0_14px_rgba(34,197,94,0.25)] transition group-hover:scale-110">
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
                        </span>
                      </span>
                    </div>
                    <div className="p-3">
                      <p className="text-[9px] font-semibold uppercase tracking-wider text-[#8a7a60]">{channel.region}</p>
                      <h3 className="mt-0.5 text-xs font-bold leading-snug text-[#2a2418]">{channel.label}</h3>
                    </div>
                  </Link>
                ))}
              </div>
              <style>{`
                @keyframes tvScroll {
                  0% { transform: translateX(0); }
                  100% { transform: translateX(-50%); }
                }
                .tv-ticker:hover { animation-play-state: paused; }
              `}</style>
            </div>
            <div className="mt-8">
              <Link href="/noticias" className={btnSolid}>
                <Radio className="h-4 w-4" aria-hidden />
                Abrir Noticias / TV
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── SECCIÓN 07 · Trading League ──────────────────────────────────────── */}
      <section
        id="trading-league"
        className={`relative scroll-mt-14 ${SECTION_BORDER}`}
        style={{ background: BG_DARK }}
      >
        <SecNumber n="07" />
        <div className={`relative ${SECTION_INNER_LEAGUE}`}>
          <SectionHead>
            <DividerLine />
            <SectionKicker>Trading League</SectionKicker>
            <SectionTitle>Paper trading en liga internacional simulada</SectionTitle>
            <SectionLead>
              Cuadros 1v1, torres de eliminación, mesas por ciudad y retos temáticos: elige formato,
              región y estilo sin arriesgar capital real.
            </SectionLead>
          </SectionHead>

          <SectionAgentBoost
            href="/league"
            photo="/team/jake-morrison.jpg"
            photoAlt='Jake "The Hawk" Morrison'
            kicker="Voz de la liga"
            name='Jake "The Hawk" Morrison'
            agentLabel="Comentarista"
            tagline="Trading League Commentator — torneos, ranking y narrativa en vivo."
            icon={Mic2}
          />

          <div className={`${cardClass} mt-6 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 lg:gap-8`}>
            <Shimmer />
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-bull/30 bg-bull/10">
                <Trophy className="h-5 w-5 text-bull" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-[#2a2418] sm:text-lg">Lobby de competición</h3>
                <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#8a7a60] sm:text-sm">
                  Brackets, torres MK, ligas por bolsa y copas temáticas — cada tarjeta resume formato y mercado.
                </p>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[#9a8a70]">
                  <li className="flex items-center gap-1.5">
                    <Users className="h-3 w-3 text-sky-400" aria-hidden />
                    Rivales simulados
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Zap className="h-3 w-3 text-amber-400" aria-hidden />
                    Reglas distintas por torneo
                  </li>
                </ul>
              </div>
            </div>
            <Link
              href="/league"
              className={`${btnSolid} h-10 w-full shrink-0 justify-center px-4 text-sm sm:w-auto`}
            >
              Entrar a Trading League <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a8a70]">
            {ACTIVE_TOURNAMENTS.length} formatos activos · elige estilo de combate
          </p>

          <TournamentCarousel tournaments={ACTIVE_TOURNAMENTS} cardClass={cardClass} leagueVarietyChips={leagueVarietyChips} />
        </div>
      </section>

      {/* ── SECCIÓN 08 · Academia / Ecosistema ──────────────────────────────── */}
      <section
        id="academia-comunidad"
        className={`relative scroll-mt-14 ${SECTION_BORDER}`}
        style={{ background: BG_DARK }}
      >
        <SecNumber n="08" />
        <div className="relative mx-auto max-w-[1600px] px-4 py-10 md:py-12 lg:py-14">
          <SectionHead>
            <DividerLine />
            <SectionKicker>Formación · Ecosistema</SectionKicker>
            <SectionTitle>Academia, comunidad y cuenta</SectionTitle>
            <SectionLead>
              Tres accesos en bloque: aprender en el SIM, operar en la sala y configurar tu perfil y MT5.
            </SectionLead>
          </SectionHead>

          <div className="mt-8 grid gap-4 lg:grid-cols-12 lg:items-stretch lg:gap-5">
            <SectionAgentBoost
              href="/academia"
              photo="/team/william-hartley.jpg"
              photoAlt="Prof. William Hartley"
              kicker="Maestro de la Academia"
              name="Prof. William Hartley"
              agentLabel="Head of Academy"
              tagline="SIM guiado, PnL y temario en un solo flujo."
              icon={GraduationCap}
              variant="square"
              className="mt-0 mx-auto w-full min-h-[22rem] max-w-sm lg:col-span-4 lg:mx-0 lg:h-full lg:max-w-none"
            />

            <div className="grid auto-rows-fr gap-3 sm:grid-cols-3 lg:col-span-8">
              {[
                {
                  href: "/academia",
                  icon: GraduationCap,
                  label: "Academia",
                  tag: "Tu maestro",
                  body: "Formación práctica en entorno SIM: del plan al cierre con criterio.",
                  highlights: [
                    "Feedback en cada operación y registro en diario de PnL.",
                    "Temario progresivo: gestión, riesgo y lectura de mercado.",
                    "Replay y material para afinar tu proceso sin arriesgar capital real.",
                  ],
                  cta: "Empezar",
                },
                {
                  href: "/comunidad",
                  icon: Users,
                  label: "Comunidad",
                  tag: "Sala",
                  body: "Espacio social orientado a mercados: ideas, debate y seguimiento.",
                  highlights: [
                    "Feed y conversaciones con cashtags enlazados al Mega Gráfico.",
                    "Foros por activo, sector y sesión geográfica.",
                    "Embajadores y páginas amigas del ecosistema trading.",
                  ],
                  cta: "Entrar",
                },
                {
                  href: "/perfil",
                  icon: Radio,
                  label: "Zona privada",
                  tag: "Perfil",
                  body: "Tu cuenta, conexiones y automatización en un solo panel.",
                  highlights: [
                    "Suscripción, identidad y preferencias de la plataforma.",
                    "Broker, puente MT5, carteras y logs de actividad.",
                    "AvizorBOT y reglas listas para el Expert Advisor.",
                  ],
                  cta: "Configurar",
                },
              ].map((f) => (
                <Link
                  key={f.href}
                  href={f.href}
                  className={`group relative flex h-full min-h-[14.5rem] flex-col overflow-hidden rounded-2xl bg-gradient-to-b from-[var(--panel)] to-[var(--background)] p-5 transition hover:-translate-y-0.5 hover:from-[var(--background)] hover:to-[var(--panel)] sm:min-h-[18rem] sm:p-6 ${CARD_GOLD_METAL}`}
                >
                  <Shimmer />
                  <div className="relative z-[1] flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#ddd8c4]/40 bg-[#1a56a0]/15 shadow-inner">
                      <f.icon className="h-5 w-5 text-[#1a56a0]" strokeWidth={2.25} aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a7a60]">
                        {f.tag}
                      </p>
                      <p className="text-base font-bold text-[#2a2418] sm:text-[17px]">{f.label}</p>
                    </div>
                  </div>
                  <div className="relative z-[1] mt-4 flex flex-1 flex-col gap-3">
                    <p className="text-sm leading-relaxed text-[#5a4a35]">{f.body}</p>
                    <ul className="space-y-2 border-l border-[#ddd8c4]/60 pl-3 text-xs leading-relaxed text-[#8a7a60]">
                      {f.highlights.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="relative z-[1] mt-auto inline-flex items-center gap-2 border-t border-[#ddd8c4]/50 pt-4 text-sm font-bold text-[#1a56a0] transition group-hover:gap-2.5">
                    {f.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </p>
                </Link>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-[#8a7a60]">
            El pie de página recoge avisos legales y el descargo de riesgo bursátil de AvizorChart.
          </p>

          <SafeSocialMediaBar />
          <SafeEventsGalleryCarousel />
        </div>
      </section>



      <Footer />
    </>
  );
}
