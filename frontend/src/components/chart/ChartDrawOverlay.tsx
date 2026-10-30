"use client";

import type { ChartEngine } from "@/components/chart/lw/engine";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChartDrawPropsMenu } from "@/components/chart/ChartDrawPropsMenu";
import {
  colorForTool,
  cursorForTool,
  findTool,
  inkForScheme,
  type DrawPoint,
  isTradeBox,
  type DrawToolId,
  type UserDrawing,
} from "@/components/chart/chartDrawTools";
import {
  applyTradeBoxHandle,
  completeTradeBox,
  hitTestDrawing,
  renderDrawing,
  tradeBoxHandles,
  tradeBoxReadyToCommit,
  translateTradeBox,
} from "@/components/chart/drawGeometry";
import { beginPlotPan } from "@/components/chart/chartScaleInteraction";
import { pointerOnChart, projectPoint } from "@/components/chart/drawProjection";
import type { OhlcBar } from "@/lib/chartMath";

interface ChartDrawOverlayProps {
  tool: DrawToolId;
  magnet: boolean;
  locked: boolean;
  drawings: UserDrawing[];
  onDrawings: (next: UserDrawing[]) => void;
  chart: ChartEngine | null;
  viewTick: number;
  values?: OhlcBar[];
  dates?: string[];
  scheme?: "dark" | "light";
}

interface PaintInputs {
  chart: ChartEngine | null;
  drawings: UserDrawing[];
  draft: UserDrawing | null;
  selectedId: string | null;
  size: { width: number; height: number };
  dates?: string[];
  scheme: "dark" | "light";
}

function newId(): string {
  return `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function defaultLabel(tool: DrawToolId): string | undefined {
  if (tool === "text_note") {
    return "Nota";
  }
  if (tool === "price_comment") {
    return "Nivel";
  }
  if (tool === "arrow_label") {
    return "Objetivo";
  }
  if (tool === "signal_icon") {
    return "▲ BUY";
  }
  return undefined;
}

function projectDrawing(
  chart: ChartEngine | null,
  drawing: UserDrawing,
  width: number,
  height: number,
  dates?: string[],
): UserDrawing {
  return {
    ...drawing,
    points: drawing.points.map((point) => projectPoint(chart, point, width, height, dates)),
  };
}

/** SVG de dibujos + handles, generado a partir de puntos ya proyectados al píxel actual. */
function layerHtml(
  live: UserDrawing[],
  selectedId: string | null,
  size: { width: number; height: number },
  scheme: "dark" | "light",
): string {
  const bg = scheme === "light" ? "#ffffff" : "#050508";
  let html = "";
  for (const item of live) {
    const opacity = selectedId && item.id !== selectedId ? 0.55 : 1;
    html += `<g style="pointer-events:auto" opacity="${opacity}">${renderDrawing(
      { ...item, color: inkForScheme(item.color, scheme) },
      size,
      bg,
    )}</g>`;
  }
  const selected = selectedId ? live.find((item) => item.id === selectedId) : undefined;
  if (selected) {
    const anchors = isTradeBox(selected.tool) ? tradeBoxHandles(selected) : selected.points;
    const light = scheme === "light";
    for (const anchor of anchors) {
      html += `<g style="pointer-events:auto"><circle cx="${anchor.x}" cy="${anchor.y}" r="14" fill="rgba(0,229,255,0.2)" /><circle cx="${anchor.x}" cy="${anchor.y}" r="6" fill="${light ? "#ffffff" : "#0A0A0F"}" stroke="${light ? "#18181b" : "#00E5FF"}" stroke-width="2" /></g>`;
    }
  }
  return html;
}

