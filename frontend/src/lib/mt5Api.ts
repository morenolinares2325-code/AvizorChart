/**
 * mt5Api.ts — cliente TypeScript para el bridge MT5 del backend
 *
 * La Mesa de Analistas usa estas funciones para:
 *  - Enviar señales (visual o automáticas al EA)
 *  - Consultar el estado del EA y posiciones abiertas
 *  - Cancelar/modificar señales pendientes
 */

// Mismo origen: las llamadas van a /api/... y nginx + los rewrites de Next las
// reenvían al backend. Antes apuntaba a http://localhost:8000, que en el
// navegador del usuario es SU propio ordenador, no el servidor: en producción
// fallaba, y además la cookie de sesión no viaja entre orígenes distintos.
const BASE = process.env.NEXT_PUBLIC_BACKEND_URL ?? "";

// Todas las llamadas llevan la cookie de sesión: estos endpoints mandan
// órdenes a un terminal con dinero dentro y ahora exigen estar identificado.
const CRED: RequestCredentials = "include";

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
  const r = await fetch(`${BASE}/api/mt5/status`, { credentials: CRED });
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

  const r = await fetch(`${BASE}/api/mt5/signals?${qs}`, { credentials: CRED });
  if (!r.ok) throw new Error(`MT5 signals error ${r.status}`);
  return r.json();
}

