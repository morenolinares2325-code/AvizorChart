"use client";

import dynamic from "next/dynamic";

// CarteraWorkspace es muy pesado (universo de activos, análisis, etc.) — se
// carga solo en el navegador (ssr:false) para no inflar ni ralentizar la
// generación estática de esta página en el build.
const CarteraWorkspace = dynamic(
  () => import("@/components/cartera/CarteraWorkspace").then((m) => m.CarteraWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-screen w-full items-center justify-center text-sm text-zinc-500">
        Cargando…
      </div>
    ),
  },
);

export default function CarteraPage() {
  return <CarteraWorkspace />;
}
