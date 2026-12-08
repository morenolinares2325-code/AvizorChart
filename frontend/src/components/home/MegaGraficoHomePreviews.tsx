"use client";

import Link from "next/link";
import { ChartLine, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fetchCandles, type CandlePayload } from "@/lib/marketApi";
import { CARD_HOME_COOKIE } from "@/lib/uiClasses";

const CARD_CLASS = CARD_HOME_COOKIE;

const ASSETS = [
  { symbol: "^GSPC", label: "S&P 500", venue: "Índices · perfil 1D" },
  { symbol: "^IXIC", label: "Nasdaq", venue: "Índices · perfil 1D" },
  { symbol: "EURUSD=X", label: "EUR/USD", venue: "Forex · perfil 1D" },
  { symbol: "BTC-USD", label: "Bitcoin", venue: "Cripto · perfil 1D" },
] as const;

const POINTS_ON_CHART = 64;
const PROFILE_BINS = 22;
const INTERVAL = "1d" as const;
const PERIOD = "6mo";

function Shimmer() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[.035] to-transparent transition-transform duration-500 group-hover:translate-x-full"
    />
  );
}

function formatLast(symbol: string, value: number): string {
  if (symbol.includes("EUR") || symbol.includes("=X")) {
    return value.toFixed(4);
  }
  if (symbol.includes("BTC")) {
    return value.toLocaleString("es-ES", { maximumFractionDigits: 0 });
  }
  return value.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatChange(pct: number): string {
  const sign = pct >= 0 ? "+" : "−";
  return `${sign}${Math.abs(pct).toFixed(2)}%`;
}

function MiniDailyMarketProfile({
  id,
  values,
  volumes,
  bullish,
}: {
  id: string;
  values: [number, number, number, number][];
  volumes: number[];
  bullish: boolean;
}) {
  const { pathLine, pathArea, profileBars, gridYs } = useMemo(() => {
    const slice = values.slice(-POINTS_ON_CHART);
    const volSlice = volumes.slice(-POINTS_ON_CHART);
    if (slice.length < 2) {
      return { pathLine: "", pathArea: "", profileBars: [] as { y: number; w: number; h: number }[], gridYs: [] as number[] };
    }

    const width = 360;
    const height = 100;
    const padL = 4;
    const padR = 4;
    const padT = 6;
    const padB = 8;
    const profileColW = 52;
    const chartW = width - padL - padR - profileColW - 6;
    const chartH = height - padT - padB;

    const closes = slice.map((b) => b[1]);
    const lows = slice.map((b) => b[2]);
    const highs = slice.map((b) => b[3]);
    let yMin = Math.min(...lows);
    let yMax = Math.max(...highs);
    const span = yMax - yMin || 1;
    yMin -= span * 0.04;
    yMax += span * 0.04;

    const xAt = (i: number) => padL + (i / (slice.length - 1)) * chartW;
    const yAt = (p: number) => padT + chartH - ((p - yMin) / (yMax - yMin)) * chartH;

    const pts = closes.map((c, i) => ({ x: xAt(i), y: yAt(c) }));
    const line = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ");
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(2)} ${(padT + chartH).toFixed(2)} L ${pts[0].x.toFixed(2)} ${(padT + chartH).toFixed(2)} Z`;

    const hist = new Array(PROFILE_BINS).fill(0) as number[];
    for (let i = 0; i < slice.length; i += 1) {
      const [open, close, low, high] = slice[i];
      const typical = (open + close + low + high) / 4;
      const t = (typical - yMin) / (yMax - yMin);
      const bin = Math.min(PROFILE_BINS - 1, Math.max(0, Math.floor(t * PROFILE_BINS)));
      hist[bin] += volSlice[i] ?? 0;
    }
    const maxVol = Math.max(...hist, 1);
    const binH = chartH / PROFILE_BINS;
    const profileX0 = padL + chartW + 8;
    const profileBars = hist.map((v, bi) => {
      const barW = (v / maxVol) * (profileColW - 4);
      const y = padT + chartH - (bi + 1) * binH;
      return { y, w: barW, h: Math.max(1.5, binH - 1) };
    });

    const gridYs = [0.25, 0.5, 0.75].map((t) => padT + chartH * t);

    return { pathLine: line, pathArea: area, profileBars, gridYs, width, height, profileX0 };
  }, [values, volumes]);

  const stroke = bullish ? "#34d399" : "#fb7185";
  const fillId = `mp-fill-${id}`;

  if (!pathLine) {
    return <div className="mt-3 h-[100px] rounded-lg bg-white/[0.03]" />;
  }

  const width = 360;
  const height = 100;
  const profileX0 = width - 56;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="mt-3 h-[100px] w-full"
      role="img"
      aria-label="Perfil bursátil diario"
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={0.32} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0.02} />
        </linearGradient>
      </defs>

      {gridYs.map((gy, i) => (
        <line
          key={i}
          x1={4}
          y1={gy}
          x2={profileX0 - 4}
          y2={gy}
          stroke="rgba(110,110,168,0.22)"
          strokeWidth={0.6}
          strokeDasharray="3 4"
        />
      ))}

      {profileBars.map((bar, i) => (
        <rect
          key={i}
          x={profileX0 + (52 - bar.w)}
          y={bar.y}
          width={bar.w}
          height={bar.h}
          fill="rgba(208,212,248,0.22)"
          rx={0.5}
        />
      ))}

      <path d={pathArea} fill={`url(#${fillId})`} />
      <path d={pathLine} fill="none" stroke={stroke} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
      <line x1={4} y1={height - 8} x2={width - 4} y2={height - 8} stroke="rgba(110,110,168,0.35)" strokeWidth={0.5} />
    </svg>
  );
}

type CardState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; payload: CandlePayload };

function PreviewCard({
  asset,
  state,
}: {
  asset: (typeof ASSETS)[number];
  state: CardState;
}) {
  const ready = state.status === "ready";
  const up = ready ? state.payload.changePct >= 0 : true;
  const last = ready ? formatLast(asset.symbol, state.payload.last) : "—";
  const change = ready ? formatChange(state.payload.changePct) : "—";
  const bullishTrend =
    ready && state.payload.values.length >= 2
      ? state.payload.values[state.payload.values.length - 1][1] >= state.payload.values[0][1]
      : up;

  return (
    <Link href={`/grafico?symbol=${encodeURIComponent(asset.symbol)}`} className={`${CARD_CLASS} block`}>
      <Shimmer />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-[#8a7a60]">{asset.venue}</p>
          <h3 className="mt-1 text-lg font-bold tracking-tight text-[#2a2418]">{asset.label}</h3>
        </div>
        <ChartLine className="h-5 w-5 text-[#1a56a0]/50" aria-hidden />
      </div>

      <p className="mt-3 font-mono text-2xl tabular-nums text-[#2a2418]">{last}</p>
      <p className={`mt-1 text-sm font-semibold ${up ? "text-bull" : "text-bear"}`}>{change}</p>

      <div className="relative mt-1 min-h-[100px]">
        {state.status === "loading" ? (
          <div className="flex h-[100px] items-center justify-center gap-2 rounded-lg border border-[#ddd8c4]/50 bg-[var(--panel)] text-xs text-[#9a8a70]">
            <Loader2 className="h-4 w-4 animate-spin text-[#1a56a0]/60" />
            Cargando perfil 1D…
          </div>
        ) : null}
        {state.status === "error" ? (
          <div className="flex h-[100px] items-center justify-center rounded-lg border border-dashed border-[#ddd8c4]/60 bg-[var(--panel)] px-3 text-center text-[11px] text-[#9a8a70]">
            Sin datos — abre el Mega Gráfico con el backend activo
          </div>
        ) : null}
        {ready ? (
          <MiniDailyMarketProfile
            id={asset.symbol.replace(/[^a-zA-Z0-9]/g, "")}
            values={state.payload.values}
            volumes={state.payload.volumes}
            bullish={bullishTrend}
          />
        ) : null}
      </div>

      <p className="mt-3 text-[10px] uppercase tracking-wider text-zinc-600">Línea de cierre + volumen por precio</p>
      <p className="mt-1 text-xs text-[#9a8a70] transition group-hover:text-[#1a56a0]">Abrir en Mega Gráfico →</p>
    </Link>
  );
}

export function MegaGraficoHomePreviews() {
  const [states, setStates] = useState<Record<string, CardState>>(() =>
    Object.fromEntries(ASSETS.map((a) => [a.symbol, { status: "loading" as const }])),
  );

  useEffect(() => {
    const ac = new AbortController();

    void (async () => {
      await Promise.all(
        ASSETS.map(async (asset) => {
          try {
            const payload = await fetchCandles(asset.symbol, INTERVAL, ac.signal, PERIOD);
            setStates((prev) => ({ ...prev, [asset.symbol]: { status: "ready", payload } }));
          } catch {
            if (!ac.signal.aborted) {
              setStates((prev) => ({ ...prev, [asset.symbol]: { status: "error" } }));
            }
          }
        }),
      );
    })();

    return () => ac.abort();
  }, []);

  return (
    <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {ASSETS.map((asset) => (
        <PreviewCard key={asset.symbol} asset={asset} state={states[asset.symbol] ?? { status: "loading" }} />
      ))}
    </div>
  );
}
