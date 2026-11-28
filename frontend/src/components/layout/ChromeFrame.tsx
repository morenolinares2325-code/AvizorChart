"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { ImmersiveMark } from "@/components/layout/ImmersiveMark";
import { NavigationCapture } from "@/components/layout/NavigationCapture";
import { Navbar } from "@/components/layout/Navbar";
import { SupportWidget } from "@/components/layout/SupportWidget";
import { AuthGate } from "@/components/auth/AuthGate";
import { TickerCascadeBackdrop } from "@/components/layout/TickerCascadeBackdrop";

function ChromeFrameInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const cartera = pathname === "/cartera" || pathname.startsWith("/cartera/");
  const home = pathname === "/" || pathname === "/league";
  const tvPopout = pathname.startsWith("/tv/popout");

  if (tvPopout) {
    return <main className="h-screen w-screen overflow-hidden bg-black">{children}</main>;
  }

  if (cartera) {
    return (
      <>
        <NavigationCapture />
        <main className="relative min-h-screen w-full overflow-hidden bg-[#0A0E17]">
          <div className="relative z-[1] h-full min-h-screen w-full">{children}</div>
        </main>
      </>
    );
  }

  if (home) {
    return (
      <>
        <NavigationCapture />
        <Suspense fallback={null}>
          <Navbar />
        </Suspense>
        <main className="relative min-h-screen pt-[4.5rem]">
          <TickerCascadeBackdrop />
          <div className="relative z-[1]">{children}</div>
        </main>
        <SupportWidget />
      </>
    );
  }

  return (
    <>
      <NavigationCapture />
      <main className="relative h-screen w-screen overflow-hidden bg-[#2e2e48]">
        <TickerCascadeBackdrop />
        <div className="relative z-[1] h-full w-full">{children}</div>
      </main>
      <ImmersiveMark />
    </>
  );
}

export function ChromeFrame({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AuthGate />
      <Suspense fallback={null}>
        <ChromeFrameInner>{children}</ChromeFrameInner>
      </Suspense>
    </>
  );
}
