"use client";

import { BRACKET_ROUND_LABELS } from "@/lib/tradingBattleBracket";
import type { BracketRound } from "@/lib/tradingBattleBracket";
import { Timer } from "lucide-react";

function formatMs(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function BattleDuelCountdownHud({
  msLeft,
  round,
  rivalName,
}: {
  msLeft: number;
  round: BracketRound;
  rivalName: string;
}) {
  const urgent = msLeft <= 60_000;
  const critical = msLeft <= 15_000;
  // Fondo forzado por estilo inline (en vez de solo clase Tailwind): este HUD vive dentro
  // del terminal "marfil" de la Liga, cuyo esquema claro puede dejar transparente el fondo
  // oscuro si se confía solo en la clase bg-[...]. El inline-style siempre gana y garantiza
  // que el cronómetro se lea sobre fondo oscuro pase lo que pase con el esquema del torneo.
  const hudBg = critical
    ? "rgba(76, 5, 25, 0.88)"
    : urgent
      ? "rgba(15, 23, 42, 0.92)"
      : "rgba(10, 22, 40, 0.92)";

  return (
    <div
      style={{ backgroundColor: hudBg }}
      className={[
        "pointer-events-none absolute left-1/2 top-4 z-[58] w-[min(94%,28rem)] -translate-x-1/2",
        "rounded-xl border px-4 py-2.5 shadow-lg backdrop-blur-md",
        critical
          ? "border-rose-400/55 shadow-[0_0_24px_rgba(244,63,94,0.35)]"
          : urgent
            ? "border-amber-400/45 shadow-[0_0_20px_rgba(251,191,36,0.2)]"
            : "border-cyan-400/40 shadow-[0_0_24px_rgba(34,211,238,0.18)]",
      ].join(" ")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Timer
            className={`h-4 w-4 shrink-0 ${critical ? "text-rose-300" : "text-cyan-300"}`}
            aria-hidden
          />
          <div className="min-w-0 text-left">
            <p className="truncate font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-200">
              {BRACKET_ROUND_LABELS[round]} · vs {rivalName}
            </p>
            <p className="text-[9px] text-sky-200/80">Duelo por tiempo — no por número de velas</p>
          </div>
        </div>
        <p
          className={[
            "font-mono text-3xl font-black tabular-nums tracking-tight",
            critical ? "text-rose-200" : urgent ? "text-amber-200" : "text-cyan-100",
          ].join(" ")}
        >
          {formatMs(msLeft)}
        </p>
      </div>
    </div>
  );
}
