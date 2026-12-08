"use client";

import Image from "next/image";
import { Crown, ChevronRight, TrendingUp, BarChart2, Globe, AlertTriangle, Users, Eye, Star } from "lucide-react";
import { mesaAnalystCards, mesaDirectorProfile, type MesaAgentProfile } from "@/lib/mesaAgentRoster";

export interface MesaDictamenRow {
  id: string;
  agente: string;
  rol: string;
  dictamen: string;
}

/** Icono representativo por rol */
const roleIcon: Record<string, React.ReactNode> = {
  david:   <Eye className="h-3 w-3" />,
  marcus:  <BarChart2 className="h-3 w-3" />,
  elena:   <TrendingUp className="h-3 w-3" />,
  arthur:  <Globe className="h-3 w-3" />,
  sarah:   <Users className="h-3 w-3" />,
  viktor:  <AlertTriangle className="h-3 w-3" />,
  adriana: <Star className="h-3 w-3" />,
};

function AnalystCard({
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
  const icon = roleIcon[profile.id];
  const firstName = profile.name.split(" ")[0];

  return (
    <article
      className="group relative flex overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-0.5"
      style={{
        borderColor: "var(--border)",
        background: "var(--panel)",
        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
      }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLElement).style.borderColor = `${profile.color}55`;
        (e.currentTarget as HTMLElement).style.boxShadow = `0 4px 16px ${profile.color}18`;
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLElement).style.borderColor = "var(--border)";
        (e.currentTarget as HTMLElement).style.boxShadow = "0 1px 4px rgba(0,0,0,0.06)";
      }}
    >
      {/* ── Foto (lado izquierdo, altura completa) ── */}
      <div className="relative w-28 shrink-0 overflow-hidden sm:w-32">
        <Image
          src={profile.photo}
          alt={profile.name}
          fill
          className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
          sizes="128px"
          priority={profile.order < 3}
        />
        {/* Borde de color del analista a la derecha de la foto */}
        <div
          className="absolute right-0 top-0 h-full w-[3px]"
          style={{ background: profile.color }}
          aria-hidden
        />
      </div>

      {/* ── Contenido ── */}
      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        {/* Nombre y rol */}
        <div>
          <div className="flex items-center gap-1.5 mb-0.5">
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
              style={{ background: `${profile.color}22`, color: profile.color }}
            >
              {icon}
            </span>
            <p
              className="truncate text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: profile.color }}
            >
              {profile.role.split("·")[0].trim()}
            </p>
          </div>
          <p className="text-sm font-bold leading-tight" style={{ color: "var(--foreground)" }}>
            {profile.name}
          </p>
          <p
            className="mt-1 line-clamp-2 text-[11px] leading-snug"
            style={{ color: "var(--muted)" }}
          >
            {profile.specialty}
          </p>
        </div>

        {/* CTA */}
        {showDespacho && onDespacho ? (
          <button
            type="button"
            onClick={onDespacho}
            disabled={!deskReady}
            className="group/btn mt-3 flex w-full items-center justify-between rounded-xl px-3 py-2 text-[11px] font-bold transition-all disabled:opacity-40"
            style={{
              background: `${profile.color}14`,
              color: profile.color,
              border: `1px solid ${profile.color}30`,
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.background = `${profile.color}24`;
              (e.currentTarget as HTMLElement).style.borderColor = `${profile.color}60`;
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.background = `${profile.color}14`;
              (e.currentTarget as HTMLElement).style.borderColor = `${profile.color}30`;
            }}
          >
            <span>{deskReady ? `Ver a ${firstName}` : "Preparando…"}</span>
            <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5" />
          </button>
        ) : null}
      </div>
    </article>
  );
}

