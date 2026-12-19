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
  "w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 font-mono text-xs text-[var(--foreground)] shadow-[inset_0_1px_0_rgba(184,134,11,0.06)] outline-none transition focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold)]/20";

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
      className={`border-b border-[var(--border)] bg-[var(--panel)] p-4 transition-shadow ${
        pendingEdit
          ? "border-[var(--gold)]/40 bg-[#fdf8ed] shadow-[inset_0_0_0_1px_rgba(184,134,11,0.25)] ring-1 ring-[var(--gold)]/30"
          : ""
      }`}
    >
      <h3 className={`mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] ${accent}`}>
        <span className={`flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--background)] ${accent}`}>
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

const EXEC_MODE_OPTIONS = [
  { value: "auto",   label: "Automático",      hint: "Ejecuta directo · la IA solo informa" },
  { value: "semi",   label: "Semi-automático", hint: "La IA decide si ejecuta o pide confirmación" },
  { value: "manual", label: "Manual",          hint: "La IA informa · tú confirmas siempre" },
] as const;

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
  const [execMode, setExecMode] = useState<(typeof EXEC_MODE_OPTIONS)[number]["value"]>("semi");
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
    s === "open-profit" ? "border-l-[#1a7a40]" :
    s === "open-loss"   ? "border-l-[#b8860b]" :
    s === "automated"   ? "border-l-[#1a56a0]" : "border-l-[#ddd8c4]";

  const pulseClass = (s: CardState) =>
    s === "open-profit" ? "shadow-[0_0_0_1px_rgba(26,122,64,0.15)]" :
    s === "open-loss"   ? "shadow-[0_0_0_1px_rgba(184,134,11,0.15)]" : "";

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
    if (sig === "BUY")      return "bg-[var(--bull)]/12 text-[var(--bull)] border border-[var(--bull)]/30";
    if (sig === "SELL")     return "bg-[var(--bear)]/10 text-[var(--bear)] border border-[var(--bear)]/30";
    if (sig === "SCANNING") return "bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/30";
    return "bg-[var(--panel)] text-[var(--muted)] border border-[var(--border)]";
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--background)] font-sans text-[#2a2418]">

      {/* ── HEADER ── */}
      <header
        className={`relative flex min-w-0 items-center justify-center overflow-hidden border-b border-[var(--border)] bg-[var(--panel)] pr-4 shadow-[0_1px_8px_rgba(0,0,0,0.06)] ${PL_IMMERSIVE} ${IMMERSIVE_MARK_HEIGHT_CLASS}`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_120%_at_50%_0%,rgba(184,134,11,0.07),transparent_55%)]"
          aria-hidden
        />
        <div className="relative z-[1] flex w-full max-w-3xl flex-wrap items-center justify-center gap-2 px-2 py-1.5 sm:gap-0">
          <div className="inline-flex items-center gap-2.5 rounded-xl border border-[var(--gold)]/30 bg-[var(--background)] px-2 py-1 shadow-[0_0_12px_rgba(184,134,11,0.08)] sm:rounded-r-none sm:border-r-0 sm:pr-3">
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[var(--gold)]/35 bg-[var(--panel)] shadow-[0_0_8px_rgba(184,134,11,0.12)]">
              <Image
                src="/brand/avizorbot.jpg"
                alt=""
                width={72}
                height={72}
                className="h-full w-full object-cover object-center"
                priority
              />
            </div>
            <h1 className="whitespace-nowrap text-base font-bold tracking-tight text-[var(--foreground)] sm:text-[17px]">
              Avizor<span style={{color:"var(--gold)"}}>BOT</span>
            </h1>
          </div>

          <span
            className="hidden h-9 w-px shrink-0 bg-gradient-to-b from-transparent via-[var(--border)] to-transparent sm:block"
            aria-hidden
          />

          <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-1 sm:rounded-l-none sm:border-l-0 sm:pl-2">
            <a
              href={MT5_EA_DOWNLOAD}
              download="AvizorBot.mq5"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/8 px-3 font-mono text-[11px] font-bold text-[var(--accent)] transition hover:border-[var(--accent)]/60 hover:bg-[var(--accent)]/12"
            >
              <Download className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={2.25} />
              <span className="hidden sm:inline">Descargar EA MT5</span>
              <span className="sm:hidden">EA MT5</span>
            </a>
            <button
              type="button"
              onClick={toggleBot}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-4 font-mono text-xs font-bold transition-all ${
                botOn
                  ? "border-[var(--bull)]/50 bg-[var(--bull)]/8 text-[var(--bull)]"
                  : "border-[var(--bear)]/40 bg-[var(--bear)]/8 text-[var(--bear)]"
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${botOn ? "bg-[var(--bull)]" : "bg-[var(--bear)]"}`}
              />
              {botOn ? "ACTIVO" : "PARADO"}
            </button>
          </div>
        </div>
      </header>

      {/* ── STATS ── */}
      <div className={`flex border-b border-[var(--border)] bg-[var(--background)] pr-4 ${PL_IMMERSIVE}`}>
        {[
          { label: "pares activos", value: cards.length, color: "text-[var(--accent)]", glow: "from-[var(--accent)]/5" },
          { label: "en operación", value: openCount, color: "text-[var(--bull)]", glow: "from-[var(--bull)]/5" },
          {
            label: "PnL del día",
            value: `${totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(1)}%`,
            color: totalPnl >= 0 ? "text-[var(--bull)]" : "text-[var(--bear)]",
            glow: totalPnl >= 0 ? "from-[var(--bull)]/5" : "from-[var(--bear)]/5",
          },
          { label: "drawdown hoy", value: "0.4%", color: "text-[var(--gold)]", glow: "from-[var(--gold)]/5" },
          { label: "señales hoy", value: sigCount, color: "text-[var(--foreground)]", glow: "from-[var(--foreground)]/3" },
          { label: "ciclo scan", value: tfInfo.cycle, color: "text-[var(--accent)]", glow: "from-[var(--accent)]/5" },
        ].map((s, i) => (
          <div
            key={i}
            className={`flex-1 border-r border-[var(--border)] bg-gradient-to-b ${s.glow} to-transparent px-4 py-2.5 last:border-r-0`}
          >
            <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--muted)]">{s.label}</div>
            <div className={`mt-0.5 font-mono text-base font-bold tabular-nums ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* ── BODY: 50% seguimiento · 50% editor ── */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">

        {/* ── Seguimiento de señales ── */}
        <section className={`flex min-h-0 w-full min-w-0 flex-1 flex-col border-[var(--border)] lg:border-r lg:max-w-[55%] ${PL_IMMERSIVE}`}>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--panel)] px-4 py-2.5 pr-4">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
              <Radio className="h-3.5 w-3.5 text-[var(--bull)]" strokeWidth={2.5} />
              Seguimiento de señales
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={expandAllCards}
                className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1 font-mono text-[9px] font-semibold text-[var(--accent)] transition hover:border-[var(--accent)]/40"
              >
                Expandir todo
              </button>
              <button
                type="button"
                onClick={collapseAllCards}
                className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1 font-mono text-[9px] font-semibold text-[var(--muted)] transition hover:border-[var(--muted)]/40"
              >
                Contraer todo
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="flex flex-col gap-2">
            {cards.map((card) => {
              const expanded = expandedIds.has(card.id);
              const isOpen = card.state === "open-profit" || card.state === "open-loss";
              const awaitingSignal = cardAwaitingSignal(card);
              const analystActive = cardAnalystActive(card);
              const scanCycle = cardScanCycleLabel(card);
              return (
              <div
                key={card.id}
                className={`rounded-xl border border-[var(--border)] border-l-4 bg-[var(--panel)] shadow-sm transition-all hover:shadow-md ${statBorderColor(card.state)} ${pulseClass(card.state)} ${card.state === "inactive" ? "opacity-40" : ""} ${expanded ? "p-4" : "p-3"} flex flex-col min-h-[110px]`}
              >
                {/* ── CABECERA: siempre horizontal ── */}
                <div className="flex w-full min-w-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCardExpanded(card.id)}
                    className="flex min-w-0 flex-1 items-center gap-2"
                    aria-expanded={expanded}
                    aria-label={expanded ? `Contraer ${card.pair}` : `Expandir ${card.pair}`}
                  >
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-200 ${expanded ? "rotate-180 text-[var(--accent)]" : ""}`}
                      strokeWidth={2.25}
                      aria-hidden
                    />
                    <span className="shrink-0 font-mono text-sm font-bold text-[var(--foreground)]">{card.pair}</span>
                    <span className="shrink-0 rounded border border-[var(--border)] bg-[var(--background)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--muted)]">
                      {card.assetClass ?? "Forex"}
                    </span>
                    <span className={`shrink-0 font-mono text-[9px] font-bold ${
                      card.state === "open-profit" ? "text-[var(--bull)]" :
                      card.state === "open-loss"   ? "text-[var(--gold)]" :
                      card.state === "automated"   ? "text-[var(--accent)]" : "text-[var(--muted)]"
                    }`}>
                      ● {cardStateLabel(card.state)}
                    </span>
                    {isOpen && card.pnl != null ? (
                      <span className={`shrink-0 font-mono text-[11px] font-bold tabular-nums ${card.pnl >= 0 ? "text-[var(--bull)]" : "text-[var(--gold)]"}`}>
                        {card.pnl >= 0 ? "+" : ""}${card.pnl.toFixed(2)}
                      </span>
                    ) : null}
                    <span className={`ml-auto shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold sm:text-[10px] ${signalStyle(card.signal)}`}>
                      {signalLabel(card.signal)}
                    </span>
                  </button>
                  {!expanded ? (
                    <button
                      type="button"
                      title="Quitar"
                      onClick={() => removeCard(card.id)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--bear)]/20 bg-[var(--background)] text-xs text-[var(--bear)] transition hover:border-[var(--bear)]/45"
                    >
                      ✕
                    </button>
                  ) : null}
                </div>

                {/* ── SEGUNDA FILA: mensaje siempre visible (collapsed) ── */}
                {!expanded ? (
                  <div className="mt-2 border-t border-[var(--border)] pt-2">
                    {!awaitingSignal && card.agentMsg ? (
                      <p className="line-clamp-2 text-[10px] leading-relaxed">
                        <span className="font-semibold text-[var(--gold)]">Desk · </span>
                        <span className="text-[var(--foreground)]/75">{card.agentMsg}</span>
                      </p>
                    ) : (
                      <p className="line-clamp-2 text-[10px] leading-relaxed text-[var(--muted)]">
                        {card.marketLast != null
                          ? <><span className="font-semibold">Mercado · </span>{formatQuoteLast(card.pair, card.marketLast)}{card.marketChgPct != null ? ` (${card.marketChgPct >= 0 ? "+" : ""}${card.marketChgPct.toFixed(1)}%)` : ""} · esperando señal</>
                          : "Scanner activo · esperando próxima señal…"}
                      </p>
                    )}
                  </div>
                ) : null}

                {expanded ? (
                <div className="mt-3 grid grid-cols-[1fr_auto] gap-3 border-t border-[var(--border)] pt-3">
                <div>
                  {/* fila top (detalle) */}
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[var(--border)] bg-[var(--background)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--muted)] sm:hidden">
                      {card.assetClass ?? "Forex"}
                    </span>
                    <span className={`font-mono text-[9px] font-bold ${
                      card.state === "open-profit" ? "text-[var(--bull)]" :
                      card.state === "open-loss"   ? "text-[var(--gold)]" :
                      card.state === "automated"   ? "text-[var(--accent)]" : "text-[var(--muted)]"
                    }`}>
                      ● {cardStateLabel(card.state) === "AUTO" ? "AUTOMATIZADO" : cardStateLabel(card.state)}
                    </span>
                    <span className={`ml-auto rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${signalStyle(card.signal)}`}>
                      {card.signal === "BUY" ? "BUY ▲" : card.signal === "SELL" ? "SELL ▼" : card.signal === "SCANNING" ? "ESCANEANDO…" : "EN ESPERA"}
                    </span>
                  </div>

                  {/* estado neutro (sin señal) */}
                  {awaitingSignal ? (
                    <div className="mb-2 rounded-lg border border-[var(--border)] bg-[var(--background)] p-2.5">
                      <div className="mb-2 font-mono text-[9px] font-bold uppercase tracking-wider text-[var(--muted)]">
                        Estado actual · sin señal
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[var(--muted)]">Último</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-[var(--foreground)]">
                            {card.marketLast != null ? formatQuoteLast(card.pair, card.marketLast) : "—"}
                          </div>
                        </div>
                        <div className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[var(--muted)]">Δ día</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-[var(--muted)]">
                            {card.marketChgPct != null
                              ? `${card.marketChgPct >= 0 ? "+" : ""}${card.marketChgPct.toFixed(2)}%`
                              : "0.00%"}
                          </div>
                        </div>
                        <div className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[var(--muted)]">Spread</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-[var(--muted)]">
                            {card.marketSpread != null ? `${card.marketSpread.toFixed(1)} pips` : "—"}
                          </div>
                        </div>
                        <div className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[var(--muted)]">Scan</div>
                          <div className="font-mono text-sm font-bold text-[var(--muted)]">
                            {card.scanTf ?? "H4"}
                          </div>
                        </div>
                      </div>
                      <p className="mt-2 font-mono text-[10px] text-[var(--muted)]">
                        Postura neutral hasta que el scanner confirme BUY o SELL en el cierre de vela.
                      </p>
                    </div>
                  ) : null}

                  {/* operación abierta */}
                  {isOpen && (
                    <div className="mb-2 flex flex-wrap items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--background)] p-2.5">
                      <div>
                        <div className="font-mono text-[9px] text-[var(--muted)]">PnL</div>
                        <div className={`font-mono text-sm font-bold ${card.pnl! >= 0 ? "text-[var(--bull)]" : "text-[var(--gold)]"}`}>
                          {card.pnl! >= 0 ? "+" : ""}${card.pnl?.toFixed(2)} ({card.pnlPct! >= 0 ? "+" : ""}{card.pnlPct?.toFixed(1)}%)
                        </div>
                      </div>
                      <div><div className="font-mono text-[9px] text-[var(--muted)]">entrada</div><div className="font-mono text-xs text-[var(--foreground)]">{card.entry}</div></div>
                      <div><div className="font-mono text-[9px] text-[var(--muted)]">lote</div><div className="font-mono text-xs text-[var(--foreground)]">{card.lot}</div></div>
                      <div className="ml-auto"><div className="font-mono text-[9px] text-[var(--muted)]">tiempo</div><div className="font-mono text-xs text-[var(--accent)]">{card.elapsed}</div></div>
                      <div className="flex w-full gap-2 mt-1">
                        <span className="rounded bg-[var(--bear)]/10 px-2 py-0.5 font-mono text-[10px] text-[var(--bear)] border border-[var(--bear)]/25">SL {card.sl}</span>
                        <span className="rounded bg-[var(--bull)]/10 px-2 py-0.5 font-mono text-[10px] text-[var(--bull)] border border-[var(--bull)]/25">TP {card.tp}</span>
                      </div>
                    </div>
                  )}

                  {/* seguimiento por analistas */}
                  <div
                    className={`relative overflow-hidden rounded-xl border p-4 ${
                      analystActive
                        ? "border-[var(--gold)]/30 bg-[var(--background)]"
                        : "border-[var(--border)] bg-[var(--panel)] opacity-80"
                    }`}
                  >
                    {analystActive ? (
                      <div
                        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[var(--gold)]/8 blur-2xl"
                        aria-hidden
                      />
                    ) : null}
                    <div
                      className={`relative flex flex-wrap items-center gap-2 ${
                        analystActive ? "mb-3 border-b border-[#ddd8c4]/90 pb-3" : ""
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border shadow-[0_0_14px_rgba(201,184,150,0.12)] ${
                          analystActive
                            ? "border-[var(--gold)]/35 bg-[var(--background)]"
                            : "border-[var(--border)] bg-[var(--panel)]"
                        }`}
                      >
                        <Users
                          className={`h-4 w-4 ${analystActive ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}
                          strokeWidth={2.25}
                          aria-hidden
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3
                          className={`font-mono text-[11px] font-bold uppercase tracking-[0.16em] ${
                            analystActive ? "text-[var(--foreground)]" : "text-[var(--muted)]"
                          }`}
                        >
                          Seguimiento por analistas
                        </h3>
                        <p className="font-mono text-[9px] text-[var(--muted)]">
                          {analystActive
                            ? isOpen
                              ? `Seguimiento activo hasta cierre · ${scanCycle}`
                              : `Dictamen al detectar señal · actualización ${scanCycle}`
                            : `Inactivo hasta señal BUY/SELL · scan ${scanCycle}`}
                        </p>
                      </div>
                      {analystActive && card.deskVerdict ? (
                        <span className="rounded-full border border-[var(--gold)]/35 bg-[var(--gold)]/8 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wide text-[var(--gold)]">
                          {card.deskVerdict}
                        </span>
                      ) : (
                        <span className="rounded-full border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">
                          Pendiente
                        </span>
                      )}
                    </div>
                    {analystActive ? (
                      <>
                        <p className="relative text-[13px] font-normal leading-[1.65] text-[var(--foreground)]">
                          {card.agentMsg || "El desk publicará la primera nota en la próxima actualización."}
                        </p>
                        {card.suggestion ? (
                          <div className="relative mt-3 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
                            <button
                              type="button"
                              onClick={() => applySuggestion(card.id)}
                              className="rounded-lg border border-[var(--bull)]/40 bg-[var(--bull)]/8 px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--bull)] transition hover:bg-[var(--bull)]/12"
                            >
                              {card.suggestion}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCards((p) => p.map((c) => (c.id === card.id ? { ...c, suggestion: undefined } : c)))
                              }
                              className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 font-mono text-[11px] text-[var(--muted)] transition hover:border-[var(--muted)] hover:text-[var(--foreground)]"
                            >
                              Ignorar
                            </button>
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <p className="font-mono text-[11px] leading-relaxed text-[var(--muted)]">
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
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--gold)]/35 bg-[var(--gold)]/8 text-[var(--gold)] transition hover:border-[var(--gold)]/60"
                  >
                    <Zap className="h-4 w-4" strokeWidth={2.25} />
                  </button>
                  <button
                    type="button"
                    title="Quitar"
                    onClick={() => removeCard(card.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--bear)]/30 bg-[var(--bear)]/8 text-[var(--bear)] transition hover:border-[var(--bear)]/50"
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
          className={`flex min-h-0 w-full min-w-0 shrink-0 flex-col overflow-y-auto border-t bg-[var(--panel)] lg:w-[45%] lg:min-w-[360px] lg:max-w-[520px] lg:border-t-0 ${
            editorHasPendingWork
              ? "border-t border-[var(--gold)]/40"
              : "border-t border-[#ddd8c4]"
          }`}
        >
          <div className="sticky top-0 z-[2] border-b border-[var(--border)] bg-[var(--panel)]/95 px-4 py-2.5 backdrop-blur-sm">
            <h2 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--foreground)]">
              <Settings2 className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={2.25} />
              Editor del bot
            </h2>
            {editorHasPendingWork ? (
              <div className="mb-2 rounded-lg border border-[var(--gold)]/35 bg-[var(--gold)]/8 px-2.5 py-2 font-mono text-[10px] leading-snug text-[var(--foreground)]">
                <span className="font-bold text-[var(--gold)]">En edición:</span>{" "}
                <span className="font-bold text-[var(--foreground)]">
                  {instrumentDraft?.pair ?? draftFromQuery(addQuery)?.pair ?? addQuery.trim().toUpperCase()}
                </span>
                <span className="text-[var(--gold)]"> · pulsa Guardar y enviar para añadir al seguimiento</span>
                <button
                  type="button"
                  onClick={() => {
                    clearInstrumentDraft();
                    setAddQuery("");
                  }}
                  className="ml-2 font-semibold text-[var(--bear)] underline decoration-[var(--bear)]/30 underline-offset-2 hover:opacity-80"
                >
                  Cancelar
                </button>
              </div>
            ) : null}
            <div className="rounded-xl border border-[var(--bull)]/30 bg-[var(--bull)]/8 p-2.5">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--bull)]">
                <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                Añadir al seguimiento
              </p>
              <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]"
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
                className="w-full rounded-lg border border-[var(--bull)]/30 bg-[var(--background)] py-1.5 pl-8 pr-2.5 font-mono text-xs text-[var(--foreground)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--bull)] focus:ring-2 focus:ring-[var(--bull)]/20"
                aria-label="Buscar instrumento para seguimiento"
                autoComplete="off"
              />
              {addPickerOpen && addQuery.trim().length > 0 ? (
                <ul className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 max-h-52 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--background)] py-1 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
                  {addSuggestions.map((hit) => (
                    <li key={hit.yahoo}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition hover:bg-[var(--bull)]/8"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => stageInstrument(hit.ticker, groupLabel(hit.group))}
                      >
                        <span className="font-mono text-xs font-bold text-[var(--foreground)]">{hit.ticker}</span>
                        <span className="min-w-0 truncate text-[10px] text-[var(--muted)]">{hit.name}</span>
                        <span className="shrink-0 rounded border border-[var(--bull)]/25 bg-[var(--bull)]/8 px-1.5 py-0.5 font-mono text-[9px] text-[var(--bull)]">
                          {groupLabel(hit.group)}
                        </span>
                      </button>
                    </li>
                  ))}
                  {addSuggestions.length === 0 ? (
                    <li>
                      <button
                        type="button"
                        className="w-full px-2.5 py-2 text-left font-mono text-[11px] font-semibold text-[var(--bull)] hover:bg-[var(--bull)]/8"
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

          <EditorSection title="Scanner" icon={TrendingUp} accent="text-[var(--bull)]" pendingEdit={editorHasPendingWork}>
            <div className="mb-2">
              <label className="mb-1 block text-[10px] font-semibold text-[var(--muted)]">Timeframe del scan</label>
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
            <div className="mb-2 rounded-lg border border-[var(--bull)]/20 bg-[var(--background)] p-2.5">
              <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[var(--muted)]">Ciclo activo</div>
              <div className="font-mono text-sm font-bold text-[var(--bull)]">{tfInfo.cycle}</div>
              <div className="mt-0.5 font-mono text-[9px] text-[var(--muted)]">
                Al cierre de vela <span className="text-[var(--accent)]">{tf}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Pares</label>
                <input type="number" value={scanPairs} min={1} max={40} onChange={(e) => setScanPairs(+e.target.value)} className={inputClass} />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Máx señales</label>
                <input type="number" value={maxSig} min={1} max={20} onChange={(e) => setMaxSig(+e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="mt-2 rounded-md border border-[var(--gold)]/25 bg-[var(--gold)]/8 px-2 py-1 font-mono text-[9px] text-[var(--foreground)]">
              Mínimo recomendado: H4
            </div>
          </EditorSection>

          <EditorSection title="Modo de ejecución" icon={Zap} accent="text-[var(--accent)]" pendingEdit={editorHasPendingWork}>
            <div className="flex flex-col gap-1.5">
              {EXEC_MODE_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => {
                    setExecMode(o.value);
                    addLog("info", "Modo de ejecución → " + o.label);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition ${
                    execMode === o.value
                      ? "border-[var(--accent)]/50 bg-[var(--accent)]/8"
                      : "border-[var(--border)] bg-[var(--background)] hover:border-[var(--accent)]/30"
                  }`}
                >
                  <span>
                    <span className={`block font-mono text-xs font-bold ${execMode === o.value ? "text-[var(--accent)]" : "text-[var(--foreground)]"}`}>
                      {o.label}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-[var(--muted)]">{o.hint}</span>
                  </span>
                  <span
                    className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${
                      execMode === o.value ? "border-[var(--accent)] bg-[var(--accent)]" : "border-[var(--border)]"
                    }`}
                  />
                </button>
              ))}
            </div>
            <div className="mt-2 rounded-md border border-[var(--gold)]/25 bg-[var(--gold)]/8 px-2 py-1 font-mono text-[9px] text-[var(--foreground)]">
              La Mesa IA (Viktor/Arthur) siempre revisa cada señal fuerte; este modo decide qué hace el bot con su veredicto.
            </div>
          </EditorSection>

          <EditorSection title="Reglas cuenta de fondeo" icon={Shield} accent="text-[var(--gold)]" pendingEdit={editorHasPendingWork}>
            <div className="mb-2">
              <label className="mb-1 block text-[10px] font-semibold text-[var(--muted)]">Plantilla / tipo de cuenta</label>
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
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Pérdida máx. diaria %</label>
                <input type="number" value={maxLoss} step={0.5} min={1} max={15} onChange={(e) => setMaxLoss(+e.target.value)} className={inputClass} />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Tope ganancia diaria %</label>
                <input type="number" value={maxGain} step={0.5} min={1} max={15} onChange={(e) => setMaxGain(+e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="mb-2 flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Drawdown total máx. %</label>
                <input type="number" value={maxTotalDd} step={0.5} min={3} max={20} onChange={(e) => setMaxTotalDd(+e.target.value)} className={inputClass} />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Máx. posiciones</label>
                <input type="number" value={maxOpenPositions} min={1} max={20} onChange={(e) => setMaxOpenPositions(+e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="mb-2">
              <label className="mb-1 block text-[10px] text-[var(--muted)]">Tiempo mín. en trade (seg)</label>
              <input type="number" value={minSecs} min={60} step={30} onChange={(e) => setMinSecs(+e.target.value)} className={inputClass} />
            </div>
            <div className="mb-2 flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Operar en fin de semana</label>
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
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Ventana noticias (min)</label>
                <input type="number" value={newsBlackoutMins} min={0} max={120} step={5} onChange={(e) => setNewsBlackoutMins(+e.target.value)} className={inputClass} />
              </div>
            </div>
          </EditorSection>

          <div className="flex-1 overflow-y-auto border-b border-[var(--border)] bg-[var(--background)] p-4">
            <h3 className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              <Activity className="h-3.5 w-3.5 text-[var(--accent)]" />
              Actividad reciente
            </h3>
            <div className="space-y-1">
              {log.map((e, i) => (
                <div key={i} className="flex gap-2 border-b border-[#ddd8c4] py-1.5 font-mono text-[10px]">
                  <span className="shrink-0 text-[var(--muted)]">{e.time}</span>
                  <span className={
                    e.type==="buy"  ? "text-[var(--bull)]" :
                    e.type==="sell" ? "text-[var(--bear)]" :
                    e.type==="warn" ? "text-[var(--gold)]" : "text-[var(--accent)]"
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
                ? "border-[var(--bull)]/50 bg-gradient-to-b from-[var(--bull)] to-[#145f30] text-white shadow-[0_0_16px_rgba(26,122,64,0.25)]"
                : editorHasPendingWork
                  ? "border-[var(--gold)]/60 bg-gradient-to-b from-[var(--gold)] to-[#9a7008] text-white shadow-[0_0_16px_rgba(184,134,11,0.25)] hover:brightness-110"
                  : "border-[var(--accent)]/45 bg-gradient-to-b from-[var(--accent)] to-[#1240a0] text-white shadow-[0_0_16px_rgba(26,86,160,0.25)] hover:brightness-110"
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
