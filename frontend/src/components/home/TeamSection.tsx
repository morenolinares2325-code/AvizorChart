"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CARD_GOLD_METAL, TEXT_GOLD_METAL } from "@/lib/uiClasses";

// ─── Datos del equipo (roles actualizados) ───────────────────────────────
export const TEAM = [
  // Mesa de Analistas (8)
  { id: "richard",  name: "Richard Holt",           role: "Macro & Events Analyst",    photo: "/team/richard-holt.jpg",     despacho: "/screener?analista=richard",  mesa: true  },
  { id: "david",    name: "David Chen",              role: "Head Scout",                photo: "/team/david-chen.jpg",       despacho: "/screener?analista=david",    mesa: true  },
  { id: "marcus",   name: "Marcus Vance",            role: "Technical Analyst",         photo: "/team/marcus-vance.jpg",     despacho: "/screener?analista=marcus",   mesa: true  },
  { id: "elena",    name: "Elena Rostova",           role: "Fundamental Analyst",       photo: "/team/elena-rostova.jpg",    despacho: "/screener?analista=elena",    mesa: true  },
  { id: "arthur",   name: "Arthur Pendelton",        role: "Director",                  photo: "/team/arthur-pendelton.jpg", despacho: "/screener?analista=arthur",   mesa: true  },
  { id: "sarah",    name: "Sarah Jenkins",           role: "Market Sentiment Analyst",  photo: "/team/sarah-jenkins.jpg",    despacho: "/screener?analista=sarah",    mesa: true  },
  { id: "viktor",   name: "Viktor Krum",             role: "Risk Manager",              photo: "/team/viktor-krum.jpg",      despacho: "/screener?analista=viktor",   mesa: true  },
  { id: "adriana",  name: "Adriana Vega",            role: "Head of Tracking",          photo: "/team/adriana-vega.jpg",     despacho: "/screener?analista=adriana",  mesa: true  },
  // Otros roles
  { id: "william",  name: "Prof. William Hartley",   role: "Head of Academy",           photo: "/team/william-hartley.jpg",  despacho: "/academia",                   mesa: false },
  { id: "maya",     name: "Maya Santos",             role: "Customer Support",          photo: "/team/maya-santos.jpg",      despacho: "/soporte",                    mesa: false },
  { id: "jake",     name: 'Jake "The Hawk" Morrison',role: "Trading League Commentator",photo: "/team/jake-morrison.jpg",    despacho: "/league",                     mesa: false },
];

const CARD_CLASS = `group relative flex flex-col overflow-hidden rounded-lg bg-[var(--panel)] transition hover:bg-[var(--background)] ${CARD_GOLD_METAL}`;

// ─── Tarjeta individual ───────────────────────────────────────────────────
function MemberCard({ member }: { member: (typeof TEAM)[number] }) {
  const inner = (
    <>
      <div className="relative z-[1] h-28 overflow-hidden sm:h-32">
        <Image
          src={member.photo}
          alt={member.name}
          fill
          className="object-cover object-top transition duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 18vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        {/* Badge mesa */}
        {member.mesa && (
          <span className="absolute right-1.5 top-1.5 z-[2] rounded-full border border-amber-200/25 bg-black/55 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-amber-200/80 backdrop-blur-sm">
            Mesa
          </span>
        )}
      </div>
      <div className="relative z-[1] flex flex-1 flex-col border-t-2 border-[#ddd8c4]/80 bg-[#f3f0e6] px-2.5 py-2 sm:px-3 sm:py-2.5">
        <p className="text-xs font-bold leading-tight text-[#2a2418] sm:text-[13px]">{member.name}</p>
        <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#8a6a1a] sm:text-[10px]">
          {member.role}
        </p>
      </div>
    </>
  );

  if (member.mesa) {
    return <div className={CARD_CLASS}>{inner}</div>;
  }
  return (
    <Link href={member.despacho} className={CARD_CLASS}>
      {inner}
    </Link>
  );
}

// ─── Carrusel ─────────────────────────────────────────────────────────────
const SLIDE_MS = 3800;

function TeamCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const total = TEAM.length;

  const prev = useCallback(() =>
    setIndex((i) => (i - 1 + total) % total), [total]);
  const next = useCallback(() =>
    setIndex((i) => (i + 1) % total), [total]);

  // Auto-avance
  useEffect(() => {
    if (paused) return;
    const id = setInterval(next, SLIDE_MS);
    return () => clearInterval(id);
  }, [paused, next]);

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Pista con overflow oculto */}
      <div className="overflow-hidden rounded-lg">
        <div
          ref={trackRef}
          className="flex transition-transform duration-500 ease-in-out"
          style={{ transform: `translateX(-${index * (100 / 4)}%)` }}
        >
          {/* Duplicamos al final para wrap suave */}
          {[...TEAM, ...TEAM].map((member, i) => (
            <div
              key={`${member.id}-${i}`}
              className="w-1/2 shrink-0 px-1.5 sm:w-1/3 lg:w-1/4"
            >
              <MemberCard member={member} />
            </div>
          ))}
        </div>
      </div>

      {/* Botones prev / next */}
      <button
        type="button"
        onClick={prev}
        aria-label="Anterior"
        className="absolute -left-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-[#ddd8c4]/60 bg-[var(--panel)]/90 p-1.5 text-[#8a7a60] shadow-lg backdrop-blur-sm transition hover:border-[#ddd8c4] hover:text-[#2a2418]"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={next}
        aria-label="Siguiente"
        className="absolute -right-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-[#ddd8c4]/60 bg-[var(--panel)]/90 p-1.5 text-[#8a7a60] shadow-lg backdrop-blur-sm transition hover:border-[#ddd8c4] hover:text-[#2a2418]"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      {/* Puntos indicadores */}
      <div className="mt-4 flex justify-center gap-1.5">
        {TEAM.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Ir al miembro ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === index % total
                ? "w-5 bg-amber-400/80"
                : "w-1.5 bg-[#ddd8c4] hover:bg-[#b8860b]/50"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────
export function TeamSection() {
  return (
    <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      {/* Cabecera */}
      <div className="relative mb-8 text-center sm:mb-10">
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-8 -z-10 h-40 w-[min(100%,32rem)] -translate-x-1/2 rounded-full bg-amber-400/[0.07] blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-4 -z-10 h-24 w-[min(100%,20rem)] -translate-x-1/2 rounded-full bg-[#1a56a0]/[0.06] blur-2xl"
        />
        <div
          aria-hidden
          className="mx-auto mb-5 h-[3px] w-12 rounded-full"
          style={{ background: "linear-gradient(90deg,var(--gold),rgba(184,134,11,0.15))" }}
        />
        <p className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${TEXT_GOLD_METAL}`}>
          Presentación · El equipo
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#2a2418] sm:text-3xl md:text-[2.1rem]">
          Detrás de cada análisis
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
          Once profesionales especializados —mesa, academia, seguimiento y soporte— con un
          agente dedicado en cada módulo de la plataforma.
        </p>
      </div>

      {/* Foto de grupo (sin cambios) */}
      <div
        className={`relative mx-auto mb-8 max-w-3xl overflow-hidden rounded-xl shadow-xl sm:mb-10 ${CARD_GOLD_METAL}`}
      >
        <Image
          src="/team/equipo-grupo.jpg"
          alt="Equipo AvizorChart"
          width={1280}
          height={720}
          className="relative z-[1] h-[180px] w-full object-cover object-[center_28%] sm:h-[220px] md:h-[240px]"
          priority
        />
        <div className="absolute inset-0 z-[1] bg-gradient-to-t from-black/55 via-transparent to-transparent" />
        <div className="absolute bottom-3 left-3 z-[1] sm:bottom-4 sm:left-4">
          <span className="rounded-full border border-amber-200/30 bg-black/50 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-100 backdrop-blur-sm">
            AvizorChart.dev · 11 profesionales
          </span>
        </div>
      </div>

      {/* Carrusel de miembros */}
      <TeamCarousel />
    </div>
  );
}
