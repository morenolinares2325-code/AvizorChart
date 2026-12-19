"use client";

import {
  Bell,
  Briefcase,
  Camera,
  FileDown,
  Landmark,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  Palette,
  Settings,
  ScrollText,
  Sun,
  Tv,
  Bot,
} from "lucide-react";
import type { RightUtilId } from "@/components/chart/chartTypes";
import { RIGHT_UTIL_TOOLS } from "@/components/chart/chartTypes";
import type { ChartScheme } from "@/components/chart/chartVisualTheme";

const ICONS: Record<RightUtilId, typeof Briefcase> = {
  carteras: Briefcase,
  news: Tv,
  editor: Palette,
  profiles: Layers,
  alerts: Bell,
  fundamentals: Landmark,
  orders: ScrollText,
  settings: Settings,
  mt5: Bot,
  export: FileDown,
};

interface ChartRightRailProps {
  active: RightUtilId | null;
  onActive: (id: RightUtilId) => void;
  scheme: ChartScheme;
  onScheme: (scheme: ChartScheme) => void;
  onCapture: () => void;
  chartImmersive?: boolean;
  onToggleImmersive?: () => void;
}

function railBtn(on: boolean): string {
  return `flex h-8 w-8 items-center justify-center rounded-md transition ${
    on
      ? "bg-[#C8CCF0]/10 text-[#C8CCF0] shadow-[inset_0_0_0_1px_rgba(0,255,102,0.32)]"
      : "text-zinc-200 hover:bg-white/[0.06] hover:text-white"
  }`;
}

export function ChartRightRail({
  active,
  onActive,
  scheme,
  onScheme,
  onCapture,
  chartImmersive = false,
  onToggleImmersive,
}: ChartRightRailProps) {
  return (
    <aside data-chrome="rail" className="flex w-11 shrink-0 flex-col items-center gap-0.5 border-l border-[#38384a] bg-[#2e2e48] py-2">
      {onToggleImmersive ? (
        <button
          type="button"
          title={
            chartImmersive
              ? "Salir de pantalla completa (Esc)"
              : "Pantalla completa del monitor (solo gráfico)"
          }
          aria-label={chartImmersive ? "Salir de pantalla completa" : "Pantalla completa del monitor"}
          onClick={onToggleImmersive}
          className={railBtn(chartImmersive)}
        >
          {chartImmersive ? (
            <Minimize2 className="h-[17px] w-[17px]" strokeWidth={1.75} />
          ) : (
            <Maximize2 className="h-[17px] w-[17px]" strokeWidth={1.75} />
          )}
        </button>
      ) : null}
      <button
        type="button"
        title="Carteras"
        onClick={() => onActive("carteras")}
        className={railBtn(active === "carteras")}
      >
        <Briefcase className="h-[17px] w-[17px]" strokeWidth={1.75} />
      </button>
      {RIGHT_UTIL_TOOLS.filter((tool) => tool.id !== "carteras").map((tool) => {
        const Icon = ICONS[tool.id];
        const on = active === tool.id;
        return (
          <div key={tool.id} className="flex flex-col items-center gap-0.5">
            {tool.id === "settings" ? (
              <button
                type="button"
                title="Capturar gráfico"
                aria-label="Capturar gráfico"
                onClick={onCapture}
                className={railBtn(false)}
              >
                <Camera className="h-[17px] w-[17px]" strokeWidth={1.75} />
              </button>
            ) : null}
            <button
              type="button"
              title={tool.label}
              onClick={() => onActive(tool.id)}
              className={railBtn(on)}
            >
              <Icon className="h-[17px] w-[17px]" strokeWidth={1.75} />
            </button>
            {tool.id === "editor" ? (
              <>
                <button
                  type="button"
                  title="Panel oscuro"
                  onClick={() => onScheme("dark")}
                  className={railBtn(scheme === "dark")}
                >
                  <Moon className="h-[17px] w-[17px]" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  title="Panel claro"
                  onClick={() => onScheme("light")}
                  className={railBtn(scheme === "light")}
                >
                  <Sun className="h-[17px] w-[17px]" strokeWidth={1.75} />
                </button>
              </>
            ) : null}
          </div>
        );
      })}
    </aside>
  );
}
