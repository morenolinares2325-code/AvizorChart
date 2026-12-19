"use client";

import {
  indicatorNumFields,
  indicatorStrokes,
  indicatorStyle,
  type IndicatorSettingsMap,
  type IndicatorStyle,
  type StrokeStyle,
} from "@/components/chart/chartIndicatorSettings";
import type { IndicatorId } from "@/components/chart/chartTypes";

export function ChartIndicatorEditFields({
  id,
  settings,
  onPatch,
  maxStrokes = 3,
}: {
  id: IndicatorId;
  settings: IndicatorSettingsMap;
  onPatch: (id: IndicatorId, patch: Partial<IndicatorStyle>) => void;
  maxStrokes?: number;
}) {
  const style = indicatorStyle(id, settings);
  const strokes = indicatorStrokes(id, settings).slice(0, maxStrokes);
  const nums = indicatorNumFields(id);
  return (
    <div className="space-y-1.5" onPointerDown={(event) => event.stopPropagation()}>
      {strokes.map((stroke) => (
        <StrokeRow
          key={stroke.key}
          stroke={stroke}
          onChange={(patch) =>
            onPatch(id, {
              strokes: { [stroke.key]: { ...style.strokes[stroke.key], ...patch } },
            })
          }
        />
      ))}
      {nums.length > 0 ? (
        <div className="grid grid-cols-2 gap-1.5">
          {nums.map((field) => (
            <label key={field.key} className="block">
              <span className="mb-0.5 block font-mono text-[9px] uppercase tracking-wide text-zinc-200">
                {field.label}
              </span>
              <input
                type="number"
                min={field.min}
                max={field.max}
                step={field.step}
                value={style[field.key] ?? ""}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (!Number.isFinite(next)) {
                    return;
                  }
                  onPatch(id, { [field.key]: next });
                }}
                className="h-6 w-full rounded border border-[#38384a] bg-[#3a3a5c] px-1.5 font-mono text-[11px] text-white outline-none focus:border-[#C8CCF0]/40"
              />
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function StrokeRow({
  stroke,
  onChange,
}: {
  stroke: StrokeStyle & { key: string };
  onChange: (patch: Partial<StrokeStyle>) => void;
}) {
  const area = stroke.kind === "area";
  return (
    <div className="grid grid-cols-[4.6rem_1.5rem_2.6rem_1fr] items-center gap-1">
      <span className="truncate font-mono text-[9px] uppercase tracking-wide text-zinc-200" title={stroke.label}>
        {stroke.label}
      </span>
      <input
        type="color"
        aria-label={`Color ${stroke.label}`}
        value={hexColor(stroke.color)}
        onChange={(event) => onChange({ color: event.target.value })}
        className="h-5 w-6 cursor-pointer rounded border border-[#38384a] bg-transparent"
      />
      {area ? (
        <span className="font-mono text-[9px] text-zinc-200">área</span>
      ) : (
        <input
          type="number"
          min={0.4}
          max={4}
          step={0.1}
          aria-label={`Grosor ${stroke.label}`}
          value={stroke.width}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (Number.isFinite(next)) {
              onChange({ width: next });
            }
          }}
          className="h-6 w-full rounded border border-[#38384a] bg-[#3a3a5c] px-1 font-mono text-[11px] text-white outline-none"
        />
      )}
      {area || stroke.kind === "hist" ? (
        <span className="font-mono text-[9px] text-zinc-200">{stroke.kind === "hist" ? "hist" : ""}</span>
      ) : (
        <select
          aria-label={`Estilo ${stroke.label}`}
          value={stroke.line}
          onChange={(event) => onChange({ line: event.target.value as StrokeStyle["line"] })}
          className="h-6 rounded border border-[#38384a] bg-[#3a3a5c] px-0.5 font-mono text-[10px] text-white outline-none"
        >
          <option value="solid">Sólida</option>
          <option value="dashed">Disc.</option>
          <option value="dotted">Puntos</option>
        </select>
      )}
    </div>
  );
}

function hexColor(value: string): string {
  return value.startsWith("#") && value.length === 7 ? value : "#2962ff";
}
