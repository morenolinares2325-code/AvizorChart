/** Adapts Pine so oakscript compiles: rewrite unsupported calls, never leave the user looping. */

export function adaptPineForOak(source: string): { source: string; note: string } {
  let next = source.replace(/\r\n/g, "\n");
  const notes: string[] = [];

  const inrange = next.replace(
    /\b(?:ta\.)?in_?range\s*\(([^,()]+),\s*([^,()]+),\s*([^()]+)\)/gi,
    "(($1) >= math.min($2, $3) and ($1) <= math.max($2, $3))",
  );
  if (inrange !== next) {
    notes.push("inRange → comparación nativa");
    next = inrange;
  }

  next = next.replace(/\bplot\s*\(\s*direction\s*[,)]/gi, (hit) => {
    notes.push("plot(direction) omitido");
    return hit.replace("plot", "plot(na) //");
  });

  if (!/\bplot(?:shape|char)?\s*\(/i.test(next) && next.trim()) {
    const names = [...next.matchAll(/^([A-Za-z_]\w*)\s*:?=\s*/gim)]
      .map((hit) => hit[1])
      .filter((name) => name && !/^(len|length|factor|atrPeriod|direction)$/i.test(name));
    const unique = [...new Set(names)].slice(0, 4);
    const plots =
      unique.length > 0
        ? unique.map((name) => `plot(${name}, title="${name}", color=color.lime)`).join("\n")
        : `plot(close, title="Serie", color=color.lime)`;
    if (!/indicator\s*\(/i.test(next)) {
      next = `//@version=6\nindicator("Indicador Pine", overlay=true)\n${next.trim()}\n`;
    }
    next = `${next.trim()}\n${plots}\n`;
    notes.push("plot() añadido");
  }

  return { source: next.trim(), note: notes.join(" · ") };
}