export function ChartDrawOverlay({
  tool,
  magnet,
  locked,
  drawings,
  onDrawings,
  chart,
  values,
  dates,
  scheme = "dark",
}: ChartDrawOverlayProps) {
  const [draft, setDraft] = useState<UserDrawing | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 1000, height: 600 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<SVGGElement>(null);
  const paintSigRef = useRef("");
  const paintInputsRef = useRef<PaintInputs>({
    chart,
    drawings,
    draft,
    selectedId,
    size,
    dates,
    scheme,
  });
  const draftRef = useRef<UserDrawing | null>(null);
  const drawingsRef = useRef(drawings);
  const dragRef = useRef(false);
  const handleDragRef = useRef<{ id: string; index: number } | null>(null);
  const boxMoveRef = useRef<{ id: string; anchor: DrawPoint; base: DrawPoint[] } | null>(null);
  const panRef = useRef<ReturnType<typeof beginPlotPan>>(null);
  const drawingsPushRaf = useRef(0);
  const pendingDrawingsPush = useRef<UserDrawing[] | null>(null);
  const def = findTool(tool);
  const drawingMode = tool !== "cursor" && !locked;
  drawingsRef.current = drawings;

  /**
   * Repinta la capa SVG directamente en el DOM. Solo usa refs para que pueda
   * llamarse desde eventos del gráfico y desde el bucle de frames sin esperar
   * a un render de React (que es lo que causaba el retraso al mover el gráfico).
   */
  function paint() {
    const layer = layerRef.current;
    const input = paintInputsRef.current;
    if (!layer) {
      return;
    }
    const source = input.draft ? [...input.drawings, input.draft] : input.drawings;
    const live = source.map((item) =>
      projectDrawing(input.chart, item, input.size.width, input.size.height, input.dates),
    );
    const sig = JSON.stringify([
      input.selectedId,
      input.scheme,
      input.size.width,
      input.size.height,
      live.map((item) => [item.id, item.tool, item.color, item.strokeWidth, item.label ?? "", item.complete, item.points.map((p) => [p.x, p.y])]),
    ]);
    if (sig === paintSigRef.current) {
      return;
    }
    paintSigRef.current = sig;
    layer.innerHTML = layerHtml(live, input.selectedId, input.size, input.scheme);
  }

  function putDraft(next: UserDrawing | null) {
    draftRef.current = next;
    setDraft(next);
  }

  useLayoutEffect(() => {
    paintInputsRef.current = { chart, drawings, draft, selectedId, size, dates, scheme };
    paint();
  });

  useEffect(() => {
    putDraft(null);
    dragRef.current = false;
  }, [tool]);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) {
      return;
    }
    const sync = () => {
      const rect = node.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Eventos del gráfico (zoom, scroll, pan nativo de LW): repintar en el mismo tick.
  useEffect(() => {
    if (!chart) {
      return;
    }
    const timeScale = chart.raw.timeScale();
    const onRange = () => paint();
    timeScale.subscribeVisibleLogicalRangeChange(onRange);
    return () => timeScale.unsubscribeVisibleLogicalRangeChange(onRange);
    // paint solo usa refs; se re-suscribe únicamente al cambiar de gráfico.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart]);

  // Cambios que no emiten evento (escala de precio, arrastre vertical): comprobar cada frame.
  useEffect(() => {
    let frame = 0;
    const loop = () => {
      paint();
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        putDraft(null);
        dragRef.current = false;
        handleDragRef.current = null;
        boxMoveRef.current = null;
        setSelectedId(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function capturePoint(event: React.PointerEvent<SVGSVGElement>): DrawPoint | null {
    return pointerOnChart(chart, event.clientX, event.clientY, magnet, values, dates);
  }

  function pushDrawings(next: UserDrawing[], immediate = false) {
    drawingsRef.current = next;
    pendingDrawingsPush.current = next;
    paintInputsRef.current = { ...paintInputsRef.current, drawings: next };
    paint();
    if (immediate) {
      if (drawingsPushRaf.current) {
        window.cancelAnimationFrame(drawingsPushRaf.current);
        drawingsPushRaf.current = 0;
      }
      pendingDrawingsPush.current = null;
      onDrawings(next);
      return;
    }
    if (drawingsPushRaf.current) {
      return;
    }
    drawingsPushRaf.current = window.requestAnimationFrame(() => {
      drawingsPushRaf.current = 0;
      const pending = pendingDrawingsPush.current;
      if (pending) {
        pendingDrawingsPush.current = null;
        onDrawings(pending);
      }
    });
  }

  function commit(next: UserDrawing) {
    if (!draftRef.current) {
      return;
    }
    const saved = { ...next, complete: true };
    putDraft(null);
    dragRef.current = false;
    pushDrawings([...drawingsRef.current, saved], true);
    setSelectedId(saved.id);
  }

  function tradeBoxEntryDraft(toolId: DrawToolId, point: DrawPoint): UserDrawing {
    return {
      id: newId(),
      tool: toolId,
      points: [point],
      color: colorForTool(toolId, scheme),
      strokeWidth: 2,
      complete: false,
    };
  }

  function patchSelected(partial: Partial<UserDrawing>) {
    if (!selectedId) {
      return;
    }
    onDrawings(drawingsRef.current.map((item) => (item.id === selectedId ? { ...item, ...partial } : item)));
  }

  function duplicateSelected() {
    const current = drawingsRef.current.find((item) => item.id === selectedId);
    if (!current) {
      return;
    }
    const copy: UserDrawing = {
      ...current,
      id: newId(),
      points: current.points.map((point) => ({
        ...point,
        cat: (point.cat ?? 0) + 4,
        price: point.price,
      })),
    };
    onDrawings([...drawingsRef.current, copy]);
    setSelectedId(copy.id);
  }

  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (event.button === 1 || event.button === 2 || event.altKey) {
      event.preventDefault();
      const session = beginPlotPan(chart, event.clientX, event.clientY, { onView: paint });
      if (!session) {
        return;
      }
      panRef.current = session;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
      return;
    }
    const point = capturePoint(event);
    if (!point) {
      return;
    }
    if (!draftRef.current && !locked) {
      for (const item of [...drawingsRef.current].reverse()) {
        if (!isTradeBox(item.tool)) {
          continue;
        }
        const projected = projectDrawing(chart, item, size.width, size.height, dates);
        const anchors = tradeBoxHandles(projected);
        const handleIndex = anchors.findIndex((anchor) => Math.hypot(anchor.x - point.x, anchor.y - point.y) <= 20);
        if (handleIndex >= 0) {
          setSelectedId(item.id);
          handleDragRef.current = { id: item.id, index: handleIndex };
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            /* ignore */
          }
          return;
        }
      }
    }

    if (!draftRef.current) {
      const hit = Array.from(drawingsRef.current)
        .reverse()
        .find((item) => hitTestDrawing(projectDrawing(chart, item, size.width, size.height, dates), point));
      if (hit) {
        setSelectedId(hit.id);
        if (isTradeBox(hit.tool) && !locked) {
          boxMoveRef.current = {
            id: hit.id,
            anchor: point,
            base: hit.points.map((anchor) => ({ ...anchor })),
          };
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            /* ignore */
          }
        }
        return;
      }
      setSelectedId(null);
    }

    if (tool === "cursor" || locked || !drawingMode || !def) {
      const session = beginPlotPan(chart, event.clientX, event.clientY, { onView: paint });
      if (session) {
        panRef.current = session;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* ignore */
        }
      }
      return;
    }
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic events may omit capture */
    }

    if (def.capture === "freehand" || def.capture === "drag") {
      setSelectedId(null);
      if (isTradeBox(tool)) {
        dragRef.current = true;
        putDraft(tradeBoxEntryDraft(tool, point));
        return;
      }
      dragRef.current = true;
      putDraft({
        id: newId(),
        tool,
        points: def.id === "horizontal" || def.id === "vertical" ? [point] : [point, point],
        color: colorForTool(tool, scheme),
        strokeWidth: 2,
        label: defaultLabel(tool),
        complete: false,
      });
      return;
    }

    if (def.capture === "clicks") {
      const needed = def.clicks ?? 2;
      const current = draftRef.current;
      if (!current || current.tool !== tool) {
        const first: UserDrawing = {
          id: newId(),
          tool,
          points: [point],
          color: colorForTool(tool, scheme),
          strokeWidth: 2,
          label: defaultLabel(tool),
          complete: false,
        };
        if (needed <= 1) {
          commit(first);
          return;
        }
        putDraft(first);
        return;
      }
      const points = [...current.points, point];
      const next = { ...current, points };
      if ((tool === "path" && event.detail >= 2) || points.length >= needed) {
        commit(next);
        return;
      }
      putDraft(next);
    }
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (panRef.current) {
      panRef.current.move(event.clientX, event.clientY, event.shiftKey);
      return;
    }
    const handle = handleDragRef.current;
    const point = capturePoint(event);
    if (!point) {
      return;
    }
    if (handle) {
      pushDrawings(
        drawingsRef.current.map((item) => {
          if (item.id !== handle.id) {
            return item;
          }
          if (isTradeBox(item.tool)) {
            return applyTradeBoxHandle(item, handle.index, point);
          }
          const points = item.points.map((anchor, index) => (index === handle.index ? point : anchor));
          return { ...item, points };
        }),
      );
      return;
    }
    const boxMove = boxMoveRef.current;
    if (boxMove) {
      const deltaCat = (point.cat ?? 0) - (boxMove.anchor.cat ?? 0);
      const deltaPrice =
        point.price != null && boxMove.anchor.price != null ? point.price - boxMove.anchor.price : 0;
      pushDrawings(
        drawingsRef.current.map((item) => {
          if (item.id !== boxMove.id) {
            return item;
          }
          return translateTradeBox(
            { ...item, points: boxMove.base.map((anchor) => ({ ...anchor })) },
            deltaCat,
            deltaPrice,
          );
        }),
      );
      return;
    }
    const current = draftRef.current;
    if (!drawingMode || !current) {
      return;
    }
    if (def?.capture === "freehand") {
      if (!dragRef.current) {
        return;
      }
      putDraft({ ...current, points: [...current.points, point] });
      return;
    }
    if (def?.capture === "drag") {
      if (isTradeBox(current.tool)) {
        if (current.points.length >= 1) {
          dragRef.current = true;
          putDraft({ ...current, points: completeTradeBox(current.points[0], point, current.tool) });
        }
        return;
      }
      if (!dragRef.current) {
        return;
      }
      if (current.tool === "horizontal" || current.tool === "vertical") {
        putDraft({ ...current, points: [point] });
        return;
      }
      putDraft({ ...current, points: [current.points[0], point] });
    }
  }

  function onPointerUp() {
    if (panRef.current) {
      panRef.current.end();
      panRef.current = null;
      return;
    }
    if (handleDragRef.current) {
      handleDragRef.current = null;
      if (pendingDrawingsPush.current) {
        pushDrawings(pendingDrawingsPush.current, true);
      }
      return;
    }
    if (boxMoveRef.current) {
      boxMoveRef.current = null;
      if (pendingDrawingsPush.current) {
        pushDrawings(pendingDrawingsPush.current, true);
      }
      return;
    }
    const current = draftRef.current;
    if (!drawingMode || !current || !def) {
      return;
    }
    if (def.capture === "drag" || def.capture === "freehand") {
      if (isTradeBox(current.tool)) {
        dragRef.current = false;
        if (tradeBoxReadyToCommit(current)) {
          commit(current);
        } else {
          putDraft(null);
        }
        return;
      }
      commit(current);
    }
  }

  const hint = drawingMode && def ? def.hint : null;
  const selectedDrawing = selectedId ? drawings.find((item) => item.id === selectedId) ?? null : null;

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none absolute inset-0 z-[4]"
      style={{ transform: "translateZ(0)", willChange: "transform" }}
    >
      {hint ? (
        <div
          className="pointer-events-none absolute left-3 top-2 rounded-md border px-2.5 py-1 font-mono text-[10px] tracking-wide"
          style={{
            borderColor: scheme === "light" ? "#d4d4d8" : "#3f3f46",
            background: scheme === "light" ? "rgba(255,255,255,0.92)" : "rgba(10,10,15,0.92)",
            color: scheme === "light" ? "#3f3f46" : "#d4d4d8",
            boxShadow:
              scheme === "light" ? "0 8px 24px rgba(24,24,27,0.12)" : "0 8px 24px rgba(0,0,0,0.35)",
          }}
        >
          <span className="font-semibold" style={{ color: scheme === "light" ? "#18181b" : "#f4f4f5" }}>
            {def?.label}
          </span>
          <span> · {hint}</span>
          {magnet ? <span style={{ color: scheme === "light" ? "#166534" : "#00FF66" }}> · Imán</span> : null}
        </div>
      ) : null}
      <svg
        className="absolute inset-0 h-full w-full"
        style={{
          pointerEvents: drawingMode || selectedId || drawings.some((item) => isTradeBox(item.tool)) ? "auto" : "none",
          cursor: cursorForTool(tool, locked),
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(event) => event.preventDefault()}
      >
        <defs>
          <marker
            id="avizor-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
            markerUnits="strokeWidth"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
          </marker>
        </defs>
        <g ref={layerRef} />
      </svg>
      {selectedDrawing && !locked && !draft ? (
        <ChartDrawPropsMenu
          color={selectedDrawing.color}
          strokeWidth={selectedDrawing.strokeWidth}
          scheme={scheme}
          onColor={(color) => patchSelected({ color })}
          onWidth={(strokeWidth) => patchSelected({ strokeWidth })}
          onDuplicate={duplicateSelected}
          onDelete={() => {
            onDrawings(drawingsRef.current.filter((item) => item.id !== selectedDrawing.id));
            setSelectedId(null);
          }}
        />
      ) : null}
    </div>
  );
}
