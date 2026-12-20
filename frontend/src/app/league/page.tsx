"use client";
import dynamic from "next/dynamic";
import { ProGuard } from "@/components/auth/ProGuard";

// LeagueWorkspace es muy pesado (torneos, brackets, datos de la liga) — se
// carga solo en el navegador (ssr:false) para no inflar ni ralentizar la
// generación estática de esta página en el build.
const LeagueWorkspace = dynamic(
  () => import("@/components/league/LeagueWorkspace").then((m) => m.LeagueWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-screen w-full items-center justify-center text-sm text-zinc-500">
        Cargando…
      </div>
    ),
  },
);

export default function LeaguePage() {
  return (
    <ProGuard>
      <LeagueWorkspace />
    </ProGuard>
  );
}
