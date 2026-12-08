"use client";

import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { ImmersiveMark } from "@/components/layout/ImmersiveMark";
import { NavigationCapture } from "@/components/layout/NavigationCapture";
import { SupportWidget } from "@/components/layout/SupportWidget";
import { AuthGate } from "@/components/auth/AuthGate";
import { TickerCascadeBackdrop } from "@/components/layout/TickerCascadeBackdrop";

// Navbar cargado sin SSR → imposible hydration mismatch
// El servidor envía el placeholder de altura y el cliente monta el nav real
const Navbar = dynamic(
  () => import("@/components/layout/Navbar").then((m) => m.Navbar),
  {
    ssr: false,
    loading: () => (
      <div
        className="fixed inset-x-0 top-0 z-50 h-[4.5rem] border-b border-amber-500/25 backdrop-blur-md"
        style={{ background: "rgba(243,240,230,0.92)" }}
      />
    ),
  }
);

function ChromeFrameInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const cartera = pathname === "/cartera" || pathname.startsWith("/cartera/");
  const home    = pathname === "/" || pathname === "/league";
  const tvPopout = pathname.startsWith("/tv/popout");

  if (tvPopout) {
    return <main className="h-screen w-screen overflow-hidden bg-black">{children}</main>;
  }

  if (cartera) {
    return (
      <>
        <NavigationCapture />
        <main className="relative min-h-screen w-full overflow-hidden bg-[var(--background)]">
          <div className="relative z-[1] h-full min-h-screen w-full">{children}</div>
        </main>
      </>
    );
  }

  if (home) {
    return (
      <>
        <NavigationCapture />
        <Navbar />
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
      <main className="relative h-screen w-screen overflow-hidden bg-[var(--background)]">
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
      <ChromeFrameInner>{children}</ChromeFrameInner>
    </>
  );
}
