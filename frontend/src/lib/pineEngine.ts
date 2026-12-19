import {
  newBuiltId,
  type BuiltIndicator,
  type BuilderDrawStyle,
  type BuilderMethod,
  type BuilderPane,
  type BuilderSource,
  type PineRecipe,
} from "@/components/chart/chartIndicatorBuilder";
import type { BuilderEChartsPayload } from "@/lib/builderApi";
import {
  alma,
  dema,
  ema,
  hma,
  rma,
  sma,
  stdev,
  tema,
  vwap,
  vwma,
  wma,
} from "@/components/chart/lw/math";
import {
  atrSeries,
  cciSeries,
  macdSeries,
  mfiSeries,
  obvSeries,
  rocSeries,
  rsiSeries,
  supertrendSeries,
  type OhlcBar,
} from "@/lib/chartMath";
export interface PineCompileIssue {
  line?: number;
  message: string;
}

const COLORS: Record<string, string> = {
  green: "#22c55e",
  lime: "#C8CCF0",
  red: "#ef4444",
  maroon: "#FF073A",
  blue: "#2962FF",
  aqua: "#00E5FF",
  teal: "#14b8a6",
  orange: "#FF6D00",
  yellow: "#eab308",
  purple: "#AB47BC",
  fuchsia: "#FF007F",
  white: "#e4e4e7",
  gray: "#90A4AE",
  silver: "#a1a1aa",
  black: "#2e2e48",
};

const OSC: Set<string> = new Set(["rsi", "roc", "mom", "cci", "mfi", "macd", "stdev", "stddev", "obv", "atr"]);
const BUILTIN = new Set(["close", "open", "high", "low", "hl2", "hlc3", "volume"]);

type Token =
  | { kind: "num"; value: number }
  | { kind: "str"; value: string }
  | { kind: "id"; value: string }
  | { kind: "op"; value: string }
  | { kind: "p"; value: string };

export interface PineEvalCtx {
  ohlc: OhlcBar[];
  volumes: number[];
}

