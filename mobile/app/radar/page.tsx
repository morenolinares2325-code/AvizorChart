'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'

interface Signal {
  ticker: string
  nombre: string
  estado_avizor: number
  sesgo: string
  precio: number | null
  cambio_pct: number | null
  score: number
  rsi: number | null
  supertrend: string | null
  tp1: number | null
  sl: number | null
  sector: string
  updated_at: string
}

const MOCK: Signal[] = [
  { ticker: 'NVDA', nombre: 'NVIDIA Corp',    estado_avizor: 2, sesgo: 'alcista', precio: 142.50, cambio_pct:  2.34, score: 85, rsi: 54, supertrend: 'alcista', tp1: 160, sl: 135, sector: 'Technology', updated_at: new Date(Date.now() - 25*60000).toISOString() },
  { ticker: 'META', nombre: 'Meta Platforms', estado_avizor: 1, sesgo: 'alcista', precio: 598.00, cambio_pct:  1.18, score: 72, rsi: 61, supertrend: 'alcista', tp1: 625, sl: 578, sector: 'Technology', updated_at: new Date(Date.now() - 2*3600000).toISOString() },
  { ticker: 'TSLA', nombre: 'Tesla Inc',      estado_avizor: 2, sesgo: 'bajista', precio: 234.00, cambio_pct: -3.12, score: 78, rsi: 72, supertrend: 'bajista', tp1: 210, sl: 245, sector: 'Consumer', updated_at: new Date(Date.now() - 4*3600000).toISOString() },
]

