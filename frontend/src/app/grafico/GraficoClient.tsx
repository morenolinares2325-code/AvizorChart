"use client";

import dynamic from "next/dynamic";

const MegaChartWorkspace = dynamic(
  () =>
    import("@/components/chart/MegaChartWorkspace").then((mod) => mod.MegaChartWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[50vh] items-center justify-center bg-[#050508] font-mono text-xs text-emerald-400">
        Cargando Mega Gráfico…
      </div>
    ),
  },
);

export function GraficoClient() {
  return <MegaChartWorkspace />;
}
