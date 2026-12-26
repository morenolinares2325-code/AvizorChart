"use client";
/**
 * BotAutoPanel — Panel del Bot Autónomo.
 * Muestra bots activos, permite activar uno nuevo y ver logs por bot.
 * Se embebe como pestaña dentro de Mt5Panel.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronUp,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Square,
  Zap,
} from "lucide-react";
import type { AutoBot, BotCanales, BotLog, ExecMode } from "@/lib/mt5Api";
import {
  activateBot,
  forceRunBot,
  getBotLogs,
  listBots,
  pauseBot,
  resumeBot,
  stopBot,
} from "@/lib/mt5Api";

// ── Helpers visuales ──────────────────────────────────────────────────────────
const TF_OPTIONS = ["4H", "6H", "12H", "1D"] as const;
type TfOption = (typeof TF_OPTIONS)[number];

function statusBadge(status: AutoBot["status"]) {
  if (status === "active")
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-950/30 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-emerald-400">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
        Activo
      </span>
    );
  if (status === "paused")
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-950/30 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-amber-400">
        <Pause className="h-2.5 w-2.5" />
        Pausado
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700/50 bg-zinc-900/30 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-zinc-500">
      <Square className="h-2.5 w-2.5" />
      Detenido
    </span>
  );
}

function eventBadge(event: BotLog["event"]) {
  const cfg: Record<string, { label: string; cls: string }> = {
    signal_auto:   { label: "⚡ AUTO",    cls: "border-indigo-500/30 bg-indigo-950/30 text-indigo-300" },
    signal_visual: { label: "🔔 VISUAL",  cls: "border-amber-500/30 bg-amber-950/30 text-amber-300" },
    signal_close:  { label: "✖ CIERRE",   cls: "border-rose-500/30 bg-rose-950/30 text-rose-300" },
    analysis:      { label: "📊 ANÁLISIS", cls: "border-zinc-700/40 bg-zinc-900/30 text-zinc-400" },
    error:         { label: "⚠ ERROR",    cls: "border-red-500/30 bg-red-950/30 text-red-300" },
  };
  const c = cfg[event] ?? { label: event, cls: "border-zinc-700 text-zinc-500" };
  return (
    <span className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide ${c.cls}`}>
      {c.label}
    </span>
  );
}

function relTime(iso: string | null): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "justo ahora";
  if (m < 60) return `hace ${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h}h`;
  return `hace ${Math.floor(h / 24)}d`;
}

// ── Componente fila de bot ────────────────────────────────────────────────────
function BotRow({
  bot,
  onRefresh,
}: {
  bot: AutoBot;
  onRefresh: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [logs, setLogs] = useState<BotLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [runningForce, setRunningForce] = useState(false);

  async function loadLogs() {
    setLoadingLogs(true);
    try {
      const { logs: l } = await getBotLogs(bot.id, 20);
      setLogs(l);
    } catch {
      /* noop */
    } finally {
      setLoadingLogs(false);
    }
  }

  async function toggleExpand() {
    if (!expanded) await loadLogs();
    setExpanded((e) => !e);
  }

  async function handlePauseResume() {
    try {
      if (bot.status === "active") await pauseBot(bot.id);
      else if (bot.status === "paused") await resumeBot(bot.id);
      onRefresh();
    } catch {/* noop */}
  }

  async function handleStop() {
    if (!confirm(`¿Detener el bot de ${bot.ticker}? No ejecutará más ciclos.`)) return;
    try {
      await stopBot(bot.id);
      onRefresh();
    } catch {/* noop */}
  }

  async function handleForce() {
    setRunningForce(true);
    try {
      await forceRunBot(bot.id);
      await loadLogs();
      onRefresh();
    } catch {/* noop */}
    finally { setRunningForce(false); }
  }

  const dirColor = bot.last_direction === "BUY"
    ? "text-emerald-400" : bot.last_direction === "SELL" ? "text-rose-400" : "text-zinc-500";

  return (
    <div className="rounded-xl border border-white/[0.07] bg-black/30">
      {/* Header del bot */}
      <div className="flex items-center gap-2 px-3 py-2.5">
        <Bot className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
        <span className="font-mono text-xs font-bold text-zinc-100">{bot.ticker}</span>
        <span className="rounded border border-zinc-700/50 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">
          {bot.timeframe}
        </span>
        {statusBadge(bot.status)}
        <div className="flex-1" />
        {/* Dirección última */}
        {bot.last_direction && (
          <span className={`font-mono text-[10px] font-semibold ${dirColor}`}>
            {bot.last_direction}
          </span>
        )}
        <span className="font-mono text-[9px] text-zinc-500">
          {bot.cycles} ciclos · {bot.signals_sent} señales
        </span>
        {/* Acciones */}
        {bot.status !== "stopped" && (
          <>
            <button
              type="button"
              title="Forzar ciclo ahora"
              onClick={handleForce}
              disabled={runningForce}
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 text-zinc-400 transition hover:border-indigo-500/50 hover:text-indigo-300"
            >
              {runningForce ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Zap className="h-3 w-3" />
              )}
            </button>
            <button
              type="button"
              title={bot.status === "active" ? "Pausar" : "Reanudar"}
              onClick={handlePauseResume}
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 text-zinc-400 transition hover:border-amber-500/50 hover:text-amber-300"
            >
              {bot.status === "active" ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>
            <button
              type="button"
              title="Detener bot"
              onClick={handleStop}
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 text-zinc-400 transition hover:border-rose-500/50 hover:text-rose-300"
            >
              <Square className="h-3 w-3" />
            </button>
          </>
        )}
        <button
          type="button"
          onClick={toggleExpand}
          className="flex h-6 w-6 items-center justify-center rounded border border-white/10 text-zinc-400 transition hover:border-white/20"
        >
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      {/* Stats rápidas */}
      <div className="flex gap-3 border-t border-white/[0.04] px-3 py-1.5 text-[10px] text-zinc-500">
        <span>Riesgo: <span className="text-zinc-300">{bot.risk_pct}%</span></span>
        <span>Modo: <span className="text-zinc-300">{bot.exec_mode ?? "semi"}</span></span>
        {bot.lot_size && <span>Lotes: <span className="text-zinc-300">{bot.lot_size}</span></span>}
        <span>Último análisis: <span className="text-zinc-300">{relTime(bot.last_analysis)}</span></span>
      </div>

      {/* Logs expandidos */}
      {expanded && (
        <div className="border-t border-white/[0.04] px-3 py-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
              Últimos eventos
            </span>
            {loadingLogs && <Loader2 className="h-3 w-3 animate-spin text-zinc-500" />}
          </div>
          {logs.length === 0 && !loadingLogs ? (
            <p className="text-[10px] text-zinc-600">Sin eventos registrados</p>
          ) : (
            <div className="space-y-1">
              {logs.map((log) => (
                <div key={log.id} className="flex items-start gap-2 rounded-lg bg-white/[0.02] px-2 py-1.5">
                  {eventBadge(log.event)}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] text-zinc-300">{log.detail ?? log.event}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[9px] text-zinc-600">
                    {relTime(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Formulario de activación ──────────────────────────────────────────────────
function ActivateForm({
  defaultTicker,
  onDone,
}: {
  defaultTicker?: string;
  onDone: () => void;
}) {
  const [ticker, setTicker] = useState(defaultTicker?.toUpperCase() ?? "");
  const [tf, setTf] = useState<TfOption>("4H");
  const [riskPct, setRiskPct] = useState("0.5");
  const [execMode, setExecMode] = useState<ExecMode>("semi");
  const [canales, setCanales] = useState<BotCanales>("ambos");
  const [lotSize, setLotSize] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!ticker.trim()) { setErr("Introduce un ticker"); return; }
    setLoading(true);
    try {
      await activateBot({
        ticker: ticker.trim().toUpperCase(),
        timeframe: tf,
        risk_pct: parseFloat(riskPct) || 0.5,
        lot_size: lotSize ? parseFloat(lotSize) : null,
        exec_mode: execMode,
        canales,
      });
      onDone();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Error activando bot");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-4">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
        Nuevo Bot Autónomo
      </p>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="font-mono text-[10px] text-zinc-400">Ticker</label>
          <input
            value={ticker}
            onChange={(e) => setTicker(e.target.value.toUpperCase())}
            placeholder="EURUSD, AAPL…"
            className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/50"
          />
        </div>
        <div className="space-y-1">
          <label className="font-mono text-[10px] text-zinc-400">Timeframe</label>
          <div className="flex gap-1">
            {TF_OPTIONS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTf(t)}
                className={`flex-1 rounded-lg border py-1.5 font-mono text-[10px] transition ${
                  tf === t
                    ? "border-indigo-500/60 bg-indigo-900/40 text-indigo-300"
                    : "border-white/10 text-zinc-500 hover:border-white/20"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="font-mono text-[10px] text-zinc-400">Riesgo %</label>
          <input
            value={riskPct}
            onChange={(e) => setRiskPct(e.target.value)}
            type="number" min="0.1" max="10" step="0.1"
            className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-indigo-500/50"
          />
        </div>
        <div className="space-y-1">
          <label className="font-mono text-[10px] text-zinc-400">Lotes fijos (opcional)</label>
          <input
            value={lotSize}
            onChange={(e) => setLotSize(e.target.value)}
            type="number" min="0.01" step="0.01" placeholder="auto"
            className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/50"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="font-mono text-[10px] text-zinc-400">Modo</label>
          <select
            value={execMode}
            onChange={(e) => setExecMode(e.target.value as ExecMode)}
            className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-indigo-500/50"
          >
            <option value="auto">Automático · ejecuta solo</option>
            <option value="semi">Semi · la IA decide</option>
            <option value="manual">Manual · tú confirmas</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="font-mono text-[10px] text-zinc-400">Avisos</label>
          <select
            value={canales}
            onChange={(e) => setCanales(e.target.value as BotCanales)}
            className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-indigo-500/50"
          >
            <option value="ambos">Telegram y correo</option>
            <option value="telegram">Solo Telegram</option>
            <option value="email">Solo correo</option>
            <option value="ninguno">Sin avisos</option>
          </select>
        </div>
      </div>

      {/* Explicación de umbrales */}
      <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-2.5 text-[9px] text-zinc-500 leading-relaxed">
        <p><span className="text-indigo-400 font-semibold">⚡ Señal fuerte</span> (score ≥ 65 o ≥ 3/4 indicadores) → se ejecuta, siempre con el visto bueno de la Mesa IA.</p>
        <p><span className="text-amber-400 font-semibold">🔔 Señal media</span> (score ≥ 50) → alerta, la confirmas tú.</p>
        <p><span className="text-rose-400 font-semibold">✖ Reversión</span> con posición abierta → cierre (en modo manual, solo aviso).</p>
        <p className="mt-1 text-zinc-600">Sin aprobación de la IA no se abre nada, ni en modo automático.</p>
      </div>

      {err && (
        <p className="flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-950/20 px-3 py-1.5 text-[10px] text-rose-300">
          <AlertTriangle className="h-3 w-3 shrink-0" /> {err}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-500/50 bg-indigo-900/40 py-2 font-mono text-xs font-semibold text-indigo-200 transition hover:bg-indigo-900/60 disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Activity className="h-3.5 w-3.5" />}
        Activar Bot Autónomo
      </button>
    </form>
  );
}

// ── Panel principal ───────────────────────────────────────────────────────────
export function BotAutoPanel({ defaultTicker }: { defaultTicker?: string }) {
  const [bots, setBots] = useState<AutoBot[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchBots = useCallback(async () => {
    setLoading(true);
    try {
      const { bots: b } = await listBots();
      setBots(b);
    } catch {/* noop */}
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void fetchBots();
    intervalRef.current = setInterval(() => void fetchBots(), 15_000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [fetchBots]);

  const activeBots  = bots.filter((b) => b.status === "active");
  const pausedBots  = bots.filter((b) => b.status === "paused");
  const stoppedBots = bots.filter((b) => b.status === "stopped").slice(0, 5);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 scrollbar-thin">
      {/* Cabecera */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-indigo-400" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-200">
            Bot Autónomo
          </span>
          {activeBots.length > 0 && (
            <span className="rounded-full border border-emerald-500/30 bg-emerald-950/30 px-2 py-0.5 font-mono text-[9px] text-emerald-400">
              {activeBots.length} activo{activeBots.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => void fetchBots()}
            className="flex h-7 w-7 items-center justify-center rounded border border-white/10 text-zinc-400 transition hover:border-white/20"
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => setShowForm((f) => !f)}
            className={`flex h-7 items-center gap-1.5 rounded border px-2.5 font-mono text-[10px] font-semibold transition ${
              showForm
                ? "border-indigo-500/50 bg-indigo-900/40 text-indigo-300"
                : "border-white/10 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
            }`}
          >
            <Plus className="h-3 w-3" />
            Nuevo Bot
          </button>
        </div>
      </div>

      {/* Formulario de activación */}
      {showForm && (
        <ActivateForm
          defaultTicker={defaultTicker}
          onDone={() => {
            setShowForm(false);
            void fetchBots();
          }}
        />
      )}

      {/* Sin bots */}
      {bots.length === 0 && !loading && !showForm && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-white/10 py-10 text-center">
          <Bot className="h-8 w-8 text-zinc-700" />
          <p className="text-sm text-zinc-500">No hay bots activos</p>
          <p className="max-w-xs text-[11px] text-zinc-600">
            Activa un ticker desde la Mesa de Analistas o pulsa «Nuevo Bot» para que el sistema analice y opere automáticamente.
          </p>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-1.5 font-mono text-[10px] font-semibold text-indigo-300 transition hover:bg-indigo-950/50"
          >
            <Plus className="h-3 w-3" />
            Activar primer bot
          </button>
        </div>
      )}

      {/* Bots activos */}
      {activeBots.length > 0 && (
        <section className="space-y-2">
          <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">Activos</p>
          {activeBots.map((b) => (
            <BotRow key={b.id} bot={b} onRefresh={() => void fetchBots()} />
          ))}
        </section>
      )}

      {/* Bots pausados */}
      {pausedBots.length > 0 && (
        <section className="space-y-2">
          <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">Pausados</p>
          {pausedBots.map((b) => (
            <BotRow key={b.id} bot={b} onRefresh={() => void fetchBots()} />
          ))}
        </section>
      )}

      {/* Bots detenidos (últimos 5) */}
      {stoppedBots.length > 0 && (
        <section className="space-y-2 opacity-50">
          <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">Detenidos</p>
          {stoppedBots.map((b) => (
            <BotRow key={b.id} bot={b} onRefresh={() => void fetchBots()} />
          ))}
        </section>
      )}
    </div>
  );
}
