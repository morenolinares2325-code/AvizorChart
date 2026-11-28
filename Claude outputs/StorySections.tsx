import { AvizorBotHomePromo } from "@/components/home/AvizorBotHomePromo";
import { SectionAgentBoost } from "@/components/home/SectionAgentBoost";
import { TeamSection } from "@/components/home/TeamSection";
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
// bg:#2e2e48  panel:#3a3a5c  border:#6e6ea8  accent:#d0d4f8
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
      className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 select-none font-black leading-none text-[#d0d4f8]"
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
      style={{ background: "linear-gradient(90deg,#d0d4f8,rgba(208,212,248,0.15))" }}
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

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="mt-3 max-w-3xl cursor-default text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
      {children}
    </h2>
  );
}

function SectionLead({ children }: { children: string }) {
  return (
    <p className="mt-4 max-w-3xl text-sm leading-relaxed text-zinc-400 md:text-[15px]">
      {children}
    </p>
  );
}

function SectionHead({ children }: { children: ReactNode }) {
  return <div className="max-w-4xl">{children}</div>;
}

/* ─── Botones ─────────────────────────────────────────────────────────────── */
const btnSolid =
  "inline-flex items-center gap-2 rounded-full bg-[#d0d4f8] px-5 py-2.5 text-sm font-bold text-[#1a1a2e] " +
  "shadow-[0_0_24px_rgba(208,212,248,0.3)] transition hover:-translate-y-0.5 hover:shadow-[0_0_36px_rgba(208,212,248,0.45)]";

const btnGhost =
  "inline-flex items-center gap-2 rounded-full border border-[#6e6ea8]/60 px-5 py-2.5 text-sm font-medium " +
  "text-zinc-300 transition hover:border-[#d0d4f8]/40 hover:text-zinc-50";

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
const BG_DARK = "linear-gradient(160deg,#22223a 0%,#2a2a46 55%,#1e1e36 100%)";
const BG_MID  = "linear-gradient(160deg,#282848 0%,#32325a 60%,#242240 100%)";

const SECTION_INNER = "mx-auto max-w-[1600px] px-4 py-16 md:py-20 lg:py-24";
const SECTION_INNER_LEAGUE = "mx-auto max-w-[1600px] px-4 py-10 md:py-12 lg:py-14";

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
const SECTION_BORDER = "border-b border-[#6e6ea8]/40";

