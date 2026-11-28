/**
 * mt5Api.ts — cliente TypeScript para el bridge MT5 del backend
 *
 * La Mesa de Analistas usa estas funciones para:
 *  - Enviar señales (visual o automáticas al EA)
 *  - Consultar el estado del EA y posiciones abiertas
 *  - Cancelar/modificar señales pendientes
 */

const BASE = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";

// ── Tipos ─────────────────────────────────────────────────────────────────

export type SignalTipo = "visual" | "market" | "limit" | "stop" | "close" | "modify";
export type SignalStatus =
  | "pending"
  | "sent"
  | "executed"
  | "error"
  | "cancelled"
  | "visual_only";

export interface Mt5Signal {
  id: string;
  tipo: SignalTipo;
  ticker: string;
  direction: "buy" | "sell" | null;
  entry_price: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  risk_pct: number | null;
  lot_size: number | null;
  timeframe: string | null;
  rationale: string | null;
  status: SignalStatus;
  source: string;
  magic: number;
  created_at: string;
  sent_at: string | null;
  executed_at: string | null;
  cancelled_at: string | null;
  ticket: number | null;
  executed_price: number | null;
  error: string | null;
}

export interface Mt5Position {
  ticket: number;
  symbol: string;
  type: "BUY" | "SELL";
  volume: number;
  open_price: number;
  sl: number | null;
  tp: number | null;
  profit: number;
  swap: number;
  magic: number | null;
  comment: string | null;
  open_time: string | null;
  updated_at: string;
}

export interface Mt5AccountInfo {
  account_no: string;
  balance: number;
  equity: number;
  margin: number;
  free_margin: number;
  last_heartbeat: string;
  seconds_ago: number;
}

export interface Mt5Status {
  connected: boolean;
  seconds_ago: number | null;
  account: Mt5AccountInfo | null;
  positions: Mt5Position[];
  pending_orders: number;
  visual_alerts: number;
}

export interface CreateSignalBody {
  tipo: SignalTipo;
  ticker: string;
  direction?: "buy" | "sell" | null;
  entry_price?: number | null;
  stop_loss?: number | null;
  take_profit?: number | null;
  risk_pct?: number | null;
  lot_size?: number | null;
  timeframe?: string | null;
  rationale?: string | null;
  magic?: number;
}

// ── Funciones API ─────────────────────────────────────────────────────────

export async function getMt5Status(): Promise<Mt5Status> {
  const r = await fetch(`${BASE}/api/mt5/status`);
  if (!r.ok) throw new Error(`MT5 status error ${r.status}`);
  return r.json();
}

export async function getSignals(params?: {
  tipo?: string;
  status?: string;
  ticker?: string;
  limit?: number;
}): Promise<{ signals: Mt5Signal[] }> {
  const qs = new URLSearchParams();
  if (params?.tipo)   qs.set("tipo",   params.tipo);
  if (params?.status) qs.set("status", params.status);
  if (params?.ticker) qs.set("ticker", params.ticker);
  if (params?.limit)  qs.set("limit",  String(params.limit));

  const r = await fetch(`${BASE}/api/mt5/signals?${qs}`);
  if (!r.ok) throw new Error(`MT5 signals error ${r.status}`);
  return r.json();
}

export async function createSignal(
  body: CreateSignalBody
): Promise<{ ok: boolean; signal_id: string; tipo: string; status: string; ira_al_EA: boolean }> {
  const r = await fetch(`${BASE}/api/mt5/signal`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail ?? `Error ${r.status}`);
  }
  return r.json();
}

