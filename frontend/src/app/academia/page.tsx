"use client";

import dynamic from "next/dynamic";

// AcademyWorkspace es muy pesado (contenido del curso, laboratorio de replay,
// etc.) — se carga solo en el navegador (ssr:false) para no inflar ni
// ralentizar la generación estática de esta página en el build.
const AcademyWorkspace = dynamic(
  () => import("@/components/academy/AcademyWorkspace").then((m) => m.AcademyWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-screen w-full items-center justify-center text-sm text-zinc-500">
        Cargando…
      </div>
    ),
  },
);

export default function AcademiaPage() {
  return <AcademyWorkspace />;
}
