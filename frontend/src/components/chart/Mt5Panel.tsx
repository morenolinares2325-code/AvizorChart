"use client";

/**
 * Mt5Panel.tsx — Panel suplementario MT5 Bridge
 *
 * Muestra en tiempo real:
 *  - Estado de conexión del EA (verde/rojo)
 *  - Balance y equity de la cuenta
 *  - Posiciones abiertas (desde heartbeat del EA)
 *  - Log de señales con diferenciación visual:
 *      🔔 naranja = visual (solo alerta, NO se envía al EA)
 *      ⚡ verde/rojo = auto (se envía al EA para ejecución)
 *
 * Formulario para enviar señales desde la Mesa.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { BotAutoPanel } from "@/components/chart/BotAutoPanel";
import {
  AlertTriangle,
  Zap,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  X,
  CheckCircle2,
  Clock,
  XCircle,
  Send,
  Eye,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  getMt5Status,
  getSignals,
  createSignal,
  cancelSignal,
  getTickerCategory,
  getAutoSymbols,
  addAutoSymbol,
  removeAutoSymbol,
  type Mt5Status,
  type Mt5Signal,
  type SignalTipo,
  type AutoSymbol,
  type AssetCategory,
} from "@/lib/mt5Api";

// ── Helpers de UI ─────────────────────────────────────────────────────────

function fmtPrice(v: number | null): string {
  if (v == null) return "—";
  return v.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 5 });
}

function fmtCurrency(v: number | null): string {
  if (v == null) return "—";
  return v.toLocaleString("es-ES", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
}

function fmtAge(iso: string | null): string {
  if (!iso) return "—";
  const secs = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return `${secs}s`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m`;
  return `${Math.floor(secs / 3600)}h`;
}

function statusColor(s: Mt5Signal["status"]): string {
  switch (s) {
    case "executed":   return "text-emerald-400";
    case "pending":    return "text-yellow-400";
    case "sent":       return "text-blue-400";
    case "error":      return "text-red-400";
    case "cancelled":  return "text-zinc-500";
    case "visual_only":return "text-orange-400";
    default:           return "text-zinc-400";
  }
}

function statusIcon(s: Mt5Signal["status"]) {
  switch (s) {
    case "executed":   return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />;
    case "pending":    return <Clock className="h-3.5 w-3.5 text-yellow-400" />;
    case "sent":       return <Send className="h-3.5 w-3.5 text-blue-400" />;
    case "error":      return <XCircle className="h-3.5 w-3.5 text-red-400" />;
    case "cancelled":  return <X className="h-3.5 w-3.5 text-zinc-500" />;
    case "visual_only":return <Eye className="h-3.5 w-3.5 text-orange-400" />;
    default:           return null;
  }
}

// ── Tipos formulario ─────────────────────────────────────────────────────

interface SignalForm {
  tipo: SignalTipo;
  ticker: string;
  direction: "buy" | "sell";
  entry_price: string;
  stop_loss: string;
  take_profit: string;
  risk_pct: string;
  lot_size: string;
  timeframe: string;
  rationale: string;
}

// ── Helpers de categoría ─────────────────────────────────────────────────────

function categoryBadge(cat: AssetCategory | null, autoDefault: boolean) {
  if (!cat) return null;
  const catLabel = cat === "forex" ? "FOREX" : cat === "crypto" ? "CRIPTO" : "ACCIÓN";
  if (autoDefault) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-[#8b8ff4]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#c8ccf0]">
        ⚡ {catLabel} — automático (configurado por ti)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-300">
      🔔 {catLabel} — visual por defecto
    </span>
  );
}

const DEFAULT_FORM: SignalForm = {
  tipo: "market",
  ticker: "",
  direction: "buy",
  entry_price: "",
  stop_loss: "",
  take_profit: "",
  risk_pct: "1",
  lot_size: "",
  timeframe: "3H",
  rationale: "",
};

// ── Componente principal ──────────────────────────────────────────────────

interface Mt5PanelProps {
  currentTicker?: string;
  currentTimeframe?: string;
}

export function Mt5Panel({ currentTicker, currentTimeframe }: Mt5PanelProps) {
  const [status, setStatus]       = useState<Mt5Status | null>(null);
  const [signals, setSignals]     = useState<Mt5Signal[]>([]);
  const [loading, setLoading]     = useState(false);
  const [sending, setSending]     = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const [success, setSuccess]     = useState<string | null>(null);
  const [tickerCat, setTickerCat] = useState<AssetCategory | null>(null);
  const [autoDefault, setAutoDefault] = useState(false);
  const [autoSymbols, setAutoSymbols] = useState<AutoSymbol[]>([]);
  const [addingSymbol, setAddingSymbol] = useState("");
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [form, setForm]           = useState<SignalForm>({
    ...DEFAULT_FORM,
    ticker: currentTicker ?? "",
    timeframe: currentTimeframe ?? "3H",
  });
  const [tab, setTab]             = useState<"signals" | "positions" | "new" | "config" | "bot">("signals");
  const intervalRef               = useRef<ReturnType<typeof setInterval> | null>(null);
  const catDebounceRef            = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Actualizar ticker/TF del gráfico activo en el form
  useEffect(() => {
    if (currentTicker) setForm(f => ({ ...f, ticker: currentTicker }));
  }, [currentTicker]);

  useEffect(() => {
    if (currentTimeframe) setForm(f => ({ ...f, timeframe: currentTimeframe }));
  }, [currentTimeframe]);

  // Cuando cambia el ticker, consultar si es auto
  const fetchCategory = useCallback(async (t: string) => {
    if (!t.trim()) { setTickerCat(null); setAutoDefault(false); return; }
    try {
      const res = await getTickerCategory(t);
      setTickerCat(res.categoria);
      setAutoDefault(res.auto_por_defecto);
      // Sugerir tipo automáticamente
      setForm(f => ({
        ...f,
        tipo: res.tipo_sugerido as SignalTipo,
      }));
    } catch {
      setTickerCat(null);
      setAutoDefault(false);
    }
  }, []);

  // Debounce al escribir ticker
  const handleTickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setForm(f => ({ ...f, ticker: val }));
    if (catDebounceRef.current) clearTimeout(catDebounceRef.current);
    catDebounceRef.current = setTimeout(() => { void fetchCategory(val); }, 400);
  };

  const refresh = useCallback(async () => {
    try {
      const [st, sg, as_] = await Promise.all([
        getMt5Status(),
        getSignals({ limit: 50 }),
        getAutoSymbols(),
      ]);
      setStatus(st);
      setSignals(sg.signals);
      setAutoSymbols(as_.auto_symbols);
    } catch {
      // silencioso si backend offline
    }
  }, []);

  useEffect(() => {
    void refresh();
    intervalRef.current = setInterval(refresh, 8000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [refresh]);

  const handleSend = async () => {
    if (!form.ticker.trim()) { setError("Introduce un ticker"); return; }
    setSending(true);
    setError(null);
    setSuccess(null);
    try {
      const isVisual = form.tipo === "visual";
      const res = await createSignal({
        tipo: form.tipo,
        ticker: form.ticker.toUpperCase(),
        direction: isVisual ? null : form.direction,
        entry_price: form.entry_price ? Number(form.entry_price) : null,
        stop_loss:   form.stop_loss   ? Number(form.stop_loss)   : null,
        take_profit: form.take_profit ? Number(form.take_profit) : null,
        risk_pct:    form.risk_pct    ? Number(form.risk_pct)    : null,
        lot_size:    form.lot_size    ? Number(form.lot_size)     : null,
        timeframe:   form.timeframe   || null,
        rationale:   form.rationale   || null,
      });
      setSuccess(
        res.ira_al_EA
          ? `✅ Orden enviada al EA — ID: ${res.signal_id.slice(0, 8)}…`
          : `🔔 Alerta visual registrada — ID: ${res.signal_id.slice(0, 8)}…`
      );
      const prevTicker = form.ticker;
      const prevTf = form.timeframe;
      setForm({ ...DEFAULT_FORM, ticker: prevTicker, timeframe: prevTf });
      void fetchCategory(prevTicker); // re-evaluar categoría
      setTab("signals");
      void refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error enviando señal");
    } finally {
      setSending(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await cancelSignal(id);
      void refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error cancelando");
    }
  };

  const setF = (k: keyof SignalForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  // ── Render ──────────────────────────────────────────────────────────────

  const isConnected = status?.connected ?? false;

  return (
    <div className="flex h-full flex-col bg-[#1e1e30] text-sm text-zinc-100">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#38384a] px-3 py-2">
        <div className="flex items-center gap-2">
          <div className={`h-2 w-2 rounded-full ${isConnected ? "bg-emerald-400 shadow-[0_0_6px_#34d399]" : "bg-red-500"}`} />
          <span className="font-semibold tracking-wide text-zinc-100">MT5 Bridge</span>
          {isConnected
            ? <span className="text-xs text-emerald-400">EA conectado</span>
            : <span className="text-xs text-red-400">EA desconectado</span>}
        </div>
        <button onClick={() => void refresh()} title="Actualizar" className="text-zinc-400 hover:text-white">
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Account summary */}
      {status?.account && (
        <div className="grid grid-cols-2 gap-1.5 border-b border-[#38384a] px-3 py-2">
          <div className="rounded bg-[#28283d] px-2 py-1">
            <div className="text-[10px] text-zinc-500">Balance</div>
            <div className="font-mono text-xs font-semibold text-white">{fmtCurrency(status.account.balance)}</div>
          </div>
          <div className="rounded bg-[#28283d] px-2 py-1">
            <div className="text-[10px] text-zinc-500">Equity</div>
            <div className={`font-mono text-xs font-semibold ${(status.account.equity ?? 0) >= (status.account.balance ?? 0) ? "text-emerald-400" : "text-red-400"}`}>
              {fmtCurrency(status.account.equity)}
            </div>
          </div>
          <div className="rounded bg-[#28283d] px-2 py-1">
            <div className="text-[10px] text-zinc-500">Margen libre</div>
            <div className="font-mono text-xs text-zinc-200">{fmtCurrency(status.account.free_margin)}</div>
          </div>
          <div className="rounded bg-[#28283d] px-2 py-1">
            <div className="text-[10px] text-zinc-500">Cuenta</div>
            <div className="font-mono text-xs text-zinc-200">{status.account.account_no}</div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-[#38384a]">
        {(["signals", "positions", "new", "config", "bot"] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-1.5 text-xs font-medium transition ${
              tab === t
                ? "border-b-2 border-[#8b8ff4] text-[#c8ccf0]"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {t === "signals"   ? "Señales"
            : t === "positions" ? `Pos${status?.positions?.length ? ` (${status.positions.length})` : ""}`
            : t === "new"       ? "Nueva"
            : t === "config"   ? "Config"
            : "🤖 Bot"}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">

        {/* ── Tab: Señales ── */}
        {tab === "signals" && (
          <div className="divide-y divide-[#38384a]">
            {signals.length === 0 && (
              <div className="px-3 py-6 text-center text-xs text-zinc-500">
                Sin señales registradas
              </div>
            )}
            {signals.map(sig => {
              const isVisual = sig.tipo === "visual";
              return (
                <div key={sig.id} className={`px-3 py-2 ${isVisual ? "border-l-2 border-orange-400/60" : sig.direction === "buy" ? "border-l-2 border-emerald-500/60" : "border-l-2 border-red-500/60"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {isVisual
                        ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                        : <Zap className="h-3.5 w-3.5 shrink-0 text-[#8b8ff4]" />}
                      <span className="font-mono font-semibold text-white">{sig.ticker}</span>
                      {!isVisual && (
                        <span className={`rounded px-1 text-[10px] font-bold uppercase ${sig.direction === "buy" ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"}`}>
                          {sig.direction}
                        </span>
                      )}
                      <span className={`text-[10px] uppercase ${isVisual ? "text-orange-400/70" : "text-[#8b8ff4]/70"}`}>
                        {sig.tipo}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {statusIcon(sig.status)}
                      {(sig.status === "pending" || sig.status === "visual_only") && (
                        <button
                          onClick={() => void handleCancel(sig.id)}
                          className="text-zinc-500 hover:text-red-400"
                          title="Cancelar"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-zinc-400">
                    {sig.entry_price != null && <span>E: {fmtPrice(sig.entry_price)}</span>}
                    {sig.stop_loss   != null && <span>SL: {fmtPrice(sig.stop_loss)}</span>}
                    {sig.take_profit != null && <span>TP: {fmtPrice(sig.take_profit)}</span>}
                    {sig.risk_pct    != null && <span>R: {sig.risk_pct}%</span>}
                    {sig.lot_size    != null && <span>Lots: {sig.lot_size}</span>}
                    {sig.timeframe   != null && <span>{sig.timeframe}</span>}
                    {sig.ticket      != null && <span className="text-zinc-300">🎫 {sig.ticket}</span>}
                  </div>

                  {sig.rationale && (
                    <div className="mt-0.5 text-[10px] italic text-zinc-500 line-clamp-2">{sig.rationale}</div>
                  )}

                  <div className="mt-0.5 flex items-center justify-between">
                    <span className={`text-[10px] font-medium ${statusColor(sig.status)}`}>
                      {sig.status.replace("_", " ")}
                    </span>
                    <span className="text-[10px] text-zinc-600">{fmtAge(sig.created_at)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Tab: Posiciones ── */}
        {tab === "positions" && (
          <div>
            {!status?.positions?.length && (
              <div className="px-3 py-6 text-center text-xs text-zinc-500">
                Sin posiciones abiertas
              </div>
            )}
            {status?.positions?.map(pos => {
              const isBuy = pos.type === "BUY";
              const pnlColor = pos.profit >= 0 ? "text-emerald-400" : "text-red-400";
              return (
                <div key={pos.ticket} className={`border-b border-[#38384a] px-3 py-2 ${isBuy ? "border-l-2 border-emerald-500/60" : "border-l-2 border-red-500/60"}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      {isBuy
                        ? <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                        : <TrendingDown className="h-3.5 w-3.5 text-red-400" />}
                      <span className="font-mono font-semibold">{pos.symbol}</span>
                      <span className={`text-[10px] font-bold ${isBuy ? "text-emerald-400" : "text-red-400"}`}>
                        {pos.type}
                      </span>
                    </div>
                    <span className={`font-mono text-xs font-bold ${pnlColor}`}>
                      {pos.profit >= 0 ? "+" : ""}{fmtCurrency(pos.profit)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 text-[10px] text-zinc-400">
                    <span>Vol: {pos.volume}</span>
                    <span>@ {fmtPrice(pos.open_price)}</span>
                    {pos.sl != null && <span>SL: {fmtPrice(pos.sl)}</span>}
                    {pos.tp != null && <span>TP: {fmtPrice(pos.tp)}</span>}
                    <span>Swap: {pos.swap?.toFixed(2)}</span>
                    <span>🎫 {pos.ticket}</span>
                  </div>
                  {pos.comment && (
                    <div className="mt-0.5 text-[10px] italic text-zinc-600">{pos.comment}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ── Tab: Nueva señal ── */}
        {tab === "new" && (
          <div className="px-3 py-3 space-y-2.5">

            {/* Tipo de señal */}
            <div>
              <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">
                Tipo de señal
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(["visual", "market", "limit", "stop", "close", "modify"] as SignalTipo[]).map(t => (
                  <button
                    key={t}
                    onClick={() => setForm(f => ({ ...f, tipo: t }))}
                    className={`rounded px-2 py-1 text-[10px] font-medium transition ${
                      form.tipo === t
                        ? t === "visual"
                          ? "bg-orange-500/30 text-orange-300 ring-1 ring-orange-500/50"
                          : "bg-[#8b8ff4]/30 text-[#c8ccf0] ring-1 ring-[#8b8ff4]/50"
                        : "bg-[#28283d] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {t === "visual" ? "🔔 visual" : `⚡ ${t}`}
                  </button>
                ))}
              </div>
              {form.tipo === "visual" && (
                <p className="mt-1 text-[10px] text-orange-400/80">
                  Alerta visual — NO se envía al EA
                </p>
              )}
              {form.tipo !== "visual" && (
                <p className="mt-1 text-[10px] text-[#8b8ff4]/80">
                  Señal automática — el EA la ejecutará mecánicamente
                </p>
              )}
            </div>

            {/* Ticker + TF */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">Ticker</label>
                <input
                  value={form.ticker}
                  onChange={handleTickerChange}
                  placeholder="AAPL, EURUSD…"
                  className="w-full rounded bg-[#28283d] px-2 py-1.5 font-mono text-xs uppercase text-white placeholder-zinc-600 outline-none ring-1 ring-[#38384a] focus:ring-[#8b8ff4]"
                />
                {tickerCat && (
                  <div className="mt-1">{categoryBadge(tickerCat, autoDefault)}</div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">Timeframe</label>
                <select value={form.timeframe} onChange={setF("timeframe")}
                  className="w-full rounded bg-[#28283d] px-2 py-1.5 text-xs text-white outline-none ring-1 ring-[#38384a] focus:ring-[#8b8ff4]">
                  {["3H","4H","6H","12H","1D","1W"].map(tf => (
                    <option key={tf} value={tf}>{tf}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Dirección */}
            {form.tipo !== "visual" && form.tipo !== "close" && form.tipo !== "modify" && (
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">Dirección</label>
                <div className="flex gap-2">
                  {(["buy", "sell"] as const).map(d => (
                    <button key={d} onClick={() => setForm(f => ({ ...f, direction: d }))}
                      className={`flex-1 rounded py-1.5 text-xs font-bold uppercase transition ${
                        form.direction === d
                          ? d === "buy"
                            ? "bg-emerald-500/30 text-emerald-300 ring-1 ring-emerald-500/50"
                            : "bg-red-500/30 text-red-300 ring-1 ring-red-500/50"
                          : "bg-[#28283d] text-zinc-500 hover:text-zinc-200"
                      }`}>
                      {d === "buy" ? "↑ BUY" : "↓ SELL"}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Precios */}
            <div className="grid grid-cols-3 gap-1.5">
              {form.tipo === "limit" || form.tipo === "stop" ? (
                <div className="col-span-1">
                  <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">Entry</label>
                  <input value={form.entry_price} onChange={setF("entry_price")} placeholder="0.00"
                    className="w-full rounded bg-[#28283d] px-2 py-1.5 font-mono text-xs text-white placeholder-zinc-600 outline-none ring-1 ring-[#38384a] focus:ring-[#8b8ff4]" type="number" step="any" />
                </div>
              ) : <div />}
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">Stop Loss</label>
                <input value={form.stop_loss} onChange={setF("stop_loss")} placeholder="0.00"
                  className="w-full rounded bg-[#28283d] px-2 py-1.5 font-mono text-xs text-red-300 placeholder-zinc-600 outline-none ring-1 ring-[#38384a] focus:ring-red-500" type="number" step="any" />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">Take Profit</label>
                <input value={form.take_profit} onChange={setF("take_profit")} placeholder="0.00"
                  className="w-full rounded bg-[#28283d] px-2 py-1.5 font-mono text-xs text-emerald-300 placeholder-zinc-600 outline-none ring-1 ring-[#38384a] focus:ring-emerald-500" type="number" step="any" />
              </div>
            </div>

            {/* Riesgo + Lotes */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">Riesgo %</label>
                <input value={form.risk_pct} onChange={setF("risk_pct")} placeholder="1.0"
                  className="w-full rounded bg-[#28283d] px-2 py-1.5 font-mono text-xs text-white placeholder-zinc-600 outline-none ring-1 ring-[#38384a] focus:ring-[#8b8ff4]" type="number" step="0.1" min="0" max="10" />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">Lotes</label>
                <input value={form.lot_size} onChange={setF("lot_size")} placeholder="auto"
                  className="w-full rounded bg-[#28283d] px-2 py-1.5 font-mono text-xs text-white placeholder-zinc-600 outline-none ring-1 ring-[#38384a] focus:ring-[#8b8ff4]" type="number" step="0.01" min="0.01" />
              </div>
            </div>

            {/* Razonamiento del analista */}
            <div>
              <label className="mb-1 block text-[10px] font-medium uppercase text-zinc-500">
                Razonamiento del analista
              </label>
              <textarea
                value={form.rationale}
                onChange={setF("rationale")}
                placeholder="Soporte clave en 185.4, RSI sobrevendido, confluencia con VWAP…"
                rows={2}
                className="w-full resize-none rounded bg-[#28283d] px-2 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 outline-none ring-1 ring-[#38384a] focus:ring-[#8b8ff4]"
              />
            </div>

            {/* Mensajes */}
            {error   && <p className="rounded bg-red-500/10 px-2 py-1.5 text-xs text-red-400">{error}</p>}
            {success && <p className="rounded bg-emerald-500/10 px-2 py-1.5 text-xs text-emerald-400">{success}</p>}

            {/* Botón enviar */}
            <button
              onClick={() => void handleSend()}
              disabled={sending}
              className={`w-full rounded py-2 text-xs font-bold uppercase tracking-wide transition disabled:opacity-50 ${
                form.tipo === "visual"
                  ? "bg-orange-500/20 text-orange-300 hover:bg-orange-500/30"
                  : form.direction === "buy"
                    ? "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                    : "bg-red-500/20 text-red-300 hover:bg-red-500/30"
              }`}
            >
              {sending ? "Enviando…" : form.tipo === "visual"
                ? "🔔 Registrar alerta visual"
                : `⚡ Enviar al EA — ${form.direction?.toUpperCase()} ${form.tipo.toUpperCase()}`}
            </button>

            <p className="text-center text-[10px] text-zinc-600">
              La Mesa decide todo. El EA solo ejecuta.
            </p>
          </div>
        )}
      </div>

        {/* ── Tab: Configuración de símbolos automáticos ── */}
        {tab === "config" && (
          <div className="px-3 py-3 space-y-3">
            <div>
              <p className="text-xs font-semibold text-zinc-200">Símbolos automáticos</p>
              <p className="mt-0.5 text-[10px] text-zinc-500">
                Cuando introduces uno de estos tickers en "Nueva señal", el tipo se preselecciona como automático (va al EA). Por defecto todo es visual hasta que lo añadas aquí.
              </p>
            </div>

            {/* Lista de símbolos configurados */}
            <div className="space-y-1">
              {autoSymbols.length === 0 && (
                <p className="text-[10px] text-zinc-600 italic">Sin símbolos configurados — todo es visual</p>
              )}
              {autoSymbols.map(s => (
                <div key={s.symbol} className="flex items-center justify-between rounded bg-[#28283d] px-2 py-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-white">{s.symbol}</span>
                    <span className={`text-[10px] ${
                      s.category === "forex" ? "text-blue-400" :
                      s.category === "crypto" ? "text-yellow-400" : "text-zinc-400"
                    }`}>{s.category}</span>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        await removeAutoSymbol(s.symbol);
                        void refresh();
                        setConfigMsg(`${s.symbol} quitado de automáticos`);
                        // si el ticker del form coincide, resetear tipo
                        if (form.ticker.toUpperCase() === s.symbol) {
                          setForm(f => ({ ...f, tipo: "visual" }));
                          setAutoDefault(false);
                        }
                      } catch { setConfigMsg("Error al quitar"); }
                    }}
                    className="text-zinc-500 hover:text-red-400 text-[10px]"
                    title="Quitar de automáticos"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Añadir símbolo */}
            <div>
              <p className="mb-1 text-[10px] font-medium uppercase text-zinc-500">Añadir símbolo automático</p>
              <div className="flex gap-1.5">
                <input
                  value={addingSymbol}
                  onChange={e => setAddingSymbol(e.target.value.toUpperCase())}
                  placeholder="EURUSD, BTCUSD…"
                  className="flex-1 rounded bg-[#28283d] px-2 py-1.5 font-mono text-xs uppercase text-white placeholder-zinc-600 outline-none ring-1 ring-[#38384a] focus:ring-[#8b8ff4]"
                  onKeyDown={async e => {
                    if (e.key === "Enter" && addingSymbol.trim()) {
                      try {
                        const res = await addAutoSymbol(addingSymbol.trim());
                        setConfigMsg(res.msg ?? `${addingSymbol} → automático`);
                        setAddingSymbol("");
                        void refresh();
                        if (form.ticker.toUpperCase() === addingSymbol.trim()) {
                          setForm(f => ({ ...f, tipo: "market" }));
                          setAutoDefault(true);
                        }
                      } catch { setConfigMsg("Error al añadir"); }
                    }
                  }}
                />
                <button
                  onClick={async () => {
                    if (!addingSymbol.trim()) return;
                    try {
                      const res = await addAutoSymbol(addingSymbol.trim());
                      setConfigMsg(res.msg ?? `${addingSymbol} → automático`);
                      setAddingSymbol("");
                      void refresh();
                      if (form.ticker.toUpperCase() === addingSymbol.trim()) {
                        setForm(f => ({ ...f, tipo: "market" }));
                        setAutoDefault(true);
                      }
                    } catch { setConfigMsg("Error al añadir"); }
                  }}
                  className="rounded bg-[#8b8ff4]/20 px-3 py-1.5 text-xs font-bold text-[#c8ccf0] hover:bg-[#8b8ff4]/30"
                >
                  + Añadir
                </button>
              </div>
              <p className="mt-1 text-[10px] text-zinc-600">Pulsa Enter o el botón para añadir</p>
            </div>

            {configMsg && (
              <p className="rounded bg-[#28283d] px-2 py-1.5 text-[10px] text-emerald-400">{configMsg}</p>
            )}

            <div className="rounded bg-[#28283d] px-2 py-2 text-[10px] text-zinc-500 space-y-1">
              <p className="font-semibold text-zinc-400">¿Cómo funciona?</p>
              <p>• Añades EURUSD → cuando escribes EURUSD en "Nueva señal", se preselecciona como automático (va al EA)</p>
              <p>• Si no está en la lista → preselecciona "visual" (solo alerta)</p>
              <p>• Siempre puedes cambiar el tipo manualmente antes de enviar</p>
            </div>
          </div>
        )}

        {/* ── Tab: Bot Autónomo ── */}
        {tab === "bot" && (
          <BotAutoPanel defaultTicker={currentTicker} />
        )}

      {/* Footer — leyenda */}
      <div className="flex items-center justify-center gap-4 border-t border-[#38384a] px-3 py-1.5">
        <span className="flex items-center gap-1 text-[10px] text-orange-400">
          <AlertTriangle className="h-3 w-3" /> Visual (solo alerta)
        </span>
        <span className="flex items-center gap-1 text-[10px] text-[#8b8ff4]">
          <Zap className="h-3 w-3" /> Auto (va al EA)
        </span>
        {isConnected
          ? <span className="flex items-center gap-1 text-[10px] text-emerald-400"><Wifi className="h-3 w-3" />EA online</span>
          : <span className="flex items-center gap-1 text-[10px] text-red-400"><WifiOff className="h-3 w-3" />EA offline</span>}
      </div>
    </div>
  );
}