export async function cancelSignal(signalId: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/mt5/signal/${signalId}`, { method: "DELETE" });
  if (!r.ok) throw new Error(`Cancel error ${r.status}`);
  return r.json();
}

export async function modifySignal(
  signalId: string,
  body: { stop_loss?: number | null; take_profit?: number | null; rationale?: string | null }
): Promise<{ ok: boolean; changed: boolean }> {
  const r = await fetch(`${BASE}/api/mt5/signal/${signalId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Modify error ${r.status}`);
  return r.json();
}

// ── Categoría y símbolos automáticos ─────────────────────────────────────

export type AssetCategory = "forex" | "crypto" | "equity";

export interface TickerCategory {
  ticker: string;
  categoria: AssetCategory;
  auto_por_defecto: boolean;
  tipo_sugerido: "market" | "visual";
}

export interface AutoSymbol {
  symbol: string;
  category: AssetCategory;
  added_at: string;
}

export async function getTickerCategory(ticker: string): Promise<TickerCategory> {
  const r = await fetch(`${BASE}/api/mt5/category/${encodeURIComponent(ticker.toUpperCase())}`);
  if (!r.ok) throw new Error(`Category error ${r.status}`);
  return r.json();
}

export async function getAutoSymbols(): Promise<{ auto_symbols: AutoSymbol[] }> {
  const r = await fetch(`${BASE}/api/mt5/auto-symbols`);
  if (!r.ok) throw new Error(`Auto-symbols error ${r.status}`);
  return r.json();
}

export async function addAutoSymbol(symbol: string): Promise<{ ok: boolean; symbol: string; msg?: string }> {
  const r = await fetch(`${BASE}/api/mt5/auto-symbols/${encodeURIComponent(symbol.toUpperCase())}`, {
    method: "POST",
  });
  if (!r.ok) throw new Error(`Add auto-symbol error ${r.status}`);
  return r.json();
}

export async function removeAutoSymbol(symbol: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/mt5/auto-symbols/${encodeURIComponent(symbol.toUpperCase())}`, {
    method: "DELETE",
  });
  if (!r.ok) throw new Error(`Remove auto-symbol error ${r.status}`);
  return r.json();
}

// ── Bot Autónomo ──────────────────────────────────────────────────────────────

export interface AutoBot {
  id: string;
  ticker: string;
  timeframe: string;
  status: "active" | "paused" | "stopped";
  risk_pct: number;
  lot_size: number | null;
  magic: number;
  last_analysis: string | null;
  last_signal_id: string | null;
  last_direction: "BUY" | "SELL" | null;
  cycles: number;
  signals_sent: number;
  created_at: string;
  updated_at: string;
}

export interface BotLog {
  id: string;
  bot_id: string;
  ticker: string;
  event: "analysis" | "signal_auto" | "signal_visual" | "signal_close" | "error";
  detail: string | null;
  score: number | null;
  accion: string | null;
  signal_id: string | null;
  created_at: string;
}

export interface ActivateBotBody {
  ticker: string;
  timeframe: string;
  risk_pct: number;
  lot_size?: number | null;
  magic?: number;
}

export async function listBots(): Promise<{ bots: AutoBot[] }> {
  const r = await fetch(`${BASE}/api/bot/list`);
  if (!r.ok) throw new Error(`Bot list error ${r.status}`);
  return r.json();
}

export async function activateBot(body: ActivateBotBody): Promise<{ ok: boolean; bot_id: string; action: string }> {
  const r = await fetch(`${BASE}/api/bot/activate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Activate bot error ${r.status}`);
  return r.json();
}

export async function pauseBot(botId: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "paused" }),
  });
  if (!r.ok) throw new Error(`Pause bot error ${r.status}`);
  return r.json();
}

export async function resumeBot(botId: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "active" }),
  });
  if (!r.ok) throw new Error(`Resume bot error ${r.status}`);
  return r.json();
}

export async function stopBot(botId: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}`, {
    method: "DELETE",
  });
  if (!r.ok) throw new Error(`Stop bot error ${r.status}`);
  return r.json();
}

export async function forceRunBot(botId: string): Promise<{ ok: boolean; result: Record<string, unknown> }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}/force-run`, {
    method: "POST",
  });
  if (!r.ok) throw new Error(`Force run error ${r.status}`);
  return r.json();
}

export async function getBotLogs(botId: string, limit = 30): Promise<{ logs: BotLog[] }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}/logs?limit=${limit}`);
  if (!r.ok) throw new Error(`Bot logs error ${r.status}`);
  return r.json();
}
