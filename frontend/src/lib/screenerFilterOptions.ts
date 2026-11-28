import type { FilterSelectOption } from "@/components/screener/filters/FilterSelect";

export const ANY = "any";

export const SCAN_DELIVERY_OPTIONS: FilterSelectOption[] = Array.from({ length: 10 }, (_, i) => {
  const n = i + 1;
  return {
    value: String(n),
    label: n === 1 ? "1 acción" : `${n} acciones`,
  };
});

export const TIMEFRAME_OPTIONS: FilterSelectOption[] = [
  { value: "3H", label: "3H" },
  { value: "4H", label: "4H" },
  { value: "6H", label: "6H" },
  { value: "12H", label: "12H" },
  { value: "1D", label: "1D" },
  { value: "1W", label: "1S" },
];

export function screenerTimeframeLabel(value: string): string {
  return TIMEFRAME_OPTIONS.find((item) => item.value === value)?.label ?? value;
}

export const RR_OPTIONS: FilterSelectOption[] = [
  { value: "1:1", label: "1 : 1" },
  { value: "1:1.5", label: "1 : 1.5" },
  { value: "1:2", label: "1 : 2" },
  { value: "1:2.5", label: "1 : 2.5" },
  { value: "1:3", label: "1 : 3" },
  { value: "1:4", label: "1 : 4" },
  { value: "1:5", label: "1 : 5" },
];

export const RISK_OPTIONS: FilterSelectOption[] = [
  { value: "0.25", label: "0.25%" },
  { value: "0.5", label: "0.5%" },
  { value: "0.75", label: "0.75%" },
  { value: "1", label: "1%" },
  { value: "1.25", label: "1.25%" },
  { value: "1.5", label: "1.5%" },
  { value: "2", label: "2%" },
  { value: "2.5", label: "2.5%" },
  { value: "3", label: "3%" },
  { value: "4", label: "4%" },
  { value: "5", label: "5%" },
  { value: "6", label: "6%" },
  { value: "7.5", label: "7.5%" },
  { value: "10", label: "10%" },
];

export const MAX_POSITIONS_OPTIONS: FilterSelectOption[] = [
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
  { value: "4", label: "4" },
  { value: "5", label: "5" },
  { value: "6", label: "6" },
  { value: "8", label: "8" },
  { value: "10", label: "10" },
  { value: "unlimited", label: "Sin límite" },
];

export const QUICK_VOLUME_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "500k", label: ">500K (día)" },
  { value: "1m", label: ">1M" },
  { value: "5m", label: ">5M" },
  { value: "10m", label: ">10M" },
];

export const QUICK_MOVE_WINDOW_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "1d", label: "1D" },
  { value: "3d", label: "3D" },
  { value: "5d", label: "5D" },
  { value: "1w", label: "1S (semana)" },
  { value: "1m", label: "1M (mes)" },
];

export const QUICK_MOVE_MIN_OPTIONS: FilterSelectOption[] = [
  { value: "", label: "Sin mínimo" },
  { value: "0.5", label: "≥0.5%" },
  { value: "1", label: "≥1%" },
  { value: "2", label: "≥2%" },
  { value: "3", label: "≥3%" },
  { value: "5", label: "≥5%" },
];

export const QUICK_SMA_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "price-above-sma20", label: "Precio sobre SMA 20" },
  { value: "price-below-sma20", label: "Precio bajo SMA 20" },
  { value: "price-above-sma50", label: "Precio sobre SMA 50" },
  { value: "price-below-sma50", label: "Precio bajo SMA 50" },
  { value: "price-above-sma200", label: "Precio sobre SMA 200" },
  { value: "price-below-sma200", label: "Precio bajo SMA 200" },
  { value: "sma50-above-sma200", label: "SMA 50 sobre SMA 200" },
  { value: "sma50-below-sma200", label: "SMA 50 bajo SMA 200" },
];

export const QUICK_SIDE_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "buy", label: "Sesgo compra (Buy)" },
  { value: "sell", label: "Sesgo venta (Sell)" },
  { value: "both", label: "Buy o Sell (cualquier sesgo)" },
];

export const AVG_VOLUME_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "100k", label: ">100K" },
  { value: "500k", label: ">500K" },
  { value: "1m", label: ">1M" },
  { value: "5m", label: ">5M" },
  { value: "10m", label: ">10M" },
  { value: "50m", label: ">50M" },
];

