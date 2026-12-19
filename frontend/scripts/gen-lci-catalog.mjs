import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dts = fs.readFileSync(
  path.join(root, "node_modules/lightweight-charts-indicators/dist/index.d.ts"),
  "utf8",
);
const re =
  /export \{ (\w+), calculate as \w+ \} from '\.\/(standard|community|candlestick)\/([^']+)'/g;

function titleFrom(id, name) {
  const raw = name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/_/g, " ")
    .trim();
  return raw || id;
}

function groupOf(folder, id) {
  const token = `${folder} ${id}`.toLowerCase();
  if (
    /candlestick|fractal|pivot|fib|support|resist|order.?block|fvg|fair.?value|zigzag|pattern|killzone|ict|sr\b/.test(
      token,
    )
  ) {
    return "sr";
  }
  if (/volume|obv|vwap|mfi|cmf|flow|delta|cvd|klinger|force|emv|pvt/.test(token)) {
    return "flow";
  }
  if (/volatil|atr|bollinger|bb\b|stddev|hv\b|squeeze|ulcer|natr|mass/.test(token)) {
    return "vol";
  }
  if (
    /rsi|macd|stoch|cci|roc|mom|osc|tsi|trix|adx|ao\b|fisher|aroon|vortex|kst|ppo|schaff|connors|dpo|cmo|will/.test(
      token,
    )
  ) {
    return "osc";
  }
  return "trend";
}

function methodOf(id, group) {
  const token = id.toLowerCase();
  if (/supertrend|chandelier|ut.?bot|half.?trend|alpha.?trend|follow.?line|ott|coral/.test(token)) {
    return { method: "supertrend", steps: true, period: 10, mult: 3 };
  }
  if (/keltner/.test(token)) return { method: "keltner", steps: true, period: 20, mult: 1.5 };
  if (/donchian/.test(token)) return { method: "donchian", steps: true, period: 20 };
  if (/bollinger|bbands|\bbb\b|envelope/.test(token)) return { method: "bb", steps: true, period: 20, mult: 2 };
  if (/ichimoku/.test(token)) return { method: "ichimoku", period: 9, period2: 26, period3: 52 };
  if (/alligator/.test(token)) return { method: "alligator", period: 13, period2: 8, period3: 5 };
  if (/psar|parabolic/.test(token)) return { method: "psar", step: 0.02, max: 0.2, dots: true };
  if (/\brsi\b|connors|laguerre|premier|qqe/.test(token)) return { method: "rsi", period: 14 };
  if (/macd|wavetrend|impulse/.test(token)) return { method: "macd", period: 12, period2: 26, period3: 9 };
  if (/stoch/.test(token)) return { method: "stoch", period: 14, period2: 3 };
  if (/\bcci\b/.test(token)) return { method: "cci", period: 20 };
  if (/\batr\b/.test(token)) return { method: "atr", period: 14 };
  if (/adx|dmi/.test(token)) return { method: "adx", period: 14 };
  if (/\bobv\b/.test(token)) return { method: "obv" };
  if (/vwap/.test(token)) return { method: "vwap" };
  if (/\bmfi\b/.test(token)) return { method: "mfi", period: 14 };
  if (/\bcmf\b|chaikin.?m/.test(token)) return { method: "cmf", period: 20 };
  if (/pivot|camarilla|woodie|demark/.test(token)) return { method: "pivots", steps: true };
  if (/fib/.test(token)) return { method: "fib_auto", steps: true };
  if (/fractal/.test(token)) return { method: "fractals", dots: true };
  if (/\bhma\b|hull/.test(token)) return { method: "hma", period: 21 };
  if (/\btema\b/.test(token)) return { method: "tema", period: 21 };
  if (/\bdema\b/.test(token)) return { method: "dema", period: 21 };
  if (/\bwma\b/.test(token)) return { method: "wma", period: 20 };
  if (/\bvwma\b/.test(token)) return { method: "vwma", period: 20 };
  if (/\balma\b/.test(token)) return { method: "alma", period: 9 };
  if (/zlema|zlsma/.test(token)) return { method: "zlema", period: 21 };
  if (/\bsma\b/.test(token)) return { method: "sma", period: 20 };
  if (/\bema\b|t3|mcginley|kama|linreg|lsma/.test(token)) return { method: "ema", period: 21 };
  if (group === "osc") return { method: "rsi", period: 14 };
  if (group === "vol") return { method: "atr", period: 14 };
  if (group === "flow") return { method: "obv" };
  if (group === "sr") return { method: "prev_hl", steps: true };
  return { method: "ema", period: 21 };
}

const colors = {
  trend: "#2962ff",
  osc: "#0ecb81",
  vol: "#f6465d",
  flow: "#848e9c",
  sr: "#2962ff",
};

const seen = new Set();
const items = [];
let hit;
while ((hit = re.exec(dts))) {
  const [, name, folder, slug] = hit;
  const id = slug.replace(/[^a-z0-9-]/gi, "-");
  if (seen.has(id)) continue;
  if (folder === "community" && items.length >= 446) continue;
  seen.add(id);
  const group = groupOf(folder, `${slug} ${name}`);
  const extra = methodOf(`${slug} ${name}`, group);
  const pane = group === "trend" || group === "sr" || extra.method === "vwap" || extra.method === "bb" ? "overlay" : extra.method === "supertrend" || extra.method === "keltner" || extra.method === "donchian" || extra.method === "ichimoku" || extra.method === "alligator" || extra.method === "psar" || extra.method === "ema" || extra.method === "sma" || extra.method === "wma" || extra.method === "hma" || extra.method === "tema" || extra.method === "dema" || extra.method === "alma" || extra.method === "zlema" || extra.method === "vwma" || extra.method === "prev_hl" || extra.method === "fib_auto" || extra.method === "pivots" || extra.method === "fractals" ? "overlay" : "osc";
  items.push({
    id,
    label: titleFrom(id, name),
    group,
    method: extra.method,
    pane,
    color: colors[group],
    color2: group === "trend" || extra.steps ? "#f6465d" : undefined,
    ...extra,
  });
  if (folder !== "community" && folder !== "standard") {
    /* candlestick */
  }
}

const standard = items.filter((_, i, all) => true);
const trimmed = items.slice(0, 446);
const out = path.join(root, "src/components/chart/lciCatalogData.ts");
const body = `/* generated from lightweight-charts-indicators — ${trimmed.length} indicadores */\nexport const LCI_CATALOG_ITEMS = ${JSON.stringify(trimmed, null, 2)} as const;\n`;
fs.writeFileSync(out, body);
console.log(`wrote ${trimmed.length} items to ${out}`);
