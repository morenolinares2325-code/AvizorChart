"use client";

import Image from "next/image";
import { Crown, DoorOpen } from "lucide-react";
import { mesaAnalystCards, mesaDirectorProfile, type MesaAgentProfile } from "@/lib/mesaAgentRoster";

export interface MesaDictamenRow {
  id: string;
  agente: string;
  rol: string;
  dictamen: string;
}

function AnalystMesaCard({
  profile,
  deskReady,
  onDespacho,
  showDespacho,
}: {
  profile: MesaAgentProfile;
  deskReady?: boolean;
  onDespacho?: () => void;
  showDespacho?: boolean;
}) {
  return (
    <article
      className="group flex flex-col overflow-hidden rounded-xl border border-[#6e6ea8]/55 bg-[#12121a]/90 shadow-[0_8px_24px_rgba(0,0,0,0.32)] transition hover:border-white/10"
      style={{ boxShadow: `0 12px 36px ${profile.color}12` }}
    >
      <div className="relative h-24 w-full sm:h-28">
        <Image
          src={profile.despachoPhoto ?? profile.photo}
          alt={profile.name}
          fill
          className="object-cover object-top transition duration-500 group-hover:scale-[1.02]"
          sizes="(max-width: 640px) 45vw, 140px"
          priority={profile.order < 2}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/20 to-transparent" aria-hidden />
      </div>
      <div className="flex flex-1 flex-col px-2.5 py-2 sm:px-3 sm:py-2.5">
        <p className="truncate text-xs font-semibold text-white sm:text-[13px]">{profile.name}</p>
        <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-zinc-400">{profile.role}</p>
        {showDespacho && onDespacho ? (
          <button
            type="button"
            onClick={onDespacho}
            disabled={!deskReady}
            className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md border border-amber-500/35 bg-amber-950/25 py-1.5 text-[10px] font-semibold text-amber-100/95 transition hover:border-amber-400/55 hover:bg-amber-950/40 disabled:opacity-40"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            {deskReady ? "Entrar al despacho" : "Preparando mesa…"}
          </button>
        ) : null}
      </div>
    </article>
  );
}

function DirectorMesaCard({
  profile,
  deskReady,
  onDespacho,
  showDespacho,
}: {
  profile: MesaAgentProfile;
  deskReady?: boolean;
  onDespacho?: () => void;
  showDespacho?: boolean;
}) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-amber-500/45 bg-gradient-to-b from-amber-950/30 via-[#12121a] to-[#0a0a0f] shadow-[0_8px_24px_rgba(251,191,36,0.14)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_45%_at_50%_0%,rgba(251,191,36,0.14),transparent)]" />
      <div className="relative h-24 w-full sm:h-28">
        <Image
          src={profile.despachoPhoto ?? profile.photo}
          alt={profile.name}
          fill
          className="object-cover object-top"
          sizes="(max-width: 640px) 45vw, 140px"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/35 to-transparent" />
        <div className="absolute left-3 top-3 flex items-center gap-1 rounded-md border border-amber-400/35 bg-black/50 px-2 py-0.5 backdrop-blur-sm">
          <Crown className="h-3 w-3 text-amber-400" aria-hidden />
          <span className="text-[9px] font-bold uppercase tracking-wider text-amber-200/95">Director</span>
        </div>
      </div>
      <div className="relative flex flex-1 flex-col px-2.5 py-2 sm:px-3 sm:py-2.5">
        <p className="truncate text-xs font-semibold text-white sm:text-[13px]">{profile.name}</p>
        <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-amber-200/70">{profile.role}</p>
        {showDespacho && onDespacho ? (
          <button
            type="button"
            onClick={onDespacho}
            disabled={!deskReady}
            className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/15 py-1.5 text-[10px] font-semibold text-amber-50 transition hover:bg-amber-500/25 disabled:opacity-40"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            {deskReady ? "Despacho del director" : "Preparando mesa…"}
          </button>
        ) : null}
      </div>
    </article>
  );
}

export function MesaSalaView({
  ticker,
  deskReady = false,
  onOpenDespacho,
  showDespacho = true,
}: {
  ticker?: string;
  /** Cuando el activo ya está cargado y se puede abrir despacho con contexto. */
  deskReady?: boolean;
  onOpenDespacho?: (agentId: string) => void;
  showDespacho?: boolean;
}) {
  const analysts = mesaAnalystCards();
  const director = mesaDirectorProfile();

  return (
    <div className="avizor-mesa-sala rounded-2xl border border-white/[0.05] bg-[radial-gradient(ellipse_120%_80%_at_50%_-20%,rgba(208,212,248,0.07),transparent)] p-3 sm:p-5">
      {ticker ? (
        <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.2em] text-accent-400/80">
          Deliberación · {ticker}
        </p>
      ) : (
        <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
          Equipo de analistas · mesa de deliberación
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-4 xl:grid-cols-5">
        {analysts.map((profile) => (
          <AnalystMesaCard
            key={profile.id}
            profile={profile}
            deskReady={deskReady}
            showDespacho={showDespacho}
            onDespacho={onOpenDespacho ? () => onOpenDespacho(profile.id) : undefined}
          />
        ))}
        {director ? (
          <DirectorMesaCard
            profile={director}
            deskReady={deskReady}
            showDespacho={showDespacho}
            onDespacho={onOpenDespacho ? () => onOpenDespacho("diana") : undefined}
          />
        ) : null}
      </div>
    </div>
  );
}

/** Mapa de dictámenes API (solo despacho / resumen director; la sala no muestra texto). */
export function dictamenMapFromApi(
  dictamenes: Record<string, { agente: string; rol: string; dictamen: string }>,
): Record<string, MesaDictamenRow> {
  return Object.fromEntries(
    Object.entries(dictamenes).map(([id, d]) => [
      id,
      { id, agente: d.agente, rol: d.rol, dictamen: d.dictamen },
    ]),
  );
}
