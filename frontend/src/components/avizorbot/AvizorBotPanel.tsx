"use client";

import Image from "next/image";
import {
  Activity,
  AlertTriangle,
  Check,
  ChevronDown,
  Download,
  Loader2,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings2,
  Shield,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { groupLabel, searchChartUniverse } from "@/lib/chartUniverse";
import { IMMERSIVE_MARK_HEIGHT_CLASS, PL_IMMERSIVE } from "@/lib/immersiveChrome";
import type { AutoBot, BotConfig, BotLog, BotPanel, Mt5Position, Mt5Signal } from "@/lib/mt5Api";
import {
  activateBot,
  confirmBotSignal,
  discardBotSignal,
  forceRunBot,
  getBotPanel,
  pauseBot,
  resumeBot,
  saveBotConfig,
  setAllBots,
  stopBot,
} from "@/lib/mt5Api";

const MT5_EA_DOWNLOAD  = "/downloads/AvizorBot.mq5";
/** Cada cuánto se refresca el panel con lo que hay de verdad en el servidor. */
const REFRESCO_MS = 15_000;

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
  /** Id del bot en el servidor (las tarjetas ya no son de adorno). */
  botId: string;
  botStatus: AutoBot["status"];
  execMode: AutoBot["exec_mode"];
  riskPct: number;
  /** Señal pendiente de tu confirmación, si la hay. */
  pendingSignal?: Mt5Signal;
  ticket?: number;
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
  /** Etiqueta de clase (Forex, Índice, acción USA, etc.) */
  assetClass?: string;
  tpRatio: number;
  /** Timeframe de scan asignado al enviar desde el editor. */
  scanTf?: string;
}

/** ¿Es el mismo instrumento aunque se escriba distinto? (EURUSD=X vs EURUSD.m) */
function mismoInstrumento(a: string, b: string): boolean {
  const limpia = (s: string) =>
    (s || "")
      .toUpperCase()
      .replace(/[/\-_]/g, "")
      .replace(/=X$|=F$/, "")
      .replace(/^\^/, "")
      .split(".")[0];
  return limpia(a) === limpia(b);
}

/**
 * Construye las tarjetas con lo que hay de verdad: un bot por tarjeta, y si el
 * terminal reporta una posición abierta en ese instrumento, se muestra con su
 * P&L real en vez de con cifras inventadas.
 */
function tarjetasDesdePanel(panel: BotPanel): AssetCard[] {
  return panel.bots.map((bot) => {
    const pos = panel.posiciones.find((p) => mismoInstrumento(p.symbol, bot.ticker));
    const pendiente = panel.pendientes_confirmacion.find((s) => mismoInstrumento(s.ticker, bot.ticker));
    const evento = (bot as AutoBot & { ultimo_evento?: BotLog | null }).ultimo_evento ?? null;

    let state: CardState;
    if (pos) state = (pos.profit ?? 0) >= 0 ? "open-profit" : "open-loss";
    else if (bot.status === "active") state = "automated";
    else state = "inactive";

    let signal: AssetCard["signal"] = "WAIT";
    if (pos) signal = pos.type === "BUY" ? "BUY" : "SELL";
    else if (pendiente) signal = pendiente.direction === "buy" ? "BUY" : "SELL";
    else if (bot.status === "active") signal = "SCANNING";

    const pnlPct =
      pos && panel.terminal.balance ? ((pos.profit ?? 0) / panel.terminal.balance) * 100 : undefined;

    return {
      id: bot.id,
      botId: bot.id,
      botStatus: bot.status,
      execMode: bot.exec_mode,
      riskPct: bot.risk_pct,
      pendingSignal: pendiente,
      ticket: pos?.ticket,
      pair: bot.ticker,
      state,
      signal,
      pnl: pos?.profit ?? undefined,
      pnlPct,
      entry: pos?.open_price ?? pendiente?.entry_price ?? undefined,
      lot: pos?.volume ?? pendiente?.lot_size ?? undefined,
      elapsed: pos?.open_time ? tiempoDesde(pos.open_time) : undefined,
      sl: pos?.sl ?? pendiente?.stop_loss ?? undefined,
      tp: pos?.tp ?? pendiente?.take_profit ?? undefined,
      deskVerdict: veredictoDesdeEvento(evento),
      agentMsg: evento?.detail ?? "",
      assetClass: claseDeActivo(bot.ticker),
      tpRatio: 2.0,
      scanTf: bot.timeframe,
    } satisfies AssetCard;
  });
}