export const RVOL_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "0.5", label: ">0.5x" },
  { value: "1", label: ">1x" },
  { value: "1.5", label: ">1.5x" },
  { value: "2", label: ">2x" },
  { value: "3", label: ">3x" },
  { value: "5", label: ">5x" },
];

export const CHANGE_TODAY_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "gt1", label: ">1%" },
  { value: "gt2", label: ">2%" },
  { value: "gt3", label: ">3%" },
  { value: "lt-1", label: "<-1%" },
  { value: "lt-2", label: "<-2%" },
];

export const GAP_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "up1", label: "Gap alcista >1%" },
  { value: "up2", label: "Gap alcista >2%" },
  { value: "dn1", label: "Gap bajista <-1%" },
  { value: "dn2", label: "Gap bajista <-2%" },
  { value: "flat", label: "Sin gap" },
];

export const ATR_BAND_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "low", label: "Baja (<1%)" },
  { value: "mid", label: "Media (1-3%)" },
  { value: "high", label: "Alta (>3%)" },
  { value: "vhigh", label: "Muy alta (>5%)" },
];

export const RSI_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "os", label: "Sobreventa (<30)" },
  { value: "near-os", label: "Próx. sobreventa (30-40)" },
  { value: "neutral", label: "Neutral (40-60)" },
  { value: "near-ob", label: "Próx. sobrecompra (60-70)" },
  { value: "ob", label: "Sobrecompra (>70)" },
  { value: "rising-os", label: "Subiendo desde sobreventa" },
  { value: "falling-ob", label: "Bajando desde sobrecompra" },
];

export const STOCH_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "os", label: "Sobreventa (%K < 20)" },
  { value: "near-os", label: "Próx. sobreventa (20-30)" },
  { value: "neutral", label: "Neutral (30-70)" },
  { value: "near-ob", label: "Próx. sobrecompra (70-80)" },
  { value: "ob", label: "Sobrecompra (%K > 80)" },
  { value: "cross-up", label: "Cruce alcista en zona baja" },
  { value: "cross-down", label: "Cruce bajista en zona alta" },
];

export const WILLIAMS_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "os", label: "Sobreventa (< -80)" },
  { value: "near-os", label: "Próx. sobreventa (-80 a -60)" },
  { value: "neutral", label: "Neutral (-60 a -40)" },
  { value: "near-ob", label: "Próx. sobrecompra (-40 a -20)" },
  { value: "ob", label: "Sobrecompra (> -20)" },
];

export const CCI_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "os", label: "Sobreventa (< -100)" },
  { value: "neutral", label: "Neutral (-100 a 100)" },
  { value: "ob", label: "Sobrecompra (> 100)" },
  { value: "extreme-high", label: "Extremo alcista (> 200)" },
  { value: "extreme-low", label: "Extremo bajista (< -200)" },
];

export const ADX_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "weak", label: "Tendencia débil (< 20)" },
  { value: "building", label: "En formación (20-25)" },
  { value: "strong", label: "Tendencia fuerte (> 25)" },
  { value: "very-strong", label: "Muy fuerte (> 40)" },
];

export const SUPERTREND_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "bull", label: "Alcista (precio sobre)" },
  { value: "bear", label: "Bajista (precio bajo)" },
  { value: "flip-up", label: "Giro alcista (esta vela)" },
  { value: "flip-down", label: "Giro bajista (esta vela)" },
  { value: "near-up", label: "Próximo a giro alcista" },
  { value: "near-down", label: "Próximo a giro bajista" },
];

export const EMA921_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "9over21", label: "EMA9 sobre EMA21" },
  { value: "9under21", label: "EMA9 bajo EMA21" },
  { value: "cross-up-soon", label: "Cruce alcista inminente (<0.5%)" },
  { value: "cross-down-soon", label: "Cruce bajista inminente (<0.5%)" },
  { value: "cross-up", label: "Cruce alcista confirmado" },
  { value: "cross-down", label: "Cruce bajista confirmado" },
];

export const EMA50200_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "over50", label: "Precio sobre EMA50" },
  { value: "under50", label: "Precio bajo EMA50" },
  { value: "over200", label: "Precio sobre EMA200" },
  { value: "under200", label: "Precio bajo EMA200" },
  { value: "golden", label: "Golden Cross" },
  { value: "death", label: "Death Cross" },
  { value: "golden-recent", label: "Golden Cross reciente (< 30 velas)" },
];

