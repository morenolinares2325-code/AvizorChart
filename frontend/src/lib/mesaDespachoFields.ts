import { formatPrice } from "@/components/screener/screenerUi";

export interface MesaFieldContext {
  ticker: string;
  precio: number;
  accion: string;
  score: number;
  rsi: number;
  patron: string;
  tipo_setup?: string;
  fiabilidad?: string;
  cruce_ema: string;
  cruce_supertrend: string;
  cruce_macd: string;
  atr?: number;
  ejecucion: { entrada: number; sl: number; tp1: number; tp2: number; ratio_rb: number };
}

/** Datos del activo relevantes solo para el campo de cada trabajador. */
export function mesaFieldBrief(slot: string, ctx: MesaFieldContext | null): string[] {
  if (!ctx) {
    return [];
  }
  const head = [`${ctx.ticker} · $${formatPrice(ctx.precio)} · TF operativo`];
  switch (slot) {
    case "david":
      return [
        ...head,
        `Cribado ${ctx.score}/100 · setup ${ctx.tipo_setup ?? "—"}`,
        "Comparación con pares del sector y por qué priorizar o descartar este ticker.",
      ];
    case "marcus":
      return [
        ...head,
        `Patrón: ${ctx.patron} (${ctx.fiabilidad ?? "—"})`,
        `RSI ${ctx.rsi.toFixed(1)} · EMA ${ctx.cruce_ema} · ST ${ctx.cruce_supertrend} · MACD ${ctx.cruce_macd}`,
        "Gráfico: S/R, volumen y acción del precio (sin fundamentales).",
      ];
    case "elena":
      return [
        ...head,
        "Salud financiera, márgenes, deuda y valoración del emisor.",
        `Sesgo de mercado de referencia: ${ctx.accion} (no sustituye valoración).`,
      ];
    case "arthur":
      return [
        ...head,
        "Noticias y eventos: pasado reciente, hoy y calendario próximo (earnings, macro).",
        `Score técnico contextual: ${ctx.score}/100`,
      ];
    case "sarah":
      return [
        ...head,
        "Analistas, insiders, objetivos, shorts, institucionales y clima de riesgo/sectores.",
        `Lectura de flujo vs precio actual: ${ctx.accion}`,
      ];
    case "viktor":
      return [
        ...head,
        `Entry $${formatPrice(ctx.ejecucion.entrada)} · SL $${formatPrice(ctx.ejecucion.sl)}`,
        `TP1 $${formatPrice(ctx.ejecucion.tp1)} · R:B ${ctx.ejecucion.ratio_rb.toFixed(2)}`,
        "¿Merece el riesgo? Invalidación y tamaño.",
      ];
    case "adrian":
      return [
        ...head,
        "Seguimiento: interferencias, giro, ampliación o salida.",
        "Alertas presentes y condiciones para los próximos tramos.",
      ];
    case "diana":
      return [
        ...head,
        "Integración de todos los despachos.",
        "Visto bueno a entrada/salida: APROBADA, RECHAZADA o CONDICIONADA.",
      ];
    default:
      return head;
  }
}

export function mesaFieldTitle(slot: string): string {
  const titles: Record<string, string> = {
    david: "Scout sectorial",
    marcus: "Mesa técnica",
    elena: "Salud y valoración",
    arthur: "Noticias y eventos",
    sarah: "Sentimiento y flujos",
    viktor: "Riesgo operativo",
    adrian: "Seguimiento vivo",
    diana: "Visto bueno del director",
  };
  return titles[slot] ?? "Expediente";
}