function DirectorCard({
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
      className="group relative col-span-2 flex overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-0.5 sm:col-span-1"
      style={{
        border: "1.5px solid #b8860b55",
        background: "linear-gradient(135deg, #fdf8ed 0%, var(--panel) 55%, #fef5d4 100%)",
        boxShadow: "0 2px 12px rgba(184,134,11,0.1)",
      }}
    >
      {/* Brillo dorado */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: "radial-gradient(ellipse 90% 60% at 30% 0%, rgba(184,134,11,0.10), transparent)",
        }}
        aria-hidden
      />

      {/* Foto */}
      <div className="relative w-28 shrink-0 overflow-hidden sm:w-32">
        <Image
          src={profile.photo}
          alt={profile.name}
          fill
          className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
          sizes="128px"
        />
        {/* Raya dorada */}
        <div
          className="absolute right-0 top-0 h-full w-[3px]"
          style={{ background: "#b8860b" }}
          aria-hidden
        />
      </div>

      {/* Contenido */}
      <div className="relative flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          {/* Badge director */}
          <div className="mb-1.5 flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100">
              <Crown className="h-3 w-3 text-amber-600" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
              Director General
            </span>
          </div>
          <p className="text-sm font-bold leading-tight" style={{ color: "var(--foreground)" }}>
            {profile.name}
          </p>
          <p
            className="mt-1 line-clamp-2 text-[11px] leading-snug"
            style={{ color: "var(--muted)" }}
          >
            {profile.specialty ?? "Visión estratégica y veredicto final del equipo."}
          </p>
        </div>

        {showDespacho && onDespacho ? (
          <button
            type="button"
            onClick={onDespacho}
            disabled={!deskReady}
            className="mt-3 flex w-full items-center justify-between rounded-xl px-3 py-2 text-[11px] font-bold transition-all disabled:opacity-40"
            style={{
              background: "linear-gradient(135deg, #b8860b, #d4a017)",
              color: "#fff",
              boxShadow: "0 2px 8px rgba(184,134,11,0.3)",
              border: "none",
            }}
          >
            <span>Despacho del director</span>
            <ChevronRight className="h-3.5 w-3.5" />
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
  deskReady?: boolean;
  onOpenDespacho?: (agentId: string) => void;
  showDespacho?: boolean;
}) {
  const analysts = mesaAnalystCards();
  const director = mesaDirectorProfile();

  return (
    <div
      className="avizor-mesa-sala rounded-2xl p-4 sm:p-5"
      style={{
        background: "var(--background)",
        border: "1px solid var(--border)",
      }}
    >
      {/* Cabecera */}
      <div className="mb-4 flex items-center gap-3">
        <div
          className="h-px flex-1"
          style={{ background: "linear-gradient(to right, rgba(184,134,11,0.4), transparent)" }}
        />
        <div className="flex items-center gap-2">
          {ticker ? (
            <>
              <span
                className="font-mono text-[10px] uppercase tracking-[0.2em]"
                style={{ color: "var(--muted)" }}
              >
                Deliberación
              </span>
              <span
                className="rounded-md px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-widest"
                style={{
                  background: "rgba(184,134,11,0.12)",
                  color: "var(--gold)",
                  border: "1px solid rgba(184,134,11,0.3)",
                }}
              >
                {ticker}
              </span>
            </>
          ) : (
            <span
              className="font-mono text-[10px] uppercase tracking-[0.22em]"
              style={{ color: "var(--muted)" }}
            >
              Equipo de analistas
            </span>
          )}
        </div>
        <div
          className="h-px flex-1"
          style={{ background: "linear-gradient(to left, rgba(184,134,11,0.4), transparent)" }}
        />
      </div>

      {/* Grid de tarjetas horizontales */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        {analysts.map((profile) => (
          <AnalystCard
            key={profile.id}
            profile={profile}
            deskReady={deskReady}
            showDespacho={showDespacho}
            onDespacho={onOpenDespacho ? () => onOpenDespacho(profile.id) : undefined}
          />
        ))}
        {director ? (
          <DirectorCard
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
