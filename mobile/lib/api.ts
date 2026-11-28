import { AccionSeguida, Alerta } from './types'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${API}${path}`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`API ${path} → ${r.status}`)
  return r.json()
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error(`API ${path} → ${r.status}`)
  return r.json()
}

// Acciones seguidas — enriquecidas desde el caché SQLite del screener
export const api = {
  getRadar: () => get<{ portafolios: { id: string; nombre: string; tickers: string[] }[]; acciones: AccionSeguida[] }>('/api/usuario/acciones-seguidas'),

  addTicker: (ticker: string, portafolio = 'Principal') =>
    post('/api/usuario/acciones-seguidas', { ticker, portafolio }),

  removeTicker: (ticker: string) =>
    post('/api/usuario/acciones-seguidas/eliminar', { ticker }),

  getAlertas: () => get<Alerta[]>('/api/usuario/alertas'),

  crearAlerta: (alerta: Partial<Alerta>) =>
    post('/api/usuario/alertas', alerta),

  eliminarAlerta: (id: string) =>
    post('/api/usuario/alertas/eliminar', { id }),

  getCacheStatus: () => get<Record<string, { tickers: number; ultima_actualizacion: string }>>('/api/screener/cache-status'),

  // Push notifications
  suscribirPush: (sub: PushSubscriptionJSON) =>
    post('/api/notificaciones/suscribir', sub),

  // Chart data — mismo endpoint que la web
  getChartData: (ticker: string, tf = '1D') =>
    get(`/api/chart/${ticker}?timeframe=${tf}`),
}
