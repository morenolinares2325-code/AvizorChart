"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import type { ScreenerScanMeta, ScreenerScanSummary } from "@/hooks/useScreenerScan";
import { getMesaAgentProfile, type MesaAgentProfile } from "@/lib/mesaAgentRoster";
import { pickOjeadorScoutHint, pickOjeadorScoutLine } from "@/lib/ojeadorScoutCopy";

const SCOUT = getMesaAgentProfile("david");

function AgentNarrativeCard({
  profile,
  accent,
  kicker,
  children,
}: {
  profile: MesaAgentProfile;
  accent: string;
  kicker: string;
  children: ReactNode;
}) {
  return (
    <article
      className="shrink-0 rounded-lg border px-4 py-3"
      style={{
        borderColor: `${accent}33`,
        background: `linear-gradient(135deg, ${accent}12 0%, transparent 55%)`,
      }}
    >
      <header className="mb-2 flex items-start gap-3">
        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2 ring-white/10">
          <Image src={profile.photo} alt={profile.name} fill className="object-cover" sizes="44px" />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: accent }}>
            {kicker}
          </p>
          <p className="text-sm font-semibold text-[#2a2418]">{profile.name}</p>
          <p className="text-[11px] text-zinc-500">{profile.role}</p>
        </div>
      </header>
      <div className="text-sm leading-relaxed text-zinc-300">{children}</div>
    </article>
  );
}

export function OjeadorScanNarrative({
  scanSummary,
  meta: _meta,
}: {
  scanSummary: ScreenerScanSummary;
  meta: ScreenerScanMeta;
}) {
  void _meta;
  if (!scanSummary.hasScanned || !SCOUT) {
    return null;
  }

  const line = pickOjeadorScoutLine(scanSummary);
  const hint = pickOjeadorScoutHint(scanSummary);

  return (
    <AgentNarrativeCard profile={SCOUT} accent={SCOUT.color} kicker="Cribado · Head Scout">
      <p>{line}</p>
      {hint ? <p className="mt-2 text-[11px] text-zinc-500">{hint}</p> : null}
    </AgentNarrativeCard>
  );
}
