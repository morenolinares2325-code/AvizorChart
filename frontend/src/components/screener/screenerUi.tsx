import { TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { SignalTiming, SqueezeState, SupertrendState } from "@/lib/mockScreenerData";
import { squeezeLabel, supertrendLabel, timingLabel } from "@/lib/mockScreenerData";

export const hudPanelClass =
  "rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/80 backdrop-blur-md transition-all hover:border-[#ddd8c4]/80";

export const thClass =
  "px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-[#8a7a60]";

export const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-accent-600 to-accent-400 px-4 py-2 text-sm font-semibold text-white shadow-[0_0_16px_rgba(184,188,216,0.22)] transition hover:from-accent-400 hover:to-accent-300 disabled:cursor-not-allowed disabled:opacity-40";

export function formatPrice(value: number): string {
  if (value >= 1000) {
    return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  if (value >= 10) {
    return value.toFixed(2);
  }
  return value.toFixed(4);
}

export function formatVolume(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1)}B`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value === 0) {
    return "—";
  }
  return value.toLocaleString("en-US");
}

export function ChangeCell({ value }: { value: number }) {
  const positive = value >= 0;
  return (
    <span className={`font-mono tabular-nums ${positive ? "text-accent-400" : "text-bear"}`}>
      {positive ? "+" : ""}
      {value.toFixed(2)}%
    </span>
  );
}

export function ScoreCell({ score }: { score: number }) {
  return <ScoreBar score={score} />;
}

export function ScoreBar({ score }: { score: number }) {
  const bar =
    score > 75
      ? "from-accent-400 to-accent-300"
      : score >= 50
        ? "from-amber-500 to-amber-400"
        : "from-red-500/80 to-red-400/70";

  return (
    <div className="flex min-w-[7.5rem] items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${bar}`}
          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
        />
      </div>
      <span className="w-7 text-right font-mono text-xs tabular-nums text-[#2a2418]">{score}</span>
    </div>
  );
}

export function SqueezeBadge({ state }: { state: SqueezeState }) {
  const live = state === "ready";
  const tone = live
    ? "border-accent-500/30 bg-accent-500/10 text-accent-300"
    : state === "expanding"
      ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
      : "border-[#ddd8c4] bg-[var(--border)] text-[#8a7a60]";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium ${tone}`}>
      {live ? (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-400 opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-accent-400" />
        </span>
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
      )}
      {squeezeLabel(state)}
    </span>
  );
}

export function TimingBadge({ timing }: { timing: SignalTiming }) {
  const isHot = timing === "exact-break";
  const isWarm = timing === "pre-break";
  const tone =
    isHot
      ? "border-amber-500/50 bg-amber-500/15 text-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.2)]"
      : isWarm
        ? "border-accent-500/40 bg-accent-500/10 text-accent-300"
        : timing === "pullback"
          ? "border-sky-500/30 bg-sky-500/8 text-sky-400"
          : "border-[#ddd8c4]/60 bg-[var(--panel)]/70 text-zinc-600";

  const icon =
    isHot  ? "⚡" :
    isWarm ? "🔥" :
    timing === "pullback" ? "↩" : "";

  return (
    <span className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-semibold tracking-wide ${tone}`}>
      {icon ? <span className="text-[11px] leading-none">{icon}</span> : null}
      {timingLabel(timing)}
    </span>
  );
}

export function SupertrendBadge({ state }: { state: SupertrendState }) {
  const tone =
    state === "flip" || state === "bull"
      ? "text-accent-400"
      : state === "near-flip"
        ? "text-amber-400"
        : "text-bear";
  return <span className={`text-[11px] font-medium ${tone}`}>{supertrendLabel(state)}</span>;
}

export function ActionLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="rounded border border-[#ddd8c4]/80 px-2 py-1 text-[11px] font-semibold text-[#8a7a60] transition-all hover:border-zinc-500 hover:bg-[var(--border)] hover:text-[#2a2418]"
    >
      {label}
    </Link>
  );
}

export function PrimaryButton({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return (
    <button type="button" className={`${primaryButtonClass} ${className}`} {...props}>
      {children}
    </button>
  );
}
