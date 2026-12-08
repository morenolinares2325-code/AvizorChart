"use client";

import Image from "next/image";
import { Mic2, Radio } from "lucide-react";
import { useEffect, useState } from "react";
import { CARD_GREY_METAL } from "@/lib/uiClasses";

const HAWK_LINES = [
  "¡Buenas desde la arena! El tape vibra y la liga pide un nombre nuevo arriba en el ranking.",
  "¿Oyes el rugido? Londres, Singapur y Wall Street se miden al unísono. ¡Salta al combate!",
  "The Hawk en antena: pitido de salida, gráfico encendido — hoy alguien se convierte en leyenda.",
  "Tres, dos, uno… ¡pelea! Elige torneo y que el público escuche tu apellido en el marcador.",
  "En directo: remontadas, drama y ticks que helan la sangre. ¿Te quedas mirando o entras a jugar?",
] as const;

const ROTATE_MS = 5200;

type LeagueLobbyCommentatorProps = {
  className?: string;
  /** Tarjeta estrecha (legacy) o franja horizontal dentro del hero. */
  variant?: "card" | "banner";
};

export function LeagueLobbyCommentator({ className = "", variant = "card" }: LeagueLobbyCommentatorProps) {
  const [lineIndex, setLineIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let swapTimer: ReturnType<typeof setTimeout> | undefined;
    const interval = setInterval(() => {
      setVisible(false);
      if (swapTimer) clearTimeout(swapTimer);
      swapTimer = setTimeout(() => {
        setLineIndex((i) => (i + 1) % HAWK_LINES.length);
        setVisible(true);
        swapTimer = undefined;
      }, 280);
    }, ROTATE_MS);
    return () => {
      clearInterval(interval);
      if (swapTimer) clearTimeout(swapTimer);
    };
  }, []);

  const line = HAWK_LINES[lineIndex]!;

  if (variant === "banner") {
    return (
      <aside
        className={`flex w-full min-w-0 gap-3 rounded-xl border border-[#ddd8c4]/60 bg-[#2a2418]/05 p-3 sm:gap-4 sm:p-3.5 ${className}`}
        aria-label="Comentarista de Trading League"
      >
        <div className="relative h-[5.5rem] w-[4.25rem] shrink-0 overflow-hidden rounded-lg border border-amber-200/25 shadow-[0_8px_24px_rgba(0,0,0,0.35)] ring-2 ring-amber-400/20 sm:h-[6.25rem] sm:w-[4.75rem]">
          <Image
            src="/team/jake-morrison.jpg"
            alt='Jake "The Hawk" Morrison'
            fill
            className="object-cover object-top"
            sizes="96px"
            priority
          />
        </div>
        <div className="min-w-0 flex-1 self-center">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-700">
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden />
            </span>
            <Radio className="h-2.5 w-2.5 text-red-400/90" aria-hidden />
            Comentarista · EN VIVO
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold leading-tight text-[#2a2418]">
            Jake &quot;The Hawk&quot; Morrison
            <Mic2 className="h-3.5 w-3.5 shrink-0 text-amber-600/70" aria-hidden />
          </p>
          <p
            className={`mt-1.5 text-[12px] leading-snug text-[#8a7a60] transition-opacity duration-300 ease-out sm:line-clamp-2 ${
              visible ? "opacity-100" : "opacity-0"
            }`}
            aria-live="polite"
          >
            {line}
          </p>
        </div>
      </aside>
    );
  }

  return (
    <aside
      className={`flex w-full max-w-[11.5rem] flex-col gap-2 rounded-xl border border-[#ddd8c4]/45 p-2.5 ${CARD_GREY_METAL} ${className}`}
      aria-label="Comentarista de Trading League"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg border border-amber-200/20 shadow-[0_8px_24px_rgba(0,0,0,0.35)] ring-2 ring-amber-400/25">
        <Image
          src="/team/jake-morrison.jpg"
          alt='Jake "The Hawk" Morrison'
          fill
          className="object-cover object-top"
          sizes="(max-width: 768px) 40vw, 184px"
          priority
        />
      </div>
      <div className="min-w-0">
        <p className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-700">
          <span className="relative flex h-1.5 w-1.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden />
          </span>
          <Radio className="h-2.5 w-2.5 text-red-400/90" aria-hidden />
          Comentarista · en vivo
        </p>
        <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold leading-tight text-[#2a2418]">
          Jake &quot;The Hawk&quot; Morrison
          <Mic2 className="h-3 w-3 shrink-0 text-zinc-500" aria-hidden />
        </p>
        <p
          className={`mt-1 line-clamp-3 text-[11px] leading-snug text-[#8a7a60] transition-opacity duration-300 ease-out ${
            visible ? "opacity-100" : "opacity-0"
          }`}
          aria-live="polite"
        >
          {line}
        </p>
      </div>
    </aside>
  );
}
