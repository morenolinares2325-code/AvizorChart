"use client";

import dynamic from "next/dynamic";

const MegaChartWorkspace = dynamic(
  () =>
    import("@/components/chart/MegaChartWorkspace").then((mod) => mod.MegaChartWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[50vh] items-center justify-center bg-[#2e2e48] font-mono text-xs text-accent-400">
        Cargando Mega Gráfico…
      </div>
    ),
  },
);

export function GraficoClient() {
  return <MegaChartWorkspace />;
}
