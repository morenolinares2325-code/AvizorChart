import type { AvizorChartGlobal } from "@/lib/avizorChartBridge";

declare global {
  interface Window {
    avizorChart?: AvizorChartGlobal;
  }
}

export {};
