"use client";

import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { goToPreviousScreen } from "@/components/layout/immersiveNavBack";
import { peekNavTrail } from "@/lib/navTrail";

const MARK_SHELL =
  "group fixed left-0 top-0 z-[9999] box-border flex h-[var(--immersive-mark-height)] w-[var(--immersive-mark-width)] shrink-0 items-center justify-center gap-1.5 border-r border-white/[0.06] bg-[var(--background)]/92 px-2 transition-colors duration-200";

const MARK_HOVER = "hover:bg-[var(--background)]";

function isChartPath(pathname: string): boolean {
  return pathname === "/grafico" || pathname.startsWith("/grafico/");
}

export function ImmersiveMark() {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const onBack = useCallback(() => {
    goToPreviousScreen(router, pathname);
  }, [pathname, router]);

  const onLogo = useCallback(() => {
    if (peekNavTrail()) {
      goToPreviousScreen(router, pathname);
      return;
    }
    router.push("/");
  }, [pathname, router]);

  if (!mounted) {
    return null;
  }

  const logoTitle = peekNavTrail()
    ? "Volver a la pantalla anterior"
    : isChartPath(pathname)
      ? "Ir al inicio"
      : "Ir al inicio";

  return createPortal(
    <div data-avizor-immersive-mark className={`${MARK_SHELL} ${MARK_HOVER}`}>
      <button
        type="button"
        onClick={onBack}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-[#ddd8c4]/50"
        aria-label="Volver atrás"
        title="Un paso atrás"
      >
        <ArrowLeft
          aria-hidden
          className="h-4 w-4 text-[#8a7a60] transition-[color,text-shadow] duration-200 group-hover:text-[#b8860b] group-hover:[text-shadow:0_0_8px_rgba(184,134,11,0.3)]"
          strokeWidth={2.25}
        />
      </button>
      <button
        type="button"
        onClick={onLogo}
        className="flex shrink-0 items-center justify-center rounded-md p-0.5 transition hover:bg-[#ddd8c4]/50"
        aria-label={logoTitle}
        title={logoTitle}
      >
        <Image
          src="/brand/avizor-mark.png?v=3"
          alt=""
          width={28}
          height={32}
          priority
          className="h-8 w-auto object-contain opacity-90 transition duration-200 group-hover:opacity-100" style={{ filter: "brightness(0) sepia(1) saturate(0.5)" }}
        />
      </button>
    </div>,
    document.body,
  );
}