function veredictoDesdeEvento(evento: BotLog | null): string {
  if (!evento) return "Sin datos";
  const mapa: Record<string, string> = {
    signal_auto: "Ejecutada",
    signal_visual: "Pide confirmación",
    signal_close: "Cierre enviado",
    gestion_mantener: "Mantener exposición",
    gestion_sl: "Stop protegido",
    gestion_sl_sugerida: "Propone proteger",
    gestion_sl_rechazada: "Stop descartado",
    gestion_cierre: "Cerrada",
    gestion_cierre_sugerido: "Propone cerrar",
    ia_rechazo: "Vetada por la Mesa",
    ia_rechazada: "Vetada por la Mesa",
    entrada_bloqueada: "Entrada bloqueada",
    bloqueado_posicion_ajena: "Posición ajena abierta",
    confirmada_a_mano: "Confirmada por ti",
    error: "Error",
    analysis: "Neutral",
  };
  return mapa[evento.event] ?? "Neutral";
}

function claseDeActivo(ticker: string): string {
  const t = ticker.toUpperCase();
  if (t.startsWith("^")) return "Índice";
  if (t.endsWith("=F")) return "Materia prima";
  if (t.startsWith("XAU") || t.startsWith("XAG")) return "Metal";
  if (/^[A-Z]{6}(=X)?$/.test(t)) return "Forex";
  if (t.includes("-USD")) return "Cripto";
  return "Acción";
}

function tiempoDesde(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const min = Math.floor((Date.now() - t) / 60000);
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  return `${h}h ${min % 60}m`;
}

