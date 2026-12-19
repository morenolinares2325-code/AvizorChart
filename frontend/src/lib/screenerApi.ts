import { apiUrl } from "@/lib/marketApi";
import type { ScreenerScanTimeframe } from "@/lib/screenerEngine";

export interface ScreenerBarridoRequest {
  timeframe: string;
  limite_universo?: number;
  limite_entrega?: number;
  /** @deprecated use limite_universo */
  limite_activos?: number;
  score_minimo: number;
  sesgo?: "any" | "buy" | "sell" | "both";
  solo_alcistas?: boolean;
  precio_min?: number | null;
  precio_max?: number | null;
  volumen_min?: number | null;
}

export interface ScreenerBarridoFases {
  universo_total?: number;
  muestra_universo?: number;
  tras_filtro_precio_volumen?: number;
  entrega?: number;
  [key: string]: number | undefined;
}

export interface ScreenerCandidataApi {
  ticker: string;
  score: number;
  accion: string;
  precio?: number;
  tipo_setup?: string;
  estado_visual?: string;
  [key: string]: unknown;
}

export interface ScreenerBarridoResponse {
  total_escaneados: number;
  total_candidatas: number;
  candidatas: ScreenerCandidataApi[];
  sesgo_aplicado?: string;
  fases?: ScreenerBarridoFases;
}

export interface AgentesResponse {
  ticker: string;
  datos_tecnicos?: Record<string, unknown>;
  dictamenes?: Record<string, { agente: string; rol: string; dictamen: string }>;
}

/** Backend usa 1S en lugar de 1W. */
export function mapTimeframeForApi(tf: ScreenerScanTimeframe): string {
  if (tf === "1W") return "1S";
  if (tf === "6H") return "4H";
  if (tf === "12H") return "4H";
  return tf;
}

export async function postScreenerBarrido(
  body: ScreenerBarridoRequest,
): Promise<ScreenerBarridoResponse> {
  const response = await fetch(apiUrl("/api/screener/barrido"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Barrido HTTP ${response.status}`);
  }
  return (await response.json()) as ScreenerBarridoResponse;
}

export async function fetchAgentesDictamen(
  ticker: string,
  timeframe: string,
): Promise<AgentesResponse> {
  const url = `${apiUrl(`/api/agentes/${encodeURIComponent(ticker)}`)}?timeframe=${encodeURIComponent(timeframe)}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Agentes HTTP ${response.status}`);
  }
  return (await response.json()) as AgentesResponse;
}

export const MESA_QUEUE_KEY = "avizor.screener.mesaQueue";

export function queueForMesa(tickers: string[]): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(MESA_QUEUE_KEY, JSON.stringify(tickers));
}
