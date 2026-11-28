"use client";
import { Suspense } from "react";
import { ProGuard } from "@/components/auth/ProGuard";
import { AvizorBotPanel } from "@/components/avizorbot/AvizorBotPanel";

export default function AvizorBotPage() {
  return (
    <ProGuard>
      <div className="flex h-full w-full overflow-hidden">
        <Suspense fallback={<div className="flex h-full w-full items-center justify-center text-sm text-zinc-500">Cargando AvizorBot…</div>}>
          <AvizorBotPanel />
        </Suspense>
      </div>
    </ProGuard>
  );
}
