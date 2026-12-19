import { adaptPineForOak } from "@/lib/oakAdapt";
import { BUILDER_SAMPLES } from "@/lib/builderLanguages";

export const DEV_TECH = {
  name: "Nico Dávila",
  role: "Técnico de Desarrollo",
  tagline: "Pine Script · oakscriptJS · Groq (IA AvizorChart)",
  avatar: "/builder/dev-tech-avatar.jpg?v=office",
} as const;

export const APPLY_LABEL = "Aplicar indicador corregido";

export interface DevTechAdvice {
  id: string;
  headline: string;
  body: string;
  patchedSource: string | null;
  applyLabel: string;
}

export const SUPERTREND_FIX = `//@version=6
indicator("Supertrend", overlay=true)
factor = input.float(3.0, "Factor")
atrPeriod = input.int(10, "ATR Length")
[st, direction] = ta.supertrend(factor, atrPeriod)
plot(direction < 0 ? st : na, "ST alcista", color=color.lime, style=plot.style_stepline)
plot(direction < 0 ? na : st, "ST bajista", color=color.red, style=plot.style_stepline)
`;

export function newAdviceId(): string {
  return `adv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function greetDevTech(): string {
  return `Nico. Pega el Pine o el error: te devuelvo un único script compilable.`;
}

export function adviceFromAi(headline: string, reply: string, patchedSource: string | null): DevTechAdvice {
  return {
    id: newAdviceId(),
    headline,
    body: reply,
    patchedSource: patchedSource?.trim() || null,
    applyLabel: APPLY_LABEL,
  };
}

export function coachCompileError(source: string, issues: string[]): DevTechAdvice {
  const blob = issues.join(" · ");
  const trimmed = source.trim();

  if (!trimmed) {
    return {
      id: newAdviceId(),
      headline: "El editor está vacío",
      body: "Sin Pine no hay nada que ejecutar. Te dejo un ribbon EMA + SMA mientras Groq piensa, o dime qué indicador quieres.",
      patchedSource: BUILDER_SAMPLES.pine,
      applyLabel: APPLY_LABEL,
    };
  }

  if (/supertrend/i.test(trimmed) && (/no produjo series|no hay plot|incompleta|syntax|no soporta|horizontal/i.test(blob) || !/\bplot\s*\(/i.test(trimmed))) {
    return {
      id: newAdviceId(),
      headline: "Supertrend: hay que cortar alcistas y bajistas",
      body: "El cálculo está bien, pero oakscript necesita dos plot() con na en los giros (style_stepline). Si mezclas todo en una serie, lightweight-charts te dibuja puentes horizontales. No pintes direction.",
      patchedSource: SUPERTREND_FIX,
      applyLabel: APPLY_LABEL,
    };
  }

  if (/no hay plot|no produjo series|plot\(\)|plotshape/i.test(blob) || !/\bplot(?:shape|char)?\s*\(/i.test(trimmed)) {
    const patched = ensurePlots(trimmed);
    return {
      id: newAdviceId(),
      headline: "Falta plot() para pintar la serie",
      body: "oakscript no saca series si no hay plot() / plotshape(). Yo te añado los plot() sobre las variables que ya calculas. Direction no se pinta nunca.",
      patchedSource: patched,
      applyLabel: APPLY_LABEL,
    };
  }

  if (/incompleta|esperaba|sintaxis|syntax|unexpected|token/i.test(blob)) {
    const patched = closeOpenCalls(trimmed);
    return {
      id: newAdviceId(),
      headline: "Sintaxis: hay una expresión a medias",
      body: `El parser se ha quedado a medias (${blob.slice(0, 160)}). Suelo ser un paréntesis o un plot() partido. Te dejo llamadas cerradas y un plot de seguridad.`,
      patchedSource: patched,
      applyLabel: APPLY_LABEL,
    };
  }

  if (/no soporta ta\.(\w+)/i.test(blob)) {
    const adapted = adaptPineForOak(trimmed);
    return {
      id: newAdviceId(),
      headline: "Pine adaptado",
      body: adapted.note || "Función reescrita para oakscript.",
      patchedSource: adapted.source,
      applyLabel: APPLY_LABEL,
    };
  }

  return {
    id: newAdviceId(),
    headline: "Pine listo",
    body: blob || "Recompila.",
    patchedSource: /supertrend/i.test(trimmed) ? SUPERTREND_FIX : trimmed,
    applyLabel: APPLY_LABEL,
  };
}

function ensurePlots(source: string): string {
  if (/\bplot(?:shape|char)?\s*\(/i.test(source)) {
    return source;
  }
  const names = Array.from(source.matchAll(/^([A-Za-z_]\w*)\s*:?=\s*ta\./gim)).map((hit) => hit[1]);
  const unique = Array.from(new Set(names)).filter(
    (name) => name && name !== "len" && name !== "length" && name !== "direction",
  );
  const plots =
    unique.length > 0
      ? unique.map((name, index) => `plot(${name}, title="${name}", color=color.${index === 0 ? "lime" : "aqua"})`).join("\n")
      : `plot(close, title="Serie", color=color.lime)`;
  const head = /indicator\s*\(/i.test(source) ? source.trim() : `//@version=6\nindicator("Indicador Pine", overlay=true)\n${source.trim()}`;
  return `${head}\n${plots}\n`;
}

function closeOpenCalls(source: string): string {
  let open = 0;
  for (const ch of source) {
    if (ch === "(") open += 1;
    if (ch === ")") open = Math.max(0, open - 1);
  }
  let next = source.trim();
  if (open > 0) {
    next += ")".repeat(open);
  }
  return ensurePlots(next);
}
