import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CARD_GOLD_METAL, TEXT_GOLD_METAL } from "@/lib/uiClasses";

export type SectionAgentBoostProps = {
  href: string;
  photo: string;
  photoAlt: string;
  kicker: string;
  name: string;
  agentLabel: string;
  tagline: string;
  icon: LucideIcon;
  /** Sustituye `mt-6` por otro margen (p. ej. footer). */
  className?: string;
  /** Avatar más grande (p. ej. footer de soporte). */
  photoSize?: "default" | "large";
  /** Tarjeta cuadrada (p. ej. grid Academia en landing). */
  variant?: "row" | "square";
};

const PHOTO_BOX = {
  default: "h-14 w-14 sm:h-[3.75rem] sm:w-[3.75rem]",
  large: "h-20 w-20 sm:h-24 sm:w-24",
} as const;

const PHOTO_PX = { default: 60, large: 96 } as const;

/** Pastilla compacta — agente humano asociado a una sección del landing. */
export function SectionAgentBoost({
  href,
  photo,
  photoAlt,
  kicker,
  name,
  agentLabel,
  tagline,
  icon: Icon,
  className = "mt-6",
  photoSize = "default",
  variant = "row",
}: SectionAgentBoostProps) {
  const px = PHOTO_PX[photoSize];

  if (variant === "square") {
    return (
      <Link
        href={href}
        className={`group relative flex aspect-square w-full max-w-none flex-col items-stretch rounded-2xl bg-gradient-to-b from-[var(--panel)] to-[var(--background)] p-5 text-center transition hover:from-[var(--background)] hover:to-[var(--panel)] sm:p-6 lg:aspect-auto lg:min-h-full lg:h-full ${CARD_GOLD_METAL} ${className}`}
      >
        <Icon
          className="absolute right-3.5 top-3.5 z-[1] h-5 w-5 text-[#1a56a0]/50 transition group-hover:text-[#1a56a0]"
          aria-hidden
        />
        <div className="relative z-[1] flex min-h-0 flex-[1.15] items-center justify-center pb-3">
          <div className="relative h-full max-h-[min(52vw,14.5rem)] w-full max-w-[min(88%,15rem)] overflow-hidden rounded-xl border border-amber-200/30 aspect-square lg:max-h-none lg:h-full lg:w-auto lg:max-w-[min(100%,15.5rem)]">
            <Image
              src={photo}
              alt={photoAlt}
              width={248}
              height={248}
              className="h-full w-full object-cover object-top"
            />
          </div>
        </div>
        <div className="relative z-[1] flex flex-1 flex-col justify-center gap-1.5 border-t border-[#ddd8c4]/50 px-2 pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a7a60]">{kicker}</p>
          <p className="text-base font-bold leading-snug text-[#2a2418] sm:text-lg">{name}</p>
          <p className={`text-sm font-semibold ${TEXT_GOLD_METAL}`}>{agentLabel}</p>
          <p className="mt-1 text-xs leading-relaxed text-[#8a7a60] sm:text-[13px]">{tagline}</p>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className={`group relative inline-flex w-full max-w-lg items-center gap-4 rounded-2xl bg-[var(--panel)]/80 p-3.5 pr-5 transition hover:bg-[var(--background)] sm:max-w-xl ${CARD_GOLD_METAL} ${className}`}
    >
      <div
        className={`relative z-[1] shrink-0 overflow-hidden rounded-xl border border-amber-200/25 ${PHOTO_BOX[photoSize]}`}
      >
        <Image
          src={photo}
          alt={photoAlt}
          width={px}
          height={px}
          className="h-full w-full object-cover object-top"
        />
      </div>
      <div className="relative z-[1] min-w-0 flex-1 text-left">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9a8a70]">{kicker}</p>
        <p className="text-base font-bold leading-snug text-[#2a2418]">
          {name}{" "}
          <span className={`text-sm font-semibold ${TEXT_GOLD_METAL}`}>· {agentLabel}</span>
        </p>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9a8a70]">{tagline}</p>
      </div>
      <Icon
        className="relative z-[1] h-5 w-5 shrink-0 text-[#1a56a0]/50 transition group-hover:text-[#1a56a0]"
        aria-hidden
      />
    </Link>
  );
}
