"use client";

import dynamic from "next/dynamic";
import { HomeClientErrorBoundary } from "@/components/home/HomeClientErrorBoundary";

const MarketMap = dynamic(
  () => import("@/components/home/MarketMap").then((m) => m.MarketMap),
  {
    ssr: false,
    loading: () => (
      <div className="absolute inset-0 bg-[#faf8f2]" aria-hidden />
    ),
  },
);

export function HeroAnimatedScene() {
  return (
    <HomeClientErrorBoundary
      fallback={
        <div className="flex h-full min-h-[50vh] items-center justify-center bg-[#faf8f2] px-4 text-center text-sm text-zinc-500">
          Mapa mundial no disponible. Recarga la página; no requiere backend.
        </div>
      }
    >
      <div className="absolute inset-0 z-[2] overflow-hidden" aria-hidden>
        <MarketMap />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#faf8f2] via-[#faf8f2]/40 to-transparent" />
      </div>
    </HomeClientErrorBoundary>
  );
}
