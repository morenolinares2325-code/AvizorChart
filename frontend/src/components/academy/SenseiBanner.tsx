"use client";

import type { SenseiTone } from "@/lib/senseiBank";

interface SenseiBannerProps {
  headline: string;
  headlineTone?: SenseiTone;
}

const TONE_RING: Record<SenseiTone, string> = {
  praise: "ring-emerald-500/50",
  advise: "ring-[#00FF66]/55",
  scold: "ring-red-500/55",
  ask: "ring-amber-400/55",
};

export function SenseiBanner({ headline, headlineTone = "advise" }: SenseiBannerProps) {
  return (
    <header className="grid h-[132px] shrink-0 grid-cols-[auto_minmax(0,1fr)] gap-3 border-b border-[#1F1F2E] bg-[#0A0A0F] px-3 py-2">
      <img
        src="/academy/sensei.jpg"
        alt="Kenji Takahashi"
        width={96}
        height={96}
        className={`h-[96px] w-[96px] self-center rounded-full object-cover object-top ring-2 ${TONE_RING[headlineTone]}`}
      />
      <div className="flex min-w-0 flex-col justify-center pr-1">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-[#00FF66]">
          Profesor Agente
        </p>
        <p className="text-[15px] font-semibold text-white">Kenji Takahashi</p>
        <p className="mt-1 line-clamp-4 text-[13px] leading-5 text-zinc-300">{headline}</p>
      </div>
    </header>
  );
}