export function compilePineScript(source: string, nameHint = ""): {
  ok: true;
  name: string;
  plots: BuiltIndicator[];
  avizor: string;
  echarts: BuilderEChartsPayload;
  issues: PineCompileIssue[];
} | { ok: false; issues: PineCompileIssue[] } {
  const issues: PineCompileIssue[] = [];
  const text = stripComments(source);
  if (!text.trim()) {
    return { ok: false, issues: [{ message: "El editor Pine está vacío." }] };
  }
  const title =
    nameHint.trim() ||
    pickString(text, /(?:indicator|study)\s*\(\s*("([^"]+)"|'([^']+)')/i) ||
    "Indicador Pine";
  const overlay = !/\boverlay\s*=\s*false\b/i.test(text);
  const hasPlotCalls = /\b(plot|plotshape|plotchar|hline)\s*\(/i.test(text);
  const env: Record<string, PineRecipe> = {
    close: { kind: "src", src: "close" },
    open: { kind: "src", src: "open" },
    high: { kind: "src", src: "high" },
    low: { kind: "src", src: "low" },
    hl2: { kind: "src", src: "hl2" },
    hlc3: { kind: "src", src: "hlc3" },
    volume: { kind: "src", src: "volume" },
  };
  const plots: BuiltIndicator[] = [];
  const SKIP_STMT = /^(indicator|study|strategy|if|else|for|while|switch|import|export|type|enum|method|fill|bgcolor|barcolor|alert)\b/i;
  const ASSIGN_RE =
    /^(?:var(?:ip)?\s+)?(?:(?:series|simple)\s+)?(?:(?:float|int|bool|color|string)\s+)?([A-Za-z_]\w*)\s*:?=\s*(.+)$/i;

  for (const raw of splitStatements(text)) {
    const line = raw.trim();
    if (!line || SKIP_STMT.test(line)) {
      continue;
    }
    const tuple = line.match(/^\[([^\]]+)\]\s*:?=\s*(.+)$/);
    if (tuple) {
      const names = tuple[1].split(",").map((part) => part.trim()).filter(Boolean);
      const recipe = parseExpr(tuple[2], env, issues);
      names.forEach((name, index) => {
        env[name] = { kind: "index", series: recipe, offset: -index };
        env[`${name}__field`] = { kind: "field", series: recipe, name };
      });
      names.forEach((name, index) => {
        env[name] = { kind: "field", series: recipe, name: fieldName(recipe, index) };
      });
      continue;
    }
    const plotCall = asPlotCall(line);
    const assign = ASSIGN_RE.exec(line);
    if (assign && !plotCall) {
      env[assign[1]] = parseExpr(assign[2], env, issues);
      continue;
    }
    if (!plotCall) {
      continue;
    }
    if (/display\s*=\s*display\.none/i.test(line)) {
      continue;
    }
    const inner = readCallArgs(line.slice(line.indexOf("(")));
    if (!inner) {
      continue;
    }
    const { positional, named } = splitCall(inner);
    const fn = plotCall;
    if (fn === "hline") {
      const rawPrice = named.price ?? named.level ?? positional[0];
      const fromNum = Number(unquote(rawPrice ?? ""));
      const fromEnv = rawPrice && env[rawPrice]?.kind === "num" ? env[rawPrice].value : Number.NaN;
      const price = Number.isFinite(fromNum) ? fromNum : fromEnv;
      if (!Number.isFinite(price)) {
        continue;
      }
      plots.push({
        id: newBuiltId(),
        name: unquote(named.title) || `Nivel ${price}`,
        enabled: true,
        source: "close",
        method: "pine",
        period: 1,
        color: parseColor(named.color ?? "") || "#848e9c",
        width: Number(named.linewidth ?? named.width ?? 1) || 1,
        pane: overlay === false ? "pane" : "overlay",
        pine: { kind: "num", value: price },
        pineExpr: (rawPrice ?? String(price)).trim(),
        group: title,
        hline: true,
      });
      continue;
    }
    const expr = named.series ?? named.source ?? positional[0];
    if (!expr) {
      continue;
    }
    const recipe = env[expr] ?? parseExpr(expr, env, issues);
    const color = parseColor(named.color ?? named.colorup ?? "") || nextColor(plots.length);
    const plotTitle = unquote(named.title) || `${title} ${plots.length + 1}`;
    const pane: BuilderPane = overlay === false || OSC.has(taName(recipe)) ? "pane" : "overlay";
    if (fn === "plotshape" || fn === "plotchar") {
      plots.push({
        id: newBuiltId(),
        name: plotTitle,
        enabled: true,
        source: /below|low|buy/i.test(named.location ?? named.style ?? plotTitle) ? "low" : "high",
        method: /down|sell|short/i.test(named.style ?? plotTitle) ? "signal_sell" : "signal_buy",
        period: 1,
        color,
        width: 1.4,
        pane: "overlay",
        pine: recipe,
        pineExpr: expr.trim(),
        steps: false,
        group: title,
      });
      continue;
    }
    const mapped = mapSimple(recipe);
    const complexRecipe =
      recipe.kind === "ternary" ||
      recipe.kind === "bin" ||
      recipe.kind === "un" ||
      recipe.kind === "field" ||
      recipe.kind === "index" ||
      (recipe.kind === "ta" && mapped == null);
    const style: BuilderDrawStyle = /histogram|columns/i.test(named.style ?? "") ? "hist" : "line";
    const stepped = taName(recipe) === "supertrend" || /step|stepline/i.test(named.style ?? "");
    plots.push({
      id: newBuiltId(),
      name: plotTitle,
      enabled: true,
      source: complexRecipe ? "close" : (mapped?.source ?? "close"),
      method: complexRecipe ? "pine" : (mapped?.method ?? "pine"),
      period: complexRecipe ? 1 : (mapped?.period ?? 14),
      color,
      width: Number(named.linewidth ?? named.width ?? 1.4) || 1.4,
      pane,
      style,
      pine: recipe,
      pineExpr: expr.trim(),
      steps: stepped,
      group: title,
    });
  }

  if (plots.length === 0 && !hasPlotCalls) {
    for (const [name, recipe] of Object.entries(env)) {
      if (BUILTIN.has(name) || name.includes("__") || /^(dir|direction)$/i.test(name)) {
        continue;
      }
      if (recipe.kind === "field" && /^(dir|direction)$/i.test(recipe.name)) {
        continue;
      }
      if (recipe.kind !== "ta" && recipe.kind !== "field" && recipe.kind !== "bin" && recipe.kind !== "ternary") {
        continue;
      }
      const mapped = mapSimple(recipe);
      plots.push({
        id: newBuiltId(),
        name,
        enabled: true,
        source: mapped?.source ?? "close",
        method: mapped?.method ?? "pine",
        period: mapped?.period ?? 14,
        color: nextColor(plots.length),
        width: 1.4,
        pane: overlay === false || OSC.has(taName(recipe)) ? "pane" : "overlay",
        steps: taName(recipe) === "supertrend",
        pine: recipe,
        pineExpr: name,
        group: title,
      });
    }
  }

  if (plots.length === 0) {
    return {
      ok: false,
      issues: [
        {
          message: hasPlotCalls
            ? "No se pudieron interpretar las llamadas plot()/hline() del script."
            : "No se detectaron series exportables (añade plot(), plotshape() o hline()).",
        },
      ],
    };
  }

  return {
    ok: true,
    name: title,
    plots,
    avizor: emitAvizor(title, plots),
    echarts: { markLines: [], markAreas: [], markPoints: [], graphic: [], primitives: [] } satisfies BuilderEChartsPayload,
    issues: [],
  };
}

export function evalPineRecipe(recipe: PineRecipe, ctx: PineEvalCtx): Array<number | null> {
  const src = (id: BuilderSource): number[] =>
    ctx.ohlc.map((bar, i) => {
      const open = bar[0];
      const close = bar[1];
      const low = bar[2];
      const high = bar[3];
      if (id === "open") return open;
      if (id === "high") return high;
      if (id === "low") return low;
      if (id === "hl2") return (high + low) / 2;
      if (id === "hlc3") return (high + low + close) / 3;
      if (id === "volume") return ctx.volumes[i] ?? 0;
      return close;
    });

  const asSeries = (node: PineRecipe): Array<number | null> => {
    if (node.kind === "num") {
      return ctx.ohlc.map(() => node.value);
    }
    if (node.kind === "src") {
      return src(node.src);
    }
    if (node.kind === "na") {
      return ctx.ohlc.map(() => null);
    }
    if (node.kind === "index") {
      const base = asSeries(node.series);
      return base.map((_, i) => {
        const at = i - Math.abs(node.offset);
        return at >= 0 ? base[at] ?? null : null;
      });
    }
    if (node.kind === "field") {
      return fieldSeries(node.series, node.name, ctx, src);
    }
    if (node.kind === "un") {
      const arg = asSeries(node.arg);
      if (node.op === "not" || node.op === "na") {
        return arg.map((value) => (value == null || value === 0 ? 1 : 0));
      }
      if (node.op === "nz") {
        return arg.map((value) => value ?? 0);
      }
      if (node.op === "abs") {
        return arg.map((value) => (value == null ? null : Math.abs(value)));
      }
      return arg.map((value) => (value == null ? null : -value));
    }
    if (node.kind === "bin") {
      const left = asSeries(node.left);
      const right = asSeries(node.right);
      return left.map((a, i) => bin(node.op, a, right[i] ?? null));
    }
    if (node.kind === "ternary") {
      const cond = asSeries(node.cond);
      const yes = asSeries(node.yes);
      const no = asSeries(node.no);
      return cond.map((value, i) => (value && value !== 0 ? yes[i] ?? null : no[i] ?? null));
    }
    if (node.kind !== "ta") {
      return src("close");
    }
    const call = node;
    const args = call.args.map(asSeries);
    const period = Math.max(1, Math.round(scalar(call.args[1] ?? call.args[0], 14)));
    const source = args[0] ?? src("close");
    const dense = source.map((value: number | null, i: number) => value ?? (src("close")[i] ?? 0));
    switch (call.fn) {
      case "sma":
        return sma(dense, period);
      case "ema":
        return ema(dense, period);
      case "wma":
        return wma(dense, period);
      case "rma":
      case "smma":
        return rma(dense, period);
      case "hma":
        return hma(dense, period);
      case "dema":
        return dema(dense, period);
      case "tema":
        return tema(dense, period);
      case "alma":
        return alma(dense, period);
      case "rsi":
        return rsiSeries(dense, period);
      case "atr":
        return atrSeries(ctx.ohlc, period);
      case "roc":
      case "mom":
        return rocSeries(dense, period);
      case "stdev":
      case "stddev":
        return stdev(dense, period);
      case "cci":
        return cciSeries(ctx.ohlc, period);
      case "mfi":
        return mfiSeries(ctx.ohlc, ctx.volumes, period);
      case "vwma":
        return vwma(dense, ctx.volumes, period);
      case "vwap":
        return vwap(
          ctx.ohlc.map((bar) => bar[3]),
          ctx.ohlc.map((bar) => bar[2]),
          ctx.ohlc.map((bar) => bar[1]),
          ctx.volumes,
        );
      case "obv":
        return obvSeries(ctx.ohlc, ctx.volumes);
      case "change":
        return dense.map((value: number, i: number) => (i === 0 ? null : value - dense[i - 1]));
      case "highest":
        return rolling(dense, period, "max");
      case "lowest":
        return rolling(dense, period, "min");
      case "crossover":
        return cross(args[0] ?? dense, args[1] ?? src("close"), "up");
      case "crossunder":
        return cross(args[0] ?? dense, args[1] ?? src("close"), "down");
      case "nz":
        return (args[0] ?? dense).map(
          (value: number | null, i: number) => value ?? scalar(call.args[1], 0) ?? args[1]?.[i] ?? 0,
        );
      case "max":
        return zip(args, (values) => Math.max(...values));
      case "min":
        return zip(args, (values) => Math.min(...values));
      case "supertrend":
        return supertrendSeries(ctx.ohlc, Math.round(scalar(call.args[1], 10)), scalar(call.args[0], 3)).line;
      case "macd":
        return macdSeries(
          dense,
          Math.round(scalar(call.args[1], 12)),
          Math.round(scalar(call.args[2], 26)),
          Math.round(scalar(call.args[3], 9)),
        ).macd;
      case "bb":
      case "bbands": {
        const mid = sma(dense, period);
        const dev = stdev(dense, period);
        const mult = scalar(call.args[2], 2);
        return mid.map((value, i) => (value == null || dev[i] == null ? null : value));
      }
      default:
        return source;
    }
  };

  return asSeries(recipe);
}

function fieldSeries(
  recipe: PineRecipe,
  name: string,
  ctx: PineEvalCtx,
  src: (id: BuilderSource) => number[],
): Array<number | null> {
  const close = src("close");
  if (recipe.kind === "ta" && (recipe.fn === "supertrend" || recipe.fn === "st")) {
    const st = supertrendSeries(ctx.ohlc, Math.round(numArg(recipe.args[1], 10)), numArg(recipe.args[0], 3));
    if (/dir|trend/i.test(name)) {
      return st.trend.map((value) => (value == null ? null : value));
    }
    return st.line;
  }
  if (recipe.kind === "ta" && recipe.fn === "macd") {
    const macd = macdSeries(
      close,
      Math.round(numArg(recipe.args[1], 12)),
      Math.round(numArg(recipe.args[2], 26)),
      Math.round(numArg(recipe.args[3], 9)),
    );
    if (/sig/i.test(name)) return macd.signal;
    if (/hist/i.test(name)) return macd.hist;
    return macd.macd;
  }
  if (recipe.kind === "ta" && (recipe.fn === "bb" || recipe.fn === "bbands")) {
    const mid = sma(close, Math.round(numArg(recipe.args[1], 20)));
    const dev = stdev(close, Math.round(numArg(recipe.args[1], 20)));
    const mult = numArg(recipe.args[2], 2);
    if (/up/i.test(name)) return mid.map((value, i) => (value == null || dev[i] == null ? null : value + (dev[i] as number) * mult));
    if (/low|dn/i.test(name)) return mid.map((value, i) => (value == null || dev[i] == null ? null : value - (dev[i] as number) * mult));
    return mid;
  }
  return evalPineRecipe(recipe, ctx);
}

function numArg(node: PineRecipe | undefined, fallback: number): number {
  return node?.kind === "num" ? node.value : fallback;
}

function scalar(node: PineRecipe | undefined, fallback: number): number {
  if (!node) return fallback;
  if (node.kind === "num") return node.value;
  if (node.kind === "un" && node.arg.kind === "num") return node.op === "-" ? -node.arg.value : node.arg.value;
  return fallback;
}

function mapSimple(recipe: PineRecipe): { method: BuilderMethod; source: BuilderSource; period: number } | null {
  if (recipe.kind === "src") {
    return { method: "raw", source: recipe.src, period: 1 };
  }
  if (recipe.kind !== "ta") {
    return null;
  }
  const period = Math.max(1, Math.round(scalar(recipe.args[1] ?? recipe.args[0], 14)));
  const source = recipe.args[0]?.kind === "src" ? recipe.args[0].src : "close";
  const method = asMethod(recipe.fn);
  if (method === "pine") {
    return null;
  }
  return { method, source, period };
}

function asMethod(fn: string): BuilderMethod {
  const token = fn.toLowerCase();
  if (token === "sma") return "sma";
  if (token === "ema") return "ema";
  if (token === "rsi") return "rsi";
  if (token === "atr") return "atr";
  if (token === "roc" || token === "mom") return "roc";
  if (token === "stdev" || token === "stddev") return "stddev";
  if (token === "raw") return "raw";
  if (token === "macd") return "macd";
  return "pine";
}

function taName(recipe: PineRecipe): string {
  return recipe.kind === "ta" ? recipe.fn : recipe.kind === "field" && recipe.series.kind === "ta" ? recipe.series.fn : "";
}

function fieldName(recipe: PineRecipe, index: number): string {
  if (recipe.kind === "ta" && recipe.fn === "supertrend") {
    return index === 0 ? "line" : "dir";
  }
  if (recipe.kind === "ta" && recipe.fn === "macd") {
    return ["macd", "signal", "hist"][index] ?? "macd";
  }
  if (recipe.kind === "ta" && (recipe.fn === "bb" || recipe.fn === "bbands")) {
    return ["mid", "upper", "lower"][index] ?? "mid";
  }
  return String(index);
}

function parseExpr(raw: string, env: Record<string, PineRecipe>, issues: PineCompileIssue[]): PineRecipe {
  try {
    const tokens = tokenize(raw);
    const parser = new Parser(tokens, env);
    const node = parser.parseExpr();
    return fold(node, env);
  } catch {
    return { kind: "src", src: "close" };
  }
}

function fold(node: PineRecipe, env: Record<string, PineRecipe>): PineRecipe {
  if (node.kind === "ref") {
    if (env[node.name]) {
      return env[node.name];
    }
    if (node.name === "na") {
      return { kind: "na" };
    }
    return node;
  }
  if (node.kind === "ta") {
    if (node.fn === "int" || node.fn === "float" || node.fn === "input" || node.fn.endsWith(".int") || node.fn.endsWith(".float")) {
      const first = node.args[0];
      return first?.kind === "num" ? first : { kind: "num", value: 14 };
    }
    return { ...node, args: node.args.map((arg) => fold(arg, env)) };
  }
  if (node.kind === "bin") {
    return { ...node, left: fold(node.left, env), right: fold(node.right, env) };
  }
  if (node.kind === "un") {
    return { ...node, arg: fold(node.arg, env) };
  }
  if (node.kind === "index") {
    return { ...node, series: fold(node.series, env) };
  }
  if (node.kind === "field") {
    return { ...node, series: fold(node.series, env) };
  }
  if (node.kind === "ternary") {
    return { ...node, cond: fold(node.cond, env), yes: fold(node.yes, env), no: fold(node.no, env) };
  }
  return node;
}

class Parser {
  i = 0;
  constructor(
    private tokens: Token[],
    private env: Record<string, PineRecipe>,
  ) {}

  peek(): Token {
    return this.tokens[this.i] ?? { kind: "p", value: "eof" };
  }
  eat(value?: string): Token {
    const tok = this.peek();
    if (value && !(tok.kind === "op" && tok.value === value) && !(tok.kind === "p" && tok.value === value) && !(tok.kind === "id" && tok.value === value)) {
      throw new Error(`Se esperaba '${value}'`);
    }
    this.i += 1;
    return tok;
  }

  parseExpr(): PineRecipe {
    return this.parseTernary();
  }

  parseTernary(): PineRecipe {
    const cond = this.parseOr();
    if (this.peek().kind === "op" && this.peek().value === "?") {
      this.eat("?");
      const yes = this.parseExpr();
      this.eat(":");
      const no = this.parseExpr();
      return { kind: "ternary", cond, yes, no };
    }
    return cond;
  }

  parseOr(): PineRecipe {
    let left = this.parseAnd();
    while (this.peek().kind === "id" && this.peek().value === "or") {
      this.eat();
      left = { kind: "bin", op: "or", left, right: this.parseAnd() };
    }
    return left;
  }

  parseAnd(): PineRecipe {
    let left = this.parseEq();
    while (this.peek().kind === "id" && this.peek().value === "and") {
      this.eat();
      left = { kind: "bin", op: "and", left, right: this.parseEq() };
    }
    return left;
  }

  parseEq(): PineRecipe {
    let left = this.parseAdd();
    while (this.peek().kind === "op" && ["==", "!=", ">=", "<=", ">", "<"].includes(this.peek().value as string)) {
      const op = String(this.eat().value);
      left = { kind: "bin", op, left, right: this.parseAdd() };
    }
    return left;
  }

  parseAdd(): PineRecipe {
    let left = this.parseMul();
    while (this.peek().kind === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = String(this.eat().value);
      left = { kind: "bin", op, left, right: this.parseMul() };
    }
    return left;
  }

  parseMul(): PineRecipe {
    let left = this.parseUnary();
    while (this.peek().kind === "op" && (this.peek().value === "*" || this.peek().value === "/")) {
      const op = String(this.eat().value);
      left = { kind: "bin", op, left, right: this.parseUnary() };
    }
    return left;
  }

  parseUnary(): PineRecipe {
    if (this.peek().kind === "op" && this.peek().value === "-") {
      this.eat();
      return { kind: "un", op: "-", arg: this.parseUnary() };
    }
    if (this.peek().kind === "id" && (this.peek().value === "not" || this.peek().value === "na")) {
      const op = String(this.eat().value);
      if (this.peek().kind === "p" && this.peek().value === "(") {
        return this.parseCall(op);
      }
      return { kind: "un", op, arg: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  parsePostfix(): PineRecipe {
    let node = this.parsePrimary();
    while (this.peek().kind === "p" && this.peek().value === "[") {
      this.eat("[");
      const offset = this.parseExpr();
      this.eat("]");
      node = { kind: "index", series: node, offset: offset.kind === "num" ? offset.value : 1 };
    }
    return node;
  }

  parsePrimary(): PineRecipe {
    const tok = this.peek();
    if (tok.kind === "num") {
      this.eat();
      return { kind: "num", value: tok.value };
    }
    if (tok.kind === "str") {
      this.eat();
      return { kind: "num", value: 0 };
    }
    if (tok.kind === "p" && tok.value === "(") {
      this.eat("(");
      const inner = this.parseExpr();
      this.eat(")");
      return inner;
    }
    if (tok.kind === "id") {
      const path = this.parsePath();
      if (this.peek().kind === "p" && this.peek().value === "(") {
        return this.parseCall(path);
      }
      if (this.env[path] || ["close", "open", "high", "low", "hl2", "hlc3", "volume", "ohlc4"].includes(path)) {
        if (path === "ohlc4") {
          return { kind: "src", src: "hlc3" };
        }
        if (["close", "open", "high", "low", "hl2", "hlc3", "volume"].includes(path)) {
          return { kind: "src", src: path as BuilderSource };
        }
        return this.env[path] ?? { kind: "ref", name: path };
      }
      if (path === "true" || path === "false" || path === "na" || path.startsWith("color.") || path.startsWith("shape.") || path.startsWith("location.") || path.startsWith("plot.") || path.startsWith("display.")) {
        return path === "na" ? { kind: "na" } : { kind: "num", value: path === "true" ? 1 : 0 };
      }
      return { kind: "ref", name: path };
    }
    this.eat();
    return { kind: "na" };
  }

  parsePath(): string {
    const first = this.eat();
    if (first.kind !== "id") {
      throw new Error("Identificador esperado.");
    }
    let path = first.value;
    while (this.peek().kind === "op" && this.peek().value === ".") {
      this.eat(".");
      const next = this.eat();
      if (next.kind !== "id") {
        throw new Error("Identificador esperado tras '.'.");
      }
      path += `.${next.value}`;
    }
    return path;
  }

  parseCall(name: string): PineRecipe {
    this.eat("(");
    const args: PineRecipe[] = [];
    if (!(this.peek().kind === "p" && this.peek().value === ")")) {
      args.push(this.parseExpr());
      while (this.peek().kind === "p" && this.peek().value === ",") {
        this.eat(",");
        if (this.peek().kind === "id") {
          const look = this.tokens[this.i + 1];
          if (look && look.kind === "op" && look.value === "=") {
            this.eat();
            this.eat("=");
            args.push(this.parseExpr());
            continue;
          }
        }
        args.push(this.parseExpr());
      }
    }
    this.eat(")");
    const fn = name.replace(/^ta\./, "").replace(/^input\./, "").replace(/^math\./, "");
    if (fn === "na") {
      return { kind: "un", op: "na", arg: args[0] ?? { kind: "na" } };
    }
    if (fn === "nz" || fn === "abs" || fn === "not") {
      return { kind: "un", op: fn, arg: args[0] ?? { kind: "na" } };
    }
    return { kind: "ta", fn, args };
  }
}

function tokenize(source: string): Token[] {
  const out: Token[] = [];
  const src = source.trim();
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let buf = "";
      while (i < src.length && src[i] !== quote) {
        buf += src[i];
        i += 1;
      }
      i += 1;
      out.push({ kind: "str", value: buf });
      continue;
    }
    if (ch === "#" && /[0-9a-fA-F]/.test(src[i + 1] ?? "")) {
      const start = i;
      i += 1;
      while (i < src.length && /[0-9a-fA-F]/.test(src[i])) i += 1;
      out.push({ kind: "str", value: src.slice(start, i) });
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const start = i;
      i += 1;
      while (i < src.length && /[0-9.]/.test(src[i])) i += 1;
      out.push({ kind: "num", value: Number(src.slice(start, i)) });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < src.length && /[A-Za-z0-9_]/.test(src[i])) i += 1;
      out.push({ kind: "id", value: src.slice(start, i) });
      continue;
    }
    const two = src.slice(i, i + 2);
    if (["==", "!=", ">=", "<=", ":=", "&&", "||"].includes(two)) {
      out.push({ kind: "op", value: two === ":=" ? "=" : two === "&&" ? "and" : two === "||" ? "or" : two });
      i += 2;
      continue;
    }
    if ("+-*/=<>?:.".includes(ch)) {
      out.push({ kind: "op", value: ch });
      i += 1;
      continue;
    }
    if ("()[],".includes(ch)) {
      out.push({ kind: "p", value: ch });
      i += 1;
      continue;
    }
    i += 1;
  }
  return out;
}

function bin(op: string, a: number | null, b: number | null): number | null {
  if (op === "or") return (a && a !== 0) || (b && b !== 0) ? 1 : 0;
  if (op === "and") return a && a !== 0 && b && b !== 0 ? 1 : 0;
  if (a == null || b == null) return null;
  switch (op) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "/":
      return b === 0 ? null : a / b;
    case ">":
      return a > b ? 1 : 0;
    case "<":
      return a < b ? 1 : 0;
    case ">=":
      return a >= b ? 1 : 0;
    case "<=":
      return a <= b ? 1 : 0;
    case "==":
      return a === b ? 1 : 0;
    case "!=":
      return a !== b ? 1 : 0;
    default:
      return null;
  }
}

