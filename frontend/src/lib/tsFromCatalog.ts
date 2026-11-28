import { catalogItem, type IndicatorId } from "@/components/chart/indicatorCatalog";
import { indicatorStyle, type IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";
import { lciEntry } from "@/components/chart/lciMaster";
import { pineFromCatalog } from "@/lib/pineFromCatalog";

export const NEW_CUSTOM_INDICATOR_TS = `// AvizorChart — indicador personalizado
// Cambia periodo, color y título; pulsa Compilar.

overlay(ema(close, 21), { title: "Mi indicador", color: "#2962ff" });
`;

function formatSettingsComment(id: IndicatorId, settings?: IndicatorSettingsMap): string {
  const style = indicatorStyle(id, settings);
  const lines: string[] = [`// id: ${id}`];
  if (style.period != null) lines.push(`// period: ${style.period}`);
  if (style.period2 != null) lines.push(`// period2: ${style.period2}`);
  if (style.period3 != null) lines.push(`// period3: ${style.period3}`);
  if (style.mult != null) lines.push(`// mult: ${style.mult}`);
  for (const [key, stroke] of Object.entries(style.strokes)) {
    lines.push(`// stroke.${key}: ${stroke.color} w=${stroke.width}`);
  }
  return lines.join("\n");
}

/** Plantilla editable para el Builder: LCI, nativos Avizor o referencia Pine. */
export function tsFromCatalog(id: IndicatorId, settings?: IndicatorSettingsMap): string | null {
  const item = catalogItem(id);
  if (!item) {
    return null;
  }
  const style = indicatorStyle(id, settings);
  const header = `// ${item.label} — AvizorChart Builder\n${formatSettingsComment(id, settings)}\n`;
  const entry = lciEntry(id);
  const period = style.period ?? item.period ?? 21;
  const starter = `overlay(ema(close, ${period}), { title: "${item.label.replace(/"/g, "")}", color: "${style.color}" });`;
  if (entry) {
    return `${header}
// Motor LCI «${entry.id}». Solo colores/periodos: Catálogo → Aplicar al gráfico.
// Si compilas aquí, sustituye la línea overlay por tu lógica.

${starter}
`;
  }
  const pine = pineFromCatalog(id, settings);
  if (pine) {
    const pineLines = pine
      .split("\n")
      .map((line) => `// ${line}`)
      .join("\n");
    return `${header}
// --- Referencia Pine (solo comentarios; no afecta la compilación) ---
${pineLines}

${starter}
`;
  }
  return `${header}\n${NEW_CUSTOM_INDICATOR_TS}`;
}
