"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { ChartEngine } from "@/components/chart/lw/engine";
import type { TradeGuideLevels } from "@/components/chart/lw/trade";
import { defaultArenaSlTp, fmtArenaPrice } from "@/lib/arenaTradeLevels";

interface TradeGuideDragOverlayProps {
  chart: ChartEngine | null;
  viewTick: number;
  guide: TradeGuideLevels;
  slEnabled: boolean;
  tpEnabled: boolean;
  onChange: (next: { sl: number | null; tp: number | null }) => void;
}

const TRACK_H = 28;

function DraggableLevel({
  y,
  price,
  color,
  glow,
  label,
  ghost,
  onDrag,
  onCommitGhost,
  onDragEnd,
}: {
  y: number;
  price: number;
  color: string;
  glow: string;
  label: string;
  ghost?: boolean;
  onDrag: (clientY: number) => void;
  onCommitGhost: () => void;
  onDragEnd: () => void;
}) {
  return (
    <div
      role="slider"
      aria-label={label}
      aria-valuenow={price}
      className={[
        "pointer-events-auto absolute inset-x-0 z-[20] cursor-ns-resize touch-none select-none",
        ghost ? "opacity-90" : "opacity-100",
      ].join(" ")}
      style={{ top: y - TRACK_H / 2, height: TRACK_H }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onCommitGhost();
        const target = e.currentTarget;
        target.setPointerCapture(e.pointerId);

        const move = (ev: PointerEvent) => {
          ev.preventDefault();
          onDrag(ev.clientY);
        };
        const up = (ev: PointerEvent) => {
          target.releasePointerCapture(ev.pointerId);
          target.removeEventListener("pointermove", move);
          target.removeEventListener("pointerup", up);
          target.removeEventListener("pointercancel", up);
          onDragEnd();
        };
        target.addEventListener("pointermove", move);
        target.addEventListener("pointerup", up);
        target.addEventListener("pointercancel", up);
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2"
        style={{
          height: ghost ? 1 : 2,
          background: ghost
            ? `repeating-linear-gradient(90deg, ${color} 0 12px, transparent 12px 20px)`
            : color,
          boxShadow: `0 0 16px ${glow}`,
        }}
      />
      <div
        className={[
          "pointer-events-none absolute left-2 top-1/2 flex -translate-y-1/2 items-center gap-2 rounded-md px-2 py-0.5",
          ghost ? "border border-dashed" : "border border-solid",
        ].join(" ")}
        style={{
          borderColor: `${color}aa`,
          background: "rgba(0,0,0,0.55)",
        }}
      >
        <span
          className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white"
          style={{ background: color }}
        >
          {label}
        </span>
        <span className="font-mono text-[11px] font-semibold tabular-nums text-white">
          {fmtArenaPrice(price)}
        </span>
        {ghost ? (
          <span className="font-mono text-[9px] text-zinc-300">suelta</span>
        ) : null}
      </div>
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[9px] text-zinc-300/90">
        ↕
      </span>
    </div>
  );
}

export function TradeGuideDragOverlay({
  chart,
  viewTick,
  guide,
  slEnabled,
  tpEnabled,
  onChange,
}: TradeGuideDragOverlayProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [liveSl, setLiveSl] = useState<number | null>(null);
  const [liveTp, setLiveTp] = useState<number | null>(null);

  const defaults = useMemo(
    () => defaultArenaSlTp(guide.side, guide.entry),
    [guide.side, guide.entry],
  );

  const slGhost = slEnabled && guide.sl == null;
  const tpGhost = tpEnabled && guide.tp == null;
  const slPrice = liveSl ?? guide.sl ?? defaults.sl;
  const tpPrice = liveTp ?? guide.tp ?? defaults.tp;

  const pickPrice = useCallback(
    (clientY: number) => {
      if (!chart) return null;
      const host = chart.getDom();
      const rect = host.getBoundingClientRect();
      const y = clientY - rect.top;
      const x = Math.max(40, rect.width * 0.55);
      const pt = chart.convertFromPixel(x, y);
      if (!pt || !Number.isFinite(pt.price) || pt.price <= 0) return null;
      return pt.price;
    },
    [chart],
  );

  const layout = useMemo(() => {
    if (!chart) return null;
    const logical = Math.max(0, chart.seriesBarCount() - 1);
    const entryPx = chart.convertLogicalToPixel(logical, guide.entry);
    const slPx = slEnabled ? chart.convertLogicalToPixel(logical, slPrice) : null;
    const tpPx = tpEnabled ? chart.convertLogicalToPixel(logical, tpPrice) : null;
    if (!entryPx) return null;
    return { entryPx, slPx, tpPx };
  }, [chart, viewTick, guide.entry, slPrice, tpPrice, slEnabled, tpEnabled]);

  const pushSl = useCallback(
    (clientY: number) => {
      const price = pickPrice(clientY);
      if (price == null) return;
      setLiveSl(price);
      onChange({
        sl: price,
        tp: tpEnabled ? (guide.tp ?? tpPrice) : null,
      });
    },
    [guide.tp, onChange, pickPrice, tpEnabled, tpPrice],
  );

  const pushTp = useCallback(
    (clientY: number) => {
      const price = pickPrice(clientY);
      if (price == null) return;
      setLiveTp(price);
      onChange({
        sl: slEnabled ? (guide.sl ?? slPrice) : null,
        tp: price,
      });
    },
    [guide.sl, onChange, pickPrice, slEnabled, slPrice],
  );

  if (!layout) return null;

  const entryY = layout.entryPx.y;

  return (
    <div ref={wrapRef} className="absolute inset-0 z-[20] pointer-events-none">
      <div
        className="pointer-events-none absolute inset-x-0"
        style={{
          top: entryY,
          height: 1,
          background: "rgba(208,212,248,0.9)",
          boxShadow: "0 0 12px rgba(208,212,248,0.45)",
        }}
      />
      <div
        className="pointer-events-none absolute left-2 rounded bg-[#d0d4f8] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#1a1a2e]"
        style={{ top: entryY - 20 }}
      >
        Entrada · {fmtArenaPrice(guide.entry)}
      </div>

      {slEnabled && layout.slPx ? (
        <DraggableLevel
          y={layout.slPx.y}
          price={slPrice}
          color="#EF5350"
          glow="rgba(239,83,80,0.75)"
          label="SL"
          ghost={slGhost}
          onCommitGhost={() => {
            if (slGhost) {
              onChange({ sl: slPrice, tp: tpEnabled ? (guide.tp ?? null) : null });
            }
          }}
          onDrag={pushSl}
          onDragEnd={() => setLiveSl(null)}
        />
      ) : null}

      {tpEnabled && layout.tpPx ? (
        <DraggableLevel
          y={layout.tpPx.y}
          price={tpPrice}
          color="#26A69A"
          glow="rgba(38,166,154,0.65)"
          label="TP"
          ghost={tpGhost}
          onCommitGhost={() => {
            if (tpGhost) {
              onChange({ sl: slEnabled ? (guide.sl ?? null) : null, tp: tpPrice });
            }
          }}
          onDrag={pushTp}
          onDragEnd={() => setLiveTp(null)}
        />
      ) : null}
    </div>
  );
}
