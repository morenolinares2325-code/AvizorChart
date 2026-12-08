"use client";

import dynamic from "next/dynamic";

const BuilderWorkspace = dynamic(
  () => import("@/components/builder/BuilderWorkspace").then((mod) => mod.BuilderWorkspace),
  {
    ssr: false,
    loading: () => <div className="h-full w-full" style={{ background: "var(--background)" }} />,
  },
);

export default function BuilderPage() {
  return <BuilderWorkspace />;
}
