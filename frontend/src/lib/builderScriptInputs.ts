export type ScriptParamLiteral = number | string | boolean;

/** Bloque `PARAMS = { … }` con llaves balanceadas. */
function matchParamsObjectBody(source: string): string | null {
  const head = source.match(/\b(?:const|let|var)\s+PARAMS\s*=\s*\{/);
  if (!head || head.index == null) {
    return null;
  }
  let i = head.index + head[0].length - 1;
  if (source[i] !== "{") {
    return null;
  }
  let depth = 0;
  let quote = "";
  const start = i;
  for (; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === quote && source[i - 1] !== "\\") {
        quote = "";
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "{") {
      depth += 1;
      continue;
    }
    if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(start, i + 1);
      }
    }
  }
  return null;
}

function parseParamsObjectLiterals(objectText: string): Map<string, string> {
  const map = new Map<string, string>();
  const inner = objectText.slice(1, -1);
  const propRe =
    /([A-Za-z_$][\w$]*)\s*:\s*(\d+(?:\.\d+)?|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|true|false)/g;
  let hit: RegExpExecArray | null;
  while ((hit = propRe.exec(inner))) {
    map.set(hit[1], hit[2]);
  }
  return map;
}

function literalToParamValue(literal: string): ScriptParamLiteral | null {
  if (literal === "true") {
    return true;
  }
  if (literal === "false") {
    return false;
  }
  if (/^\d/.test(literal)) {
    const value = Number(literal);
    return Number.isFinite(value) ? value : null;
  }
  if (literal.startsWith("'") || literal.startsWith('"')) {
    try {
      // eslint-disable-next-line no-new-func
      return new Function(`return ${literal}`)() as string;
    } catch {
      return literal.slice(1, -1);
    }
  }
  return null;
}

function formatParamLiteral(value: ScriptParamLiteral): string {
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  return String(value);
}

function hasBinding(source: string, name: string): boolean {
  return new RegExp(`\\b(?:const|let|var)\\s+(?:\\{[^}]*\\b${name}\\b[^}]*\\}|${name}\\b)`).test(
    source,
  );
}

function usesBareIdentifier(source: string, name: string): boolean {
  const re = new RegExp(`(?<![.\\w])${name}\\b`);
  if (!re.test(source)) {
    return false;
  }
  return !new RegExp(`\\bPARAMS\\.${name}\\b`).test(source);
}

/** Parámetros del bloque PARAMS y constantes numéricas sueltas. */
export function extractScriptParams(source: string): Map<string, ScriptParamLiteral> {
  const map = new Map<string, ScriptParamLiteral>();
  const objectText = matchParamsObjectBody(source);
  if (objectText) {
    for (const [name, literal] of parseParamsObjectLiterals(objectText)) {
      const value = literalToParamValue(literal);
      if (value != null && !map.has(name)) {
        map.set(name, value);
      }
    }
  }
  for (const [name, value] of extractScriptConstants(source)) {
    if (!map.has(name)) {
      map.set(name, value);
    }
  }
  return map;
}

/** PARAMS (si falta) + `const bullColor = …` / `hemaLength1` antes del script imperativo. */
export function buildScriptRuntimePrelude(
  source: string,
  params: Map<string, ScriptParamLiteral>,
): string {
  if (params.size === 0) {
    return "";
  }
  const lines: string[] = [];
  const hasParamsDecl = /\b(?:const|let|var)\s+PARAMS\s*=/.test(source);
  if (!hasParamsDecl) {
    const entries = Array.from(params.entries())
      .map(([name, value]) => `${name}: ${formatParamLiteral(value)}`)
      .join(", ");
    lines.push(`const PARAMS = { ${entries} };`);
  }
  for (const [name, value] of params) {
    if (!usesBareIdentifier(source, name) || hasBinding(source, name)) {
      continue;
    }
    lines.push(`const ${name} = ${formatParamLiteral(value)};`);
  }
  return lines.join("\n");
}