export const SQUEEZE_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "on", label: "Squeeze activo (compresión)" },
  { value: "fire", label: "Squeeze disparado (expansión)" },
  { value: "off", label: "Sin squeeze" },
];

export const BB_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "upper", label: "Precio en banda superior" },
  { value: "lower", label: "Precio en banda inferior" },
  { value: "squeeze-in", label: "Bandas comprimiéndose" },
  { value: "expand", label: "Bandas expandiéndose" },
  { value: "mid", label: "Precio en la media central" },
];

export const MACD_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "hist-up", label: "Histograma positivo y creciendo" },
  { value: "hist-down", label: "Histograma negativo y cayendo" },
  { value: "cross-up", label: "Cruce alcista de señal" },
  { value: "cross-down", label: "Cruce bajista de señal" },
  { value: "above-zero", label: "Por encima de cero" },
  { value: "below-zero", label: "Por debajo de cero" },
];

/** Mercados USA soportados por el ojeador (alineado con backend). */
export const UNIVERSE_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Nasdaq · S&P 500 · NYSE" },
  { value: "nasdaq", label: "Nasdaq" },
  { value: "sp500", label: "S&P 500" },
  { value: "nyse", label: "NYSE" },
];

/** Clases de activo del ojeador multi (Forex / índices / cripto / metales). */
export const MULTI_UNIVERSE_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Todos" },
  { value: "forex", label: "Forex" },
  { value: "index", label: "Índices" },
  { value: "crypto", label: "Cripto" },
  { value: "metal", label: "Metales" },
];

export const SECTOR_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "Tecnología", label: "Tecnología" },
  { value: "Salud", label: "Salud" },
  { value: "Financiero", label: "Financiero" },
  { value: "Consumo", label: "Consumo Discrecional" },
  { value: "Consumo Básico", label: "Consumo Básico" },
  { value: "Industrial", label: "Industrial" },
  { value: "Energía", label: "Energía" },
  { value: "Materiales", label: "Materiales" },
  { value: "Comunicaciones", label: "Comunicaciones" },
];

export const CAP_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "micro", label: "Micro (<300M)" },
  { value: "small", label: "Small (300M-2B)" },
  { value: "mid", label: "Mid (2B-10B)" },
  { value: "large", label: "Large (10B-200B)" },
  { value: "mega", label: "Mega (>200B)" },
];

export const PE_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "profitable", label: "Rentable (P/E>0)" },
  { value: "low", label: "P/E bajo (<15)" },
  { value: "mid", label: "P/E medio (15-30)" },
  { value: "high", label: "P/E alto (>30)" },
  { value: "negative", label: "No rentable (P/E<0)" },
];

export const EARNINGS_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "week", label: "Esta semana" },
  { value: "next-week", label: "Próxima semana" },
  { value: "month", label: "Este mes" },
  { value: "none-soon", label: "Sin earnings próximos" },
];

export const SHORT_FLOAT_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "low", label: "Bajo (<5%)" },
  { value: "mid", label: "Medio (5-15%)" },
  { value: "high", label: "Alto (>15%)" },
  { value: "vhigh", label: "Muy alto (>25%)" },
];

export const INSIDER_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "high", label: "Alto (>20%)" },
  { value: "vhigh", label: "Muy alto (>50%)" },
];

export const ANALYST_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "strong-buy", label: "Compra fuerte" },
  { value: "buy", label: "Compra" },
  { value: "neutral", label: "Neutral" },
  { value: "sell", label: "Venta" },
];

export const DIVIDEND_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "pays", label: "Con dividendo" },
  { value: "high-yield", label: "Yield alto (>3%)" },
];

export const CHART_PATTERN_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "triangle-asc", label: "Triángulo ascendente" },
  { value: "triangle-desc", label: "Triángulo descendente" },
  { value: "triangle-sym", label: "Triángulo simétrico" },
  { value: "wedge-up", label: "Cuña alcista" },
  { value: "wedge-down", label: "Cuña bajista" },
  { value: "channel-up", label: "Canal alcista" },
  { value: "channel-down", label: "Canal bajista" },
  { value: "double-bottom", label: "Doble suelo" },
  { value: "double-top", label: "Doble techo" },
  { value: "pennant", label: "Banderín" },
  { value: "bull-flag", label: "Bandera alcista" },
  { value: "bear-flag", label: "Bandera bajista" },
];

