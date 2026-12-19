import { isTradeBox, type UserDrawing } from "@/components/chart/chartDrawTools";

/** Una sola caja operativa (BUY/SELL) visible; evita acumular dibujos al reintentar. */
export function collapseTradeBoxDrawings(drawings: UserDrawing[]): UserDrawing[] {
  let lastIndex = -1;
  for (let i = drawings.length - 1; i >= 0; i -= 1) {
    if (isTradeBox(drawings[i].tool)) {
      lastIndex = i;
      break;
    }
  }
  if (lastIndex < 0) {
    return drawings;
  }
  return drawings.filter((item, index) => !isTradeBox(item.tool) || index === lastIndex);
}
import { tradeBoxLayout } from "@/components/chart/drawGeometry";
import type { OrderSide } from "@/lib/replayEngine";

export interface TradeBoxPlan {
  drawingId: string;
  side: OrderSide;
  entry: number;
  sl: number;
  tp: number;
}

export function latestTradeBoxPlan(drawings: UserDrawing[]): TradeBoxPlan | null {
  for (let i = drawings.length - 1; i >= 0; i--) {
    const drawing = drawings[i];
    if (!isTradeBox(drawing.tool) || drawing.points.length < 2) {
      continue;
    }
    const box = tradeBoxLayout(drawing);
    const entry = box.entry.price;
    const sl = box.sl.price;
    const tp = box.tp.price;
    if (entry == null || !Number.isFinite(entry) || sl == null || !Number.isFinite(sl) || tp == null || !Number.isFinite(tp)) {
      continue;
    }
    return {
      drawingId: drawing.id,
      side: drawing.tool === "long_position" ? "buy" : "sell",
      entry,
      sl,
      tp,
    };
  }
  return null;
}
