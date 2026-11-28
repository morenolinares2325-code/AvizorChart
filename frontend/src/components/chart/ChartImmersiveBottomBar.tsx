"use client";

import { ArrowRightFromLine, Camera, LocateFixed, Minimize2 } from "lucide-react";

interface ChartImmersiveBottomBarProps {
  onExit: () => void;
  onCenter: () => void;
  onRightPad: () => void;
  onCapture: () => void;
}

const ICON_GOLD =
  "h-[17px] w-[17px] transition-[color,filter] duration-200 group-hover:text-amber-100 group-hover:[filter:drop-shadow(0_0_7px_rgba(251,191,36,0.95))_drop-shadow(0_0_14px_rgba(245,158,11,0.55))]";

function btn(): string {
  return "group flex h-9 w-9 items-center justify-center rounded-md border border-[#38384a] bg-[#2e2e48]/95 text-zinc-200 transition hover:border-amber-400/35 hover:bg-white/[0.06]";
}

export function ChartImmersiveBottomBar({
  onExit,
  onCenter,
  onRightPad,
  onCapture,
}: ChartImmersiveBottomBarProps) {
  return (
    <div
      data-chrome="rail"
      className="flex items-center gap-1 rounded-lg border border-[#38384a]/90 bg-[#2e2e48]/96 px-2 py-1.5 shadow-[0_-8px_32px_rgba(0,0,0,0.35)] backdrop-blur-md"
    >
      <button type="button" title="Salir de pantalla completa" className={btn()} onClick={onExit}>
        <Minimize2 className={ICON_GOLD} strokeWidth={1.75} />
      </button>
      <button type="button" title="Centrar serie" className={btn()} onClick={onCenter}>
        <LocateFixed className={ICON_GOLD} strokeWidth={1.75} />
      </button>
      <button type="button" title="Espacio a la derecha" className={btn()} onClick={onRightPad}>
        <ArrowRightFromLine className={ICON_GOLD} strokeWidth={1.75} />
      </button>
      <button type="button" title="Capturar gráfico" className={btn()} onClick={onCapture}>
        <Camera className={ICON_GOLD} strokeWidth={1.75} />
      </button>
    </div>
  );
}
