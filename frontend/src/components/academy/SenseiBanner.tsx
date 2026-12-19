"use client";

import type { SenseiTone } from "@/lib/senseiBank";
import { CARD_GREY_METAL } from "@/lib/uiClasses";

interface SenseiBannerProps {
  headline: string;
  headlineTone?: SenseiTone;
}

const TONE_RING: Record<SenseiTone, string> = {
  praise: "ring-accent-500/50",
  advise: "ring-[#b8860b]/40",
  scold: "ring-red-500/55",
  ask: "ring-amber-400/55",
};

export function SenseiBanner({ headline, headlineTone = "advise" }: SenseiBannerProps) {
  return (
    <header
      className={`avizor-sensei-banner avizor-card-light relative grid min-h-[132px] shrink-0 grid-cols-[auto_minmax(0,1fr)] gap-4 overflow-hidden border-b border-[#ddd8c4]/45 px-4 py-3 ${CARD_GREY_METAL}`}
    >
      <img
        src="/team/william-hartley.jpg"
        alt="Prof. William Hartley"
        width={96}
        height={96}
        className={`relative z-[2] h-[96px] w-[96px] shrink-0 self-center rounded-lg object-cover object-top shadow-[0_8px_28px_rgba(0,0,0,0.45)] ring-2 ring-inset ${TONE_RING[headlineTone]}`}
      />
      <div className="relative z-[2] flex min-w-0 flex-col justify-center pr-1">
        <p className="avizor-sensei-copy avizor-sensei-copy--label font-mono text-[10px] font-bold uppercase">
          Maestro · Academia
        </p>
        <p className="avizor-sensei-copy avizor-sensei-copy--name mt-0.5">Prof. William Hartley</p>
        <p className="avizor-sensei-copy avizor-sensei-copy--quote mt-1.5 line-clamp-4 text-[13px]">{headline}</p>
      </div>
    </header>
  );
}
