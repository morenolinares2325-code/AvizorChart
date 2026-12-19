"use client";

import { Suspense } from "react";
import { NewsWorkspace } from "@/components/news/NewsWorkspace";

export default function NoticiasPage() {
  return (
    <Suspense fallback={null}>
      <NewsWorkspace />
    </Suspense>
  );
}
