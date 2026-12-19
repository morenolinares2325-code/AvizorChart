"use client";

import type { ChartEngine } from "@/components/chart/lw/engine";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  applyVectorLayerToggles,
  buildVectorScene,
  cullVectors,
  visibleLogicalWindow,
} from "@/components/chart/vector/chartVectorBridge";
import { renderVectorLayer } from "@/components/chart/vector/chartVectorProject";
import type { ChartVectorLayerToggles, ChartVectorPrimitive } from "@/components/chart/vector/chartVectorTypes";
import type { AutoSRDiagonal } from "@/lib/chartMath";
import type { PatternOverlay } from "@/components/chart/chartAutoPatterns";

interface ChartVectorOverlayProps {
  chart: ChartEngine | null;
  /** Row count in `CandlePayload.values` (OHLC source indexes). */
  sourceBarCount: number;
  scheme?: "dark" | "light";
  layerToggles: ChartVectorLayerToggles;
  diagonals?: AutoSRDiagonal[];
  patterns?: PatternOverlay[];
  vectors?: ChartVectorPrimitive[];
  viewTick?: number;
  /** 0 = sin límite (comportamiento previo), o un tope real de refrescos/seg para esta capa. */
  fpsLimit?: 0 | 60 | 120;
  /** Nitidez de los trazos (soportes/resistencias, patrones): "crispEdges" rinde más barato. */
  shapeRendering?: "crispEdges" | "geometricPrecision";
}

interface PaintState {
  chart: ChartEngine | null;
  sourceBarCount: number;
  scheme: "dark" | "light";
  scene: ChartVectorPrimitive[];
  layerToggles: ChartVectorLayerToggles;
}

function paintSignature(
  toggles: ChartVectorLayerToggles,
  sceneCount: number,
  culledCount: number,
  htmlLength: number,
): string {
  return `${toggles.diagonalSr}|${toggles.patterns}|${toggles.indicators}|${sceneCount}|${culledCount}|${htmlLength}`;
}

function clearVectorLayer(layer: SVGGElement): void {
  layer.replaceChildren();
}

export function ChartVectorOverlay({
  chart,
  sourceBarCount,
  scheme = "dark",
  layerToggles,
  diagonals = [],
  patterns = [],
  vectors,
  viewTick = 0,
  fpsLimit = 0,
  shapeRendering = "geometricPrecision",
}: ChartVectorOverlayProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<SVGGElement>(null);
  const paintSigRef = useRef("");
  const paintRef = useRef<PaintState>({
    chart,
    sourceBarCount,
    scheme,
    scene: [],
    layerToggles,
  });

  const scene = useMemo(() => {
    const raw =
      vectors ??
      buildVectorScene(layerToggles, diagonals ?? [], patterns ?? [], Math.max(0, sourceBarCount));
    return applyVectorLayerToggles(raw ?? [], layerToggles);
  }, [vectors, layerToggles, diagonals, patterns, sourceBarCount]);

  function paint() {
    void viewTick;
    const layer = layerRef.current;
    const state = paintRef.current;
    if (!layer) {
      return;
    }

    const toggles = state.layerToggles;
    const activeScene = applyVectorLayerToggles(state.scene ?? [], toggles);

    if (!state.chart || activeScene.length === 0) {
      const sig = paintSignature(toggles, 0, 0, 0);
      if (paintSigRef.current !== sig) {
        paintSigRef.current = sig;
        clearVectorLayer(layer);
      }
      return;
    }

    let culled: ChartVectorPrimitive[] = [];
    let html = "";
    try {
      const view = visibleLogicalWindow(state.chart);
      culled = cullVectors(activeScene, view, state.chart);
      if (culled.length === 0) {
        const sig = paintSignature(toggles, activeScene.length, 0, 0);
        if (paintSigRef.current !== sig) {
          paintSigRef.current = sig;
          clearVectorLayer(layer);
        }
        return;
      }
      html = renderVectorLayer(state.chart, culled, view, state.scheme) ?? "";
    } catch (error) {
      if (typeof console !== "undefined") {
        console.warn("[vector] paint abortado", error);
      }
      paintSigRef.current = paintSignature(toggles, activeScene.length, 0, 0);
      clearVectorLayer(layer);
      return;
    }

    const sig = paintSignature(toggles, activeScene.length, culled.length, html.length);
    if (sig === paintSigRef.current) {
      return;
    }
    paintSigRef.current = sig;
    if (!html) {
      clearVectorLayer(layer);
      return;
    }
    layer.innerHTML = html;
  }

  useLayoutEffect(() => {
    paintRef.current = { chart, sourceBarCount, scheme, scene, layerToggles };
    paintSigRef.current = "";
    paint();
  }, [chart, scene, scheme, sourceBarCount, viewTick, layerToggles]);

  useEffect(() => {
    if (!chart) {
      const layer = layerRef.current;
      if (layer) {
        clearVectorLayer(layer);
        paintSigRef.current = paintSignature(layerToggles, 0, 0, 0);
      }
      return;
    }
    const timeScale = chart.raw.timeScale();
    const onRange = () => {
      paintSigRef.current = "";
      paint();
    };
    timeScale.subscribeVisibleLogicalRangeChange(onRange);
    return () => timeScale.unsubscribeVisibleLogicalRangeChange(onRange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart, layerToggles]);

  useEffect(() => {
    const node = wrapRef.current;
    if (!chart || !node) {
      return;
    }
    const host = node.parentElement;
    const dom = chart.getDom();
    const syncFrame = () => {
      if (!host) {
        return;
      }
      const a = dom.getBoundingClientRect();
      const b = host.getBoundingClientRect();
      node.style.left = `${a.left - b.left}px`;
      node.style.top = `${a.top - b.top}px`;
      node.style.width = `${a.width}px`;
      node.style.height = `${a.height}px`;
      paintSigRef.current = "";
      paint();
    };
    syncFrame();
    const ro = new ResizeObserver(syncFrame);
    ro.observe(dom);
    if (host) {
      ro.observe(host);
    }
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart]);

  useEffect(() => {
    let frame = 0;
    const minInterval = fpsLimit ? 1000 / fpsLimit : 0;
    let last = 0;
    const loop = (now: number) => {
      if (!minInterval || now - last >= minInterval) {
        last = now;
        paint();
      }
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fpsLimit]);

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none absolute left-0 top-0 z-[3] overflow-hidden"
      data-engine="vector-overlay"
      aria-hidden
    >
      <svg className="absolute inset-0 h-full w-full" style={{ shapeRendering }}>
        <g ref={layerRef} />
      </svg>
    </div>
  );
}