export const DIVERGENCE_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "rsi-bull", label: "RSI alcista regular" },
  { value: "rsi-bear", label: "RSI bajista regular" },
  { value: "rsi-hidden-bull", label: "RSI alcista oculta" },
  { value: "rsi-hidden-bear", label: "RSI bajista oculta" },
  { value: "macd-bull", label: "MACD alcista" },
  { value: "macd-bear", label: "MACD bajista" },
];

export const CANDLE_OPTIONS: FilterSelectOption[] = [
  { value: ANY, label: "Cualquiera" },
  { value: "reject-up", label: "Mecha rechazo alcista" },
  { value: "reject-down", label: "Mecha rechazo bajista" },
  { value: "engulf-bull", label: "Engulfing alcista" },
  { value: "engulf-bear", label: "Engulfing bajista" },
  { value: "pin-bull", label: "Pin bar alcista" },
  { value: "pin-bear", label: "Pin bar bajista" },
  { value: "doji", label: "Doji en soporte" },
  { value: "hammer", label: "Martillo" },
  { value: "shooting", label: "Estrella fugaz" },
];

// ============================================================
// FILTROS ADICIONALES — Finviz-compatibles + Avizor propios
// ============================================================

// ── Fundamental extendido ────────────────────────────────────
export const FORWARD_PE_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "low", label: "Bajo (<15)" },
  { value: "mid", label: "Medio (15-25)" },
  { value: "high", label: "Alto (25-50)" },
  { value: "very-high", label: "Muy alto (>50)" },
  { value: "negative", label: "Negativo" },
];

export const PEG_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "low", label: "Bajo (<1) — infravalorado" },
  { value: "fair", label: "Justo (1-1.5)" },
  { value: "high", label: "Alto (>1.5) — sobrevalorado" },
];

export const PS_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "low", label: "Bajo (<2)" },
  { value: "mid", label: "Medio (2-6)" },
  { value: "high", label: "Alto (>6)" },
];

export const PB_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "under1", label: "Bajo valor libros (<1)" },
  { value: "low", label: "Bajo (1-3)" },
  { value: "mid", label: "Medio (3-6)" },
  { value: "high", label: "Alto (>6)" },
];

export const ROE_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "positive", label: "Positivo (>0%)" },
  { value: "good", label: "Bueno (>10%)" },
  { value: "strong", label: "Fuerte (>20%)" },
  { value: "very-strong", label: "Muy fuerte (>30%)" },
  { value: "negative", label: "Negativo" },
];

export const ROA_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "positive", label: "Positivo (>0%)" },
  { value: "good", label: "Bueno (>5%)" },
  { value: "strong", label: "Fuerte (>10%)" },
  { value: "negative", label: "Negativo" },
];

export const ROI_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "positive", label: "Positivo (>0%)" },
  { value: "good", label: "Bueno (>10%)" },
  { value: "strong", label: "Fuerte (>20%)" },
  { value: "negative", label: "Negativo" },
];

export const GROSS_MARGIN_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "low", label: "Bajo (<20%)" },
  { value: "mid", label: "Medio (20-50%)" },
  { value: "high", label: "Alto (>50%)" },
  { value: "very-high", label: "Muy alto (>70%)" },
];

export const NET_MARGIN_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "positive", label: "Positivo" },
  { value: "good", label: "Bueno (>10%)" },
  { value: "strong", label: "Fuerte (>20%)" },
  { value: "negative", label: "Negativo" },
];

export const DEBT_EQUITY_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "none", label: "Sin deuda" },
  { value: "low", label: "Bajo (<0.5)" },
  { value: "mid", label: "Medio (0.5-1)" },
  { value: "high", label: "Alto (>1)" },
  { value: "very-high", label: "Muy alto (>2)" },
];

export const EPS_GROWTH_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "positive", label: "Positivo" },
  { value: "gt10", label: "Alto (>10%)" },
  { value: "gt25", label: "Muy alto (>25%)" },
  { value: "gt50", label: "Excepcional (>50%)" },
  { value: "negative", label: "Negativo" },
];

export const SALES_GROWTH_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "positive", label: "Positivo" },
  { value: "gt10", label: "Alto (>10%)" },
  { value: "gt25", label: "Muy alto (>25%)" },
  { value: "negative", label: "Negativo" },
];

export const CURRENT_RATIO_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "low", label: "Bajo (<1) — riesgo liquidez" },
  { value: "ok", label: "OK (1-2)" },
  { value: "good", label: "Bueno (>2)" },
];

