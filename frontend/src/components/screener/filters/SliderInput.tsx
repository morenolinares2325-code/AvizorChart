"use client";

interface SliderInputProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  valueSuffix?: string;
  enabled?: boolean;
  onEnabledChange?: (enabled: boolean) => void;
}

export function SliderInput({
  label,
  value,
  min,
  max,
  step,
  onChange,
  valueSuffix = "",
  enabled = true,
  onEnabledChange,
}: SliderInputProps) {
  const showToggle = onEnabledChange != null;
  const active = enabled;

  return (
    <div className={active ? undefined : "opacity-55"}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {showToggle ? (
            <button
              type="button"
              role="switch"
              aria-checked={active}
              aria-label={`Activar ${label}`}
              onClick={() => onEnabledChange(!active)}
              className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${
                active ? "bg-[#00ff87]/40" : "bg-zinc-700"
              }`}
            >
              <span
                className={`absolute top-0.5 h-3 w-3 rounded-full bg-zinc-100 shadow transition-transform ${
                  active ? "left-3.5" : "left-0.5"
                }`}
              />
            </button>
          ) : null}
          <p className="truncate text-[10px] uppercase text-zinc-500">{label}</p>
        </div>
        <span
          className={`font-mono text-[10px] tabular-nums ${active ? "text-[#00ff87]" : "text-zinc-600"}`}
        >
          {value}
          {valueSuffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={!active}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-1 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 accent-[#00ff87] disabled:cursor-not-allowed disabled:opacity-40"
      />
    </div>
  );
}
