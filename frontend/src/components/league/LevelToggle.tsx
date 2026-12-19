"use client";

interface LevelToggleProps {
  label: string;
  active: boolean;
  onToggle: () => void;
  tone: "sl" | "tp";
}

export function LevelToggle({ label, active, onToggle, tone }: LevelToggleProps) {
  const onCls =
    tone === "sl"
      ? "bg-rose-500/25 text-rose-200 border-rose-400/60"
      : "bg-emerald-500/25 text-emerald-200 border-emerald-400/60";
  const offCls = "bg-zinc-800/80 text-zinc-500 border-zinc-600/50";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      onClick={onToggle}
      className={[
        "rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider transition",
        active ? onCls : offCls,
      ].join(" ")}
    >
      {label} {active ? "ON" : "OFF"}
    </button>
  );
}