function cross(a: Array<number | null>, b: Array<number | null>, dir: "up" | "down"): Array<number | null> {
  return a.map((value, i) => {
    if (i === 0) return 0;
    const pa = a[i - 1];
    const pb = b[i - 1];
    const nb = b[i];
    if (value == null || pa == null || pb == null || nb == null) return 0;
    if (dir === "up") return pa <= pb && value > nb ? 1 : 0;
    return pa >= pb && value < nb ? 1 : 0;
  });
}

function rolling(values: number[], period: number, mode: "max" | "min"): Array<number | null> {
  return values.map((_, i) => {
    if (i < period - 1) return null;
    const slice = values.slice(i - period + 1, i + 1);
    return mode === "max" ? Math.max(...slice) : Math.min(...slice);
  });
}

function zip(args: Array<Array<number | null>>, fn: (values: number[]) => number): Array<number | null> {
  const n = args[0]?.length ?? 0;
  const out: Array<number | null> = [];
  for (let i = 0; i < n; i += 1) {
    const row: number[] = [];
    let ok = true;
    for (const series of args) {
      const value = series[i];
      if (value == null) {
        ok = false;
        break;
      }
      row.push(value);
    }
    out.push(ok ? fn(row) : null);
  }
  return out;
}

function stripComments(source: string): string {
  return source.replace(/\/\/[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ");
}

function asPlotCall(line: string): "plot" | "plotshape" | "plotchar" | "hline" | null {
  const hit = line.match(/^(?:[A-Za-z_]\w*\s*:?=\s*)?(plotshape|plotchar|plot|hline)\s*\(/i);
  const fn = hit?.[1]?.toLowerCase();
  if (fn === "plot" || fn === "plotshape" || fn === "plotchar" || fn === "hline") {
    return fn;
  }
  return null;
}

function splitStatements(source: string): string[] {
  const lines: string[] = [];
  let buf = "";
  let depth = 0;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "(") depth += 1;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if ((ch === "\n" || ch === ";") && depth === 0) {
      if (buf.trim()) lines.push(buf.trim());
      buf = "";
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) lines.push(buf.trim());
  return lines;
}

function readCallArgs(source: string): string | null {
  if (!source.startsWith("(")) return null;
  let depth = 0;
  for (let i = 0; i < source.length; i += 1) {
    if (source[i] === "(") depth += 1;
    if (source[i] === ")") {
      depth -= 1;
      if (depth === 0) return source.slice(1, i);
    }
  }
  return null;
}

function splitCall(inner: string): { positional: string[]; named: Record<string, string> } {
  const parts: string[] = [];
  let buf = "";
  let depth = 0;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === "(") depth += 1;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      parts.push(buf.trim());
      buf = "";
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) parts.push(buf.trim());
  const positional: string[] = [];
  const named: Record<string, string> = {};
  for (const part of parts) {
    const namedHit = part.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
    if (namedHit) {
      named[namedHit[1].toLowerCase()] = namedHit[2].trim();
    } else {
      positional.push(part);
    }
  }
  return { positional, named };
}

