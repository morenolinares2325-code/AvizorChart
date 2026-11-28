"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { LiveTvProvider } from "@/components/news/LiveTvContext";

// Carga diferida: los paneles de TV no son necesarios en la renderización inicial
const NewsFloatingTv = dynamic(
  () => import("@/components/news/NewsLiveTv").then((m) => m.NewsFloatingTv),
  { ssr: false },
);
const NewsTheaterTv = dynamic(
  () => import("@/components/news/NewsLiveTv").then((m) => m.NewsTheaterTv),
  { ssr: false },
);

export function LiveTvShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const tvPopout = pathname.startsWith("/tv/popout");
  return (
    <LiveTvProvider>
      {children}
      {tvPopout ? null : (
        <>
          <NewsFloatingTv />
          <NewsTheaterTv />
        </>
      )}
    </LiveTvProvider>
  );
}
