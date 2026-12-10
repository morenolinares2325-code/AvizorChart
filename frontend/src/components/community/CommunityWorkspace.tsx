"use client";

import { Globe2, MessagesSquare, Sparkles, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import {
  AMBASSADORS,
  partnerPagesGrouped,
  tradingForumLinksGrouped,
  type CommunityTab,
  type PartnerPage,
} from "@/lib/communityData";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";
import {
  CARD_GOLD_METAL,
  CARD_GREY_METAL,
  COMMUNITY_TAB,
  TEXT_GOLD_HOVER,
} from "@/lib/uiClasses";

const TABS: { id: CommunityTab; label: string; short: string; icon: LucideIcon }[] = [
  { id: "embajadores", label: "Embajadores AvizorChart", short: "Embajadores", icon: Sparkles },
  { id: "webs", label: "Webs Trading", short: "Webs", icon: Globe2 },
  { id: "foros", label: "Foros", short: "Foros", icon: MessagesSquare },
];

const AMBASSADOR_ACCENTS = [
  "from-amber-500/25 via-transparent to-transparent",
  "from-emerald-500/20 via-transparent to-transparent",
  "from-sky-500/22 via-transparent to-transparent",
  "from-fuchsia-500/18 via-transparent to-transparent",
] as const;

export function CommunityWorkspace() {
  const [tab, setTab] = useState<CommunityTab>("embajadores");
  const [applied, setApplied] = useState(false);
  const partnerGroups = useMemo(() => partnerPagesGrouped(), []);
  const forumGroups = useMemo(() => tradingForumLinksGrouped(), []);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-transparent">
      <header
        className={`pointer-events-none flex min-h-[3.75rem] shrink-0 items-center gap-3 border-b border-[#ddd8c4]/45 bg-gradient-to-r from-[var(--panel)] via-[var(--panel)] to-[var(--panel)] py-2 shadow-[0_2px_8px_rgba(0,0,0,0.06)] ${PL_IMMERSIVE} pr-4 backdrop-blur-md`}
      >
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
          <div className="hidden min-w-[7.5rem] flex-col gap-0.5 sm:flex">
            <span className="avizor-section-mark" aria-hidden />
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#2a2418]">
              Comunidad
            </p>
          </div>
          <nav
            className="avizor-community-nav-shell flex min-w-0 flex-1 items-center overflow-x-auto"
            aria-label="Secciones de comunidad"
          >
            {TABS.map((item) => {
              const active = tab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  data-community-tab={item.id}
                  data-active={active ? "true" : "false"}
                  title={item.label}
                  className={`${COMMUNITY_TAB} shrink-0 font-mono uppercase`}
                >
                  <Icon className="avizor-community-tab__icon" aria-hidden strokeWidth={2} />
                  <span className="hidden md:inline">{item.label}</span>
                  <span className="md:hidden">{item.short}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {tab === "embajadores" ? <Ambassadors applied={applied} onApply={() => setApplied(true)} /> : null}
      {tab === "webs" ? (
        <ResourceDirectory
          title="Webs Trading"
          intro="Directorio de webs de trading y análisis. AvizorChart no es afiliado: recursos públicos para contrastar criterio."
          groups={partnerGroups}
        />
      ) : null}
      {tab === "foros" ? (
        <ResourceDirectory
          title="Foros"
          intro="Foros y comunidades externas de trading. Enlaces oficiales; abren en nueva pestaña."
          groups={forumGroups}
        />
      ) : null}
    </div>
  );
}

function CommunityIntroCard({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <article className={`avizor-community-card-light relative overflow-hidden rounded-2xl p-5 sm:p-6 ${CARD_GREY_METAL}`}>
      {title ? (
        <h2
          className={`relative z-[2] font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#2a2418] ${TEXT_GOLD_HOVER}`}
        >
          {title}
        </h2>
      ) : null}
      <div className={`relative z-[2] ${title ? "mt-3" : ""} max-w-3xl text-sm leading-relaxed text-[#2a2418]`}>
        {children}
      </div>
    </article>
  );
}

function ResourceDirectory({
  title,
  intro,
  groups,
}: {
  title: string;
  intro: string;
  groups: { category: string; pages: PartnerPage[] }[];
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-8">
      <CommunityIntroCard title={title}>
        <p>{intro}</p>
      </CommunityIntroCard>
      <div className="mt-6 space-y-8">
        {groups.map((group) => (
          <section key={group.category}>
            <h2 className="flex items-center gap-2 border-b border-[#ddd8c4]/35 pb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#2a2418]">
              <Globe2 className="h-3.5 w-3.5 text-amber-600" strokeWidth={2} />
              {group.category}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {group.pages.map((page) => (
                <a
                  key={page.id}
                  href={page.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`group relative overflow-hidden rounded-2xl p-3.5 transition duration-200 hover:-translate-y-0.5 ${CARD_GOLD_METAL} bg-gradient-to-br from-[var(--panel)] via-[var(--panel)] to-[#ede8dd] hover:brightness-[1.02]`}
                >
                  <p className="relative z-[2] flex items-center gap-2 text-sm font-semibold text-[#2a2418]">
                    <Globe2 className="h-4 w-4 shrink-0 text-amber-600 transition group-hover:text-amber-700" />
                    {page.name}
                  </p>
                  <p className="relative z-[2] mt-1 font-mono text-[10px] uppercase tracking-wider text-[#8a7a60]">
                    {page.kind}
                  </p>
                  <p className="relative z-[2] mt-2 text-xs leading-relaxed text-[#2a2418]/90">{page.blurb}</p>
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function Ambassadors({ applied, onApply }: { applied: boolean; onApply: () => void }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-8">
      <CommunityIntroCard title="Embajadores AvizorChart">
        <p>
          Los Embajadores AvizorChart son traders profesionales seleccionados por su trayectoria, conocimiento y
          valores dentro de los mercados financieros. No son señalistas ni afiliados comerciales — son referentes
          reales de la comunidad que representan la filosofía de AvizorChart en sus mercados, disciplinas y regiones.
        </p>
        <p className="mt-3 text-[#2a2418]/95">
          Cada embajador aporta su visión, experiencia y audiencia a una colaboración conjunta donde el crecimiento es
          mutuo.
        </p>
      </CommunityIntroCard>

      <div className="mt-5 flex items-center gap-2 px-0.5">
        <Sparkles className="h-4 w-4 text-amber-600" strokeWidth={2} />
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2a2418]">
          Plantilla destacada
        </p>
      </div>

      <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {AMBASSADORS.map((person, index) => {
          const accent = AMBASSADOR_ACCENTS[index % AMBASSADOR_ACCENTS.length]!;
          const initial = person.name
            .split(" ")
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
          return (
            <article
              key={person.id}
              className={`group relative overflow-hidden rounded-2xl p-4 transition duration-200 hover:-translate-y-1 hover:brightness-[1.03] ${CARD_GOLD_METAL} bg-gradient-to-br from-[var(--panel)] via-[var(--panel)] to-[#ede8dd]`}
            >
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${accent} opacity-80`}
                aria-hidden
              />
              <div className="relative z-[2] flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-500/20 to-[#ddd8c4]/80 font-mono text-xs font-bold text-[#b8860b] shadow-[0_0_16px_rgba(251,191,36,0.2)]">
                  {initial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-[#2a2418]">
                    <Users className="h-3.5 w-3.5 shrink-0 text-amber-700/85" />
                    <span className="truncate">{person.name}</span>
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] font-medium text-sky-700">{person.handle}</p>
                </div>
              </div>
              <p className="relative z-[2] mt-3 text-xs leading-relaxed text-[#2a2418]">
                <span className="font-medium text-[#2a2418]">{person.region}</span>
                <span className="text-[#8a7a60]"> · </span>
                {person.focus}
              </p>
              <div className="relative z-[2] mt-4">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#8a7a60]">
                  <span>Experiencia</span>
                  <span className="font-bold tabular-nums text-amber-700">XP {person.xp}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full border border-[#ddd8c4] bg-[var(--panel)]/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-200 shadow-[0_0_12px_rgba(251,191,36,0.45)]"
                    style={{ width: `${person.xp}%` }}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <form
        className={`avizor-community-card-light group relative mt-8 max-w-lg overflow-hidden rounded-2xl p-5 ${CARD_GREY_METAL}`}
        onSubmit={(event) => {
          event.preventDefault();
          onApply();
        }}
      >
        <div className="relative z-[2]">
          <p className={`text-sm font-semibold text-[#2a2418] ${TEXT_GOLD_HOVER}`}>¿Quieres ser Embajador?</p>
          <p className="mt-2 text-xs leading-relaxed text-[#2a2418]/90">
            Si eres trader profesional y compartes los valores de AvizorChart, puedes solicitar formar parte del
            programa. Revisamos cada solicitud personalmente.
          </p>
          <input
            required
            placeholder="Nombre"
            className="mt-4 w-full rounded-lg border border-[#ddd8c4]/45 bg-[var(--background)] px-3 py-2 text-sm text-[#2a2418] outline-none placeholder:text-[#8a7a60]/80 focus:border-amber-400/45"
          />
          <input
            required
            placeholder="Handle de X"
            className="mt-2 w-full rounded-lg border border-[#ddd8c4]/45 bg-[var(--background)] px-3 py-2 text-sm text-[#2a2418] outline-none placeholder:text-[#8a7a60]/80 focus:border-amber-400/45"
          />
          <textarea
            required
            rows={3}
            placeholder="Por qué quieres representar AvizorChart.dev como embajador"
            className="mt-2 w-full rounded-lg border border-[#ddd8c4]/45 bg-[var(--background)] px-3 py-2 text-sm text-[#2a2418] outline-none placeholder:text-[#8a7a60]/80 focus:border-amber-400/45"
          />
          <button
            type="submit"
            className="mt-4 rounded-lg border border-amber-400/50 bg-gradient-to-r from-amber-600/90 to-amber-500/80 px-4 py-2 text-sm font-bold text-[#1a1408] shadow-[0_0_20px_rgba(251,191,36,0.25)] transition hover:brightness-110"
          >
            {applied ? "Solicitud enviada" : "Enviar solicitud"}
          </button>
        </div>
      </form>
    </div>
  );
}