function fmtPrice(p?: number | null) {
  if (p == null) return '—'
  if (p >= 1000) return '$' + p.toLocaleString('en-US', { maximumFractionDigits: 0 })
  return '$' + p.toFixed(2)
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  if (diff < 60000)   return 'ahora'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`
  return `${Math.floor(diff / 86400000)}d`
}

function SignalCard({ s }: { s: Signal }) {
  const [expanded, setExpanded] = useState(false)
  const isAlcista = s.sesgo === 'alcista'
  const isConfirmada = s.estado_avizor >= 2
  const color = isAlcista ? '#00ff87' : '#f87171'
  const stateBg = isConfirmada ? '#00ff8718' : '#f59e0b18'
  const stateColor = isConfirmada ? '#00ff87' : '#f59e0b'
  const stateLabel = isConfirmada ? 'Confirmada' : 'Pre-señal'

  return (
    <div
      onClick={() => setExpanded(e => !e)}
      style={{
        background: '#111118', borderRadius: 16, marginBottom: 10,
        border: `1px solid ${color}20`, overflow: 'hidden', cursor: 'pointer',
        position: 'relative',
      }}
    >
      {/* Barra lateral */}
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: color }} />

      {/* Header */}
      <div style={{ padding: '13px 14px 12px 18px', display: 'flex', alignItems: 'center', gap: 10 }}>
        {/* Badge sesgo */}
        <div style={{
          width: 42, height: 42, borderRadius: 12, flexShrink: 0,
          background: `${color}15`, border: `1px solid ${color}35`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: 16 }}>{isAlcista ? '↗' : '↘'}</span>
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
            <span style={{ fontSize: 15, fontWeight: 800, color: '#e8e8f2' }}>{s.ticker}</span>
            <span style={{
              fontSize: 9, fontWeight: 700, color: stateColor,
              background: stateBg, border: `1px solid ${stateColor}35`,
              borderRadius: 5, padding: '2px 6px', textTransform: 'uppercase' as const, letterSpacing: 0.5,
            }}>{stateLabel}</span>
          </div>
          <div style={{ fontSize: 11, color: '#8888a0', marginBottom: 4 }}>{s.nombre || s.sector}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' as const }}>
            {s.rsi != null && (
              <span style={{ fontSize: 10, color: '#8888a0' }}>
                RSI <strong style={{ color: s.rsi > 70 ? '#f87171' : s.rsi < 30 ? '#00ff87' : '#a1a1aa' }}>{Math.round(s.rsi)}</strong>
              </span>
            )}
            {s.supertrend && (
              <span style={{ fontSize: 10, color: '#8888a0' }}>
                ST <strong style={{ color: s.supertrend === 'alcista' ? '#00ff87' : '#f87171' }}>{s.supertrend === 'alcista' ? '▲' : '▼'}</strong>
              </span>
            )}
            {s.score > 0 && (
              <span style={{ fontSize: 10, color: '#8888a0' }}>
                Score <strong style={{ color: '#c9a84c' }}>{s.score}</strong>
              </span>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#e8e8f2', fontFamily: 'monospace' }}>{fmtPrice(s.precio)}</div>
          {s.cambio_pct != null && (
            <div style={{
              fontSize: 11, fontWeight: 700, marginTop: 2,
              color: s.cambio_pct >= 0 ? '#00ff87' : '#f87171',
              background: s.cambio_pct >= 0 ? '#00ff8715' : '#f8717115',
              padding: '1px 6px', borderRadius: 5, display: 'inline-block',
            }}>
              {s.cambio_pct >= 0 ? '+' : ''}{s.cambio_pct.toFixed(2)}%
            </div>
          )}
          <div style={{ fontSize: 10, color: '#3a3a50', marginTop: 4 }}>{timeAgo(s.updated_at)}</div>
        </div>
      </div>

      {/* Expanded */}
      {expanded && (
        <div style={{ borderTop: `1px solid ${color}18`, padding: '12px 18px 14px' }}>
          <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
            {s.tp1 != null && (
              <div style={{ flex: 1, background: '#00ff8710', border: '1px solid #00ff8730', borderRadius: 10, padding: '8px 12px', textAlign: 'center' as const }}>
                <div style={{ fontSize: 9, color: '#555566', fontWeight: 700, letterSpacing: 1, marginBottom: 2 }}>TP</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#00ff87' }}>{fmtPrice(s.tp1)}</div>
              </div>
            )}
            {s.sl != null && (
              <div style={{ flex: 1, background: '#f8717110', border: '1px solid #f8717130', borderRadius: 10, padding: '8px 12px', textAlign: 'center' as const }}>
                <div style={{ fontSize: 9, color: '#555566', fontWeight: 700, letterSpacing: 1, marginBottom: 2 }}>SL</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#f87171' }}>{fmtPrice(s.sl)}</div>
              </div>
            )}
          </div>

          <Link
            href={`/chart?ticker=${s.ticker}`}
            onClick={e => e.stopPropagation()}
            style={{
              display: 'block', padding: '10px 0', borderRadius: 10,
              background: `${color}12`, border: `1px solid ${color}30`,
              textAlign: 'center' as const, fontSize: 12, fontWeight: 700,
              color, textDecoration: 'none',
            }}
          >
            Ver gráfico de {s.ticker} →
          </Link>
        </div>
      )}
    </div>
  )
}

export default function RadarPage() {
  const [signals, setSignals] = useState<Signal[]>([])
  const [loading, setLoading]   = useState(true)
  const [isMock,  setIsMock]    = useState(false)
  const [filtro,  setFiltro]    = useState<'all' | 'alcista' | 'bajista'>('all')
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); else setRefreshing(true)
    try {
      const res = await fetch('/api/bot/signals', { signal: AbortSignal.timeout(8000) })
      if (res.ok) {
        const data = await res.json()
        const list: Signal[] = data.signals ?? []
        if (list.length > 0) {
          setSignals(list)
          setIsMock(false)
        } else {
          setSignals(MOCK)
          setIsMock(true)
        }
      } else {
        setSignals(MOCK); setIsMock(true)
      }
    } catch {
      setSignals(MOCK); setIsMock(true)
    } finally {
      setLoading(false); setRefreshing(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const id = setInterval(() => load(true), 60_000)
    return () => clearInterval(id)
  }, [load])

  const confirmadas = signals.filter(s => s.estado_avizor >= 2)
  const presenales  = signals.filter(s => s.estado_avizor === 1)
  const filtered    = filtro === 'all' ? signals : signals.filter(s => s.sesgo === filtro)

  return (
    <div style={{ minHeight: '100dvh', background: '#0f0f14', color: '#e8e8f2', fontFamily: '-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif' }}>

      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 50, background: 'rgba(15,15,20,0.92)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #1e1e28', padding: '14px 16px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: '-0.5px', color: '#e8e8f2' }}>Signal</div>
            <div style={{ fontSize: 11, color: '#555566', marginTop: 1 }}>Señales automáticas del bot</div>
          </div>
          <button
            onClick={() => load(true)}
            style={{ width: 32, height: 32, borderRadius: 10, border: '1px solid #2a2a38', background: '#1a1a24', color: '#8888a0', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {refreshing
              ? <span style={{ display: 'inline-block', width: 12, height: 12, border: '2px solid #c9a84c', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
              : '↻'}
          </button>
        </div>

        {/* Stats rápidas */}
        {!loading && signals.length > 0 && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <div style={{ flex: 1, background: '#00ff8710', border: '1px solid #00ff8720', borderRadius: 10, padding: '6px 12px', textAlign: 'center' as const }}>
              <div style={{ fontSize: 18, fontWeight: 900, color: '#00ff87' }}>{confirmadas.length}</div>
              <div style={{ fontSize: 9, color: '#555566', letterSpacing: 1 }}>CONFIRMADAS</div>
            </div>
            <div style={{ flex: 1, background: '#f59e0b10', border: '1px solid #f59e0b20', borderRadius: 10, padding: '6px 12px', textAlign: 'center' as const }}>
              <div style={{ fontSize: 18, fontWeight: 900, color: '#f59e0b' }}>{presenales.length}</div>
              <div style={{ fontSize: 9, color: '#555566', letterSpacing: 1 }}>PRE-SEÑAL</div>
            </div>
            <div style={{ flex: 1, background: '#1a1a24', border: '1px solid #2a2a38', borderRadius: 10, padding: '6px 12px', textAlign: 'center' as const }}>
              <div style={{ fontSize: 18, fontWeight: 900, color: '#e8e8f2' }}>{signals.length}</div>
              <div style={{ fontSize: 9, color: '#555566', letterSpacing: 1 }}>TOTAL</div>
            </div>
          </div>
        )}

        {/* Filtros */}
        <div style={{ display: 'flex', gap: 0, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 1 }}>
          {([['all', 'Todas'], ['alcista', '↗ Alcistas'], ['bajista', '↘ Bajistas']] as const).map(([v, label]) => (
            <button key={v} onClick={() => setFiltro(v)} style={{
              flexShrink: 0, padding: '8px 16px', border: 'none', background: 'none', cursor: 'pointer',
              fontSize: 12, fontWeight: filtro === v ? 700 : 400,
              color: filtro === v ? '#e8e8f2' : '#555566',
              borderBottom: `2px solid ${filtro === v ? '#c9a84c' : 'transparent'}`,
              transition: 'all 0.15s',
            }}>{label}</button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={{ padding: '12px 14px 0' }} className="pb-nav">
        {isMock && (
          <div style={{ background: '#f59e0b18', border: '1px solid #f59e0b40', borderRadius: 8, padding: '6px 12px', fontSize: 11, color: '#f59e0b', marginBottom: 10, display: 'flex', gap: 6 }}>
            <span>⚠</span> Modo demo — backend sin conexión
          </div>
        )}

        {loading ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 80 }}>
            <div style={{ width: 28, height: 28, border: '2px solid #c9a84c', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
            <div style={{ fontSize: 13, color: '#555566' }}>Cargando señales…</div>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', paddingTop: 80 }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>📡</div>
            <div style={{ fontSize: 15, color: '#8888a0' }}>Sin señales activas</div>
            <div style={{ fontSize: 12, color: '#3a3a50', marginTop: 6 }}>El bot analiza el mercado continuamente</div>
          </div>
        ) : (
          filtered.map(s => <SignalCard key={s.ticker} s={s} />)
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        ::-webkit-scrollbar { display: none }
      `}</style>
    </div>
  )
}
