import type { BuiltIndicator } from "@/components/chart/chartIndicatorBuilder";
import { newBuiltId } from "@/components/chart/chartIndicatorBuilder";

function figureType(plot: BuiltIndicator): "line" | "bar" {
  if (plot.style === "hist" || plot.style === "bar") return "bar";
  return "line";
}

function methodHead(plot: BuiltIndicator): string {
  if (plot.method === "raw") return plot.source || "close";
  if (plot.method === "bb_upper") return "bbUpper";
  if (plot.method === "bb_lower") return "bbLower";
  if (plot.method === "macd_signal") return "macdSignal";
  if (plot.method === "macd_hist") return "macdHist";
  if (plot.method === "signal_buy" || plot.method === "signal_sell") return "close";
  return plot.method;
}

function emitCall(plot: BuiltIndicator): string {
  if (plot.method === "signal_buy") {
    return `signalBuy({ title: ${JSON.stringify(plot.name)}, color: ${JSON.stringify(plot.color)} });`;
  }
  if (plot.method === "signal_sell") {
    return `signalSell({ title: ${JSON.stringify(plot.name)}, color: ${JSON.stringify(plot.color)} });`;
  }
  const target = plot.pane === "pane" ? "pane" : "overlay";
  const head = methodHead(plot);
  const src = plot.source || "close";
  const period = plot.period || 14;
  const style = figureType(plot) === "bar" ? `, style: "hist"` : "";
  const inner = RAW_FN.has(head) ? head : `${head}(${src}, ${period})`;
  return `${target}(${inner}, { title: ${JSON.stringify(plot.name)}, color: ${JSON.stringify(plot.color)}, width: ${plot.width}${style} });`;
}

const RAW_FN = new Set(["close", "open", "high", "low", "hl2", "hlc3", "volume", "raw"]);

/** Emits overlay()/pane() for the LW MegaChart. klinecharts registerIndicator is no longer used. */
export function emitKlineIndicatorSource(name: string, plots: BuiltIndicator[]): string {
  const title = name.trim() || "Indicador";
  if (plots.length === 0) {
    return `// ${title}: sin series reconocidas. Ajusta el origen y vuelve a traducir.\n`;
  }
  return [
    `export const name = ${JSON.stringify(title)};`,
    `// Osciladores en subpanel lightweight-charts. El Builder sigue en ECharts.`,
    ``,
    ...plots.map(emitCall),
    ``,
  ].join("\n");
}

export function parseKlineRegister(source: string, nameHint = ""): BuiltIndicator[] {
  const plots: BuiltIndicator[] = [];
  const short =
    nameHint.trim() ||
    source.match(/shortName:\s*["']([^"']+)["']/)?.[1] ||
    source.match(/name:\s*["']([^"']+)["']/)?.[1] ||
    "Indicador";
  const pane: BuiltIndicator["pane"] = /IndicatorSeries\.Normal/.test(source) ? "pane" : "overlay";
  const figureRe = /\{\s*key:\s*["']([^"']+)["'][^}]*type:\s*["'](\w+)["']/g;
  let hit: RegExpExecArray | null;
  const period = Number(source.match(/const period = (\d+)/)?.[1] ?? source.match(/ema\([^,]+,\s*(\d+)/i)?.[1] ?? 21);
  while ((hit = figureRe.exec(source))) {
    const key = hit[1].toLowerCase();
    const type = hit[2];
    const method =
      key.includes("rsi")
        ? "rsi"
        : key.includes("atr")
          ? "atr"
          : key.includes("sma")
            ? "sma"
            : key.includes("buy")
              ? "signal_buy"
              : key.includes("sell")
                ? "signal_sell"
                : key.includes("roc")
                  ? "roc"
                  : /ema|macd/.test(key)
                    ? "ema"
                    : type === "circle"
                      ? "signal_buy"
                      : "sma";
    plots.push({
      id: newBuiltId(),
      name: hit[1],
      enabled: true,
      source: "close",
      method,
      period: Number.isFinite(period) ? period : 21,
      color: method === "signal_sell" ? "#FF3366" : "#00FF66",
      width: 1.4,
      pane: method === "rsi" || method === "roc" ? "pane" : pane,
      style: type === "bar" ? "hist" : "line",
    });
  }
  if (plots.length === 0 && /registerIndicator\s*\(/.test(source)) {
    plots.push({
      id: newBuiltId(),
      name: short,
      enabled: true,
      source: "close",
      method: /rsi/i.test(source) ? "rsi" : /atr/i.test(source) ? "atr" : /sma/i.test(source) ? "sma" : "ema",
      period: Number.isFinite(period) ? period : 21,
      color: "#00FF66",
      width: 1.4,
      pane: /rsi|IndicatorSeries\.Normal/i.test(source) ? "pane" : "overlay",
    });
  }
  return plots;
}

export function validateKlineSource(source: string): { ok: true } | { ok: false; error: string } {
  if (!source.trim()) {
    return { ok: false, error: "El código generado está vacío." };
  }
  if (/\b(overlay|pane|signalBuy|signalSell)\s*\(/.test(source)) {
    return { ok: true };
  }
  try {
    const stripped = source
      .replace(/^import[\s\S]*?from\s+["'][^"']+["'];?/gm, "")
      .replace(/IndicatorSeries\.(Price|Normal|Volume)/g, '"$1"')
      .replace(/LineType\.(Solid|Dashed)/g, '"$1"');
    const fn = new Function(
      "registerIndicator",
      "IndicatorSeries",
      "LineType",
      `${stripped}\nreturn true;`,
    );
    fn(
      () => "ok",
      { Price: "price", Normal: "normal", Volume: "volume" },
      { Solid: "solid", Dashed: "dashed" },
    );
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
}