export const FLOAT_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "tiny", label: "Tiny (<5M)" },
  { value: "small", label: "Pequeño (5M-50M)" },
  { value: "mid", label: "Medio (50M-500M)" },
  { value: "large", label: "Grande (>500M)" },
];

export const SHARES_OUTSTANDING_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "lt10m", label: "<10M acciones" },
  { value: "lt50m", label: "<50M acciones" },
  { value: "lt200m", label: "<200M acciones" },
  { value: "lt1b", label: "<1B acciones" },
  { value: "gt1b", label: ">1B acciones" },
];

export const TARGET_PRICE_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "below", label: "Precio bajo precio objetivo" },
  { value: "far-below", label: "Precio muy bajo objetivo (>20%)" },
  { value: "above", label: "Precio sobre precio objetivo" },
];

export const INSIDER_TRANS_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "buying", label: "Comprando (positivo)" },
  { value: "selling", label: "Vendiendo (negativo)" },
  { value: "heavy-buying", label: "Compras intensas" },
];

export const PAYOUT_RATIO_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "low", label: "Bajo (<25%)" },
  { value: "mid", label: "Medio (25-60%)" },
  { value: "high", label: "Alto (>60%)" },
  { value: "none", label: "Sin dividendo" },
];

// ── Técnico extendido ────────────────────────────────────────
export const BETA_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "low", label: "Bajo (<0.5)" },
  { value: "mid", label: "Medio (0.5-1.5)" },
  { value: "high", label: "Alto (1.5-3)" },
  { value: "very-high", label: "Muy alto (>3)" },
  { value: "negative", label: "Beta negativo" },
];

export const VOLATILITY_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "w-low", label: "Semanal: baja (<1%)" },
  { value: "w-mid", label: "Semanal: media (1-3%)" },
  { value: "w-high", label: "Semanal: alta (>3%)" },
  { value: "m-low", label: "Mensual: baja (<5%)" },
  { value: "m-high", label: "Mensual: alta (>10%)" },
];

export const PERFORMANCE_PERIOD_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "week-up", label: "Última semana: alza" },
  { value: "week-down", label: "Última semana: baja" },
  { value: "month-up", label: "Último mes: alza" },
  { value: "month-down", label: "Último mes: baja" },
  { value: "3m-up", label: "3 meses: alza" },
  { value: "ytd-up", label: "YTD positivo" },
  { value: "ytd-down", label: "YTD negativo" },
];

export const HIGHLOW_52W_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "new-high", label: "Nuevo máximo 52S" },
  { value: "near-high", label: "Cerca de máximo 52S (<5%)" },
  { value: "new-low", label: "Nuevo mínimo 52S" },
  { value: "near-low", label: "Cerca de mínimo 52S (<5%)" },
  { value: "midrange", label: "Zona media del rango" },
];

export const HIGHLOW_50D_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "above", label: "Sobre máximo 50D" },
  { value: "below", label: "Bajo mínimo 50D" },
  { value: "near-high", label: "Cerca del máximo (<3%)" },
  { value: "near-low", label: "Cerca del mínimo (<3%)" },
];

export const CHANGE_FROM_OPEN_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "gt1", label: "+1% desde apertura" },
  { value: "gt2", label: "+2% desde apertura" },
  { value: "lt-1", label: "-1% desde apertura" },
  { value: "lt-2", label: "-2% desde apertura" },
  { value: "flat", label: "Plano (\xb10.5%)" },
];

// ── Indicadores Avizor propios ───────────────────────────────
export const VWAP_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "above", label: "Precio sobre VWAP" },
  { value: "below", label: "Precio bajo VWAP" },
  { value: "near-above", label: "Próximo a VWAP por arriba (<0.5%)" },
  { value: "near-below", label: "Próximo a VWAP por abajo (<0.5%)" },
  { value: "vwap-reclaim", label: "Recuperación del VWAP" },
];

export const ICHIMOKU_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "above-cloud", label: "Precio sobre nube" },
  { value: "below-cloud", label: "Precio bajo nube" },
  { value: "inside-cloud", label: "Precio en la nube" },
  { value: "cloud-breakout", label: "Ruptura de nube alcista" },
  { value: "cloud-breakdown", label: "Ruptura de nube bajista" },
  { value: "tk-cross-bull", label: "Cruce TK alcista" },
  { value: "tk-cross-bear", label: "Cruce TK bajista" },
];

