"use client";

import Image from "next/image";
import {
  Activity,
  ChevronDown,
  Download,
  Plus,
  Radio,
  Search,
  Settings2,
  Shield,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { groupLabel, searchChartUniverse } from "@/lib/chartUniverse";
import { IMMERSIVE_MARK_HEIGHT_CLASS, PL_IMMERSIVE } from "@/lib/immersiveChrome";

const MT5_EA_DOWNLOAD  = "/downloads/AvizorBot.mq5";

const inputClass =
  "w-full rounded-lg border border-[#2a3d5c] bg-[#0a1220] px-2.5 py-1.5 font-mono text-xs text-[#e8f2ff] shadow-[inset_0_1px_0_rgba(126,178,255,0.06)] outline-none transition focus:border-[#7EB2FF] focus:ring-2 focus:ring-[#7EB2FF]/25";

function EditorSection({
  title,
  icon: Icon,
  accent,
  pendingEdit,
  children,
}: {
  title: string;
  icon: typeof Settings2;
  accent: string;
  pendingEdit?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`border-b border-[#1E2A3A] bg-gradient-to-br from-[#101a2a]/90 to-[#0b1018] p-4 transition-shadow ${
        pendingEdit
          ? "border-[#FFB347]/50 bg-gradient-to-br from-[#1f1808]/95 to-[#12100a] shadow-[inset_0_0_0_1px_rgba(255,179,71,0.35),0_0_24px_rgba(255,179,71,0.08)] ring-1 ring-[#FFB347]/40"
          : ""
      }`}
    >
      <h3 className={`mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] ${accent}`}>
        <span className={`flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-white/[0.04] ${accent}`}>
          <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
        </span>
        {title}
      </h3>
      {children}
    </div>
  );
}

/* ─── tipos ──────────────────────────────────────────────── */
type CardState = "open-profit" | "open-loss" | "automated" | "inactive";

interface AssetCard {
  id: string;
  pair: string;
  state: CardState;
  signal: "BUY" | "SELL" | "WAIT" | "SCANNING";
  pnl?: number;
  pnlPct?: number;
  entry?: number;
  lot?: number;
  elapsed?: string;
  sl?: number;
  tp?: number;
  /** Dictamen breve del desk (p. ej. postura operativa). */
  deskVerdict?: string;
  agentMsg: string;
  suggestion?: string;
  /** Etiqueta de clase (Forex, Índice, acción USA, etc.) */
  assetClass?: string;
  tpRatio: number;
  /** Timeframe de scan asignado al enviar desde el editor. */
  scanTf?: string;
  /** Cotización mock para la fase previa a señal. */
  marketLast?: number;
  marketChgPct?: number;
  marketSpread?: number;
}

function seedFromPair(pair: string): number {
  let h = 0;
  for (let i = 0; i < pair.length; i++) h = (h * 31 + pair.charCodeAt(i)) >>> 0;
  return h;
}

/** Valores neutros de mercado hasta que el scanner reporte señal. */
function mockMarketState(pair: string): Pick<AssetCard, "marketLast" | "marketChgPct" | "marketSpread"> {
  const h = seedFromPair(pair);
  const isForex = /^[A-Z]{6}$/.test(pair);
  const last = isForex
    ? Math.round((0.85 + (h % 4500) / 10000) * 100000) / 100000
    : Math.round((12 + (h % 4800) / 10) * 100) / 100;
  const chgPct = Math.round(((h % 161) - 80) / 20) / 10;
  const spread = isForex ? Math.round((8 + (h % 12)) / 10) / 10 : Math.round((2 + (h % 8)) / 100);
  return { marketLast: last, marketChgPct: chgPct, marketSpread: spread };
}

function cardScanCycleLabel(card: AssetCard): string {
  const tf = card.scanTf ?? "H4";
  const opt = TF_OPTIONS.find((t) => t.value === tf);
  return opt?.cycle.toLowerCase() ?? "cada ciclo configurado";
}

function cardAwaitingSignal(card: AssetCard): boolean {
  const inTrade = card.state === "open-profit" || card.state === "open-loss";
  if (inTrade) return false;
  return card.signal === "SCANNING" || card.signal === "WAIT";
}

function cardAnalystActive(card: AssetCard): boolean {
  if (card.state === "open-profit" || card.state === "open-loss") return true;
  return card.signal === "BUY" || card.signal === "SELL";
}

function formatQuoteLast(pair: string, last: number): string {
  if (/^[A-Z]{6}$/.test(pair)) return last.toFixed(5);
  if (last >= 100) return last.toFixed(2);
  return last.toFixed(2);
}

type InstrumentDraft = {
  pair: string;
  assetClass?: string;
};

const TF_OPTIONS = [
  { value: "H2",  label: "H2 — 2 horas",  cycle: "Cada 2 horas",  min: 120 },
  { value: "H4",  label: "H4 — 4 horas",  cycle: "Cada 4 horas",  min: 240 },
  { value: "H6",  label: "H6 — 6 horas",  cycle: "Cada 6 horas",  min: 360 },
  { value: "H8",  label: "H8 — 8 horas",  cycle: "Cada 8 horas",  min: 480 },
  { value: "H12", label: "H12 — 12 horas", cycle: "Cada 12 horas", min: 720 },
  { value: "D1",  label: "D1 — Diario",   cycle: "Una vez al día", min: 1440 },
];

