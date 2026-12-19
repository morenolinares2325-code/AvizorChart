import type { ScreenerScanSummary } from "@/hooks/useScreenerScan";

const EMPTY_VARIANTS = [
  "He pasado el mercado por tu plantilla de filtros y, esta vez, el laboratorio queda vacío. Afloja volumen, amplitud de precio o momentum y vuelve a lanzar el escaneo.",
  "Cribado listo: nada encajó con la combinación actual. No es fallo del mercado; suele ser filtro demasiado estricto. Ajusta un criterio y prueba otra pasada.",
  "Barrido cerrado sin supervivientes. Te sugiero relajar RSI, tendencia o cap para ver si aparece liquidez con score.",
  "Terminé la ronda cuantitativa: cero sobrevivientes en esta tanda. Revisa el perfil de mercado o el timeframe antes del siguiente intento.",
  "El universo no ofrece candidatos con estos parámetros. Experimenta con sesgo o volatilidad y relanza cuando quieras.",
  "He cruzado señal, volumen y precio: ningún nombre merece la short list ahora. Afinamos filtros y repetimos.",
] as const;

const HIT_VARIANTS = [
  (passed: string, delivered: number) =>
    `Cribado cerrado: ${passed} nombres resistieron tus filtros. Te dejé el top ${delivered} por score en la tabla, listos para decidir fila a fila.`,
  (passed: string, delivered: number) =>
    `Listo el escaneo. Sobrevivieron ${passed} activos; el ranking muestra los ${delivered} mejores en este corte.`,
  (_passed: string, delivered: number) =>
    `Pasé la mesa por el tamiz cuantitativo y quedó una short list de ${delivered}. Ordenada por score — tú eliges Mesa, seguimiento o gráfico en cada fila.`,
  (passed: string, delivered: number) =>
    `Hay trabajo en la tabla: ${passed} pasaron el filtro y prioricé ${delivered} por confluencia técnica y score.`,
  (_passed: string, delivered: number) =>
    `Terminé la ronda. Encuentras ${delivered} oportunidades en la parte inferior, sin ruido: solo las que encajan con tu plantilla.`,
  (passed: string, delivered: number) =>
    `El cribado devolvió ${passed} coincidentes; recorté a ${delivered} para que no pierdas tiempo en el resto.`,
  (_passed: string, delivered: number) =>
    `Short list servida: los ${delivered} primeros del ranking en esta pasada. Cada activo lleva su acceso directo a Mesa y seguimiento.`,
  (passed: string, delivered: number) =>
    `${passed} superaron la barrera; presenté ${delivered} en orden de prioridad. Revisa timing y R:B antes de ejecutar.`,
  (_passed: string, delivered: number) =>
    `He filtrado el ruido del mercado y dejé ${delivered} candidatos con pinta operable según tus reglas.`,
  (passed: string, delivered: number) =>
    `Ronda completa — ${passed} en zona verde, ${delivered} en tu bandeja de revisión.`,
] as const;

const HINT_VARIANTS = [
  "Cada fila tiene Mesa, seguimiento y gráfico; nada se envía solo al equipo.",
  "Abre la Mesa solo en el ticker que te interese; el resto puede ir a seguimiento.",
  "El ranking es orientativo: los botones por activo mandan, no un envío masivo.",
  "Si un nombre te convence, gráfico primero; si necesitas dictamen, Mesa en esa fila.",
] as const;

function pickIndex(seed: number, length: number): number {
  if (length <= 0) return 0;
  const mix = Math.abs(seed ^ (seed >>> 16)) % length;
  return mix;
}

export function pickOjeadorScoutLine(summary: ScreenerScanSummary): string {
  const seed = summary.narrativeSeed ?? summary.reviewedCount + summary.elegidasCount * 17;
  const delivered = summary.elegidasCount;

  if (delivered === 0) {
    return EMPTY_VARIANTS[pickIndex(seed, EMPTY_VARIANTS.length)];
  }

  const passed = summary.reviewedCount.toLocaleString("es-ES");
  const variant = HIT_VARIANTS[pickIndex(seed, HIT_VARIANTS.length)];
  return variant(passed, delivered);
}

export function pickOjeadorScoutHint(summary: ScreenerScanSummary): string | null {
  if (summary.elegidasCount === 0) {
    return null;
  }
  const seed = (summary.narrativeSeed ?? 0) + 7919;
  return HINT_VARIANTS[pickIndex(seed, HINT_VARIANTS.length)];
}
