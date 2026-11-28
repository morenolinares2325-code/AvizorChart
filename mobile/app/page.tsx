'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'

// ─── Types ────────────────────────────────────────────────────────────────────
interface Accion {
  ticker: string
  nombre?: string
  portafolio: string
  precio?: number | null
  cambio_pct?: number | null
  variacion_precio?: number | null
  volumen?: number | null
  sector?: string | null
}

interface Portafolio {
  nombre: string
  acciones: Accion[]
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// ─── Mock fallback ────────────────────────────────────────────────────────────
const MOCK: Portafolio[] = [
  {
    nombre: 'WATCHLIST',
    acciones: [
      { ticker: 'NVDA', nombre: 'NVIDIA Corp',       portafolio: 'WATCHLIST', precio: 142.50, cambio_pct:  2.34 },
      { ticker: 'AAPL', nombre: 'Apple Inc',          portafolio: 'WATCHLIST', precio: 228.40, cambio_pct:  0.42 },
      { ticker: 'TSLA', nombre: 'Tesla Inc',          portafolio: 'WATCHLIST', precio: 241.80, cambio_pct: -3.12 },
      { ticker: 'META', nombre: 'Meta Platforms',     portafolio: 'WATCHLIST', precio: 562.30, cambio_pct:  1.18 },
      { ticker: 'AMZN', nombre: 'Amazon.com',         portafolio: 'WATCHLIST', precio: 199.70, cambio_pct:  0.86 },
      { ticker: 'AMD',  nombre: 'Advanced Micro Dev', portafolio: 'WATCHLIST', precio: 128.60, cambio_pct: -1.44 },
    ],
  },
  {
    nombre: 'CRIPTO',
    acciones: [
      { ticker: 'BTC',  nombre: 'Bitcoin',   portafolio: 'CRIPTO', precio: 97420,  cambio_pct:  1.85 },
      { ticker: 'ETH',  nombre: 'Ethereum',  portafolio: 'CRIPTO', precio:  3280,  cambio_pct: -0.74 },
      { ticker: 'SOL',  nombre: 'Solana',    portafolio: 'CRIPTO', precio:   198,  cambio_pct:  3.21 },
    ],
  },
]

// ─── Format helpers ───────────────────────────────────────────────────────────
function fmtPrice(p?: number | null) {
  if (p == null) return '—'
  if (p >= 1000) return '$' + p.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
  if (p >= 10)   return '$' + p.toFixed(2)
  return '$' + p.toFixed(4)
}
function fmtPct(p?: number | null) {
  if (p == null) return '—'
  return (p >= 0 ? '+' : '') + p.toFixed(2) + '%'
}

// ─── Single ticker row ────────────────────────────────────────────────────────
function TickerRow({ a, onRemove }: { a: Accion; onRemove: (ticker: string) => void }) {
  const isPos = (a.cambio_pct ?? 0) >= 0
  const color  = a.cambio_pct == null ? '#555566' : isPos ? '#00d87a' : '#f06464'
  const [pressing, setPressing] = useState(false)

  return (
    <Link href={`/chart?ticker=${a.ticker}`} style={{ textDecoration: 'none' }}>
      <div
        onMouseEnter={() => setPressing(true)}
        onMouseLeave={() => setPressing(false)}
        style={{
          display: 'flex', alignItems: 'center', padding: '11px 16px',
          background: pressing ? '#1e1e28' : 'transparent',
          borderBottom: '1px solid #1e1e28',
          transition: 'background 0.12s', cursor: 'pointer',
        }}
      >
        {/* Ticker + nombre */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#e8e8f2', letterSpacing: '-0.3px' }}>{a.ticker}</div>
          <div style={{ fontSize: 11, color: '#555566', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.nombre || a.sector || '—'}</div>
        </div>

        {/* Mini bar de cambio */}
        <div style={{ width: 48, height: 24, marginRight: 12, position: 'relative', overflow: 'hidden' }}>
          <svg width="48" height="24" viewBox="0 0 48 24">
            {/* mini sparkline decorativa */}
            {isPos
              ? <polyline points="0,20 8,16 16,18 24,12 32,8 40,10 48,4" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.7"/>
              : <polyline points="0,4 8,8 16,6 24,12 32,16 40,14 48,20" stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.7"/>
            }
          </svg>
        </div>

        {/* Precio + cambio */}
        <div style={{ textAlign: 'right', minWidth: 80 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#e8e8f2', fontFamily: 'monospace' }}>{fmtPrice(a.precio)}</div>
          <div style={{ fontSize: 11, fontWeight: 700, color, marginTop: 2, background: `${color}15`, padding: '1px 6px', borderRadius: 5, display: 'inline-block' }}>{fmtPct(a.cambio_pct)}</div>
        </div>

        {/* Eliminar (swipe-like, siempre visible en mobile) */}
        <button
          onClick={e => { e.preventDefault(); e.stopPropagation(); onRemove(a.ticker) }}
          style={{
            marginLeft: 10, width: 24, height: 24, borderRadius: 7,
            border: 'none', background: 'transparent', color: '#2a2a38',
            fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'color 0.15s',
          }}
          onMouseEnter={e => (e.currentTarget.style.color = '#f06464')}
          onMouseLeave={e => (e.currentTarget.style.color = '#2a2a38')}
        >
          ✕
        </button>
      </div>
    </Link>
  )
}

// ─── Add ticker modal ─────────────────────────────────────────────────────────
function AddModal({ portafolios, onAdd, onClose }: {
  portafolios: string[]
  onAdd: (ticker: string, portafolio: string) => void
  onClose: () => void
}) {
  const [ticker, setTicker]       = useState('')
  const [portafolio, setPortafolio] = useState(portafolios[0] || 'WATCHLIST')
  const [newList, setNewList]     = useState('')
  const [mode, setMode]           = useState<'existing' | 'new'>('existing')

  const submit = () => {
    const t = ticker.trim().toUpperCase()
    const p = mode === 'new' ? newList.trim().toUpperCase() : portafolio
    if (!t || !p) return
    onAdd(t, p)
    onClose()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 500, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'flex-end' }} onClick={onClose}>
      <div style={{ width: '100%', background: '#1a1a24', borderRadius: '20px 20px 0 0', border: '1px solid #2a2a38', padding: '20px 20px 36px' }} onClick={e => e.stopPropagation()}>
        <div style={{ width: 36, height: 4, background: '#2a2a38', borderRadius: 2, margin: '0 auto 18px' }} />
        <div style={{ fontSize: 16, fontWeight: 800, color: '#e8e8f2', marginBottom: 16 }}>Añadir ticker</div>

        {/* Ticker input */}
        <input
          autoFocus
          value={ticker}
          onChange={e => setTicker(e.target.value.toUpperCase())}
          placeholder="NVDA, BTC, EURUSD…"
          onKeyDown={e => e.key === 'Enter' && submit()}
          style={{
            width: '100%', padding: '12px 14px', borderRadius: 12,
            border: '1px solid #2a2a38', background: '#12121a',
            color: '#e8e8f2', fontSize: 15, outline: 'none', boxSizing: 'border-box',
            marginBottom: 12,
          }}
        />

        {/* Lista destino */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button onClick={() => setMode('existing')} style={{ flex: 1, padding: '8px 0', borderRadius: 9, border: `1px solid ${mode === 'existing' ? '#c9a84c' : '#2a2a38'}`, background: mode === 'existing' ? '#c9a84c18' : '#12121a', color: mode === 'existing' ? '#c9a84c' : '#8888a0', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Lista existente</button>
          <button onClick={() => setMode('new')}      style={{ flex: 1, padding: '8px 0', borderRadius: 9, border: `1px solid ${mode === 'new'      ? '#c9a84c' : '#2a2a38'}`, background: mode === 'new'      ? '#c9a84c18' : '#12121a', color: mode === 'new'      ? '#c9a84c' : '#8888a0', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Nueva lista</button>
        </div>

        {mode === 'existing' ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
            {portafolios.map(p => (
              <button key={p} onClick={() => setPortafolio(p)} style={{ padding: '6px 14px', borderRadius: 8, border: `1px solid ${portafolio === p ? '#c9a84c' : '#2a2a38'}`, background: portafolio === p ? '#c9a84c18' : 'transparent', color: portafolio === p ? '#c9a84c' : '#8888a0', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>{p}</button>
            ))}
          </div>
        ) : (
          <input
            value={newList}
            onChange={e => setNewList(e.target.value.toUpperCase())}
            placeholder="Nombre de la lista (ej: INDICES)"
            style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #2a2a38', background: '#12121a', color: '#e8e8f2', fontSize: 13, outline: 'none', boxSizing: 'border-box', marginBottom: 20 }}
          />
        )}

        <button
          onClick={submit}
          disabled={!ticker.trim()}
          style={{ width: '100%', padding: '13px 0', borderRadius: 12, border: 'none', background: ticker.trim() ? 'linear-gradient(90deg,#c9a84c,#f0d080)' : '#1e1e28', color: ticker.trim() ? '#0f0f14' : '#555566', fontSize: 15, fontWeight: 900, cursor: ticker.trim() ? 'pointer' : 'default', transition: 'all 0.15s' }}
        >
          Añadir
        </button>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ListasPage() {
  const [portafolios, setPortafolios] = useState<Portafolio[]>([])
  const [isMock,      setIsMock]      = useState(false)
  const [loading,     setLoading]     = useState(true)
  const [activeTab,   setActiveTab]   = useState(0)
  const [showAdd,     setShowAdd]     = useState(false)
  const [refreshing,  setRefreshing]  = useState(false)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)
    try {
      const res = await fetch(`${API_URL}/api/usuario/acciones-seguidas`, { signal: AbortSignal.timeout(6000) })
      if (res.ok) {
        const json = await res.json()
        const data: Portafolio[] = json.portafolios ?? []
        setPortafolios(data.length ? data : MOCK)
        setIsMock(!data.length)
      } else { setPortafolios(MOCK); setIsMock(true) }
    } catch { setPortafolios(MOCK); setIsMock(true) }
    finally { setLoading(false); setRefreshing(false) }
  }, [])

  useEffect(() => { load() }, [load])

  // poll
  useEffect(() => {
    const id = setInterval(() => load(true), 60_000)
    return () => clearInterval(id)
  }, [load])

  const handleRemove = async (ticker: string) => {
    // Optimistic update
    setPortafolios(prev => prev.map(p => ({ ...p, acciones: p.acciones.filter(a => a.ticker !== ticker) })))
    try {
      await fetch(`${API_URL}/api/usuario/acciones-seguidas/${ticker}`, { method: 'DELETE' })
    } catch {}
  }

  const handleAdd = async (ticker: string, portafolio: string) => {
    try {
      await fetch(`${API_URL}/api/usuario/acciones-seguidas`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticker, portafolio }),
      })
      await load(true)
    } catch {
      // Optimistic fallback
      setPortafolios(prev => {
        const existing = prev.find(p => p.nombre === portafolio)
        if (existing) return prev.map(p => p.nombre === portafolio ? { ...p, acciones: [...p.acciones, { ticker, portafolio }] } : p)
        return [...prev, { nombre: portafolio, acciones: [{ ticker, portafolio }] }]
      })
    }
  }

  const activePf = portafolios[activeTab]
  const listNames = portafolios.map(p => p.nombre)

  return (
    <div style={{ minHeight: '100dvh', background: '#0f0f14', color: '#e8e8f2', display: 'flex', flexDirection: 'column' }}>

      {/* ── Header ── */}
      <div style={{ position: 'sticky', top: 0, zIndex: 50, background: 'rgba(15,15,20,0.92)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #2a2a38', padding: '12px 16px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ flex: 1, fontSize: 20, fontWeight: 900, letterSpacing: '-0.5px', background: 'linear-gradient(90deg, #c9a84c, #f0d080)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Mis Listas
          </div>
          <button
            onClick={() => load(true)}
            style={{ width: 30, height: 30, borderRadius: 9, border: '1px solid #2a2a38', background: '#1a1a24', color: '#8888a0', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}
          >
            {refreshing ? <span style={{ display: 'inline-block', width: 12, height: 12, border: '2px solid #c9a84c', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} /> : '↻'}
          </button>
          <button
            onClick={() => setShowAdd(true)}
            style={{ width: 30, height: 30, borderRadius: 9, border: '1px solid #c9a84c40', background: '#c9a84c18', color: '#c9a84c', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 300 }}
          >
            +
          </button>
        </div>

        {/* Tabs de portafolios */}
        {portafolios.length > 0 && (
          <div style={{ display: 'flex', gap: 0, overflowX: 'auto', scrollbarWidth: 'none' }}>
            {portafolios.map((pf, i) => (
              <button
                key={pf.nombre}
                onClick={() => setActiveTab(i)}
                style={{
                  padding: '8px 16px', border: 'none', background: 'transparent', cursor: 'pointer',
                  fontSize: 12, fontWeight: 700, letterSpacing: '0.5px',
                  color: activeTab === i ? '#c9a84c' : '#555566',
                  borderBottom: `2px solid ${activeTab === i ? '#c9a84c' : 'transparent'}`,
                  transition: 'all 0.15s', flexShrink: 0,
                }}
              >
                {pf.nombre}
                <span style={{ marginLeft: 5, fontSize: 10, opacity: 0.6 }}>({pf.acciones.length})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Demo banner ── */}
      {isMock && (
        <div style={{ margin: '10px 16px 0', background: '#f59e0b18', border: '1px solid #f59e0b40', borderRadius: 8, padding: '6px 12px', fontSize: 11, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span>⚠</span> Modo demo — backend sin conexión
        </div>
      )}

      {/* ── Content ── */}
      {loading ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <div style={{ width: 28, height: 28, border: '2px solid #c9a84c', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
          <div style={{ fontSize: 13, color: '#555566' }}>Cargando listas…</div>
        </div>
      ) : !activePf || activePf.acciones.length === 0 ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '0 32px' }}>
          <div style={{ fontSize: 36 }}>📋</div>
          <div style={{ fontSize: 15, color: '#555566', textAlign: 'center' }}>Lista vacía</div>
          <div style={{ fontSize: 12, color: '#3a3a50', textAlign: 'center' }}>Pulsa <strong style={{ color: '#c9a84c' }}>+</strong> para añadir tickers</div>
        </div>
      ) : (
        <div style={{ flex: 1 }}>
          {/* Cabecera de columnas */}
          <div style={{ display: 'flex', alignItems: 'center', padding: '8px 16px', borderBottom: '1px solid #1a1a24' }}>
            <div style={{ flex: 1, fontSize: 9, color: '#3a3a50', fontWeight: 700, letterSpacing: 1 }}>TICKER</div>
            <div style={{ width: 60, textAlign: 'center', fontSize: 9, color: '#3a3a50', fontWeight: 700, letterSpacing: 1, marginRight: 12 }}></div>
            <div style={{ width: 80, textAlign: 'right', fontSize: 9, color: '#3a3a50', fontWeight: 700, letterSpacing: 1, marginRight: 34 }}>PRECIO / %</div>
          </div>

          {activePf.acciones.map(a => (
            <TickerRow key={a.ticker} a={a} onRemove={handleRemove} />
          ))}

          {/* Añadir desde la lista */}
          <button
            onClick={() => setShowAdd(true)}
            style={{
              width: '100%', padding: '14px 0', border: 'none', borderTop: '1px dashed #2a2a38',
              background: 'transparent', color: '#555566', fontSize: 13, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            }}
          >
            <span style={{ fontSize: 16, color: '#c9a84c' }}>+</span> Añadir ticker
          </button>
        </div>
      )}

      {/* ── Add modal ── */}
      {showAdd && (
        <AddModal portafolios={listNames.length ? listNames : ['WATCHLIST']} onAdd={handleAdd} onClose={() => setShowAdd(false)} />
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        ::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  )
}
