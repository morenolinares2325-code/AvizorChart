"use client";

import { CHART_EDGE_HIT_PX, type ChartChromeEdge } from "@/components/chart/chartImmersiveMode";

interface ChartImmersiveEdgeZonesProps {
  onShow: (edge: ChartChromeEdge) => void;
}

export function ChartImmersiveEdgeZones({ onShow }: ChartImmersiveEdgeZonesProps) {
  const hit = CHART_EDGE_HIT_PX;
  const common = "pointer-events-auto absolute z-[52]";
  return (
    <>
      <div
        aria-hidden
        className={`${common} left-0 right-0 top-0`}
        style={{ height: hit }}
        onMouseEnter={() => onShow("top")}
      />
      <div
        aria-hidden
        className={`${common} bottom-0 left-0 top-0`}
        style={{ width: hit }}
        onMouseEnter={() => onShow("left")}
      />
      <div
        aria-hidden
        className={`${common} bottom-0 right-0 top-0`}
        style={{ width: hit }}
        onMouseEnter={() => onShow("right")}
      />
      <div
        aria-hidden
        className={`${common} bottom-0 left-0 right-0`}
        style={{ height: hit }}
        onMouseEnter={() => onShow("bottom")}
      />
    </>
  );
}
