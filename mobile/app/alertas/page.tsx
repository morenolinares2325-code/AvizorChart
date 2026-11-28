'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'

// ─── Types ─────────────────────────────────────────────────────────────────

type Condicion = 'above' | 'below' | 'cross_up' | 'cross_down'

interface AlertaPrecio {
  id: string
  ticker: string
  condicion: Condicion
  precio: number
  nota: string
  activa: boolean
  disparada: boolean
  notify_telegram: boolean
  notify_email: boolean
  created_at: string
  disparada_at: string | null
  precio_disparado: number | null
}

// ─── Helpers ────────────────────────────────────────────────────────────────

const COND_LABEL: Record<Condicion, string> = {
  above:      'Precio >',
  below:      'Precio <',
  cross_up:   '↗ Cruza ↑',
  cross_down: '↘ Cruza ↓',
}
const COND_EMOJI: Record<Condicion, string> = {
  above: '↗', below: '↘', cross_up: '⤴', cross_down: '⤵',
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  if (diff < 60000)   return 'ahora'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`
  return `${Math.floor(diff / 86400000)}d`
}

// ─── AlertaRow ──────────────────────────────────────────────────────────────

function AlertaRow({
  a, onDelete, onToggle, onReset,
}: {
  a: AlertaPrecio
  onDelete: (id: string) => void
  onToggle: (id: string) => void
  onReset:  (id: string) => void
}) {
  const [confirm, setConfirm] = useState(false)
  const isBull  = a.condicion === 'above' || a.condicion === 'cross_up'
  const color   = a.disparada ? '#8888a0' : !a.activa ? '#3a3a50' : isBull ? '#00ff87' : '#f87171'

  return (
    <div style={{
      borderRadius: 14, marginBottom: 8, overflow: 'hidden',
      background: '#111113', border: `1px solid ${a.disparada ? '#2a2a38' : color + '30'}`,
      opacity: (!a.activa && !a.disparada) ? 0.6 : 1,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px' }}>
        {/* Icono */}
        <div style={{
          width: 38, height: 38, borderRadius: 10, flexShrink: 0,
          background: `${color}15`, border: `1px solid ${color}30`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 18, color,
        }}>
          {a.disparada ? '✓' : COND_EMOJI[a.condicion]}
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#e4e4e7', marginBottom: 1 }}>
            <span style={{ color }}>{a.ticker}</span>
            <span style={{ color: '#555566', fontWeight: 400, marginLeft: 6, fontSize: 12 }}>
              {COND_LABEL[a.condicion]}
            </span>
            <span style={{ color, fontWeight: 700, fontSize: 14 }}> ${a.precio.toLocaleString()}</span>
          </div>
          {a.nota && <div style={{ fontSize: 11, color: '#8888a0', marginBottom: 1 }}>{a.nota}</div>}
          <div style={{ fontSize: 10, color: '#555566', display: 'flex', gap: 8, alignItems: 'center' }}>
            <span>{timeAgo(a.created_at)}</span>
            {a.disparada && a.precio_disparado && (
              <span style={{ color: '#f59e0b' }}>⚡ ${a.precio_disparado.toFixed(2)}</span>
            )}
            {a.notify_telegram && <span title="Telegram">💬</span>}
            {a.notify_email    && <span title="Email">📧</span>}
          </div>
        </div>

        {/* Acciones */}
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          {a.disparada ? (
            <button
              onClick={() => onReset(a.id)}
              style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid #f59e0b40', background: '#f59e0b18', color: '#f59e0b', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
            >Reactivar</button>
          ) : (
            <button
              onClick={() => onToggle(a.id)}
              style={{ padding: '5px 10px', borderRadius: 8, border: `1px solid ${a.activa ? '#2a2a38' : '#c9a84c40'}`, background: a.activa ? 'transparent' : '#c9a84c18', color: a.activa ? '#555566' : '#c9a84c', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
            >{a.activa ? 'Pausar' : 'Activar'}</button>
          )}
          {confirm ? (
            <button
              onClick={() => onDelete(a.id)}
              style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid #f8717140', background: '#f8717118', color: '#f87171', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
            >¿Eliminar?</button>
          ) : (
            <button
              onClick={() => setConfirm(true)}
              onBlur={() => setConfirm(false)}
              style={{ width: 28, height: 28, borderRadius: 8, border: 'none', background: 'transparent', color: '#3a3a50', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >✕</button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Modal nueva alerta ─────────────────────────────────────────────────────

function NuevaAlertaModal({ onAdd, onClose }: {
  onAdd: (data: { ticker: string; condicion: Condicion; precio: number; nota: string; notify_telegram: boolean; notify_email: boolean }) => Promise<void>
  onClose: () => void
}) {
  const [ticker,    setTicker]    = useState('')
  const [condicion, setCondicion] = useState<Condicion>('above')
  const [precio,    setPrecio]    = useState('')
  const [nota,      setNota]      = useState('')
  const [tg,        setTg]        = useState(true)
  const [em,        setEm]        = useState(true)
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState('')

  const submit = async () => {
    if (!ticker.trim() || !precio) return
    const p = parseFloat(precio)
    if (isNaN(p) || p <= 0) { setError('Precio inválido'); return }
    setLoading(true)
    try {
      await onAdd({ ticker: ticker.trim().toUpperCase(), condicion, precio: p, nota, notify_telegram: tg, notify_email: em })
      onClose()
    } catch (e) {
      setError('Error al crear la alerta')
    } finally {
      setLoading(false)
    }
  }

  const condOpts: { v: Condicion; label: string; desc: string }[] = [
    { v: 'above',      label: 'Precio >',   desc: 'cuando suba de este nivel' },
    { v: 'below',      label: 'Precio <',   desc: 'cuando baje de este nivel' },
    { v: 'cross_up',   label: 'Cruza ↑',    desc: 'cuando cruce al alza' },
    { v: 'cross_down', label: 'Cruza ↓',    desc: 'cuando cruce a la baja' },
  ]

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 500, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end' }} onClick={onClose}>
      <div style={{ width: '100%', background: '#1a1a24', borderRadius: '20px 20px 0 0', border: '1px solid #2a2a38', padding: '20px 20px 40px', maxHeight: '85dvh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <div style={{ width: 36, height: 4, background: '#2a2a38', borderRadius: 2, margin: '0 auto 18px' }} />
        <div style={{ fontSize: 16, fontWeight: 800, color: '#e8e8f2', marginBottom: 16 }}>Nueva alerta de precio</div>

        {/* Ticker */}
        <div style={{ fontSize: 11, color: '#555566', fontWeight: 700, letterSpacing: 1, marginBottom: 6 }}>ACTIVO</div>
        <input
          autoFocus value={ticker} onChange={e => setTicker(e.target.value.toUpperCase())}
          placeholder="NVDA, BTC, EURUSD…"
          style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #2a2a38', background: '#12121a', color: '#e8e8f2', fontSize: 15, outline: 'none', boxSizing: 'border-box', marginBottom: 14 }}
        />

        {/* Condición */}
        <div style={{ fontSize: 11, color: '#555566', fontWeight: 700, letterSpacing: 1, marginBottom: 8 }}>CONDICIÓN</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
          {condOpts.map(o => (
            <button key={o.v} onClick={() => setCondicion(o.v)} style={{
              padding: '10px 12px', borderRadius: 10, textAlign: 'left' as const, cursor: 'pointer',
              border: `1px solid ${condicion === o.v ? '#c9a84c' : '#2a2a38'}`,
              background: condicion === o.v ? '#c9a84c18' : '#12121a',
            }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: condicion === o.v ? '#c9a84c' : '#e8e8f2' }}>{o.label}</div>
              <div style={{ fontSize: 10, color: '#555566', marginTop: 2 }}>{o.desc}</div>
            </button>
          ))}
        </div>

        {/* Precio */}
        <div style={{ fontSize: 11, color: '#555566', fontWeight: 700, letterSpacing: 1, marginBottom: 6 }}>PRECIO OBJETIVO ($)</div>
        <input
          type="number" value={precio} onChange={e => setPrecio(e.target.value)}
          placeholder="0.00" inputMode="decimal"
          style={{ width: '100%', padding: '11px 14px', borderRadius: 10, border: '1px solid #2a2a38', background: '#12121a', color: '#e8e8f2', fontSize: 15, outline: 'none', boxSizing: 'border-box', marginBottom: 14 }}
        />

        {/* Nota */}
        <div style={{ fontSize: 11, color: '#555566', fontWeight: 700, letterSpacing: 1, marginBottom: 6 }}>NOTA (opcional)</div>
        <input
          value={nota} onChange={e => setNota(e.target.value)}
          placeholder="p.ej. resistencia clave"
          style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid #2a2a38', background: '#12121a', color: '#e8e8f2', fontSize: 13, outline: 'none', boxSizing: 'border-box', marginBottom: 14 }}
        />

        {/* Notificaciones */}
        <div style={{ fontSize: 11, color: '#555566', fontWeight: 700, letterSpacing: 1, marginBottom: 8 }}>NOTIFICAR POR</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {[
            { label: '💬 Telegram personal', val: tg, set: setTg },
            { label: '📧 Email', val: em, set: setEm },
          ].map(({ label, val, set }) => (
            <button key={label} onClick={() => set(!val)} style={{
              flex: 1, padding: '9px 10px', borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: 'pointer',
              border: `1px solid ${val ? '#00ff87' : '#2a2a38'}`,
              background: val ? '#00ff8718' : '#12121a',
              color: val ? '#00ff87' : '#555566',
            }}>{label}</button>
          ))}
        </div>

        {error && <div style={{ color: '#f87171', fontSize: 12, marginBottom: 10 }}>{error}</div>}

        <button
          onClick={submit}
          disabled={loading || !ticker.trim() || !precio}
          style={{
            width: '100%', padding: '13px 0', borderRadius: 12, border: 'none', fontSize: 15, fontWeight: 900, cursor: 'pointer',
            background: (ticker.trim() && precio) ? 'linear-gradient(90deg,#c9a84c,#f0d080)' : '#1e1e28',
            color: (ticker.trim() && precio) ? '#0f0f14' : '#555566',
          }}
        >
          {loading ? 'Creando…' : 'Crear alerta'}
        </button>
      </div>
    </div>
  )
}

// ─── Main Page ──────────────────────────────────────────────────────────────

export default function AlertasPage() {
  const [alertas,   setAlertas]   = useState<AlertaPrecio[]>([])
  const [loading,   setLoading]   = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [tab,       setTab]       = useState<'activas' | 'disparadas'>('activas')
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); else setRefreshing(true)
    try {
      const res = await fetch('/api/alertas', { signal: AbortSignal.timeout(6000) })
      if (res.ok) setAlertas(await res.json())
    } catch {}
    finally { setLoading(false); setRefreshing(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const handleAdd = async (data: { ticker: string; condicion: Condicion; precio: number; nota: string; notify_telegram: boolean; notify_email: boolean }) => {
    const res = await fetch('/api/alertas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) throw new Error('Error')
    await load(true)
  }

  const handleDelete = async (id: string) => {
    await fetch(`/api/alertas/${id}`, { method: 'DELETE' })
    setAlertas(prev => prev.filter(a => a.id !== id))
  }

  const handleToggle = async (id: string) => {
    await fetch(`/api/alertas/${id}/toggle`, { method: 'PATCH' })
    await load(true)
  }

  const handleReset = async (id: string) => {
    await fetch(`/api/alertas/${id}/reset`, { method: 'POST' })
    await load(true)
  }

  const activas    = alertas.filter(a => !a.disparada)
  const disparadas = alertas.filter(a => a.disparada)
  const lista      = tab === 'activas' ? activas : disparadas

  return (
    <div style={{ minHeight: '100dvh', background: '#16161e', color: '#e8e8f2', fontFamily: '-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif' }}>

      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 50, background: '#16161ecc', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderBottom: '1px solid #2a2a38', padding: '14px 16px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.5px', color: '#e8e8f2', flex: 1 }}>
            Alertas de precio
          </span>
          <button
            onClick={() => load(true)}
            style={{ width: 30, height: 30, borderRadius: 9, border: '1px solid #2a2a38', background: '#1a1a24', color: '#8888a0', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}
          >
            {refreshing ? <span style={{ display: 'inline-block', width: 12, height: 12, border: '2px solid #c9a84c', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} /> : '↻'}
          </button>
          <button
            onClick={() => setShowModal(true)}
            style={{ width: 30, height: 30, borderRadius: 9, border: '1px solid #c9a84c40', background: '#c9a84c18', color: '#c9a84c', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 300 }}
          >+</button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 0 }}>
          {([['activas', `Activas (${activas.length})`], ['disparadas', `Disparadas (${disparadas.length})`]] as const).map(([t, label]) => (
            <button key={t} onClick={() => setTab(t)} style={{
              flex: 1, padding: '10px 0', border: 'none', background: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: tab === t ? 700 : 400,
              color: tab === t ? '#e8e8f2' : '#8888a0',
              borderBottom: `2px solid ${tab === t ? '#00ff87' : 'transparent'}`,
            }}>{label}</button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={{ padding: '12px 14px 0' }} className="pb-nav">
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 80, gap: 12 }}>
            <div style={{ width: 28, height: 28, border: '2px solid #c9a84c', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
            <div style={{ fontSize: 13, color: '#555566' }}>Cargando alertas…</div>
          </div>
        ) : lista.length === 0 ? (
          <div style={{ textAlign: 'center', paddingTop: 80 }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>{tab === 'activas' ? '🔔' : '✅'}</div>
            <div style={{ fontSize: 15, color: '#8888a0' }}>
              {tab === 'activas' ? 'Sin alertas activas' : 'Sin alertas disparadas'}
            </div>
            {tab === 'activas' && (
              <div style={{ fontSize: 12, color: '#3a3a50', marginTop: 6 }}>
                Pulsa <strong style={{ color: '#c9a84c' }}>+</strong> para crear una alerta
              </div>
            )}
          </div>
        ) : (
          lista.map(a => (
            <AlertaRow key={a.id} a={a} onDelete={handleDelete} onToggle={handleToggle} onReset={handleReset} />
          ))
        )}

        {/* FAB nueva alerta */}
        {!loading && tab === 'activas' && (
          <button
            onClick={() => setShowModal(true)}
            style={{
              width: '100%', marginTop: 14, padding: '14px 0', borderRadius: 14,
              border: '1px dashed #2a2a38', background: 'transparent', color: '#555566',
              fontSize: 14, cursor: 'pointer', fontWeight: 600,
            }}
          >+ Nueva alerta de precio</button>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <NuevaAlertaModal
          onAdd={handleAdd}
          onClose={() => setShowModal(false)}
        />
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        ::-webkit-scrollbar { display: none }
      `}</style>
    </div>
  )
}
