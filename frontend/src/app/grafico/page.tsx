import { Suspense } from "react";
import { GraficoClient } from "@/app/grafico/GraficoClient";

export default function GraficoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center bg-[#050508] font-mono text-xs text-emerald-400">
          Inicializando Mega Gráfico…
        </div>
      }
    >
      <GraficoClient />
    </Suspense>
  );
}
