"use client";
import { ProGuard } from "@/components/auth/ProGuard";
import { LeagueWorkspace } from "@/components/league/LeagueWorkspace";

export default function LeaguePage() {
  return (
    <ProGuard>
      <LeagueWorkspace />
    </ProGuard>
  );
}