export const ORDER_BLOCK_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "bull-ob-test", label: "Testeando OB alcista" },
  { value: "bear-ob-test", label: "Testeando OB bajista" },
  { value: "inside-bull-ob", label: "Dentro de OB alcista" },
  { value: "inside-bear-ob", label: "Dentro de OB bajista" },
];

export const MARKET_STRUCTURE_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "uptrend", label: "Tendencia alcista (HH/HL)" },
  { value: "downtrend", label: "Tendencia bajista (LL/LH)" },
  { value: "bos-bull", label: "Ruptura estructura alcista" },
  { value: "bos-bear", label: "Ruptura estructura bajista" },
  { value: "choch-bull", label: "Cambio de carácter alcista" },
  { value: "choch-bear", label: "Cambio de carácter bajista" },
  { value: "ranging", label: "Rango / lateral" },
];

export const FIBONACCI_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquiera" },
  { value: "fib236", label: "Zona 0.236 Fibonacci" },
  { value: "fib382", label: "Zona 0.382 Fibonacci" },
  { value: "fib50", label: "Zona 0.5 Fibonacci" },
  { value: "fib618", label: "Zona 0.618 (golden) Fibonacci" },
  { value: "fib786", label: "Zona 0.786 Fibonacci" },
];

// ── Opciones adicionales de cuenta ───────────────────────────
const LEVERAGE_RATIOS: readonly number[] = [
  1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000,
];

export const LEVERAGE_OPTIONS: FilterSelectOption[] = LEVERAGE_RATIOS.map((ratio) => ({
  value: String(ratio),
  label: ratio === 1 ? "Sin apalancamiento (1:1)" : `${ratio}:1`,
}));

export const MAX_TRADES_PER_DAY_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Sin límite" },
  { value: "1", label: "1 op./día" },
  { value: "2", label: "2 op./día" },
  { value: "3", label: "3 op./día" },
  { value: "5", label: "5 op./día" },
  { value: "10", label: "10 op./día" },
];

export const DAILY_PROFIT_TARGET_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Sin objetivo" },
  { value: "0.5", label: "0.5% cuenta" },
  { value: "1", label: "1% cuenta" },
  { value: "2", label: "2% cuenta" },
  { value: "3", label: "3% cuenta" },
  { value: "5", label: "5% cuenta" },
];

export const DAILY_LOSS_LIMIT_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Sin límite" },
  { value: "1", label: "1% pérd. máx./día" },
  { value: "2", label: "2% pérd. máx./día" },
  { value: "3", label: "3% pérd. máx./día" },
  { value: "5", label: "5% pérd. máx./día" },
];

export const TRAILING_DRAWDOWN_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Sin trailing DD" },
  { value: "3", label: "Trailing DD 3%" },
  { value: "5", label: "Trailing DD 5%" },
  { value: "8", label: "Trailing DD 8%" },
  { value: "10", label: "Trailing DD 10%" },
];

// ── Geográfico / Industry ───────────────────────────────────
export const COUNTRY_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquier país" },
  { value: "USA", label: "EE. UU." },
  { value: "Canada", label: "Canadá" },
  { value: "UK", label: "Reino Unido" },
  { value: "Germany", label: "Alemania" },
  { value: "France", label: "Francia" },
  { value: "Japan", label: "Japón" },
  { value: "China", label: "China" },
  { value: "India", label: "India" },
  { value: "Brazil", label: "Brasil" },
  { value: "Australia", label: "Australia" },
];

export const INDUSTRY_OPTIONS: FilterSelectOption[] = [
  { value: "any", label: "Cualquier industria" },
  { value: "software-infra", label: "Software de infraestructura" },
  { value: "software-app", label: "Software de aplicaciones" },
  { value: "semiconductors", label: "Semiconductores" },
  { value: "biotech", label: "Biotecnología" },
  { value: "pharma", label: "Farmacéutica" },
  { value: "banks", label: "Bancos" },
  { value: "insurance", label: "Seguros" },
  { value: "oil-gas-ep", label: "Petróleo y gas (E&P)" },
  { value: "oil-gas-refiners", label: "Refinerías" },
  { value: "ev-auto", label: "Vehículos eléctricos" },
  { value: "aerospace", label: "Aeroespacial y defensa" },
  { value: "retail", label: "Retail" },
  { value: "restaurants", label: "Restaurantes" },
  { value: "real-estate", label: "Inmobiliaria / REIT" },
  { value: "utilities", label: "Utilities" },
  { value: "telecom", label: "Telecomunicaciones" },
  { value: "media", label: "Media y entretenimiento" },
];