/** Extrae parámetros numéricos (HEMA length1, inputs MQL, const) del código del Builder. */
export function extractScriptConstants(source: string): Map<string, number> {
  const map = new Map<string, number>();
  const add = (name: string, raw: string) => {
    const key = name.trim();
    const value = Number(raw);
    if (!key || !Number.isFinite(value)) {
      return;
    }
    if (!map.has(key)) {
      map.set(key, value);
    }
  };

  const objectText = matchParamsObjectBody(source);
  if (objectText) {
    for (const [name, literal] of parseParamsObjectLiterals(objectText)) {
      if (/^\d/.test(literal)) {
        add(name, literal);
      }
    }
  }

  const lines = source.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("*")) {
      continue;
    }

    let hit = trimmed.match(
      /^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(\d+(?:\.\d+)?)/,
    );
    if (hit) {
      add(hit[1], hit[2]);
      continue;
    }

    hit = trimmed.match(/^input\s+(?:\w+\s+)+([A-Za-z_$][\w$]*)\s*=\s*(\d+(?:\.\d+)?)/i);
    if (hit) {
      add(hit[1], hit[2]);
      continue;
    }

    hit = trimmed.match(/^([A-Za-z_$][\w$]*)\s*=\s*input(?:\.(?:int|float|double))?\s*\(\s*(\d+(?:\.\d+)?)/i);
    if (hit) {
      add(hit[1], hit[2]);
      continue;
    }

    hit = trimmed.match(/^(?:int|double|float)\s+([A-Za-z_$][\w$]*)\s*=\s*(\d+(?:\.\d+)?)\s*;?/i);
    if (hit) {
      add(hit[1], hit[2]);
    }
  }

  return map;
}

/** Sustituye identificadores por literales (solo nombres en el mapa), respetando strings. */
export function applyConstantSubstitutions(source: string, constants: Map<string, number>): string {
  if (constants.size === 0) {
    return source;
  }
  const names = Array.from(constants.keys()).sort((a, b) => b.length - a.length);
  const out: string[] = [];
  let quote = "";
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      out.push(ch);
      if (ch === quote && source[i - 1] !== "\\") {
        quote = "";
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      out.push(ch);
      continue;
    }
    let replaced = false;
    for (const name of names) {
      if (!source.startsWith(name, i)) {
        continue;
      }
      const before = i > 0 ? source[i - 1] : "";
      const after = source[i + name.length] ?? "";
      if (/[A-Za-z0-9_$]/.test(before) || /[A-Za-z0-9_$]/.test(after)) {
        continue;
      }
      out.push(String(constants.get(name)));
      i += name.length - 1;
      replaced = true;
      break;
    }
    if (!replaced) {
      out.push(ch);
    }
  }
  return out.join("");
}

export function preludeFromConstants(constants: Map<string, number>): string {
  const params = new Map<string, ScriptParamLiteral>();
  for (const [name, value] of constants) {
    params.set(name, value);
  }
  const lines = Array.from(params.entries()).map(
    ([name, value]) => `const ${name} = ${formatParamLiteral(value)};`,
  );
  return lines.join("\n");
}

/** Nombres usados en el código pero sin valor numérico detectado. */
export function missingConstants(source: string, constants: Map<string, number>): string[] {
  const missing = new Set<string>();
  const re = /\b([A-Za-z_$][\w$]*Length\d+)\b/g;
  let hit: RegExpExecArray | null;
  while ((hit = re.exec(source))) {
    const name = hit[1];
    const index = hit.index ?? 0;
    const before = source[index - 1] ?? "";
    if (before === ".") {
      continue;
    }
    if (!constants.has(name) && !isReserved(name)) {
      missing.add(name);
    }
  }
  return Array.from(missing);
}

function isReserved(name: string): boolean {
  return new Set([
    "chart",
    "data",
    "bars",
    "payload",
    "LineSeries",
    "HistogramSeries",
    "close",
    "open",
    "high",
    "low",
    "volume",
    "overlay",
    "pane",
    "ema",
    "sma",
    "PARAMS",
  ]).has(name);
}
