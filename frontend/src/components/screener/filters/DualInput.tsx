"use client";

interface DualInputProps {
  label: string;
  min: number | null;
  max: number | null;
  onMinChange: (value: number | null) => void;
  onMaxChange: (value: number | null) => void;
  prefix?: string;
  suffix?: string;
  step?: number;
}

function parseNum(raw: string): number | null {
  if (raw.trim() === "") {
    return null;
  }
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function DualInput({
  label,
  min,
  max,
  onMinChange,
  onMaxChange,
  prefix,
  suffix,
  step = 1,
}: DualInputProps) {
  return (
    <div>
      <p className="mb-0.5 text-[10px] uppercase text-zinc-500">{label}</p>
      <div className="flex items-center gap-1.5">
        <div className="relative min-w-0 flex-1">
          {prefix ? (
            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 font-mono text-[10px] text-zinc-600">
              {prefix}
            </span>
          ) : null}
          <input
            type="number"
            step={step}
            value={min ?? ""}
            placeholder="MIN"
            onChange={(event) => onMinChange(parseNum(event.target.value))}
            className={`h-7 w-full rounded border border-[#ddd8c4]/60 bg-[#faf8f2] font-mono text-xs text-[#2a2418] outline-none focus:border-[#ddd8c4] ${prefix ? "pl-5 pr-2" : "px-2"}`}
          />
        </div>
        <span className="text-zinc-600">—</span>
        <div className="relative min-w-0 flex-1">
          {prefix ? (
            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 font-mono text-[10px] text-zinc-600">
              {prefix}
            </span>
          ) : null}
          <input
            type="number"
            step={step}
            value={max ?? ""}
            placeholder="MAX"
            onChange={(event) => onMaxChange(parseNum(event.target.value))}
            className={`h-7 w-full rounded border border-[#ddd8c4]/60 bg-[#faf8f2] font-mono text-xs text-[#2a2418] outline-none focus:border-[#ddd8c4] ${prefix ? "pl-5 pr-2" : "px-2"}`}
          />
        </div>
        {suffix ? <span className="font-mono text-[10px] text-zinc-600">{suffix}</span> : null}
      </div>
    </div>
  );
}