function parseColor(raw: string): string | null {
  const hex = raw.match(/#([0-9a-fA-F]{6})/);
  if (hex) return `#${hex[1]}`;
  const named = raw.toLowerCase().match(/color\.([a-z]+)/);
  if (named && COLORS[named[1]]) return COLORS[named[1]];
  return null;
}

function unquote(value: string | undefined): string {
  if (!value) return "";
  const hit = value.match(/^["'](.+)["']$/);
  return hit ? hit[1] : value.replace(/^["']|["']$/g, "");
}

function pickString(source: string, re: RegExp): string | null {
  const hit = source.match(re);
  return hit?.[2] || hit?.[3] || hit?.[1] || null;
}

function nextColor(index: number): string {
  return ["#C8CCF0", "#00E5FF", "#FF6D00", "#AB47BC", "#26A69A", "#EF5350"][index % 6];
}

function emitAvizor(name: string, plots: BuiltIndicator[]): string {
  const lines = [`// Pine interno · ${name}`, `export const name = ${JSON.stringify(name)};`, ""];
  for (const plot of plots) {
    if (plot.method === "pine") {
      lines.push(`// ${plot.name}: ${plot.pineExpr ?? "expresión Pine"}`);
      continue;
    }
    const fn = plot.pane === "pane" ? "pane" : "overlay";
    const body =
      plot.method === "raw" ? plot.source : `${plot.method}(${plot.source}, ${plot.period})`;
    lines.push(
      `${fn}(${body}, { color: ${JSON.stringify(plot.color)}, width: ${plot.width}, title: ${JSON.stringify(plot.name)} });`,
    );
  }
  return lines.join("\n");
}