const INITIAL_CARDS: AssetCard[] = [
  {
    id: "eurusd", pair: "EURUSD", state: "open-profit", signal: "BUY",
    pnl: 47.20, pnlPct: 0.8, entry: 1.0842, lot: 0.08, elapsed: "2h 14m",
    sl: 1.0790, tp: 1.0920,
    deskVerdict: "Mantener exposición",
    agentMsg:
      "Tras el empleo US en línea, el EUR recupera en sesión europea con flujos defensivos al dólar en retroceso. El desk mantiene visión constructiva en el cruce mientras el soporte estructural de Londres aguante; riesgo evento limitado hasta actas Fed.",
    tpRatio: 2.0,
  },
  {
    id: "usdjpy", pair: "USDJPY", state: "open-loss", signal: "SELL",
    pnl: -12.40, pnlPct: -0.2, entry: 149.82, lot: 0.06, elapsed: "4h 02m",
    sl: 150.45, tp: 148.90,
    deskVerdict: "Revisar objetivos",
    agentMsg:
      "Repricing gradual del yen por expectativas de normalización BoJ. El short sigue alineado con el marco macro, pero la consolidación intradía exige disciplina: conviene asegurar parcial antes del bloque de datos US.",
    suggestion: "Tomar parcial en 1.8R",
    tpRatio: 2.0,
  },
  {
    id: "gbpusd",
    pair: "GBPUSD",
    state: "automated",
    signal: "WAIT",
    deskVerdict: "Neutral",
    agentMsg: "",
    scanTf: "H4",
    ...mockMarketState("GBPUSD"),
    tpRatio: 2.0,
  },
  {
    id: "audusd",
    pair: "AUDUSD",
    state: "inactive",
    signal: "WAIT",
    deskVerdict: "Neutral",
    agentMsg: "",
    scanTf: "H4",
    ...mockMarketState("AUDUSD"),
    tpRatio: 2.0,
  },
];

type LogEntry = { time: string; type: "buy"|"sell"|"info"|"warn"; msg: string };

const PROP_FIRM_TEMPLATES = [
  { id: "custom", label: "Personalizada" },
  { id: "daily-pnl-cap", label: "Tope P&L diario" },
  { id: "static-dd", label: "Drawdown estático" },
  { id: "trailing-dd", label: "Drawdown trailing" },
] as const;

