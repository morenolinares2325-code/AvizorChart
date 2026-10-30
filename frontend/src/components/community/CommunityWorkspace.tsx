"use client";

import { Globe2, Users } from "lucide-react";
import { useMemo, useState } from "react";
import {
  AMBASSADORS,
  partnerPagesGrouped,
  tradingForumLinksGrouped,
  type CommunityTab,
  type PartnerPage,
} from "@/lib/communityData";

export function CommunityWorkspace() {
  const [tab, setTab] = useState<CommunityTab>("embajadores");
  const [applied, setApplied] = useState(false);
  const partnerGroups = useMemo(() => partnerPagesGrouped(), []);
  const forumGroups = useMemo(() => tradingForumLinksGrouped(), []);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-transparent">
      <header className="pointer-events-none flex h-11 shrink-0 items-center gap-2 border-b border-zinc-800/80 bg-[#0A0A0F]/75 pl-12 pr-3 backdrop-blur-md">
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Comunidad</p>
          <div className="flex h-8 overflow-x-auto rounded border border-zinc-800 p-0.5">
            {(
              [
                { id: "embajadores", label: "Embajadores AvizorChart" },
                { id: "webs", label: "Webs Trading" },
                { id: "foros", label: "Foros" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 rounded px-2.5 font-mono text-[11px] transition ${
                  tab === item.id ? "bg-zinc-800 text-white" : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {tab === "embajadores" ? <Ambassadors applied={applied} onApply={() => setApplied(true)} /> : null}
      {tab === "webs" ? (
        <ResourceDirectory
          intro="Directorio de webs de trading y análisis. AvizorChart no es afiliado: recursos públicos para contrastar criterio."
          groups={partnerGroups}
        />
      ) : null}
      {tab === "foros" ? (
        <ResourceDirectory
          intro="Foros y comunidades externas de trading. Enlaces oficiales; abren en nueva pestaña."
          groups={forumGroups}
        />
      ) : null}
    </div>
  );
}

function ResourceDirectory({
  intro,
  groups,
}: {
  intro: string;
  groups: { category: string; pages: PartnerPage[] }[];
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-8">
      <p className="max-w-2xl text-sm text-zinc-400">{intro}</p>
      <div className="mt-6 space-y-8">
        {groups.map((group) => (
          <section key={group.category}>
            <h2 className="border-b border-zinc-800/80 pb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-400/90">
              {group.category}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {group.pages.map((page) => (
                <a
                  key={page.id}
                  href={page.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 transition hover:border-zinc-600"
                >
                  <p className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <Globe2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    {page.name}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    {page.kind}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">{page.blurb}</p>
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
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-400/90">
        Embajadores AvizorChart
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
        Los Embajadores AvizorChart son traders profesionales seleccionados por su trayectoria, conocimiento y
        valores dentro de los mercados financieros. No son señalistas ni afiliados comerciales — son referentes
        reales de la comunidad que representan la filosofía de AvizorChart en sus mercados, disciplinas y
        regiones. Cada embajador aporta su visión, experiencia y audiencia a una colaboración conjunta donde el
        crecimiento es mutuo.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {AMBASSADORS.map((person) => (
          <article key={person.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Users className="h-4 w-4 text-emerald-400" />
              {person.name}
            </p>
            <p className="mt-1 font-mono text-[11px] text-sky-400">{person.handle}</p>
            <p className="mt-2 text-xs text-zinc-400">
              {person.region} · {person.focus}
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-800">
              <div className="h-full bg-emerald-500" style={{ width: `${person.xp}%` }} />
            </div>
            <p className="mt-1 font-mono text-[10px] text-zinc-500">XP {person.xp}</p>
          </article>
        ))}
      </div>
      <form
        className="mt-6 max-w-lg rounded-xl border border-zinc-800 bg-zinc-950 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          onApply();
        }}
      >
        <p className="text-sm font-semibold text-zinc-100">¿Quieres ser Embajador?</p>
        <p className="mt-2 text-xs leading-relaxed text-zinc-400">
          Si eres trader profesional y compartes los valores de AvizorChart, puedes solicitar formar parte del
          programa. Revisamos cada solicitud personalmente.
        </p>
        <input
          required
          placeholder="Nombre"
          className="mt-3 w-full rounded border border-zinc-800 bg-[#08090d] px-3 py-2 text-sm outline-none"
        />
        <input
          required
          placeholder="Handle de X"
          className="mt-2 w-full rounded border border-zinc-800 bg-[#08090d] px-3 py-2 text-sm outline-none"
        />
        <textarea
          required
          rows={3}
          placeholder="Por qué quieres representar el método Avizor"
          className="mt-2 w-full rounded border border-zinc-800 bg-[#08090d] px-3 py-2 text-sm outline-none"
        />
        <button
          type="submit"
          className="mt-3 rounded bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white"
        >
          {applied ? "Solicitud enviada" : "Enviar solicitud"}
        </button>
      </form>
    </div>
  );
}
