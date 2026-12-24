import { apiUrl } from "@/lib/marketApi";

// Incluye 6H y 12H porque multiactivo (mercados de 24 h) sí las ofrece.
export type MvpTimeframe = "4H" | "6H" | "12H" | "1D" | "1W";

export interface ScreenerCacheStatus {
  tickers: number;
  ultima_actualizacion: string | null;
  estado: string;
  universo?: number;
}

export interface ScreenerMvpResult {
  ticker: string;
  precio: number;
  score: number;
  sector?: string | null;
  accion?: string;
  accion_setup?: string;
  rsi?: number;
  volumen?: number;
  vol_relativo?: number;
  estado_visual?: string;
  tipo_setup?: string;
  modalidad?: string;
  sma200?: number | null;
  sobre_sma200?: boolean;
  pe_ratio?: number | null;
  short_float?: number | null;
  // Indicadores técnicos adicionales del payload SQLite
  adx?: number | null;
  stoch_k?: number | null;
  williams_r?: number | null;
  cci?: number | null;
  macd_hist?: number | null;
  cambio_pct?: number | null;
  cruce_ema?: string | null;
  cruce_supertrend?: string | null;
  cruce_macd?: string | null;
  patron?: string | null;
  distancia_pct?: number | null;
  sobre_ema50?: boolean;
  sobre_ema200?: boolean;
  bb_pct_b?: number | null;
  vwap_dist_pct?: number | null;
  hvol_pct?: number | null;
  ichimoku_signal?: string | null;
  ichimoku_cloud?: string | null;
  ichimoku_tk?: string | null;
  market_structure?: string | null;
  // Fundamentales
  cap_band?: string | null;
  market_cap?: number | null;
  peg?: number | null;
  eps_growth?: number | null;
  sales_growth?: number | null;
  debt_equity?: number | null;
  fcf_positive?: boolean;
  operating_margin?: number | null;
}

export interface ScreenerEjecutarResponse {
  timeframe: string;
  total_universo: number;
  total: number;
  resultados: ScreenerMvpResult[];
  cache: ScreenerCacheStatus;
}

export interface ScreenerEjecutarRequest {
  timeframe?: MvpTimeframe;
  top_n?: number;
  score_minimo?: number;
  sesgo?: "any" | "buy" | "sell" | "both";
  precio_min?: number | null;
  precio_max?: number | null;
  volumen_min?: number | null;
  sobre_sma200?: boolean;
  rsi_min?: number | null;
  rsi_max?: number | null;
  adx_min?: number | null;
  adx_max?: number | null;
  stoch_min?: number | null;
  stoch_max?: number | null;
  williams_min?: number | null;
  williams_max?: number | null;
  cci_min?: number | null;
  cci_max?: number | null;
  sp500_only?: boolean;
  /** "acciones" (por defecto) | "multi": divisas, cripto, índices y materias primas. */
  clase_activo?: "acciones" | "multi";
  // Fundamentales
  cap_band?: string | null;         // "mega" | "large" | "mid" | "small" | "micro"
  pe_min?: number | null;
  pe_max?: number | null;
  peg_max?: number | null;
  eps_creciendo?: boolean;
  sales_creciendo?: boolean;
  deuda_max?: number | null;
  fcf_positivo?: boolean;
  // Filtros avanzados (nuevos - se filtran en backend)
  bb_pct_b_min?: number | null;
  bb_pct_b_max?: number | null;
  vwap_dist_min?: number | null;
  vwap_dist_max?: number | null;
  ichimoku_cloud?: string | null;
  ichimoku_tk?: string | null;
  market_structure?: string | null;
  hvol_min?: number | null;
  hvol_max?: number | null;
  patron?: string | null;
}

export function mapMvpTimeframeForApi(tf: MvpTimeframe): string {
  if (tf === "1W") return "1S";
  return tf;
}

export async function fetchScreenerCacheStatus(): Promise<ScreenerCacheStatus> {
  const res = await fetch(apiUrl("/api/screener/cache-status"));
  if (!res.ok) {
    throw new Error(`Cache status HTTP ${res.status}`);
  }
  return (await res.json()) as ScreenerCacheStatus;
}

export async function postScreenerEjecutar(
  body: ScreenerEjecutarRequest = {},
): Promise<ScreenerEjecutarResponse> {
  const payload = {
    ...body,
    timeframe: body.timeframe ? mapMvpTimeframeForApi(body.timeframe) : "1D",
  };
  const res = await fetch(apiUrl("/api/screener/ejecutar"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const json = (await res.json()) as { detail?: string };
      if (json.detail) detail = json.detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return (await res.json()) as ScreenerEjecutarResponse;
}
