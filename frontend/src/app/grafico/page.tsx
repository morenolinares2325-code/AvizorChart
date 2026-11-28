import { Suspense } from "react";
import { GraficoClient } from "@/app/grafico/GraficoClient";

export default function GraficoPage() {
  return (
    <div className="h-full min-h-0 w-full">
      <Suspense
        fallback={
          <div className="flex h-full min-h-[50vh] items-center justify-center bg-[#2e2e48] font-mono text-xs text-accent-400">
            Inicializando Mega Gráfico…
          </div>
        }
      >
        <GraficoClient />
      </Suspense>
    </div>
  );
}
