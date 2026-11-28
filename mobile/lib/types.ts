export interface AccionSeguida {
  ticker: string
  nombre: string
  precio: number
  cambio_pct: number
  score_buy: number
  score_sell: number
  estado_avizor: 0 | 1 | 2
  sector: string | null
  market_cap: number | null
  rsi: number | null
  supertrend: string | null
  rvol: number | null
  ultima_actualizacion: string
  portafolio: string
  alerta_activa?: boolean
}

export interface Portafolio {
  id: string
  nombre: string
  tickers: string[]
}

export interface Alerta {
  id: string
  ticker: string
  tipo: 'estado_avizor' | 'precio_sobre' | 'precio_bajo' | 'score'
  valor: number
  activa: boolean
  ultimo_disparo: string | null
}

export type EstadoAvizor = 0 | 1 | 2

export const ESTADO_LABEL: Record<EstadoAvizor, string> = {
  0: 'Inactivo',
  1: 'Pre-señal',
  2: 'Confirmado',
}

export const ESTADO_COLOR: Record<EstadoAvizor, string> = {
  0: '#333333',
  1: '#f59e0b',
  2: '#00ff87',
}
