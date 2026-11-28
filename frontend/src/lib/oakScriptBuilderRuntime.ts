import { buildBuilderBars, createBuilderChartContext } from "@/lib/builderChartContext";
import { getAvizorChart } from "@/lib/avizorChartBridge";
import { createSeriesMarkers } from "lightweight-charts";
import { compileBuilderTypeScript, type CompileIssue } from "@/lib/builderCompile";
import {
  appendCustomIndicator,
  patchCustomIndicatorScriptId,
  setCustomIndicatorActive,
  type CustomIndicatorRecord,
} from "@/lib/customIndicatorsLibrary";
import { queueOakScriptRun } from "@/lib/oakScriptReplay";
import { syncCustomIndicatorsToScriptLibrary } from "@/lib/syncBuilderScriptsToChart";
import { markPendingScript, newScriptId, upsertSavedScript } from "@/lib/scriptLibrary";

export function formatCompileIssue(issue: CompileIssue): string {
  if (issue.line != null) {
    return `Error en línea ${issue.line}: ${issue.message}`;
  }
  return issue.message;
}

function splitTopLevelCommas(text: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  let quote = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (ch === quote && text[i - 1] !== "\\") {
        quote = "";
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if ("<{([".includes(ch)) {
      depth += 1;
      continue;
    }
    if (">})]".includes(ch)) {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (ch === "," && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/** Quita `: Type` de un parámetro (`x: number[]`, `y = 1`). */
function stripParamTypes(param: string): string {
  let depth = 0;
  let quote = "";
  for (let i = 0; i < param.length; i += 1) {
    const ch = param[i];
    if (quote) {
      if (ch === quote && param[i - 1] !== "\\") {
        quote = "";
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if ("<{([".includes(ch)) {
      depth += 1;
      continue;
    }
    if (">})]".includes(ch)) {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (ch === ":" && depth === 0) {
      const name = param.slice(0, i).trim();
      const eq = param.indexOf("=", i);
      if (eq >= 0) {
        return `${name}${param.slice(eq)}`.trim();
      }
      return name;
    }
  }
  return param.trim();
}

/** Solo listas de parámetros `(a: T, b: U)` — no toca `overlay(ema(close, 21), { … })`. */
function stripInlineParamTypes(line: string): string {
  return line.replace(/\(([^()]*)\)/g, (full, inner: string) => {
    const body = inner.trim();
    if (!body || body.startsWith("{") || /,\s*\{/.test(inner)) {
      return full;
    }
    if (!/^\.\.\.?\s*[$A-Z_][\w$]*\s*:/i.test(body) && !/,\s*[$A-Z_][\w$]*\s*:/i.test(body)) {
      return full;
    }
    const stripped = splitTopLevelCommas(inner)
      .map((part) => stripParamTypes(part))
      .join(", ");
    return `(${stripped})`;
  });
}

/** Evita confundir ternarios (`a ? b : c`) o `case 1:` con anotaciones de tipo. */
function isTypeAnnotationColon(line: string, colonIndex: number): boolean {
  let k = colonIndex - 1;
  while (k >= 0 && /\s/.test(line[k])) {
    k -= 1;
  }
  let depth = 0;
  let quote = "";
  let word = "";
  const words: string[] = [];
  while (k >= 0) {
    const c = line[k];
    if (quote) {
      if (c === quote && line[k + 1] !== "\\") {
        quote = "";
      }
      k -= 1;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      quote = c;
      k -= 1;
      continue;
    }
    if (">})]".includes(c)) {
      depth += 1;
      k -= 1;
      continue;
    }
    if ("<{([".includes(c)) {
      depth = Math.max(0, depth - 1);
      k -= 1;
      continue;
    }
    if (depth > 0) {
      k -= 1;
      continue;
    }
    if (/[A-Za-z0-9_$]/.test(c)) {
      word = c + word;
      k -= 1;
      continue;
    }
    if (word) {
      words.unshift(word.toLowerCase());
      word = "";
    }
    if (c === "?") {
      return false;
    }
    if (/[=;,(\[]/.test(c)) {
      break;
    }
    k -= 1;
  }
  if (word) {
    words.unshift(word.toLowerCase());
  }
  if (words[0] === "case" || words[0] === "default") {
    return false;
  }
  return true;
}

/** Anotaciones TS a nivel de línea (`const x: number[] = …`) respetando strings y `{ key: val }`. */
function stripTopLevelTypeAnnotations(line: string): string {
  let out = "";
  let depth = 0;
  let quote = "";
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      out += ch;
      if (ch === quote && line[i - 1] !== "\\") {
        quote = "";
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      out += ch;
      continue;
    }
    if ("<{([".includes(ch)) {
      depth += 1;
      out += ch;
      continue;
    }
    if (">})]".includes(ch)) {
      depth = Math.max(0, depth - 1);
      out += ch;
      continue;
    }
    if (ch === ":" && depth === 0 && !isTypeAnnotationColon(line, i)) {
      out += ch;
      continue;
    }
    if (ch === ":" && depth === 0) {
      let j = i + 1;
      while (j < line.length && /\s/.test(line[j])) {
        j += 1;
      }
      let td = 0;
      while (j < line.length) {
        const c = line[j];
        if (c === '"' || c === "'") {
          const q = c;
          j += 1;
          while (j < line.length && (line[j] !== q || line[j - 1] === "\\")) {
            j += 1;
          }
          j += 1;
          continue;
        }
        if ("<{([".includes(c)) {
          td += 1;
        } else if (">})]".includes(c)) {
          td = Math.max(0, td - 1);
        } else if (td === 0 && /[=,;)\]}]/.test(c)) {
          break;
        }
        j += 1;
      }
      i = j - 1;
      continue;
    }
    out += ch;
  }
  return out;
}

function stripAsAndSatisfies(line: string): string {
  let out = line;
  out = out.replace(/\s+as\s+(?:'[^']*'|"[^"]*"|[A-Za-z_$][\w$]*(?:<[^>]*>)?(?:\[\])*)/g, "");
  out = out.replace(/\s+satisfies\s+[A-Za-z_$][\w$]*(?:<[^>]*>)?(?:\[\])*/g, "");
  return out;
}

/** Limpia imports, exports, interfaces y anotaciones TS que rompen new Function(). */
export function autocorrectIndicatorSource(source: string): string {
  const lines = source.split("\n");
  const out: string[] = [];
  let skippingBlock = false;
  let braceDepth = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (skippingBlock) {
      braceDepth += (line.match(/\{/g) ?? []).length;
      braceDepth -= (line.match(/\}/g) ?? []).length;
      if (braceDepth <= 0) {
        skippingBlock = false;
        braceDepth = 0;
      }
      continue;
    }
    if (/^import\s+/.test(trimmed)) {
      continue;
    }
    const mqlInput = trimmed.match(/^input\s+(?:\w+\s+)+([A-Za-z_$][\w$]*)\s*=\s*(\d+(?:\.\d+)?)/i);
    if (mqlInput) {
      out.push(`const ${mqlInput[1]} = ${mqlInput[2]};`);
      continue;
    }
    const pineInput = trimmed.match(
      /^([A-Za-z_$][\w$]*)\s*=\s*input(?:\.(?:int|float|double))?\s*\(\s*(\d+(?:\.\d+)?)/i,
    );
    if (pineInput) {
      out.push(`const ${pineInput[1]} = ${pineInput[2]};`);
      continue;
    }
    if (/^(export\s+)?(type|interface)\s+/.test(trimmed)) {
      if (trimmed.includes("{") && !trimmed.includes("}")) {
        skippingBlock = true;
        braceDepth = 1;
      }
      continue;
    }
    if (/^export\s+default\s+/.test(trimmed)) {
      out.push(line.replace(/^\s*export\s+default\s+/, ""));
      continue;
    }
    if (/^export\s+/.test(trimmed)) {
      out.push(line.replace(/^\s*export\s+/, ""));
      continue;
    }
    const dslLine = /^\s*(overlay|pane|signalBuy|signalSell|markLine|markArea)\s*\(/.test(trimmed);
    let cleaned = dslLine ? line : stripInlineParamTypes(line);
    if (!dslLine) {
      cleaned = stripTopLevelTypeAnnotations(cleaned);
      cleaned = stripAsAndSatisfies(cleaned);
    }
    out.push(cleaned);
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function parseRuntimeLine(message: string, source: string): number | undefined {
  const stackLine = message.match(/<anonymous>:(\d+):(\d+)/);
  if (stackLine) {
    const line = Number(stackLine[1]);
    return Number.isFinite(line) ? line : undefined;
  }
  const token = message.match(/(\w+) is not defined/)?.[1];
  if (!token) {
    return undefined;
  }
  const idx = source.split("\n").findIndex((row) => row.includes(token));
  return idx >= 0 ? idx + 1 : undefined;
}

export function runIndicatorOnActiveChart(tsCode: string): { ok: true; ranLive: boolean } | { ok: false; line?: number; message: string } {
  const body = tsCode.trim();
  if (!body) {
    return { ok: false, message: "El código está vacío." };
  }
  try {
    // eslint-disable-next-line no-new-func
    const runner = new Function("chart", "data", "createSeriesMarkers", body) as (chart: unknown, data: unknown, csm: unknown) => void;
    const bridge = getAvizorChart();
    const chart = bridge?.chart ?? null;
    const payload = bridge?.data ?? null;
    if (chart && payload) {
      const bars = buildBuilderBars(payload);
      const chartCtx = createBuilderChartContext(chart, () => {});
      runner(chartCtx, bars, createSeriesMarkers);
      return { ok: true, ranLive: true };
    }
    return { ok: true, ranLive: false };
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    const line = parseRuntimeLine(err.message, body);
    return {
      ok: false,
      line,
      message: line != null ? `Error en línea ${line}: ${err.message}` : err.message,
    };
  }
}

export interface OakCompileSuccess {
  ok: true;
  libraryTotal: number;
  ranLive: boolean;
  scriptId?: string;
  preparedSource: string;
}

export function compileOakScriptIndicator(
  source: string,
  indicatorName: string,
): OakCompileSuccess | { ok: false; message: string; line?: number } {
  const trimmedName = indicatorName.trim();
  let prepared = source.trim();
  let run = runIndicatorOnActiveChart(prepared);
  if (!run.ok) {
    prepared = autocorrectIndicatorSource(prepared);
    run = runIndicatorOnActiveChart(prepared);
    if (!run.ok) {
      return run;
    }
  }

  let scriptId: string | undefined;
  const dsl = compileBuilderTypeScript(prepared, trimmedName);
  if (dsl.ok) {
    scriptId = newScriptId();
    upsertSavedScript({
      id: scriptId,
      name: trimmedName,
      language: "typescript",
      engine: "native",
      source: prepared,
      avizor: prepared,
      plots: dsl.plots,
      echarts: dsl.echarts,
      updatedAt: Date.now(),
    });
    markPendingScript(scriptId);
  }

  queueOakScriptRun(trimmedName, prepared);

  const library = appendCustomIndicator({
    nombre: trimmedName,
    codigo: prepared,
    activo: true,
    scriptId,
  });
  syncCustomIndicatorsToScriptLibrary();

  return { ok: true, libraryTotal: library.length, ranLive: run.ranLive, scriptId, preparedSource: prepared };
}

export function activateOakScriptFromLibrary(
  record: CustomIndicatorRecord,
): { ok: true; ranLive: boolean; scriptId?: string } | { ok: false; message: string; line?: number } {
  const run = runIndicatorOnActiveChart(record.codigo);
  if (!run.ok) {
    return run;
  }

  let scriptId = record.scriptId;
  const dsl = compileBuilderTypeScript(record.codigo, record.nombre);
  if (dsl.ok) {
    scriptId = scriptId ?? newScriptId();
    upsertSavedScript({
      id: scriptId,
      name: record.nombre.trim(),
      language: "typescript",
      engine: "native",
      source: record.codigo,
      avizor: record.codigo,
      plots: dsl.plots,
      echarts: dsl.echarts,
      updatedAt: Date.now(),
    });
    markPendingScript(scriptId);
    if (!record.scriptId) {
      patchCustomIndicatorScriptId(record.fechaCreacion, record.nombre, scriptId);
    }
  }

  queueOakScriptRun(record.nombre, record.codigo);
  setCustomIndicatorActive(record.fechaCreacion, record.nombre, true);
  return { ok: true, ranLive: run.ranLive, scriptId };
}
