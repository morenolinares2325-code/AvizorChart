import { compileBuilderTypeScript, type CompileIssue } from "@/lib/builderCompile";
import type { CompileResult } from "@/lib/builderCompile";
import {
  appendCustomIndicator,
  patchCustomIndicatorScriptId,
  setCustomIndicatorActive,
  type CustomIndicatorRecord,
} from "@/lib/customIndicatorsLibrary";
import { markPendingScript, newScriptId, upsertSavedScript } from "@/lib/scriptLibrary";

const SANDBOX_HELPERS = `
function overlay() {}
function pane() {}
function signalBuy() {}
function signalSell() {}
function markLine() {}
function markArea() {}
function ema() { return 0; }
function sma() { return 0; }
function rsi() { return 0; }
function atr() { return 0; }
function roc() { return 0; }
function stddev() { return 0; }
function bbUpper() { return 0; }
function bbLower() { return 0; }
function macd() { return 0; }
function macdSignal() { return 0; }
function macdHist() { return 0; }
const close = 0, open = 0, high = 0, low = 0, hl2 = 0, hlc3 = 0, volume = 0;
`;

function stripForSandbox(source: string): string {
  return source
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"]\s*;?\s*$/gm, "")
    .replace(/^\s*export\s+default\s+/gm, "")
    .replace(/^\s*export\s+/gm, "");
}

export function formatCompileIssue(issue: CompileIssue): string {
  if (issue.line != null) {
    return `Error en línea ${issue.line}: ${issue.message}`;
  }
  return issue.message;
}

export function runIndicatorInSandbox(source: string): { ok: true } | { ok: false; line?: number; message: string } {
  const body = stripForSandbox(source);
  const helperLines = SANDBOX_HELPERS.split("\n").length;
  try {
    // Compilación local: valida que el TypeScript sea ejecutable en el entorno DSL.
    // eslint-disable-next-line no-new-func
    new Function(`${SANDBOX_HELPERS}\n${body}`)();
    return { ok: true };
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    const stackLine = err.stack?.match(/<anonymous>:(\d+):(\d+)/);
    const rawLine = stackLine ? Number(stackLine[1]) : undefined;
    const userLine =
      rawLine != null && rawLine > helperLines ? rawLine - helperLines : rawLine ?? guessLineFromMessage(err.message, source);
    return { ok: false, line: userLine, message: err.message || "Error al ejecutar el indicador." };
  }
}

function guessLineFromMessage(message: string, source: string): number | undefined {
  const token = message.match(/(\w+) is not defined/)?.[1];
  if (!token) {
    return undefined;
  }
  const lines = source.split("\n");
  const idx = lines.findIndex((line) => line.includes(token));
  return idx >= 0 ? idx + 1 : undefined;
}

export interface LocalRegisterResult {
  ok: true;
  scriptId: string;
  compile: CompileResult & { ok: true };
  libraryTotal: number;
}

export function compileAndRegisterIndicator(
  source: string,
  indicatorName: string,
): LocalRegisterResult | { ok: false; message: string; line?: number } {
  const sandbox = runIndicatorInSandbox(source);
  if (!sandbox.ok) {
    const line = sandbox.line;
    return {
      ok: false,
      line,
      message: line != null ? `Error en línea ${line}: ${sandbox.message}` : sandbox.message,
    };
  }

  const compile = compileBuilderTypeScript(source, indicatorName);
  if (!compile.ok) {
    const first = compile.issues[0];
    return {
      ok: false,
      line: first?.line,
      message: first ? formatCompileIssue(first) : "El código no es válido para lightweight-charts.",
    };
  }

  const scriptId = newScriptId();
  upsertSavedScript({
    id: scriptId,
    name: indicatorName.trim(),
    language: "typescript",
    engine: "native",
    source,
    avizor: source,
    plots: compile.plots,
    echarts: compile.echarts,
    updatedAt: Date.now(),
  });

  const library = appendCustomIndicator({
    nombre: indicatorName.trim(),
    codigo: source,
    activo: true,
    scriptId,
  });

  return { ok: true, scriptId, compile, libraryTotal: library.length };
}

/** Equivalente local a chart.createIndicator(nombre): registra plots y encola en el Mega Gráfico. */
export function activateCustomIndicatorOnChart(
  record: CustomIndicatorRecord,
): { ok: true; scriptId: string } | { ok: false; message: string; line?: number } {
  const compile = compileBuilderTypeScript(record.codigo, record.nombre);
  if (!compile.ok) {
    const first = compile.issues[0];
    return {
      ok: false,
      line: first?.line,
      message: first ? formatCompileIssue(first) : "No se pudo activar el indicador.",
    };
  }
  const scriptId = record.scriptId ?? newScriptId();
  upsertSavedScript({
    id: scriptId,
    name: record.nombre.trim(),
    language: "typescript",
    engine: "native",
    source: record.codigo,
    avizor: record.codigo,
    plots: compile.plots,
    echarts: compile.echarts,
    updatedAt: Date.now(),
  });
  markPendingScript(scriptId);
  setCustomIndicatorActive(record.fechaCreacion, record.nombre, true);
  if (!record.scriptId) {
    patchCustomIndicatorScriptId(record.fechaCreacion, record.nombre, scriptId);
  }
  return { ok: true, scriptId };
}
