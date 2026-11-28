"use client";
import { Suspense } from "react";
import { ProGuard } from "@/components/auth/ProGuard";
import { ScreenerWorkspace } from "@/components/screener/ScreenerWorkspace";

export default function ScreenerPage() {
  return (
    <ProGuard>
      <div className="flex h-full w-full overflow-hidden">
        <Suspense fallback={<div className="flex h-full w-full items-center justify-center text-sm text-zinc-500">Cargando…</div>}>
          <ScreenerWorkspace />
        </Suspense>
      </div>
    </ProGuard>
  );
}