export async function createSignal(
  body: CreateSignalBody
): Promise<{ ok: boolean; signal_id: string; tipo: string; status: string; ira_al_EA: boolean }> {
  const r = await fetch(`${BASE}/api/mt5/signal`, {
    credentials: CRED,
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
  const r = await fetch(`${BASE}/api/mt5/signal/${signalId}`, { credentials: CRED, method: "DELETE" });
  if (!r.ok) throw new Error(`Cancel error ${r.status}`);
  return r.json();
}

export async function modifySignal(
  signalId: string,
  body: { stop_loss?: number | null; take_profit?: number | null; rationale?: string | null }
): Promise<{ ok: boolean; changed: boolean }> {
  const r = await fetch(`${BASE}/api/mt5/signal/${signalId}`, {
    credentials: CRED,
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Modify error ${r.status}`);
  return r.json();
}

// ── Categoría y símbolos automáticos ─────────────────────────────────────

export type AssetCategory =
  | "forex"
  | "crypto"
  | "equity"
  | "index"
  | "future"
  | "metal_xau"
  | "metal_xag";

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
  const r = await fetch(`${BASE}/api/mt5/category/${encodeURIComponent(ticker.toUpperCase())}`, { credentials: CRED });
  if (!r.ok) throw new Error(`Category error ${r.status}`);
  return r.json();
}

export async function getAutoSymbols(): Promise<{ auto_symbols: AutoSymbol[] }> {
  const r = await fetch(`${BASE}/api/mt5/auto-symbols`, { credentials: CRED });
  if (!r.ok) throw new Error(`Auto-symbols error ${r.status}`);
  return r.json();
}

export async function addAutoSymbol(symbol: string): Promise<{ ok: boolean; symbol: string; msg?: string }> {
  const r = await fetch(`${BASE}/api/mt5/auto-symbols/${encodeURIComponent(symbol.toUpperCase())}`, {
    credentials: CRED,
    method: "POST",
  });
  if (!r.ok) throw new Error(`Add auto-symbol error ${r.status}`);
  return r.json();
}

export async function removeAutoSymbol(symbol: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/mt5/auto-symbols/${encodeURIComponent(symbol.toUpperCase())}`, {
    credentials: CRED,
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
  exec_mode: ExecMode;
  canales: BotCanales;
  user_id: number | null;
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
  event: string;
  detail: string | null;
  score: number | null;
  accion: string | null;
  signal_id: string | null;
  created_at: string;
}

export type ExecMode = "auto" | "semi" | "manual";
export type BotCanales = "telegram" | "email" | "ambos" | "ninguno";

export interface ActivateBotBody {
  ticker: string;
  timeframe: string;
  risk_pct: number;
  lot_size?: number | null;
  /** auto = ejecuta sin preguntarte · semi = la IA decide · manual = solo avisa */
  exec_mode?: ExecMode;
  /** por dónde quieres recibir los avisos de este bot */
  canales?: BotCanales;
  magic?: number;
}

export interface UpdateBotBody {
  status?: "active" | "paused" | "stopped";
  risk_pct?: number;
  lot_size?: number | null;
  exec_mode?: ExecMode;
  canales?: BotCanales;
}

export async function listBots(): Promise<{ bots: AutoBot[] }> {
  const r = await fetch(`${BASE}/api/bot/list`, { credentials: CRED });
  if (!r.ok) throw new Error(`Bot list error ${r.status}`);
  return r.json();
}

export async function activateBot(body: ActivateBotBody): Promise<{ ok: boolean; bot_id: string; action: string }> {
  const r = await fetch(`${BASE}/api/bot/activate`, {
    credentials: CRED,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Activate bot error ${r.status}`);
  return r.json();
}

export async function pauseBot(botId: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}`, {
    credentials: CRED,
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "paused" }),
  });
  if (!r.ok) throw new Error(`Pause bot error ${r.status}`);
  return r.json();
}

export async function resumeBot(botId: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}`, {
    credentials: CRED,
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "active" }),
  });
  if (!r.ok) throw new Error(`Resume bot error ${r.status}`);
  return r.json();
}

export async function stopBot(botId: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}`, {
    credentials: CRED,
    method: "DELETE",
  });
  if (!r.ok) throw new Error(`Stop bot error ${r.status}`);
  return r.json();
}

export async function forceRunBot(botId: string): Promise<{ ok: boolean; result: Record<string, unknown> }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}/force-run`, {
    credentials: CRED,
    method: "POST",
  });
  if (!r.ok) throw new Error(`Force run error ${r.status}`);
  return r.json();
}

// ── Configuración global del AvizorBot (editor de la web) ─────────────────────

export interface BotConfig {
  timeframe: string;
  max_senales_dia: number;
  exec_mode: ExecMode;
  canales: BotCanales;
  riesgo_pct: number;
  plantilla_firma: string;
  max_perdida_diaria_pct: number;
  max_ganancia_diaria_pct: number;
  max_drawdown_total_pct: number;
  drawdown_trailing: boolean;
  max_posiciones: number;
  max_operaciones_dia: number;
  min_segundos_en_mercado: number;
  margen_seguridad_pct: number;
  hora_reset_utc: number;
  operar_fin_de_semana: boolean;
  ventana_noticias_min: number;
}

export interface BotPanel {
  bots: AutoBot[];
  config: BotConfig;
  terminal: {
    conectado: boolean;
    segundos_desde_pulso: number | null;
    balance: number | null;
    equity: number | null;
    cuenta: string | null;
  };
  posiciones: Mt5Position[];
  pendientes_confirmacion: Mt5Signal[];
  actividad: BotLog[];
}

/** Estado completo del panel en una sola llamada. */
export async function getBotPanel(): Promise<BotPanel> {
  const r = await fetch(`${BASE}/api/bot/panel`, { credentials: CRED });
  if (!r.ok) throw new Error(`Panel error ${r.status}`);
  return r.json();
}

export async function getBotConfig(): Promise<{ config: BotConfig }> {
  const r = await fetch(`${BASE}/api/bot/config`, { credentials: CRED });
  if (!r.ok) throw new Error(`Config error ${r.status}`);
  return r.json();
}

export async function saveBotConfig(
  config: Partial<BotConfig>
): Promise<{ ok: boolean; config: BotConfig; recortes: string[]; bots_actualizados: number }> {
  const r = await fetch(`${BASE}/api/bot/config`, {
    credentials: CRED,
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail ?? `Error ${r.status}`);
  }
  return r.json();
}

/** Convierte en orden real una señal que esperaba tu confirmación. */
export async function confirmBotSignal(
  signalId: string
): Promise<{ ok: boolean; signal_id: string; mensaje: string }> {
  const r = await fetch(`${BASE}/api/bot/senal/${encodeURIComponent(signalId)}/confirmar`, {
    credentials: CRED,
    method: "POST",
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail ?? `Error ${r.status}`);
  }
  return r.json();
}

export async function discardBotSignal(signalId: string): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/bot/senal/${encodeURIComponent(signalId)}/descartar`, {
    credentials: CRED,
    method: "POST",
  });
  if (!r.ok) throw new Error(`Error ${r.status}`);
  return r.json();
}

/** Interruptor general: pausa o reanuda todos tus bots de golpe. */
export async function setAllBots(
  accion: "pausar" | "reanudar"
): Promise<{ ok: boolean; bots_afectados: number; estado: string }> {
  const r = await fetch(`${BASE}/api/bot/todos/${accion}`, {
    credentials: CRED,
    method: "POST",
  });
  if (!r.ok) throw new Error(`Error ${r.status}`);
  return r.json();
}

export async function updateBot(botId: string, body: UpdateBotBody): Promise<{ ok: boolean }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}`, {
    credentials: CRED,
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Update bot error ${r.status}`);
  return r.json();
}

export async function getBotLogs(botId: string, limit = 30): Promise<{ logs: BotLog[] }> {
  const r = await fetch(`${BASE}/api/bot/${encodeURIComponent(botId)}/logs?limit=${limit}`, { credentials: CRED });
  if (!r.ok) throw new Error(`Bot logs error ${r.status}`);
  return r.json();
}
