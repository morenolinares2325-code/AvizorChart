"use client";

import { Suspense } from "react";
import { PrivateWorkspace } from "@/components/perfil/PrivateWorkspace";

export default function PerfilPage() {
  return (
    <Suspense fallback={null}>
      <PrivateWorkspace />
    </Suspense>
  );
}
