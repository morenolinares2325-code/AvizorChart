"use client";

import { Minus, Plus, Copy, Trash2 } from "lucide-react";
import {
  DRAW_PALETTE,
  STROKE_PRESETS,
  EMOJI_MIN_SIZE,
  EMOJI_MAX_SIZE,
} from "@/components/chart/chartDrawTools";

interface ChartDrawPropsMenuProps {
  color: string;
  strokeWidth: number;
  scheme?: "dark" | "light";
  /** Cuando el dibujo seleccionado es un emoticono, mostramos un control de tamaño en vez de color/grosor. */
  emoji?: boolean;
  onColor: (color: string) => void;
  onWidth: (width: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

function strokeActive(current: number, width: number): boolean {
  return Math.abs(current - width) < 0.4;
}

function normalizeHex(color: string): string {
  const raw = color.trim();
  return /^#[0-9a-f]{6}$/i.test(raw) ? raw.toUpperCase() : "#FFFFFF";
}

export function ChartDrawPropsMenu({
  color,
  strokeWidth,
  scheme = "dark",
  emoji = false,
  onColor,
  onWidth,
  onDuplicate,
  onDelete,
}: ChartDrawPropsMenuProps) {
  const light = scheme === "light";
  if (emoji) {
    const size = Math.round(strokeWidth || 26);
    const step = (delta: number) => onWidth(Math.max(EMOJI_MIN_SIZE, Math.min(EMOJI_MAX_SIZE, size + delta)));
    return (
      <div
        data-draw-props="menu"
        className="pointer-events-auto absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-md border px-3 py-2"
        style={{
          borderColor: light ? "#d4d4d8" : "#3f3f46",
          background: light ? "rgba(255,255,255,0.96)" : "rgba(10,10,15,0.96)",
          boxShadow: light
            ? "0 12px 32px rgba(24,24,27,0.16)"
            : "0 12px 32px rgba(0,0,0,0.55)",
          color: light ? "#3a3a5c" : "#e4e4e7",
        }}
      >
        <div className="flex items-center gap-1.5" role="group" aria-label="Tamaño del emoticono">
          <button
            type="button"
            title="Más pequeño"
            onClick={() => step(-6)}
            className="flex h-8 w-8 items-center justify-center rounded border"
            style={{ borderColor: light ? "#d4d4d8" : "#52525b" }}
          >
            <Minus className="h-3.5 w-3.5" color="currentColor" />
          </button>
          <span className="w-10 text-center font-mono text-[11px] tabular-nums">{size}px</span>
          <button
            type="button"
            title="Más grande"
            onClick={() => step(6)}
            className="flex h-8 w-8 items-center justify-center rounded border"
            style={{ borderColor: light ? "#d4d4d8" : "#52525b" }}
          >
            <Plus className="h-3.5 w-3.5" color="currentColor" />
          </button>
        </div>
        <input
          type="range"
          min={EMOJI_MIN_SIZE}
          max={EMOJI_MAX_SIZE}
          step={1}
          value={size}
          onChange={(event) => onWidth(Number(event.target.value))}
          className="w-24 cursor-pointer"
        />
        <span className="h-6 w-px" style={{ background: light ? "#d4d4d8" : "#3f3f46" }} />
        <button
          type="button"
          title="Duplicar"
          onClick={onDuplicate}
          className="flex h-8 w-8 items-center justify-center rounded border"
          style={{
            borderColor: light ? "#d4d4d8" : "#52525b",
            color: light ? "#3f3f46" : "#e4e4e7",
          }}
        >
          <Copy className="h-3.5 w-3.5" color="currentColor" />
        </button>
        <button
          type="button"
          title="Eliminar"
          onClick={onDelete}
          className="flex h-8 w-8 items-center justify-center rounded border"
          style={{
            borderColor: light ? "#fecdd3" : "#7f1d1d",
            color: light ? "#be123c" : "#fb7185",
            background: light ? "rgba(255,228,230,0.9)" : "rgba(127,29,29,0.35)",
          }}
        >
          <Trash2 className="h-3.5 w-3.5" color="currentColor" />
        </button>
      </div>
    );
  }
  return (
    <div
      data-draw-props="menu"
      className="pointer-events-auto absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-md border px-3 py-2"
      style={{
        borderColor: light ? "#d4d4d8" : "#3f3f46",
        background: light ? "rgba(255,255,255,0.96)" : "rgba(10,10,15,0.96)",
        boxShadow: light
          ? "0 12px 32px rgba(24,24,27,0.16)"
          : "0 12px 32px rgba(0,0,0,0.55)",
        color: light ? "#3a3a5c" : "#e4e4e7",
      }}
    >
      <div className="flex items-center gap-1" role="group" aria-label="Grosor">
        {STROKE_PRESETS.map((item) => {
          const on = strokeActive(strokeWidth, item.width);
          return (
            <button
              key={item.id}
              type="button"
              title={`${item.label} (${item.width}px)`}
              onClick={() => onWidth(item.width)}
              className="flex h-8 w-8 items-center justify-center rounded border"
              style={{
                borderColor: on ? (light ? "#3a3a5c" : "#f4f4f5") : light ? "#d4d4d8" : "#3f3f46",
                background: on ? (light ? "#f4f4f5" : "#27272a") : "transparent",
              }}
            >
              <span
                className="block w-4 rounded-full"
                style={{
                  height: `${item.width}px`,
                  background: light ? "#3a3a5c" : "#e4e4e7",
                }}
              />
            </button>
          );
        })}
      </div>

      <span className="h-6 w-px" style={{ background: light ? "#d4d4d8" : "#3f3f46" }} />

      <div className="flex flex-col gap-1.5" role="group" aria-label="Color">
        <div className="grid grid-cols-8 gap-1">
          {DRAW_PALETTE.map((item) => {
            const on = normalizeHex(color) === item.color.toUpperCase();
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={`Color ${item.label}`}
                onClick={() => onColor(item.color.toUpperCase())}
                className="h-4 w-4 rounded-full border"
                style={{
                  background: item.color,
                  borderColor: on ? (light ? "#3a3a5c" : "#ffffff") : light ? "#d4d4d8" : "#3f3f46",
                  boxShadow: on ? `0 0 0 2px ${light ? "#ffffff" : "#3a3a5c"}, 0 0 0 3px ${light ? "#3a3a5c" : "#ffffff"}` : undefined,
                }}
              />
            );
          })}
        </div>
        <label
          className="flex cursor-pointer items-center gap-1.5 font-mono text-[10px]"
          title="Elegir cualquier color"
        >
          <input
            type="color"
            value={normalizeHex(color).toLowerCase()}
            onChange={(event) => onColor(event.target.value.toUpperCase())}
            className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
          />
          <span>Personalizado · {normalizeHex(color)}</span>
        </label>
      </div>

      <span className="h-6 w-px" style={{ background: light ? "#d4d4d8" : "#3f3f46" }} />

      <button
        type="button"
        title="Duplicar"
        onClick={onDuplicate}
        className="flex h-8 w-8 items-center justify-center rounded border"
        style={{
          borderColor: light ? "#d4d4d8" : "#52525b",
          color: light ? "#3f3f46" : "#e4e4e7",
        }}
      >
        <Copy className="h-3.5 w-3.5" color="currentColor" />
      </button>
      <button
        type="button"
        title="Eliminar"
        onClick={onDelete}
        className="flex h-8 w-8 items-center justify-center rounded border"
        style={{
          borderColor: light ? "#fecdd3" : "#7f1d1d",
          color: light ? "#be123c" : "#fb7185",
          background: light ? "rgba(255,228,230,0.9)" : "rgba(127,29,29,0.35)",
        }}
      >
        <Trash2 className="h-3.5 w-3.5" color="currentColor" />
      </button>
    </div>
  );
}
