"use client";

interface TradingBattleEquityChartProps {
  seriesA: number[];
  seriesB: number[];
  labelA: string;
  labelB: string;
}

export function TradingBattleEquityChart({
  seriesA,
  seriesB,
  labelA,
  labelB,
}: TradingBattleEquityChartProps) {
  const w = 360;
  const h = 120;
  const pad = 8;
  const all = [...seriesA, ...seriesB];
  const min = Math.min(...all) - 1;
  const max = Math.max(...all) + 1;

  function toPath(values: number[], color: string, key: string) {
    if (values.length < 2) return null;
    const pts = values.map((v, i) => {
      const x = pad + (i / (values.length - 1)) * (w - pad * 2);
      const y = pad + (1 - (v - min) / (max - min)) * (h - pad * 2);
      return `${x},${y}`;
    });
    return (
      <polyline
        key={key}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(" ")}
      />
    );
  }

  return (
    <figure className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3">
      <figcaption className="mb-2 flex flex-wrap gap-4 text-[10px] uppercase tracking-wider text-zinc-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-bull" aria-hidden />
          {labelA}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden />
          {labelB}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="Curvas de capital comparativas">
        <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="#3f3f46" strokeWidth={1} />
        {toPath(seriesA, "#22c55e", "a")}
        {toPath(seriesB, "#38bdf8", "b")}
      </svg>
    </figure>
  );
}
