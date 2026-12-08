"use client";

import dynamic from "next/dynamic";
import { HomeClientErrorBoundary } from "@/components/home/HomeClientErrorBoundary";

const MarketGlobe = dynamic(
  () => import("@/components/home/MarketGlobe").then((m) => m.MarketGlobe),
  {
    ssr: false,
    loading: () => (
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#141c28] to-[#1a2433]"
        aria-hidden
      />
    ),
  },
);

export function HeroAnimatedScene() {
  return (
    <HomeClientErrorBoundary
      fallback={
        <div className="flex h-full min-h-[50vh] items-center justify-center bg-[#1a2433] px-4 text-center text-sm text-zinc-400">
          Mapa mundial no disponible. Recarga la página; no requiere backend.
        </div>
      }
    >
      <div className="absolute inset-0 z-[2] overflow-hidden" aria-hidden>
        <MarketGlobe />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#faf8f2] via-[#faf8f2]/40 to-transparent" />
      </div>
    </HomeClientErrorBoundary>
  );
}
