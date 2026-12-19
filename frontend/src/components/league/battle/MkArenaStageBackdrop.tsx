"use client";

import Image from "next/image";

export function MkArenaStageBackdrop({
  src,
  fightNumber,
  label,
}: {
  src: string;
  fightNumber: number;
  label?: string;
}) {
  return (
    <div
      className="avizor-mk-stage-backdrop pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      aria-hidden={!label}
      aria-label={label}
    >
      <Image
        src={src}
        alt={label ?? ""}
        fill
        className="object-cover object-center"
        sizes="100vw"
        quality={92}
        priority
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/28 via-transparent to-black/12" />
      <div className="absolute inset-x-0 bottom-0 h-[18%] bg-gradient-to-t from-black/22 to-transparent" />
      <p className="absolute bottom-2 right-3 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-amber-200/40">
        Escenario {fightNumber}/10
      </p>
    </div>
  );
}