function horaDe(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function tipoDeEvento(event: string): LogEntry["type"] {
  if (event === "signal_auto" || event === "confirmada_a_mano") return "buy";
  if (event === "signal_close" || event === "gestion_cierre") return "sell";
  if (
    event === "error" ||
    event === "entrada_bloqueada" ||
    event.startsWith("ia_rechaz") ||
    event.startsWith("bloqueado") ||
    event === "gestion_sl_rechazada"
  )
    return "warn";
  return "info";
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

type InstrumentDraft = {
  pair: string;
  assetClass?: string;
};

/**
 * Temporalidades que el servidor sabe analizar de verdad. El mínimo es 4 horas:
 * por debajo se dispara el número de operaciones (y los costes), y además roza
 * la prohibición de hiperactividad de las firmas de fondeo.
 * `value` es exactamente lo que entiende el backend, para que no haga falta
 * traducir y no se pueda colar una temporalidad que no existe.
 */
const TF_OPTIONS = [
  { value: "4H",  label: "H4 — 4 horas",   cycle: "Cada 4 horas",   min: 240 },
  { value: "6H",  label: "H6 — 6 horas",   cycle: "Cada 6 horas",   min: 360 },
  { value: "8H",  label: "H8 — 8 horas",   cycle: "Cada 8 horas",   min: 480 },
  { value: "12H", label: "H12 — 12 horas", cycle: "Cada 12 horas",  min: 720 },
  { value: "1D",  label: "D1 — Diario",    cycle: "Una vez al día", min: 1440 },
  { value: "1S",  label: "S1 — Semanal",   cycle: "Una vez por semana", min: 10080 },
];

/** El editor ya usa los nombres del backend; esto solo protege valores viejos. */
function tfBackend(valor: string): string {
  const equivalencias: Record<string, string> = {
    H2: "4H", H4: "4H", H6: "6H", H8: "8H", H12: "12H", D1: "1D", S1: "1S", W1: "1S",
  };
  return equivalencias[valor] ?? valor;
}

type LogEntry = { time: string; type: "buy"|"sell"|"info"|"warn"; msg: string };

const EXEC_MODE_OPTIONS = [
  { value: "auto",   label: "Automático",      hint: "Ejecuta sin preguntarte · la Mesa IA conserva el veto" },
  { value: "semi",   label: "Semi-automático", hint: "Solo ejecuta lo que la Mesa aprueba sin condiciones" },
  { value: "manual", label: "Manual",          hint: "Nunca toca el mercado · tú confirmas cada señal" },
] as const;

const CANAL_OPTIONS = [
  { value: "ambos",    label: "Telegram y correo" },
  { value: "telegram", label: "Solo Telegram" },
  { value: "email",    label: "Solo correo" },
  { value: "ninguno",  label: "Sin avisos" },
] as const;

/**
 * Plantillas de firmas de fondeo. No llevan marca: el usuario pone los números
 * de la suya. Los valores son los límites típicos de cada tipo de cuenta.
 */
const PROP_FIRM_TEMPLATES = [
  { id: "custom",       label: "Personalizada",            diaria: null, total: null, trailing: null },
  { id: "conservadora", label: "Conservadora (3% / 6%)",   diaria: 3,    total: 6,    trailing: false },
  { id: "static-dd",    label: "Drawdown estático (4% / 10%)", diaria: 4, total: 10,  trailing: false },
  { id: "trailing-dd",  label: "Drawdown trailing (3% / 6%)",  diaria: 3, total: 6,   trailing: true },
] as const;

/* ─── componente principal ───────────────────────────────── */
export function AvizorBotPanel() {
  // ── Datos reales del servidor ───────────────────────────────────────────────
  const [panel, setPanel] = useState<BotPanel | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);

  // ── Editor (se rellena con la configuración guardada) ──────────────────────
  const [tf, setTf]             = useState("4H");
  const [maxSig, setMaxSig]     = useState(5);
  const [riskPct, setRiskPct]   = useState(0.5);
  const [firmTemplate, setFirmTemplate] = useState<string>(PROP_FIRM_TEMPLATES[0].id);
  const [execMode, setExecMode] = useState<(typeof EXEC_MODE_OPTIONS)[number]["value"]>("semi");
  const [canales, setCanales]   = useState<(typeof CANAL_OPTIONS)[number]["value"]>("ambos");
  const [maxLoss, setMaxLoss]   = useState(3);
  const [maxGain, setMaxGain]   = useState(3);
  const [maxTotalDd, setMaxTotalDd] = useState(6);
  const [trailingDd, setTrailingDd] = useState(true);
  const [maxOpenPositions, setMaxOpenPositions] = useState(1);
  const [maxOpsDia, setMaxOpsDia] = useState(5);
  const [minSecs, setMinSecs]   = useState(150);
  const [weekendTrading, setWeekendTrading] = useState<"allowed" | "blocked">("blocked");
  const [newsBlackoutMins, setNewsBlackoutMins] = useState(30);
  const [saved, setSaved]       = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const [addPickerOpen, setAddPickerOpen] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [instrumentDraft, setInstrumentDraft] = useState<InstrumentDraft | null>(null);
  const addSearchRef = useRef<HTMLInputElement>(null);
  const configCargada = useRef(false);

  /** Avisos locales (lo que acabas de hacer tú), por encima del historial real. */
  const [avisos, setAvisos] = useState<LogEntry[]>([]);
  const addLog = useCallback((type: LogEntry["type"], msg: string) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    setAvisos(prev => [{ time, type, msg }, ...prev].slice(0, 6));
  }, []);

  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true);
    try {
      const p = await getBotPanel();
      setPanel(p);
      setErrorCarga("");
      // La primera vez, el editor se rellena con lo que hay guardado.
      if (!configCargada.current) {
        configCargada.current = true;
        aplicarConfigAlEditor(p.config);
      }
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : "No se pudo cargar";
      setErrorCarga(
        msg.includes("401")
          ? "Inicia sesión para ver y controlar tus bots."
          : "No se pudo conectar con el servidor del bot."
      );
    } finally {
      setCargando(false);
    }
  }, []);

  function aplicarConfigAlEditor(c: BotConfig) {
    setTf(c.timeframe);
    setMaxSig(c.max_senales_dia);
    setRiskPct(c.riesgo_pct);
    setFirmTemplate(c.plantilla_firma);
    setExecMode(c.exec_mode);
    setCanales(c.canales);
    setMaxLoss(c.max_perdida_diaria_pct);
    setMaxGain(c.max_ganancia_diaria_pct);
    setMaxTotalDd(c.max_drawdown_total_pct);
    setTrailingDd(c.drawdown_trailing);
    setMaxOpenPositions(c.max_posiciones);
    setMaxOpsDia(c.max_operaciones_dia);
    setMinSecs(c.min_segundos_en_mercado);
    setWeekendTrading(c.operar_fin_de_semana ? "allowed" : "blocked");
    setNewsBlackoutMins(c.ventana_noticias_min);
  }

  useEffect(() => {
    void cargar();
    const id = setInterval(() => void cargar(true), REFRESCO_MS);
    return () => clearInterval(id);
  }, [cargar]);

  const cards = useMemo(() => (panel ? tarjetasDesdePanel(panel) : []), [panel]);
  const pendientes = panel?.pendientes_confirmacion ?? [];
  const terminal = panel?.terminal;

  /** El bot está "activo" si hay al menos un bot en marcha. */
  const botOn = cards.some((c) => c.botStatus === "active");

  const log: LogEntry[] = useMemo(() => {
    const delServidor = (panel?.actividad ?? []).map((e) => ({
      time: horaDe(e.created_at),
      type: tipoDeEvento(e.event),
      msg: `${e.ticker} · ${e.detail ?? e.event}`,
    }));
    return [...avisos, ...delServidor].slice(0, 14);
  }, [panel, avisos]);

  const tfInfo = TF_OPTIONS.find(t => t.value === tf) ?? TF_OPTIONS[0];

  const openCount  = cards.filter(c => c.state === "open-profit" || c.state === "open-loss").length;
  const totalPnl   = cards.reduce((s, c) => s + (c.pnl ?? 0), 0);
  const sigCount   = (panel?.actividad ?? []).filter(
    (e) => e.event === "signal_auto" || e.event === "signal_visual"
  ).length;
  const pnlPctDia  = terminal?.balance ? (totalPnl / terminal.balance) * 100 : 0;

  const statBorderColor = (s: CardState) =>
    s === "open-profit" ? "border-l-[#1a7a40]" :
    s === "open-loss"   ? "border-l-[#b8860b]" :
    s === "automated"   ? "border-l-[#1a56a0]" : "border-l-[#ddd8c4]";

  const pulseClass = (s: CardState) =>
    s === "open-profit" ? "shadow-[0_0_0_1px_rgba(26,122,64,0.15)]" :
    s === "open-loss"   ? "shadow-[0_0_0_1px_rgba(184,134,11,0.15)]" : "";

  /** Quitar del seguimiento = detener el bot de verdad en el servidor. */
  const removeCard = async (id: string) => {
    const card = cards.find((c) => c.id === id);
    if (!card) return;
    if (card.ticket != null) {
      addLog("warn", `${card.pair} tiene una posición abierta: ciérrala antes de quitar el bot`);
      return;
    }
    if (!window.confirm(`¿Detener el bot de ${card.pair}? Dejará de analizar y de operar.`)) return;
    setOcupado(id);
    try {
      await stopBot(id);
      addLog("warn", `${card.pair} · bot detenido`);
      setExpandedIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      await cargar(true);
    } catch (ex) {
      addLog("warn", ex instanceof Error ? ex.message : "No se pudo detener el bot");
    } finally {
      setOcupado(null);
    }
  };

  /** Pausar o reanudar un bot concreto. */
  const togglePausaBot = async (card: AssetCard) => {
    setOcupado(card.id);
    try {
      if (card.botStatus === "active") {
        await pauseBot(card.botId);
        addLog("warn", `${card.pair} · bot pausado`);
      } else {
        await resumeBot(card.botId);
        addLog("info", `${card.pair} · bot reanudado`);
      }
      await cargar(true);
    } catch (ex) {
      addLog("warn", ex instanceof Error ? ex.message : "No se pudo cambiar el estado");
    } finally {
      setOcupado(null);
    }
  };

  /** Forzar un ciclo de análisis ahora mismo, sin esperar al cierre de vela. */
  const analizarAhora = async (card: AssetCard) => {
    setOcupado(card.id);
    try {
      const r = await forceRunBot(card.botId);
      const estado = (r.result as { status?: string } | undefined)?.status ?? "analizado";
      addLog("info", `${card.pair} · ciclo forzado: ${estado}`);
      await cargar(true);
    } catch (ex) {
      addLog("warn", ex instanceof Error ? ex.message : "No se pudo analizar");
    } finally {
      setOcupado(null);
    }
  };

  /** Confirmar a mano una señal que el bot dejó en espera. */
  const confirmarSenal = async (senal: Mt5Signal) => {
    const dir = senal.direction === "buy" ? "COMPRA" : "VENTA";
    if (
      !window.confirm(
        `Vas a enviar al terminal una ${dir} de ${senal.ticker}\n\n` +
          `Entrada ${senal.entry_price ?? "—"}\nStop ${senal.stop_loss ?? "—"}\n` +
          `Objetivo ${senal.take_profit ?? "—"}\nLotes ${senal.lot_size ?? "—"}\n\n` +
          `¿Confirmas?`
      )
    )
      return;
    setOcupado(senal.id);
    try {
      const r = await confirmBotSignal(senal.id);
      addLog("buy", `${senal.ticker} · ${dir} confirmada y enviada al terminal`);
      if (!r.ok) addLog("warn", r.mensaje);
      await cargar(true);
    } catch (ex) {
      addLog("warn", ex instanceof Error ? ex.message : "No se pudo confirmar");
    } finally {
      setOcupado(null);
    }
  };

  const descartarSenal = async (senal: Mt5Signal) => {
    setOcupado(senal.id);
    try {
      await discardBotSignal(senal.id);
      addLog("warn", `${senal.ticker} · señal descartada`);
      await cargar(true);
    } catch (ex) {
      addLog("warn", ex instanceof Error ? ex.message : "No se pudo descartar");
    } finally {
      setOcupado(null);
    }
  };

  const toggleCardExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAllCards = () => setExpandedIds(new Set(cards.map((c: AssetCard) => c.id)));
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
    if (cards.some((c: AssetCard) => mismoInstrumento(c.pair, p))) {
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

  /** Dar de alta el instrumento: crea el bot de verdad en el servidor. */
  const commitDraftToTracking = async (draft: InstrumentDraft): Promise<boolean> => {
    const p = normalizePair(draft.pair);
    if (!p) return false;
    if (cards.some((c: AssetCard) => mismoInstrumento(c.pair, p))) {
      addLog("warn", `${p} ya está en seguimiento`);
      setInstrumentDraft(null);
      setAddQuery("");
      return false;
    }
    try {
      await activateBot({
        ticker: p,
        timeframe: tfBackend(tf),
        risk_pct: riskPct,
        exec_mode: execMode,
        canales,
      });
      addLog("info", `${p} activado · ${tfBackend(tf)} · riesgo ${riskPct}% · modo ${execMode}`);
      setInstrumentDraft(null);
      setAddQuery("");
      setAddPickerOpen(false);
      await cargar(true);
      return true;
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : "No se pudo activar";
      addLog("warn", `${p} · ${msg}`);
      return false;
    }
  };

  /** Guarda la configuración en el servidor y, si hay instrumento en edición, lo activa. */
  const saveConfig = async () => {
    setGuardando(true);
    try {
      const r = await saveBotConfig({
        timeframe: tfBackend(tf),
        max_senales_dia: maxSig,
        exec_mode: execMode,
        canales,
        riesgo_pct: riskPct,
        plantilla_firma: firmTemplate,
        max_perdida_diaria_pct: maxLoss,
        max_ganancia_diaria_pct: maxGain,
        max_drawdown_total_pct: maxTotalDd,
        drawdown_trailing: trailingDd,
        max_posiciones: maxOpenPositions,
        max_operaciones_dia: maxOpsDia,
        min_segundos_en_mercado: minSecs,
        operar_fin_de_semana: weekendTrading === "allowed",
        ventana_noticias_min: newsBlackoutMins,
      });
      // El servidor recorta lo que pase de los topes; hay que decirlo, no callarlo.
      if (r.recortes.length > 0) {
        aplicarConfigAlEditor(r.config);
        addLog("warn", `Ajustado al límite permitido: ${r.recortes.join(", ")}`);
      } else {
        addLog("info", `Configuración guardada${r.bots_actualizados > 0 ? ` · ${r.bots_actualizados} bot(s) actualizados` : ""}`);
      }

      const draft = resolveDraftForSave();
      if (draft) await commitDraftToTracking(draft);

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      await cargar(true);
    } catch (ex) {
      addLog("warn", ex instanceof Error ? ex.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  };

  /** Interruptor general: pausa o reanuda todos los bots a la vez. */
  const toggleBot = async () => {
    if (cards.length === 0) {
      addLog("warn", "No hay ningún bot: añade un instrumento primero");
      return;
    }
    setOcupado("global");
    try {
      const r = await setAllBots(botOn ? "pausar" : "reanudar");
      addLog(botOn ? "warn" : "info",
        botOn ? `Bot detenido · ${r.bots_afectados} pausado(s)` : `Bot activo · ${r.bots_afectados} en marcha`);
      await cargar(true);
    } catch (ex) {
      addLog("warn", ex instanceof Error ? ex.message : "No se pudo cambiar el estado");
    } finally {
      setOcupado(null);
    }
  };

  /** Aplica una plantilla de firma a los campos de riesgo. */
  const aplicarPlantilla = (id: string) => {
    setFirmTemplate(id);
    const t = PROP_FIRM_TEMPLATES.find((x) => x.id === id);
    if (!t || t.diaria == null) return;
    setMaxLoss(t.diaria);
    if (t.total != null) setMaxTotalDd(t.total);
    if (t.trailing != null) setTrailingDd(t.trailing);
    addLog("info", `Plantilla aplicada: ${t.label}`);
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
              onClick={() => void toggleBot()}
              disabled={ocupado === "global" || cargando}
              title={cards.length === 0 ? "Añade un instrumento al seguimiento primero" : "Pausar o reanudar todos los bots"}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-4 font-mono text-xs font-bold transition-all disabled:opacity-50 ${
                botOn
                  ? "border-[var(--bull)]/50 bg-[var(--bull)]/8 text-[var(--bull)]"
                  : "border-[var(--bear)]/40 bg-[var(--bear)]/8 text-[var(--bear)]"
              }`}
            >
              {ocupado === "global" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${botOn ? "bg-[var(--bull)]" : "bg-[var(--bear)]"}`}
                />
              )}
              {botOn ? "ACTIVO" : "PARADO"}
            </button>
            {/* Estado del terminal MT5: sin él, el bot analiza pero no ejecuta nada */}
            <span
              title={
                terminal?.conectado
                  ? `Terminal conectado · cuenta ${terminal.cuenta ?? "—"} · último pulso hace ${terminal.segundos_desde_pulso ?? 0}s`
                  : "El experto de MT5 no está dando señales de vida: el bot analizará, pero no podrá ejecutar"
              }
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[10px] font-bold ${
                terminal?.conectado
                  ? "border-[var(--bull)]/40 bg-[var(--bull)]/8 text-[var(--bull)]"
                  : "border-[var(--gold)]/40 bg-[var(--gold)]/8 text-[var(--gold)]"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${terminal?.conectado ? "bg-[var(--bull)]" : "bg-[var(--gold)]"}`} />
              {terminal?.conectado ? "MT5" : "SIN MT5"}
            </span>
            <button
              type="button"
              onClick={() => void cargar()}
              title="Actualizar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--muted)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
            >
              {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* ── STATS ── */}
      <div className={`flex border-b border-[var(--border)] bg-[var(--background)] pr-4 ${PL_IMMERSIVE}`}>
        {[
          { label: "instrumentos", value: cards.length, color: "text-[var(--accent)]", glow: "from-[var(--accent)]/5" },
          { label: "en operación", value: openCount, color: "text-[var(--bull)]", glow: "from-[var(--bull)]/5" },
          {
            // P&L flotante real de las posiciones que reporta el terminal.
            label: "P&L abierto",
            value: terminal?.balance
              ? `${totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)} (${pnlPctDia >= 0 ? "+" : ""}${pnlPctDia.toFixed(2)}%)`
              : "—",
            color: totalPnl >= 0 ? "text-[var(--bull)]" : "text-[var(--bear)]",
            glow: totalPnl >= 0 ? "from-[var(--bull)]/5" : "from-[var(--bear)]/5",
          },
          {
            label: "equity",
            value: terminal?.equity != null ? terminal.equity.toFixed(2) : "sin MT5",
            color: "text-[var(--gold)]",
            glow: "from-[var(--gold)]/5",
          },
          {
            label: "por confirmar",
            value: pendientes.length,
            color: pendientes.length > 0 ? "text-[var(--gold)]" : "text-[var(--foreground)]",
            glow: "from-[var(--foreground)]/3",
          },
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
          {/* No se puede hacer nada sin servidor: hay que decirlo, no fingir datos */}
          {errorCarga ? (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-[var(--bear)]/35 bg-[var(--bear)]/8 p-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--bear)]" strokeWidth={2.25} />
              <div>
                <p className="text-[12px] font-semibold text-[var(--bear)]">{errorCarga}</p>
                <button
                  type="button"
                  onClick={() => void cargar()}
                  className="mt-1 font-mono text-[10px] font-semibold text-[var(--accent)] underline underline-offset-2"
                >
                  Reintentar
                </button>
              </div>
            </div>
          ) : null}

          {/* Señales esperando confirmación, arriba del todo: es lo urgente */}
          {pendientes.length > 0 ? (
            <div className="mb-3 rounded-xl border border-[var(--gold)]/40 bg-[var(--gold)]/8 p-3">
              <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--gold)]">
                <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2.5} />
                {pendientes.length} señal{pendientes.length > 1 ? "es" : ""} esperando tu confirmación
              </p>
              <div className="space-y-1.5">
                {pendientes.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 py-2"
                  >
                    <span className="font-mono text-xs font-bold text-[var(--foreground)]">{s.ticker}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        s.direction === "buy"
                          ? "border border-[var(--bull)]/30 bg-[var(--bull)]/12 text-[var(--bull)]"
                          : "border border-[var(--bear)]/30 bg-[var(--bear)]/10 text-[var(--bear)]"
                      }`}
                    >
                      {s.direction === "buy" ? "BUY ▲" : "SELL ▼"}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--muted)]">
                      entrada {s.entry_price ?? "—"} · stop {s.stop_loss ?? "—"} · obj. {s.take_profit ?? "—"}
                    </span>
                    <span className="font-mono text-[9px] text-[var(--muted)]">{horaDe(s.created_at)}</span>
                    <div className="ml-auto flex gap-1.5">
                      <button
                        type="button"
                        disabled={ocupado === s.id}
                        onClick={() => void confirmarSenal(s)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--bull)]/45 bg-[var(--bull)]/10 px-2.5 py-1 font-mono text-[10px] font-bold text-[var(--bull)] transition hover:bg-[var(--bull)]/16 disabled:opacity-50"
                      >
                        {ocupado === s.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Check className="h-3 w-3" strokeWidth={2.5} />
                        )}
                        Confirmar
                      </button>
                      <button
                        type="button"
                        disabled={ocupado === s.id}
                        onClick={() => void descartarSenal(s)}
                        className="inline-flex items-center rounded-md border border-[var(--border)] px-2 py-1 font-mono text-[10px] text-[var(--muted)] transition hover:border-[var(--bear)]/45 hover:text-[var(--bear)] disabled:opacity-50"
                      >
                        <X className="h-3 w-3" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Sin bots todavía */}
          {!cargando && !errorCarga && cards.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[var(--border)] py-10 text-center">
              <Radio className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-[var(--foreground)]">Ningún instrumento en seguimiento</p>
              <p className="max-w-sm text-[11px] leading-relaxed text-[var(--muted)]">
                Búscalo en «Añadir al seguimiento», ajusta el riesgo y las reglas en el editor y pulsa
                «Guardar y enviar». A partir de ahí el bot lo analiza cada ciclo.
              </p>
            </div>
          ) : null}

          {cargando && cards.length === 0 && !errorCarga ? (
            <div className="flex items-center justify-center gap-2 py-10 font-mono text-[11px] text-[var(--muted)]">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando estado del bot…
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            {cards.map((card: AssetCard) => {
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
                      onClick={() => void removeCard(card.id)}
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
                        {card.agentMsg
                          ? <><span className="font-semibold">Último ciclo · </span>{card.agentMsg}</>
                          : card.botStatus === "active"
                            ? `Analizando cada ${scanCycle} · esperando señal…`
                            : "Bot pausado"}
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
                          <div className="font-mono text-[9px] text-[var(--muted)]">Ciclo</div>
                          <div className="font-mono text-sm font-bold text-[var(--foreground)]">
                            {card.scanTf ?? "4H"}
                          </div>
                        </div>
                        <div className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[var(--muted)]">Riesgo</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-[var(--foreground)]">
                            {card.riskPct}%
                          </div>
                        </div>
                        <div className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[var(--muted)]">Modo</div>
                          <div className="font-mono text-sm font-bold text-[var(--foreground)]">
                            {card.execMode === "auto" ? "Auto" : card.execMode === "semi" ? "Semi" : "Manual"}
                          </div>
                        </div>
                        <div className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1.5">
                          <div className="font-mono text-[9px] text-[var(--muted)]">Estado</div>
                          <div className="font-mono text-sm font-bold text-[var(--foreground)]">
                            {card.botStatus === "active" ? "Activo" : "Pausado"}
                          </div>
                        </div>
                      </div>
                      <p className="mt-2 font-mono text-[10px] leading-relaxed text-[var(--muted)]">
                        {card.botStatus === "active"
                          ? "Postura neutral hasta que el análisis confirme BUY o SELL al cierre de vela. Puedes forzar un ciclo ahora con el rayo."
                          : "Bot pausado: no analiza ni opera hasta que lo reanudes."}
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
                        {/* Señal esperando TU confirmación: aquí se envía de verdad */}
                        {card.pendingSignal ? (
                          <div className="relative mt-3 border-t border-[var(--border)] pt-3">
                            <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--gold)]">
                              Esperando tu confirmación
                            </p>
                            <div className="mb-2 grid grid-cols-4 gap-1.5">
                              {[
                                { l: "entrada", v: card.pendingSignal.entry_price },
                                { l: "stop",    v: card.pendingSignal.stop_loss },
                                { l: "objetivo",v: card.pendingSignal.take_profit },
                                { l: "lotes",   v: card.pendingSignal.lot_size },
                              ].map((x) => (
                                <div key={x.l} className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1">
                                  <div className="font-mono text-[9px] text-[var(--muted)]">{x.l}</div>
                                  <div className="font-mono text-xs font-bold tabular-nums text-[var(--foreground)]">
                                    {x.v ?? "—"}
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={ocupado === card.pendingSignal.id}
                                onClick={() => void confirmarSenal(card.pendingSignal!)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--bull)]/45 bg-[var(--bull)]/10 px-3 py-1.5 font-mono text-[11px] font-bold text-[var(--bull)] transition hover:bg-[var(--bull)]/16 disabled:opacity-50"
                              >
                                {ocupado === card.pendingSignal.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                                )}
                                Confirmar {card.pendingSignal.direction === "buy" ? "compra" : "venta"}
                              </button>
                              <button
                                type="button"
                                disabled={ocupado === card.pendingSignal.id}
                                onClick={() => void descartarSenal(card.pendingSignal!)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 font-mono text-[11px] text-[var(--muted)] transition hover:border-[var(--bear)]/45 hover:text-[var(--bear)] disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                                Descartar
                              </button>
                            </div>
                            <p className="mt-2 font-mono text-[9px] leading-relaxed text-[var(--muted)]">
                              Al confirmar, la orden sale al terminal con ese stop. Si han pasado más de 45
                              minutos desde el análisis, se rechaza: el precio ya no es el mismo.
                            </p>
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
                    title="Analizar ahora, sin esperar al cierre de vela"
                    disabled={ocupado === card.id || card.botStatus !== "active"}
                    onClick={() => void analizarAhora(card)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--gold)]/35 bg-[var(--gold)]/8 text-[var(--gold)] transition hover:border-[var(--gold)]/60 disabled:opacity-40"
                  >
                    {ocupado === card.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Zap className="h-4 w-4" strokeWidth={2.25} />
                    )}
                  </button>
                  <button
                    type="button"
                    title={card.botStatus === "active" ? "Pausar este bot" : "Reanudar este bot"}
                    disabled={ocupado === card.id}
                    onClick={() => void togglePausaBot(card)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:opacity-40 ${
                      card.botStatus === "active"
                        ? "border-[var(--accent)]/35 bg-[var(--accent)]/8 text-[var(--accent)] hover:border-[var(--accent)]/60"
                        : "border-[var(--bull)]/35 bg-[var(--bull)]/8 text-[var(--bull)] hover:border-[var(--bull)]/60"
                    }`}
                  >
                    <span className="font-mono text-xs font-bold">
                      {card.botStatus === "active" ? "❚❚" : "▶"}
                    </span>
                  </button>
                  <button
                    type="button"
                    title={card.ticket != null ? "Cierra la posición antes de quitar el bot" : "Detener y quitar"}
                    disabled={ocupado === card.id}
                    onClick={() => void removeCard(card.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--bear)]/30 bg-[var(--bear)]/8 text-[var(--bear)] transition hover:border-[var(--bear)]/50 disabled:opacity-40"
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
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Riesgo por operación %</label>
                <input
                  type="number" value={riskPct} min={0.1} max={2} step={0.05}
                  onChange={(e) => setRiskPct(+e.target.value)} className={inputClass}
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Máx. señales / día</label>
                <input type="number" value={maxSig} min={1} max={20} onChange={(e) => setMaxSig(+e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="mt-2 rounded-md border border-[var(--gold)]/25 bg-[var(--gold)]/8 px-2 py-1 font-mono text-[9px] leading-relaxed text-[var(--foreground)]">
              Mínimo 4 horas. Con 0,25–0,5% de riesgo por operación es con lo que más cuentas de
              fondeo se aprueban: al 1% el límite diario te saca antes.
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
            <div className="mt-2 rounded-md border border-[var(--gold)]/25 bg-[var(--gold)]/8 px-2 py-1 font-mono text-[9px] leading-relaxed text-[var(--foreground)]">
              Sin aprobación de la Mesa IA no se abre nada, ni siquiera en automático. Si la IA no
              responde, el bot protege lo que haya abierto pero no entra en nada nuevo.
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-[10px] font-semibold text-[var(--muted)]">
                Avisos de este bot
              </label>
              <select
                value={canales}
                onChange={(e) => setCanales(e.target.value as typeof canales)}
                className={inputClass}
              >
                {CANAL_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              <p className="mt-1 font-mono text-[9px] leading-relaxed text-[var(--muted)]">
                Los avisos van solo a tu cuenta. Para recibirlos por Telegram tienes que haber
                vinculado tu chat desde el perfil.
              </p>
            </div>
          </EditorSection>

          <EditorSection title="Reglas cuenta de fondeo" icon={Shield} accent="text-[var(--gold)]" pendingEdit={editorHasPendingWork}>
            <div className="mb-2">
              <label className="mb-1 block text-[10px] font-semibold text-[var(--muted)]">Plantilla / tipo de cuenta</label>
              <select
                value={firmTemplate}
                onChange={(e) => aplicarPlantilla(e.target.value)}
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
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Tipo de drawdown</label>
                <select
                  value={trailingDd ? "trailing" : "estatico"}
                  onChange={(e) => setTrailingDd(e.target.value === "trailing")}
                  className={inputClass}
                >
                  <option value="estatico">Estático (sobre el inicial)</option>
                  <option value="trailing">Trailing (sigue al máximo)</option>
                </select>
              </div>
            </div>
            <div className="mb-2 flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Máx. posiciones a la vez</label>
                <input type="number" value={maxOpenPositions} min={1} max={10} onChange={(e) => setMaxOpenPositions(+e.target.value)} className={inputClass} />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[10px] text-[var(--muted)]">Máx. operaciones / día</label>
                <input type="number" value={maxOpsDia} min={1} max={50} onChange={(e) => setMaxOpsDia(+e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="mb-2">
              <label className="mb-1 block text-[10px] text-[var(--muted)]">Tiempo mín. en trade (seg)</label>
              <input type="number" value={minSecs} min={120} step={30} onChange={(e) => setMinSecs(+e.target.value)} className={inputClass} />
              <p className="mt-1 font-mono text-[9px] leading-relaxed text-[var(--muted)]">
                No bajes de 120: muchas firmas prohíben las operaciones de menos de 2 minutos y lo
                consideran scalping de ticks.
              </p>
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
            onClick={() => void saveConfig()}
            disabled={saved || guardando}
            className={`m-4 rounded-xl border py-3 text-sm font-bold transition-all ${
              saved
                ? "border-[var(--bull)]/50 bg-gradient-to-b from-[var(--bull)] to-[#145f30] text-white shadow-[0_0_16px_rgba(26,122,64,0.25)]"
                : editorHasPendingWork
                  ? "border-[var(--gold)]/60 bg-gradient-to-b from-[var(--gold)] to-[#9a7008] text-white shadow-[0_0_16px_rgba(184,134,11,0.25)] hover:brightness-110"
                  : "border-[var(--accent)]/45 bg-gradient-to-b from-[var(--accent)] to-[#1240a0] text-white shadow-[0_0_16px_rgba(26,86,160,0.25)] hover:brightness-110"
            }`}
          >
            {guardando
              ? "Guardando…"
              : saved
                ? "Guardado ✓"
                : editorHasPendingWork
                  ? `Guardar y activar ${resolveDraftForSave()?.pair ?? "instrumento"}`
                  : "Guardar configuración"}
          </button>
        </aside>
      </div>
    </div>
  );
}
