import type {
  AlertCompare,
  AlertConditionOption,
  AlertCustomRule,
  AlertSide,
} from "@/components/chart/chartAlertTypes";
import { indicatorLabel, lciEntry } from "@/components/chart/lciMaster";

const BUY_HINT = /bull|buy|long|oversold|cross(?:ed|ing)?\s*(up|above)|turns?\s*green|up\s*trend|alcista|sobreventa|cruce\s*alcista|change\s*to\s*green/i;
const SELL_HINT = /bear|sell|short|overbought|cross(?:ed|ing)?\s*(down|below)|turns?\s*red|down\s*trend|bajista|sobrecompra|cruce\s*bajista|change\s*to\s*red/i;

export function conditionsForIndicator(indicatorId: string): AlertConditionOption[] {
  const entry = lciEntry(indicatorId);
  if (!entry) {
    return [];
  }
  const native = (entry.alertConditions ?? []).map((item, index) => {
    const side = inferSide(item.title, index);
    return {
      id: `native:${item.id}`,
      label: item.title,
      side,
      kind: "native" as const,
      nativeId: item.id,
    };
  });
  return unique([...native, ...genericConditions(indicatorId)]);
}

export function findCondition(indicatorId: string, conditionId: string): AlertConditionOption | undefined {
  return conditionsForIndicator(indicatorId).find((item) => item.id === conditionId);
}

export function plotsForIndicator(indicatorId: string): Array<{ id: string; label: string }> {
  const entry = lciEntry(indicatorId);
  if (!entry) {
    return [];
  }
  return (entry.plotConfig ?? [])
    .filter((plot) => plot.display !== "none" && !/^plot$/i.test(plot.title || "") && plot.id !== "bodyMiddle")
    .map((plot) => ({ id: plot.id, label: plot.title || plot.id }));
}

export function customConditionLabel(rule: AlertCustomRule, side: AlertSide): string {
  return `${side.toUpperCase()} si ${rule.plotLabel} ${compareLabel(rule.compare)} ${rule.level}`;
}

export function buildCustomCondition(side: AlertSide, rule: AlertCustomRule): AlertConditionOption {
  return {
    id: `custom:${side}:${rule.plot}:${rule.compare}:${rule.level}`,
    label: customConditionLabel(rule, side),
    side,
    kind: "compare",
    plot: rule.plot,
    level: rule.level,
    compare: rule.compare,
  };
}

export function compareLabel(compare: AlertCompare): string {
  if (compare === "below") {
    return "está por debajo de";
  }
  if (compare === "above") {
    return "está por encima de";
  }
  if (compare === "cross_above") {
    return "cruza al alza";
  }
  return "cruza a la baja";
}

export function activeIndicatorOptions(ids: string[]): Array<{ id: string; label: string; count: number }> {
  return ids.map((id) => ({
    id,
    label: indicatorLabel(id),
    count: conditionsForIndicator(id).length,
  }));
}

function genericConditions(indicatorId: string): AlertConditionOption[] {
  const entry = lciEntry(indicatorId);
  if (!entry) {
    return [];
  }
  const plots = (entry.plotConfig ?? []).filter(
    (plot) => plot.display !== "none" && !/^plot$/i.test(plot.title || "") && plot.id !== "bodyMiddle",
  );
  const hlines = (entry.hlineConfig ?? []).filter((line) => typeof line.price === "number");
  const options: AlertConditionOption[] = [];
  const primary = plots[0];
  const secondary = plots[1];
  const hist = plots.find((plot) => plot.style === "histogram" || plot.style === "columns");
  const bounded = hlines.some((line) => {
    const price = Number(line.price);
    return price > 0 && price < 100;
  });

  if (entry.overlay && primary) {
    options.push(
      rule("price", "buy", `Precio cruza por encima de ${primary.title || primary.id}`, {
        plot: primary.id,
      }),
      rule("price", "sell", `Precio cruza por debajo de ${primary.title || primary.id}`, {
        plot: primary.id,
      }),
    );
  }

  if (hist) {
    options.push(
      rule("zero", "buy", `${hist.title || hist.id} cruza por encima de 0`, { plot: hist.id }),
      rule("zero", "sell", `${hist.title || hist.id} cruza por debajo de 0`, { plot: hist.id }),
      rule("hist", "buy", `${hist.title || hist.id} cambia a verde / sube`, { plot: hist.id }),
      rule("hist", "sell", `${hist.title || hist.id} cambia a rojo / baja`, { plot: hist.id }),
    );
  } else if (primary && !bounded) {
    options.push(
      rule("zero", "buy", `${primary.title || primary.id} cruza por encima de 0`, { plot: primary.id }),
      rule("zero", "sell", `${primary.title || primary.id} cruza por debajo de 0`, { plot: primary.id }),
    );
  }

  if (primary && secondary && primary.id !== secondary.id) {
    options.push(
      rule("cross", "buy", `${primary.title || primary.id} cruza por encima de ${secondary.title || secondary.id}`, {
        plot: primary.id,
        plot2: secondary.id,
      }),
      rule("cross", "sell", `${primary.title || primary.id} cruza por debajo de ${secondary.title || secondary.id}`, {
        plot: primary.id,
        plot2: secondary.id,
      }),
    );
  }

  if (primary) {
    const lows = hlines.filter((line) => Number(line.price) < 50);
    const highs = hlines.filter((line) => Number(line.price) >= 50);
    for (const line of lows) {
      const level = Number(line.price);
      options.push(
        rule("threshold", "buy", `${primary.title || primary.id} cruza al alza ${level}`, {
          plot: primary.id,
          level,
        }),
      );
    }
    for (const line of highs) {
      const level = Number(line.price);
      options.push(
        rule("threshold", "sell", `${primary.title || primary.id} cruza a la baja ${level}`, {
          plot: primary.id,
          level,
        }),
      );
    }
  }

  return unique(options);
}

function rule(
  kind: AlertConditionOption["kind"],
  side: AlertSide,
  label: string,
  extra: Partial<AlertConditionOption>,
): AlertConditionOption {
  return {
    id: `${kind}:${side}:${extra.plot ?? ""}:${extra.plot2 ?? ""}:${extra.level ?? ""}`,
    label,
    side,
    kind,
    ...extra,
  };
}

function inferSide(title: string, index: number): AlertSide {
  if (BUY_HINT.test(title) && !SELL_HINT.test(title)) {
    return "buy";
  }
  if (SELL_HINT.test(title) && !BUY_HINT.test(title)) {
    return "sell";
  }
  return index % 2 === 0 ? "buy" : "sell";
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function unique(items: AlertConditionOption[]): AlertConditionOption[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id) || seen.has(normalize(item.label))) {
      return false;
    }
    seen.add(item.id);
    seen.add(normalize(item.label));
    return true;
  });
}
