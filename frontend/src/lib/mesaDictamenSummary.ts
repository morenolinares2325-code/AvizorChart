/** Resumen corto para la sala; el dictamen completo va en el despacho (tono humano, sin IA). */

const IA_PHRASES = [
  /\s*Abre el despacho para análisis IA completo\.?/gi,
  /\s*Análisis (fundamental|macro|de sentimiento) disponible en despacho IA\.?/gi,
  /\s*Gestión de riesgo disponible en despacho IA\.?/gi,
  /\s*Veredicto completo disponible en despacho IA\.?/gi,
  /\bdespacho IA\b/gi,
  /\bmotor IA\b/gi,
  /⚠️\s*Error IA:\s*/gi,
  /⚠️\s*Motor IA[^.!?]*[.!?]?/gi,
];

export function mesaSanitizeUserCopy(text: string): string {
  let out = text.replace(/\s+/g, " ").trim();
  for (const pattern of IA_PHRASES) {
    out = out.replace(pattern, " ").trim();
  }
  return out.replace(/\s{2,}/g, " ").trim();
}

export function mesaDictamenSummary(text: string, maxLen = 200): string {
  const cleaned = mesaSanitizeUserCopy(text);
  if (!cleaned) {
    return "Todavía no hay nota en la sala. Entra al despacho para leer el informe del analista.";
  }
  if (cleaned.length <= maxLen) {
    return cleaned;
  }
  const slice = cleaned.slice(0, maxLen);
  const lastStop = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
  if (lastStop > maxLen * 0.45) {
    return `${slice.slice(0, lastStop + 1)}…`;
  }
  return `${slice.trim()}…`;
}

export function mesaDictamenIsError(text: string): boolean {
  return /^⚠️/u.test(text.trim()) || /Error IA|Motor IA|stack_exhausted/i.test(text);
}

const CONSEJO_RE = /\n?\s*Consejo de deliberaci[oó]n\s*:\s*/i;

/** Separa el cuerpo del informe y la línea final de consejo (si la IA la emitió). */
export function splitMesaDeliberationConsejo(text: string): { cuerpo: string; consejo: string | null } {
  const match = text.match(CONSEJO_RE);
  if (!match || match.index == null) {
    return { cuerpo: text.trim(), consejo: null };
  }
  const cuerpo = text.slice(0, match.index).trim();
  const consejo = text.slice(match.index + match[0].length).trim();
  return { cuerpo, consejo: consejo || null };
}