/* ─── componente principal ───────────────────────────────── */
export function AvizorBotPanel() {
  const [botOn, setBotOn]       = useState(false);
  const [cards, setCards]       = useState<AssetCard[]>(INITIAL_CARDS);
  const [tf, setTf]             = useState("H4");
  const [scanPairs, setScanPairs] = useState(40);
  const [maxSig, setMaxSig]     = useState(5);
  const [firmTemplate, setFirmTemplate] = useState<string>(PROP_FIRM_TEMPLATES[0].id);
  const [maxLoss, setMaxLoss]   = useState(3);
  const [maxGain, setMaxGain]   = useState(3);
  const [maxTotalDd, setMaxTotalDd] = useState(10);
  const [maxOpenPositions, setMaxOpenPositions] = useState(5);
  const [minSecs, setMinSecs]   = useState(120);
  const [weekendTrading, setWeekendTrading] = useState<"allowed" | "blocked">("blocked");
  const [newsBlackoutMins, setNewsBlackoutMins] = useState(15);
  const [saved, setSaved]       = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const [addPickerOpen, setAddPickerOpen] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [instrumentDraft, setInstrumentDraft] = useState<InstrumentDraft | null>(null);
  const addSearchRef = useRef<HTMLInputElement>(null);
  const [log, setLog]           = useState<LogEntry[]>([
    { time:"08:00", type:"buy",  msg:"EURUSD · entrada long según dictamen desk" },
    { time:"08:00", type:"info", msg:"Orden reflejada en seguimiento" },
    { time:"04:00", type:"sell", msg:"USDJPY · short macro BoJ · validado por analistas" },
    { time:"00:00", type:"warn", msg:"Reset diario · balance ref. actualizado" },
  ]);

  const addLog = (type: LogEntry["type"], msg: string) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    setLog(prev => [{ time, type, msg }, ...prev].slice(0, 14));
  };

  const tfInfo = TF_OPTIONS.find(t => t.value === tf) ?? TF_OPTIONS[0];

  const openCount  = cards.filter(c => c.state === "open-profit" || c.state === "open-loss").length;
  const totalPnl   = cards.reduce((s, c) => s + (c.pnl ?? 0), 0);
  const sigCount   = cards.filter(c => c.signal === "BUY" || c.signal === "SELL").length;

  const statBorderColor = (s: CardState) =>
    s === "open-profit" ? "border-l-[#00E5A0]" :
    s === "open-loss"   ? "border-l-[#FFB347]" :
    s === "automated"   ? "border-l-[#7EB2FF]" : "border-l-zinc-700";

  const pulseClass = (s: CardState) =>
    s === "open-profit" ? "shadow-[0_0_0_1px_rgba(0,229,160,0.2)]" :
    s === "open-loss"   ? "shadow-[0_0_0_1px_rgba(255,179,71,0.2)]" : "";

  const removeCard = (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    setExpandedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const toggleCardExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAllCards = () => setExpandedIds(new Set(cards.map((c) => c.id)));
  const collapseAllCards = () => setExpandedIds(new Set());

  const cardStateLabel = (state: CardState) =>
    state === "open-profit" || state === "open-loss"
      ? "EN OPERACIÓN"
      : state === "automated"
        ? "AUTO"
        : "INACTIVO";

  const signalLabel = (signal: AssetCard["signal"]) =>
    signal === "BUY"
      ? "BUY ▲"
      : signal === "SELL"
        ? "SELL ▼"
        : signal === "SCANNING"
          ? "SCAN…"
          : "WAIT";

  const applySuggestion = (id: string) => {
    setCards(prev => prev.map(c =>
      c.id === id ? { ...c, tpRatio: 1.8, suggestion: undefined } : c
    ));
    addLog("info", "Sugerencia del desk aplicada");
  };

  const addSuggestions = useMemo(() => {
    const q = addQuery.trim();
    if (q.length < 1) return [];
    return searchChartUniverse(q).slice(0, 8);
  }, [addQuery]);

  const normalizePair = (raw: string) => raw.trim().toUpperCase();

  const draftFromQuery = (raw: string): InstrumentDraft | null => {
    const q = raw.trim();
    if (!q) return null;
    const hits = searchChartUniverse(q);
    const qUp = normalizePair(q);
    const exact =
      hits.find((h) => normalizePair(h.ticker) === qUp) ??
      hits.find((h) => h.name.toUpperCase() === qUp) ??
      hits[0];
    const pair = normalizePair(exact?.ticker ?? q);
    if (!pair) return null;
    return {
      pair,
      assetClass: exact ? groupLabel(exact.group) : "Manual",
    };
  };

  const editorHasPendingWork = !!instrumentDraft || addQuery.trim().length > 0;

  const resolveDraftForSave = (): InstrumentDraft | null => {
    if (instrumentDraft) return instrumentDraft;
    return draftFromQuery(addQuery);
  };

  const stageInstrument = (rawTicker: string, assetClass?: string) => {
    const p = normalizePair(rawTicker);
    if (!p) return;
    if (cards.some((c) => c.pair === p)) {
      addLog("warn", `${p} ya está en seguimiento`);
      setAddQuery("");
      setAddPickerOpen(false);
      return;
    }
    setInstrumentDraft({ pair: p, assetClass });
    addLog("info", `${p} en edición · ajusta el editor y pulsa Guardar y enviar`);
    setAddQuery(p);
    setAddPickerOpen(false);
  };

  const clearInstrumentDraft = () => {
    if (!instrumentDraft) return;
    addLog("warn", `Edición de ${instrumentDraft.pair} cancelada`);
    setInstrumentDraft(null);
  };

  const commitDraftToTracking = (draft: InstrumentDraft): boolean => {
    const p = normalizePair(draft.pair);
    if (!p) return false;
    if (cards.some((c) => c.pair === p)) {
      addLog("warn", `${p} ya está en seguimiento`);
      setInstrumentDraft(null);
      setAddQuery("");
      return false;
    }
    const newCard: AssetCard = {
      id: `${p.replace(/[^a-z0-9]/gi, "").toLowerCase()}-${Date.now()}`,
      pair: p,
      assetClass: draft.assetClass ?? "Manual",
      state: "automated",
      signal: "SCANNING",
      deskVerdict: "Neutral",
      agentMsg: "",
      tpRatio: 2.0,
      scanTf: tf,
      ...mockMarketState(p),
    };
    setCards((prev) => [...prev, newCard]);
    setExpandedIds((prev) => new Set(prev).add(newCard.id));
    addLog("info", `${p} enviado al seguimiento · parámetros del editor aplicados`);
    setInstrumentDraft(null);
    setAddQuery("");
    setAddPickerOpen(false);
    return true;
  };

  const saveConfig = () => {
    const draft = resolveDraftForSave();
    if (draft) {
      commitDraftToTracking(draft);
    } else {
      addLog("info", "Configuración global guardada · parámetros enviados al EA");
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const toggleBot = () => {
    const next = !botOn;
    setBotOn(next);
    if (next) addLog("info", `Bot iniciado · escaneando ${cards.filter(c=>c.state!=="inactive").length} pares`);
    else      addLog("warn", "Bot detenido por el usuario");
  };

  /* ── colores señal ── */
  const signalStyle = (sig: string) => {
    if (sig === "BUY")      return "bg-[#00E5A0]/10 text-[#00E5A0] border border-[#00E5A0]/30";
    if (sig === "SELL")     return "bg-[#FF4560]/10 text-[#FF4560] border border-[#FF4560]/30";
    if (sig === "SCANNING") return "bg-[#7EB2FF]/10 text-[#7EB2FF] border border-[#7EB2FF]/30";
    return "bg-zinc-800 text-zinc-400 border border-zinc-700";
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#080C12] font-sans text-[#C8D8F0]">

      {/* ── HEADER ── */}
      <header
        className={`relative flex min-w-0 items-center justify-center overflow-hidden border-b border-[#1E2A3A] bg-gradient-to-r from-[#0a1220] via-[#0d1628] to-[#0a1524] pr-4 shadow-[0_4px_24px_rgba(0,0,0,0.35)] ${PL_IMMERSIVE} ${IMMERSIVE_MARK_HEIGHT_CLASS}`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_120%_at_50%_0%,rgba(126,178,255,0.1),transparent_55%)]"
          aria-hidden
        />
        <div className="relative z-[1] flex w-full max-w-3xl flex-wrap items-center justify-center gap-2 px-2 py-1.5 sm:gap-0">
          <div className="inline-flex items-center gap-2.5 rounded-xl border border-[#7EB2FF]/30 bg-[#0a1018]/90 px-2 py-1 shadow-[0_0_20px_rgba(126,178,255,0.08),inset_0_1px_0_rgba(158,201,255,0.08)] sm:rounded-r-none sm:border-r-0 sm:pr-3">
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[#7EB2FF]/35 bg-[#0a1018] shadow-[0_0_12px_rgba(126,178,255,0.15)]">
              <Image
                src="/brand/avizorbot.jpg"
                alt=""
                width={72}
                height={72}
                className="h-full w-full object-cover object-center"
                priority
              />
            </div>
            <h1 className="whitespace-nowrap text-base font-bold tracking-tight text-white sm:text-[17px]">
              Avizor<span className="text-[#7EB2FF]">BOT</span>
            </h1>
          </div>

          <span
            className="hidden h-9 w-px shrink-0 bg-gradient-to-b from-transparent via-[#7EB2FF]/35 to-transparent sm:block"
            aria-hidden
          />

          <div className="inline-flex items-center gap-2 rounded-xl border border-[#7EB2FF]/25 bg-[#0a1018]/75 p-1 shadow-[0_0_24px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.04)] sm:rounded-l-none sm:border-l-0 sm:pl-2">
            <a
              href={MT5_EA_DOWNLOAD}
              download="AvizorBot.mq5"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#7EB2FF]/45 bg-gradient-to-b from-[#1a3358] to-[#0f1f38] px-3 font-mono text-[11px] font-bold text-[#c8e4ff] shadow-[0_0_16px_rgba(126,178,255,0.12)] transition hover:border-[#9ec9ff] hover:shadow-[0_0_22px_rgba(126,178,255,0.25)]"
            >
              <Download className="h-4 w-4 shrink-0 text-[#7EB2FF]" strokeWidth={2.25} />
              <span className="hidden sm:inline">Descargar EA MT5</span>
              <span className="sm:hidden">EA MT5</span>
            </a>
            <button
              type="button"
              onClick={toggleBot}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-4 font-mono text-xs font-bold transition-all ${
                botOn
                  ? "border-[#00E5A0]/55 bg-gradient-to-b from-[#003322] to-[#001a12] text-[#00E5A0] shadow-[0_0_16px_rgba(0,229,160,0.22)]"
                  : "border-[#FF4560]/45 bg-gradient-to-b from-[#2a0a14] to-[#14060c] text-[#FF7a8a] shadow-[0_0_12px_rgba(255,69,96,0.12)]"
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${botOn ? "bg-[#00E5A0] shadow-[0_0_8px_#00E5A0]" : "bg-[#FF4560] shadow-[0_0_6px_#FF4560]"}`}
              />
              {botOn ? "ACTIVO" : "PARADO"}
            </button>
          </div>
        </div>
      </header>

      {/* ── STATS ── */}
      <div className={`flex border-b border-[#1E2A3A] bg-[#0a1018] pr-4 ${PL_IMMERSIVE}`}>
        {[
          { label: "pares activos", value: cards.length, color: "text-[#9ec9ff]", glow: "from-[#1a2a44]/80" },
          { label: "en operación", value: openCount, color: "text-[#00E5A0]", glow: "from-[#0a2a1c]/80" },
          {
            label: "PnL del día",
            value: `${totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(1)}%`,
            color: totalPnl >= 0 ? "text-[#00E5A0]" : "text-[#FF7a8a]",
            glow: totalPnl >= 0 ? "from-[#0a2a1c]/80" : "from-[#2a1018]/80",
          },
          { label: "drawdown hoy", value: "0.4%", color: "text-[#FFB347]", glow: "from-[#2a2010]/60" },
          { label: "señales hoy", value: sigCount, color: "text-white", glow: "from-[#1a2238]/80" },
          { label: "ciclo scan", value: tfInfo.cycle, color: "text-[#7EB2FF]", glow: "from-[#152238]/90" },
        ].map((s, i) => (
          <div
            key={i}
            className={`flex-1 border-r border-[#1E2A3A] bg-gradient-to-b ${s.glow} to-transparent px-4 py-2.5 last:border-r-0`}
          >
            <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#5a7294]">{s.label}</div>
            <div className={`mt-0.5 font-mono text-base font-bold tabular-nums ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* ── BODY: 50% seguimiento · 50% editor ── */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">

        {/* ── Seguimiento de señales ── */}
        <section className={`flex min-h-0 w-full min-w-0 flex-1 flex-col border-[#1E2A3A] lg:border-r ${PL_IMMERSIVE}`}>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1E2A3A] bg-gradient-to-r from-[#0d1a2e] to-[#0a1018] px-4 py-2.5 pr-4">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#9ec9ff]">
              <Radio className="h-3.5 w-3.5 text-[#00E5A0]" strokeWidth={2.5} />
              Seguimiento de señales
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={expandAllCards}
                className="rounded-md border border-[#2a3d5c] bg-[#111926] px-2 py-1 font-mono text-[9px] font-semibold text-[#7EB2FF] transition hover:border-[#7EB2FF]/45"
              >
                Expandir todo
              </button>
              <button
                type="button"
                onClick={collapseAllCards}
                className="rounded-md border border-[#2a3d5c] bg-[#111926] px-2 py-1 font-mono text-[9px] font-semibold text-[#6A85A8] transition hover:border-[#5a7294]"
              >
                Contraer todo
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="space-y-1.5">
            {cards.map((card) => {
              const expanded = expandedIds.has(card.id);
              const isOpen = card.state === "open-profit" || card.state === "open-loss";
              const awaitingSignal = cardAwaitingSignal(card);
              const analystActive = cardAnalystActive(card);
              const scanCycle = cardScanCycleLabel(card);
              return (
              <div
                key={card.id}
                className={`rounded-xl border border-[#243044] border-l-4 bg-gradient-to-br from-[#121c2c] to-[#0b111c] shadow-[0_4px_20px_rgba(0,0,0,0.25)] transition-all hover:border-[#34506e] ${statBorderColor(card.state)} ${pulseClass(card.state)} ${card.state === "inactive" ? "opacity-50" : ""} ${expanded ? "p-3" : "px-2.5 py-2"}`}
              >
                <div className="flex w-full min-w-0 items-center gap-2 text-left">
                  <button
                    type="button"
                    onClick={() => toggleCardExpanded(card.id)}
                    className="flex min-w-0 flex-1 items-center gap-2"
                    aria-expanded={expanded}
                    aria-label={expanded ? `Contraer ${card.pair}` : `Expandir ${card.pair}`}
                  >
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#6A85A8] transition-transform duration-200 ${expanded ? "rotate-180 text-[#9ec9ff]" : ""}`}
                      strokeWidth={2.25}
                      aria-hidden
                    />
                    <span className="shrink-0 font-mono text-sm font-bold text-white">{card.pair}</span>
                    <span className="hidden shrink-0 rounded border border-[#1E2A3A] bg-[#111926] px-1.5 py-0.5 font-mono text-[9px] text-[#6A85A8] sm:inline">
                      {card.assetClass ?? "Forex"}
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[9px] font-bold ${
                        card.state === "open-profit"
                          ? "text-[#00E5A0]"
                          : card.state === "open-loss"
                            ? "text-[#FFB347]"
                            : card.state === "automated"
                              ? "text-[#7EB2FF]"
                              : "text-zinc-500"
                      }`}
                    >
                      ● {cardStateLabel(card.state)}
                    </span>
                    {isOpen && card.pnl != null ? (
                      <span
                        className={`shrink-0 font-mono text-[11px] font-bold tabular-nums ${card.pnl >= 0 ? "text-[#00E5A0]" : "text-[#FFB347]"}`}
                      >
                        {card.pnl >= 0 ? "+" : ""}${card.pnl.toFixed(2)}
                      </span>
                    ) : null}
                    {!expanded ? (
                      <span className="min-w-0 flex-1 truncate text-[10px] text-[#6A85A8]">
                        {awaitingSignal ? (
                          <>
                            <span className="font-semibold text-zinc-400">Mercado · </span>
                            {card.marketLast != null ? (
                              <>
                                {formatQuoteLast(card.pair, card.marketLast)}
                                {card.marketChgPct != null ? (
                                  <span
                                    className={
                                      card.marketChgPct >= 0 ? "text-[#6A85A8]" : "text-[#6A85A8]"
                                    }
                                  >
                                    {" "}
                                    ({card.marketChgPct >= 0 ? "+" : ""}
                                    {card.marketChgPct.toFixed(1)}%)
                                  </span>
                                ) : null}
                                <span className="text-zinc-500"> · esperando señal</span>
                              </>
                            ) : (
                              "Esperando señal del scanner"
                            )}
                          </>
                        ) : (
                          <>
                            <span className="font-semibold text-[#c9b896]">Desk · </span>
                            <span className="text-[#8eb4e8]">{card.agentMsg}</span>
                          </>
                        )}
                      </span>
                    ) : null}
                    <span
                      className={`ml-auto shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold sm:text-[10px] ${signalStyle(card.signal)}`}
                    >
                      {signalLabel(card.signal)}
                    </span>
                  </button>
                  {!expanded ? (
                    <button
                      type="button"
                      title="Quitar"
                      onClick={() => removeCard(card.id)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#FF4560]/25 bg-[#14080c]/80 text-xs text-[#FF7a8a] transition hover:border-[#FF4560]/50"
                    >
                      ✕
                    </button>
                  ) : null}
                </div>

                {expanded ? (
                <div className="mt-3 grid grid-cols-[1fr_auto] gap-3 border-t border-[#1E2A3A]/80 pt-3">
                <div>
                  {/* fila top (detalle) */}
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#1E2A3A] bg-[#111926] px-1.5 py-0.5 font-mono text-[9px] text-[#6A85A8] sm:hidden">
                      {card.assetClass ?? "Forex"}
                    </span>
                    <span className={`font-mono text-[9px] font-bold ${
                      card.state === "open-profit" ? "text-[#00E5A0]" :
                      card.state === "open-loss"   ? "text-[#FFB347]" :
                      card.state === "automated"   ? "text-[#7EB2FF]" : "text-zinc-500"
                    }`}>
                      ● {cardStateLabel(card.state) === "AUTO" ? "AUTOMATIZADO" : cardStateLabel(card.state)}
                    </span>
                    <span className={`ml-auto rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${signalStyle(card.signal)}`}>
                      {card.signal === "BUY" ? "BUY ▲" : card.signal === "SELL" ? "SELL ▼" : card.signal === "SCANNING" ? "ESCANEANDO…" : "EN ESPERA"}
                    </span>
                  </div>

                  {/* estado neutro (sin señal) */}
                  {awaitingSignal ? (
                    <div className="mb-2 rounded-lg border border-[#2a3548]/90 bg-[#0d1118]/90 p-2.5">
                      <div className="mb-2 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Estado actual · sin señal
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-md border border-[#1E2A3A] bg-[#111926] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[#5a7294]">Último</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-[#C8D8F0]">
                            {card.marketLast != null ? formatQuoteLast(card.pair, card.marketLast) : "—"}
                          </div>
                        </div>
                        <div className="rounded-md border border-[#1E2A3A] bg-[#111926] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[#5a7294]">Δ día</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-zinc-400">
                            {card.marketChgPct != null
                              ? `${card.marketChgPct >= 0 ? "+" : ""}${card.marketChgPct.toFixed(2)}%`
                              : "0.00%"}
                          </div>
                        </div>
                        <div className="rounded-md border border-[#1E2A3A] bg-[#111926] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[#5a7294]">Spread</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-zinc-400">
                            {card.marketSpread != null ? `${card.marketSpread.toFixed(1)} pips` : "—"}
                          </div>
                        </div>
                        <div className="rounded-md border border-[#1E2A3A] bg-[#111926] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[#5a7294]">Scan</div>
                          <div className="font-mono text-sm font-bold text-zinc-400">
                            {card.scanTf ?? "H4"}
                          </div>
                        </div>
                      </div>
                      <p className="mt-2 font-mono text-[10px] text-zinc-500">
                        Postura neutral hasta que el scanner confirme BUY o SELL en el cierre de vela.
                      </p>
                    </div>
                  ) : null}

                  {/* operación abierta */}
                  {isOpen && (
                    <div className="mb-2 flex flex-wrap items-start gap-3 rounded-lg border border-[#1E2A3A] bg-[#111926] p-2.5">
                      <div>
                        <div className="font-mono text-[9px] text-[#6A85A8]">PnL</div>
                        <div className={`font-mono text-sm font-bold ${card.pnl! >= 0 ? "text-[#00E5A0]" : "text-[#FFB347]"}`}>
                          {card.pnl! >= 0 ? "+" : ""}${card.pnl?.toFixed(2)} ({card.pnlPct! >= 0 ? "+" : ""}{card.pnlPct?.toFixed(1)}%)
                        </div>
                      </div>
                      <div><div className="font-mono text-[9px] text-[#6A85A8]">entrada</div><div className="font-mono text-xs text-[#C8D8F0]">{card.entry}</div></div>
                      <div><div className="font-mono text-[9px] text-[#6A85A8]">lote</div><div className="font-mono text-xs text-[#C8D8F0]">{card.lot}</div></div>
                      <div className="ml-auto"><div className="font-mono text-[9px] text-[#6A85A8]">tiempo</div><div className="font-mono text-xs text-[#7EB2FF]">{card.elapsed}</div></div>
                      <div className="flex w-full gap-2 mt-1">
                        <span className="rounded bg-[#FF4560]/10 px-2 py-0.5 font-mono text-[10px] text-[#FF4560] border border-[#FF4560]/25">SL {card.sl}</span>
                        <span className="rounded bg-[#00E5A0]/10 px-2 py-0.5 font-mono text-[10px] text-[#00E5A0] border border-[#00E5A0]/25">TP {card.tp}</span>
                      </div>
                    </div>
                  )}

                  {/* seguimiento por analistas */}
                  <div
                    className={`relative overflow-hidden rounded-xl border p-4 ${
                      analystActive
                        ? "border-[#3d4d68]/80 bg-gradient-to-br from-[#141c2a]/95 via-[#0f1624] to-[#0a1018] shadow-[0_0_28px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(201,184,150,0.1)]"
                        : "border-[#2a3548]/70 bg-[#0d1118]/80 opacity-90"
                    }`}
                  >
                    {analystActive ? (
                      <div
                        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#c9b896]/10 blur-2xl"
                        aria-hidden
                      />
                    ) : null}
                    <div
                      className={`relative flex flex-wrap items-center gap-2 ${
                        analystActive ? "mb-3 border-b border-[#2a3548]/90 pb-3" : ""
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border shadow-[0_0_14px_rgba(201,184,150,0.12)] ${
                          analystActive
                            ? "border-[#c9b896]/40 bg-[#1a2234]/90"
                            : "border-zinc-600/40 bg-[#141820]/90"
                        }`}
                      >
                        <Users
                          className={`h-4 w-4 ${analystActive ? "text-[#d4c4a8]" : "text-zinc-500"}`}
                          strokeWidth={2.25}
                          aria-hidden
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3
                          className={`font-mono text-[11px] font-bold uppercase tracking-[0.16em] ${
                            analystActive ? "text-[#e8dcc8]" : "text-zinc-500"
                          }`}
                        >
                          Seguimiento por analistas
                        </h3>
                        <p className="font-mono text-[9px] text-[#6A85A8]">
                          {analystActive
                            ? isOpen
                              ? `Seguimiento activo hasta cierre · ${scanCycle}`
                              : `Dictamen al detectar señal · actualización ${scanCycle}`
                            : `Inactivo hasta señal BUY/SELL · scan ${scanCycle}`}
                        </p>
                      </div>
                      {analystActive && card.deskVerdict ? (
                        <span className="rounded-full border border-[#c9b896]/35 bg-[#1a2234]/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wide text-[#d4c4a8]">
                          {card.deskVerdict}
                        </span>
                      ) : (
                        <span className="rounded-full border border-zinc-600/40 bg-[#141820] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                          Pendiente
                        </span>
                      )}
                    </div>
                    {analystActive ? (
                      <>
                        <p className="relative text-[13px] font-normal leading-[1.65] text-[#d8e2f2]">
                          {card.agentMsg || "El desk publicará la primera nota en la próxima actualización."}
                        </p>
                        {card.suggestion ? (
                          <div className="relative mt-3 flex flex-wrap gap-2 border-t border-[#7EB2FF]/20 pt-3">
                            <button
                              type="button"
                              onClick={() => applySuggestion(card.id)}
                              className="rounded-lg border border-[#00E5A0]/45 bg-[#00E5A0]/12 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#8dffd0] shadow-[0_0_14px_rgba(0,229,160,0.15)] transition hover:bg-[#00E5A0]/20"
                            >
                              {card.suggestion}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCards((p) => p.map((c) => (c.id === card.id ? { ...c, suggestion: undefined } : c)))
                              }
                              className="rounded-lg border border-[#3a4a60] bg-[#111926] px-3 py-1.5 font-mono text-[11px] text-zinc-500 transition hover:border-zinc-500 hover:text-zinc-200"
                            >
                              Ignorar
                            </button>
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <p className="font-mono text-[11px] leading-relaxed text-zinc-500">
                        Los analistas no emiten dictamen hasta que el bot registre una señal. A partir de ahí el
                        seguimiento se actualizará en cada ciclo hasta el cierre de la operación.
                      </p>
                    )}
                  </div>
                </div>

                {/* acciones */}
                <div className="flex flex-col items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    title="Señal manual"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FFB347]/35 bg-gradient-to-b from-[#2a2010] to-[#151008] text-[#FFB347] shadow-[0_0_10px_rgba(255,179,71,0.12)] transition hover:border-[#FFB347]/60"
                  >
                    <Zap className="h-4 w-4" strokeWidth={2.25} />
                  </button>
                  <button
                    type="button"
                    title="Quitar"
                    onClick={() => removeCard(card.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FF4560]/30 bg-gradient-to-b from-[#2a1018] to-[#14080c] text-[#FF7a8a] transition hover:border-[#FF4560]/55"
                  >
                    ✕
                  </button>
                </div>
                </div>
                ) : null}
              </div>
              );
            })}
          </div>
          </div>
        </section>

        {/* ── Editor del bot ── */}
        <aside
          className={`flex min-h-0 w-full min-w-0 shrink-0 flex-col overflow-y-auto border-t bg-[#0D1320] lg:w-[min(100%,20.5rem)] lg:max-w-[328px] lg:border-t-0 xl:max-w-[352px] ${
            editorHasPendingWork
              ? "border-t border-[#FFB347]/45 shadow-[inset_0_0_0_1px_rgba(255,179,71,0.25)]"
              : "border-t border-[#1E2A3A]"
          }`}
        >
          <div className="sticky top-0 z-[2] border-b border-[#1E2A3A] bg-[#0D1320]/95 px-4 py-2.5 backdrop-blur-sm">
            <h2 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#c4d4ec]">
              <Settings2 className="h-3.5 w-3.5 text-[#7EB2FF]" strokeWidth={2.25} />
              Editor del bot
            </h2>
            {editorHasPendingWork ? (
              <div className="mb-2 rounded-lg border border-[#FFB347]/45 bg-[#2a2010]/90 px-2.5 py-2 font-mono text-[10px] leading-snug text-[#FFCC80]">
                <span className="font-bold text-[#FFB347]">En edición:</span>{" "}
                <span className="font-bold text-white">
                  {instrumentDraft?.pair ?? draftFromQuery(addQuery)?.pair ?? addQuery.trim().toUpperCase()}
                </span>
                <span className="text-[#c9a86a]"> · pulsa Guardar y enviar para añadir al seguimiento</span>
                <button
                  type="button"
                  onClick={() => {
                    clearInstrumentDraft();
                    setAddQuery("");
                  }}
                  className="ml-2 font-semibold text-[#FF7a8a] underline decoration-[#FF4560]/40 underline-offset-2 hover:text-[#ffb4be]"
                >
                  Cancelar
                </button>
              </div>
            ) : null}
            <div className="rounded-xl border border-[#00ff87]/40 bg-gradient-to-br from-[#00ff87]/14 via-[#062218] to-[#0a1018] p-2.5 shadow-[0_0_24px_rgba(0,255,135,0.12)]">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#00ff87]">
                <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                Añadir al seguimiento
              </p>
              <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#00ff87]"
                strokeWidth={2.25}
                aria-hidden
              />
              <input
                ref={addSearchRef}
                type="search"
                value={addQuery}
                onChange={(e) => {
                  const next = e.target.value;
                  setAddQuery(next);
                  setAddPickerOpen(true);
                  const typed = normalizePair(next);
                  if (instrumentDraft && typed && typed !== instrumentDraft.pair) {
                    setInstrumentDraft(null);
                  }
                }}
                onFocus={() => setAddPickerOpen(true)}
                onBlur={() => window.setTimeout(() => setAddPickerOpen(false), 160)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (addSuggestions[0]) {
                      const hit = addSuggestions[0];
                      stageInstrument(hit.ticker, groupLabel(hit.group));
                    } else {
                      stageInstrument(addQuery);
                    }
                  }
                }}
                placeholder="Par, acción, índice, metal…"
                className="w-full rounded-lg border border-[#00ff87]/35 bg-[#041a12]/90 py-1.5 pl-8 pr-2.5 font-mono text-xs text-[#d4ffe8] shadow-[inset_0_1px_0_rgba(0,255,135,0.08)] outline-none transition placeholder:text-[#3d8a6a] focus:border-[#00ff87] focus:ring-2 focus:ring-[#00ff87]/30"
                aria-label="Buscar instrumento para seguimiento"
                autoComplete="off"
              />
              {addPickerOpen && addQuery.trim().length > 0 ? (
                <ul className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 max-h-52 overflow-y-auto rounded-lg border border-[#00ff87]/30 bg-[#061a14] py-1 shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
                  {addSuggestions.map((hit) => (
                    <li key={hit.yahoo}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition hover:bg-[#00ff87]/12"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => stageInstrument(hit.ticker, groupLabel(hit.group))}
                      >
                        <span className="font-mono text-xs font-bold text-white">{hit.ticker}</span>
                        <span className="min-w-0 truncate text-[10px] text-[#6A85A8]">{hit.name}</span>
                        <span className="shrink-0 rounded border border-[#00ff87]/30 bg-[#00ff87]/10 px-1.5 py-0.5 font-mono text-[9px] text-[#9dffd0]">
                          {groupLabel(hit.group)}
                        </span>
                      </button>
                    </li>
                  ))}
                  {addSuggestions.length === 0 ? (
                    <li>
                      <button
                        type="button"
                        className="w-full px-2.5 py-2 text-left font-mono text-[11px] font-semibold text-[#00ff87] hover:bg-[#00ff87]/12"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => stageInstrument(addQuery)}
                      >
                        Preparar edición · «{addQuery.trim().toUpperCase()}»
                      </button>
                    </li>
                  ) : null}
                </ul>
              ) : null}
              </div>
            </div>
          </div>

          <EditorSection title="Scanner" icon={TrendingUp} accent="text-[#00E5A0]" pendingEdit={editorHasPendingWork}>
            <div className="mb-2">
              <label className="mb-1 block text-[10px] font-semibold text-[#6A85A8]">Timeframe del scan</label>
              <select
                value={tf}
                onChange={(e) => {
                  setTf(e.target.value);
                  addLog("info", "Timeframe scanner → " + e.target.value);
                }}
                className={inputClass}
              >
                {TF_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-2 rounded-lg border border-[#00E5A0]/25 bg-gradient-to-br from-[#061a14] to-[#0a1020] p-2.5">
              <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#6A85A8]">Ciclo activo</div>
              <div className="font-mono text-sm font-bold text-[#00E5A0]">{tfInfo.cycle}</div>
              <div className="mt-0.5 font-mono text-[9px] text-[#6A85A8]">
                Al cierre de vela <span className="text-[#7EB2FF]">{tf}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[#6A85A8]">Pares</label>
                <input type="number" value={scanPairs} min={1} max={40} onChange={(e) => setScanPairs(+e.target.value)} className={inputClass} />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[#6A85A8]">Máx señales</label>
                <input type="number" value={maxSig} min={1} max={20} onChange={(e) => setMaxSig(+e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="mt-2 rounded-md border border-[#FFB347]/30 bg-[#FFB347]/10 px-2 py-1 font-mono text-[9px] text-[#FFCC80]">
              Mínimo recomendado: H4
            </div>
          </EditorSection>

          <EditorSection title="Reglas cuenta de fondeo" icon={Shield} accent="text-[#FFB347]" pendingEdit={editorHasPendingWork}>
            <div className="mb-2">
              <label className="mb-1 block text-[10px] font-semibold text-[#6A85A8]">Plantilla / tipo de cuenta</label>
              <select
                value={firmTemplate}
                onChange={(e) => setFirmTemplate(e.target.value)}
                className={inputClass}
              >
                {PROP_FIRM_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-2 flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[#6A85A8]">Pérdida máx. diaria %</label>
                <input type="number" value={maxLoss} step={0.5} min={1} max={15} onChange={(e) => setMaxLoss(+e.target.value)} className={inputClass} />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[#6A85A8]">Tope ganancia diaria %</label>
                <input type="number" value={maxGain} step={0.5} min={1} max={15} onChange={(e) => setMaxGain(+e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="mb-2 flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[#6A85A8]">Drawdown total máx. %</label>
                <input type="number" value={maxTotalDd} step={0.5} min={3} max={20} onChange={(e) => setMaxTotalDd(+e.target.value)} className={inputClass} />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[#6A85A8]">Máx. posiciones</label>
                <input type="number" value={maxOpenPositions} min={1} max={20} onChange={(e) => setMaxOpenPositions(+e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="mb-2">
              <label className="mb-1 block text-[10px] text-[#6A85A8]">Tiempo mín. en trade (seg)</label>
              <input type="number" value={minSecs} min={60} step={30} onChange={(e) => setMinSecs(+e.target.value)} className={inputClass} />
            </div>
            <div className="mb-2 flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[#6A85A8]">Operar en fin de semana</label>
                <select
                  value={weekendTrading}
                  onChange={(e) => setWeekendTrading(e.target.value as "allowed" | "blocked")}
                  className={inputClass}
                >
                  <option value="blocked">Prohibido (forex típico)</option>
                  <option value="allowed">Permitido</option>
                </select>
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[#6A85A8]">Ventana noticias (min)</label>
                <input type="number" value={newsBlackoutMins} min={0} max={120} step={5} onChange={(e) => setNewsBlackoutMins(+e.target.value)} className={inputClass} />
              </div>
            </div>
          </EditorSection>

          <div className="flex-1 overflow-y-auto border-b border-[#1E2A3A] bg-gradient-to-b from-[#0a1018] to-[#0d1320] p-4">
            <h3 className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#6A85A8]">
              <Activity className="h-3.5 w-3.5 text-[#7EB2FF]" />
              Actividad reciente
            </h3>
            <div className="space-y-1">
              {log.map((e, i) => (
                <div key={i} className="flex gap-2 border-b border-[#1E2A3A] py-1.5 font-mono text-[10px]">
                  <span className="shrink-0 text-[#3A4A60]">{e.time}</span>
                  <span className={
                    e.type==="buy"  ? "text-[#00E5A0]" :
                    e.type==="sell" ? "text-[#FF4560]" :
                    e.type==="warn" ? "text-[#FFB347]" : "text-[#7EB2FF]"
                  }>{e.msg}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Guardar */}
          <button
            type="button"
            onClick={saveConfig}
            disabled={saved}
            className={`m-4 rounded-xl border py-3 text-sm font-bold transition-all ${
              saved
                ? "border-[#00E5A0]/50 bg-gradient-to-b from-[#00E5A0] to-[#00c98a] text-[#041018] shadow-[0_0_20px_rgba(0,229,160,0.35)]"
                : editorHasPendingWork
                  ? "border-[#FFB347]/60 bg-gradient-to-b from-[#FFB347] to-[#e89a2e] text-[#1a1008] shadow-[0_0_24px_rgba(255,179,71,0.35)] hover:brightness-110"
                  : "border-[#7EB2FF]/45 bg-gradient-to-b from-[#5a9eff] to-[#3d7ee8] text-[#041018] shadow-[0_0_22px_rgba(126,178,255,0.3)] hover:brightness-110"
            }`}
          >
            {saved
              ? "Guardado y enviado ✓"
              : editorHasPendingWork
                ? `Guardar y enviar ${resolveDraftForSave()?.pair ?? "activo"} al seguimiento`
                : "Guardar y enviar al EA"}
          </button>
        </aside>
      </div>
    </div>
  );
}