export function StorySections() {
  return (
    <>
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
            "linear-gradient(165deg,#14182a 0%,#0e1420 42%,#1a2238 100%)",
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
                  <span className="text-[11px] font-bold tracking-[.15em] text-[#d0d4f8]/40">
                    {item.num} / {item.tag}
                  </span>
                  <item.icon className="h-5 w-5 text-[#d0d4f8]/60" aria-hidden />
                </div>
                <h3 className="mt-5 text-base font-bold text-zinc-100">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{item.body}</p>
                <p className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#d0d4f8]/60 transition-all group-hover:gap-2 group-hover:text-[#d0d4f8]">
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
            <h3 className="text-sm font-semibold uppercase tracking-widest text-[#6e6ea8]">
              TV financiera internacional
            </h3>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Acceso directo a canales desde el mismo escritorio — sin cambiar de sección en el terminal.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {LIVE_CHANNELS.map((channel) => (
                <Link
                  key={channel.id}
                  href={`/noticias?tv=${channel.id}`}
                  className={`${cardClass} overflow-hidden p-0`}
                >
                  <Shimmer />
                  <div className="relative aspect-video overflow-hidden bg-[#2a2a46]">
                    {"videoId" in channel && channel.videoId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://i.ytimg.com/vi/${channel.videoId}/hqdefault.jpg`}
                        alt=""
                        className="h-full w-full object-cover opacity-70 transition duration-200 group-hover:scale-[1.03] group-hover:opacity-90"
                      />
                    ) : (
                      <div className="h-full w-full" style={{ background: BG_DARK }} />
                    )}
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-bull/40 bg-[#2e2e48]/85 text-bull shadow-[0_0_16px_rgba(34,197,94,0.2)]">
                        <Play className="h-4 w-4 fill-current" aria-hidden />
                      </span>
                    </span>
                  </div>
                  <div className="p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6e6ea8]">
                      {channel.region}
                    </p>
                    <h3 className="mt-1 text-sm font-bold text-zinc-50">{channel.label}</h3>
                  </div>
                </Link>
              ))}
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
                <h3 className="text-base font-bold text-zinc-50 sm:text-lg">Lobby de competición</h3>
                <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
                  Brackets, torres MK, ligas por bolsa y copas temáticas — cada tarjeta resume formato y mercado.
                </p>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-zinc-500">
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

          <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            {ACTIVE_TOURNAMENTS.length} formatos activos · elige estilo de combate
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {ACTIVE_TOURNAMENTS.map((t) => {
              const chips = leagueVarietyChips(t);
              return (
                <Link
                  key={t.id}
                  href="/league"
                  className={`${cardClass} group flex flex-col overflow-hidden p-0`}
                >
                  <Shimmer />
                  <div
                    className="relative h-[5.25rem] w-full shrink-0 bg-zinc-900 bg-cover bg-center sm:h-[5.75rem]"
                    style={{ backgroundImage: `url(${t.coverImage})` }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b14]/92 via-[#0b0b14]/35 to-transparent" />
                    <span className="absolute left-2.5 top-2 rounded-full border border-bull/35 bg-[#0b0b14]/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-bull backdrop-blur-sm">
                      {t.status === "live" ? "En vivo" : "Inscripción"}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-3 sm:p-3.5">
                    <h3 className="line-clamp-2 text-sm font-bold leading-snug text-zinc-100">{t.title}</h3>
                    <p className="mt-1 line-clamp-1 text-[11px] leading-snug text-zinc-500">{t.subtitle}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {chips.map((chip, i) => (
                        <span
                          key={chip}
                          className={`rounded-full border px-1.5 py-0.5 text-[9px] font-medium leading-tight ${LEAGUE_CHIP_TONES[i % LEAGUE_CHIP_TONES.length]}`}
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── SECCIÓN 08 · Academia / Ecosistema ──────────────────────────────── */}
      <section
        id="academia-comunidad"
        className={`relative scroll-mt-14 ${SECTION_BORDER}`}
        style={{ background: BG_DARK }}
      >
        <SecNumber n="08" />
        <div className="relative mx-auto max-w-[1600px] px-4 py-12 md:py-14 lg:py-16">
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
                  className={`group relative flex h-full min-h-[14.5rem] flex-col overflow-hidden rounded-2xl bg-gradient-to-b from-[#18122a]/95 to-[#0c0a12]/98 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-sm transition hover:-translate-y-0.5 hover:from-[#1e1832]/95 hover:to-[#100e18]/98 sm:min-h-[18rem] sm:p-6 ${CARD_GOLD_METAL}`}
                >
                  <Shimmer />
                  <div className="relative z-[1] flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#6e6ea8]/40 bg-black/35 shadow-inner">
                      <f.icon className="h-5 w-5 text-[#d0d4f8]" strokeWidth={2.25} aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                        {f.tag}
                      </p>
                      <p className="text-base font-bold text-zinc-50 sm:text-[17px]">{f.label}</p>
                    </div>
                  </div>
                  <div className="relative z-[1] mt-4 flex flex-1 flex-col gap-3">
                    <p className="text-sm leading-relaxed text-zinc-300">{f.body}</p>
                    <ul className="space-y-2 border-l border-[#6e6ea8]/35 pl-3 text-xs leading-relaxed text-zinc-500">
                      {f.highlights.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="relative z-[1] mt-auto inline-flex items-center gap-2 border-t border-white/[0.06] pt-4 text-sm font-bold text-[#d0d4f8] transition group-hover:gap-2.5">
                    {f.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </p>
                </Link>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-zinc-500">
            El pie de página recoge avisos legales y el descargo de riesgo bursátil de AvizorChart.
          </p>

          <SafeSocialMediaBar />
          <SafeEventsGalleryCarousel />
        </div>
      </section>

      {/* ── LEGAL · Términos del Servicio ────────────────────────────────────── */}
      <section
        id="terminos"
        className="relative scroll-mt-14 border-b border-[#6e6ea8]/40"
        style={{ background: BG_DARK }}
      >
        <div className="mx-auto max-w-4xl px-4 py-16 md:py-20">
          <div className="mb-5 h-[3px] w-12 rounded-full" style={{ background: "linear-gradient(90deg,#d0d4f8,rgba(208,212,248,0.15))" }} />
          <p className="cursor-default text-xs font-semibold uppercase tracking-[0.2em] text-amber-400/80">Legal</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">Términos del Servicio</h2>
          <p className="mt-2 text-sm text-zinc-500">Última actualización: noviembre 2026</p>
          <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-400">
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">1. Objeto</h3>
              <p>AvizorChart es un servicio de software como servicio (SaaS) de carácter informativo y formativo orientado al análisis bursátil cuantitativo. No constituye asesoramiento financiero personalizado, gestión de patrimonios ni intermediación de valores.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">2. Acceso y suscripción</h3>
              <p>El acceso a las funcionalidades completas requiere la contratación de una suscripción de pago. El usuario puede cancelar en cualquier momento desde su perfil. No se realizan reembolsos por períodos ya facturados, salvo en los casos previstos por la normativa aplicable.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">3. Uso permitido</h3>
              <p>El usuario se compromete a utilizar la Plataforma conforme a la ley, la moral y el orden público. Queda prohibido compartir credenciales, realizar ingeniería inversa, raspar datos de forma automatizada o utilizar la Plataforma para fines comerciales no autorizados.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">4. Propiedad intelectual</h3>
              <p>Todos los contenidos, diseños, algoritmos y marcas son propiedad exclusiva de AvizorChart o de sus licenciantes. El usuario no adquiere ningún derecho de propiedad intelectual por el hecho de acceder al servicio.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">5. Descargo de responsabilidad</h3>
              <p>Las señales, screeners, gráficos y análisis tienen carácter exclusivamente informativo. AvizorChart no garantiza resultados ni exactitud de los datos de mercado en tiempo real. El trading de activos financieros conlleva un riesgo sustancial de pérdida. El usuario opera siempre bajo su propia responsabilidad.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">6. Modificaciones</h3>
              <p>AvizorChart se reserva el derecho de modificar estos Términos con un preaviso mínimo de 30 días. El uso continuado de la Plataforma tras la notificación implica la aceptación de los nuevos términos.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">7. Ley aplicable y jurisdicción</h3>
              <p>Estos Términos se rigen por la legislación española. Para cualquier controversia, las partes se someten a los Juzgados y Tribunales de España, con renuncia expresa a cualquier otro fuero.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── LEGAL · Política de Privacidad ───────────────────────────────────── */}
      <section
        id="privacidad"
        className="relative scroll-mt-14 border-b border-[#6e6ea8]/40"
        style={{ background: BG_MID }}
      >
        <div className="mx-auto max-w-4xl px-4 py-16 md:py-20">
          <div className="mb-5 h-[3px] w-12 rounded-full" style={{ background: "linear-gradient(90deg,#d0d4f8,rgba(208,212,248,0.15))" }} />
          <p className="cursor-default text-xs font-semibold uppercase tracking-[0.2em] text-amber-400/80">Legal</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">Política de Privacidad</h2>
          <p className="mt-2 text-sm text-zinc-500">Última actualización: noviembre 2026</p>
          <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-400">
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">1. Responsable del tratamiento</h3>
              <p>El responsable del tratamiento de los datos personales es AvizorChart. Para cualquier consulta puede contactar a través de <a href="mailto:soporte@avizorchart.dev" className="text-[#d0d4f8] hover:underline">soporte@avizorchart.dev</a>.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">2. Datos que recogemos</h3>
              <p>Recogemos los datos facilitados al registrarse (nombre y correo electrónico) y datos de uso de la Plataforma. Los datos de pago son gestionados exclusivamente por Stripe. No almacenamos datos de tarjeta de crédito en nuestros sistemas.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">3. Finalidad y base legal</h3>
              <p>Los datos se tratan para: (a) gestionar el acceso y la suscripción — base legal: ejecución de contrato; (b) mejorar la Plataforma mediante análisis de uso — base legal: interés legítimo; (c) cumplir obligaciones legales aplicables.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">4. Conservación de datos</h3>
              <p>Los datos se conservan durante la vigencia de la suscripción y hasta 5 años después de su cancelación, salvo que la normativa fiscal o mercantil exija un plazo mayor.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">5. Derechos del usuario</h3>
              <p>Puede ejercer los derechos de acceso, rectificación, supresión, limitación, portabilidad y oposición escribiendo a <a href="mailto:soporte@avizorchart.dev" className="text-[#d0d4f8] hover:underline">soporte@avizorchart.dev</a>. También puede presentar una reclamación ante la Agencia Española de Protección de Datos (aepd.es).</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">6. Transferencias internacionales</h3>
              <p>Algunos proveedores de infraestructura (Vercel, Stripe) pueden procesar datos fuera del Espacio Económico Europeo con las garantías adecuadas (Cláusulas Contractuales Tipo de la Comisión Europea).</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── LEGAL · Normativa de Cookies ─────────────────────────────────────── */}
      <section
        id="cookies"
        className="relative scroll-mt-14 border-b border-[#6e6ea8]/40"
        style={{ background: BG_DARK }}
      >
        <div className="mx-auto max-w-4xl px-4 py-16 md:py-20">
          <div className="mb-5 h-[3px] w-12 rounded-full" style={{ background: "linear-gradient(90deg,#d0d4f8,rgba(208,212,248,0.15))" }} />
          <p className="cursor-default text-xs font-semibold uppercase tracking-[0.2em] text-amber-400/80">Legal</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">Normativa de Cookies</h2>
          <p className="mt-2 text-sm text-zinc-500">Última actualización: noviembre 2026</p>
          <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-400">
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">¿Qué son las cookies?</h3>
              <p>Las cookies son pequeños archivos de texto que un sitio web almacena en el dispositivo del usuario al visitarlo. Se utilizan para mantener sesiones, recordar preferencias y analizar el uso del servicio.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">Cookies estrictamente necesarias</h3>
              <p>Son imprescindibles para el funcionamiento de la Plataforma y no pueden desactivarse. Incluyen la cookie de sesión de autenticación (JWT httpOnly) que identifica al usuario registrado. No requieren consentimiento.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">Cookies funcionales</h3>
              <p>Permiten recordar preferencias del usuario como el tema visual o los filtros aplicados. Se almacenan en localStorage del navegador y persisten entre sesiones.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">Cookies de pago</h3>
              <p>El procesador de pagos Stripe utiliza cookies propias durante el proceso de suscripción para garantizar la seguridad de la transacción. Consulte la <a href="https://stripe.com/es/privacy" target="_blank" rel="noopener noreferrer" className="text-[#d0d4f8] hover:underline">Política de Privacidad de Stripe</a> para más información.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">No utilizamos cookies de seguimiento ni publicidad</h3>
              <p>AvizorChart no utiliza cookies de terceros con fines publicitarios, de seguimiento entre sitios ni de elaboración de perfiles comerciales.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-zinc-200">Cómo gestionar las cookies</h3>
              <p>Puede configurar su navegador para rechazar o eliminar cookies en cualquier momento. Tenga en cuenta que desactivar las cookies necesarias puede impedir el acceso a las funcionalidades que requieren autenticación.</p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
