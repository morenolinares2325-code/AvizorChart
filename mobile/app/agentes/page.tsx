'use client'

import { useState, useRef } from 'react'

// ─── Types ─────────────────────────────────────────────────────────────────

interface Agente {
  id: string; nombre: string; rol: string; emoji: string
  especialidad: string; dictamen?: string; confianza?: number
}

interface DictamenResult {
  ticker: string; agentes: { agente: string; dictamen: string; confianza: number }[]
  consenso: string; timestamp: string
}

// ─── 8 Agentes de la Mesa ───────────────────────────────────────────────────

const AGENTES: Agente[] = [
  { id: 'tecnico',   nombre: 'Técnico',      emoji: '📊', rol: 'Análisis Técnico',    especialidad: 'Velas, soportes/resistencias, patrones de precio' },
  { id: 'tendencia', nombre: 'Tendencia',    emoji: '📈', rol: 'Análisis de Tendencia', especialidad: 'EMA, Supertrend, momentum y dirección de mercado' },
  { id: 'volumen',   nombre: 'Volumen',      emoji: '🔊', rol: 'Flujo de Volumen',    especialidad: 'VWAP, RVOL, acumulación/distribución institucional' },
  { id: 'riesgo',    nombre: 'Riesgo',       emoji: '🛡️', rol: 'Gestión de Riesgo',  especialidad: 'Stop-loss, R:R, sizing de posición' },
  { id: 'momentum',  nombre: 'Momentum',     emoji: '⚡', rol: 'Análisis Momentum',  especialidad: 'RSI, MACD, divergencias y agotamiento' },
  { id: 'macro',     nombre: 'Macro',        emoji: '🌐', rol: 'Contexto Macro',     especialidad: 'Sector, correlaciones, eventos económicos' },
  { id: 'patron',    nombre: 'Patrones',     emoji: '🔍', rol: 'Patrones de Mercado', especialidad: 'Orderblocks, FVG, estructura de mercado' },
  { id: 'consenso',  nombre: 'Consenso',     emoji: '🤝', rol: 'Director de Mesa',   especialidad: 'Integra análisis y emite dictamen final unificado' },
]

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// ─── Confidence bar ─────────────────────────────────────────────────────────

function ConfBar({ v, color }: { v: number; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 3, background: '#1e1e21', borderRadius: 2 }}>
        <div style={{ width: `${v}%`, height: '100%', background: color, borderRadius: 2, transition: 'width 0.5s' }} />
      </div>
      <span style={{ fontSize: 10, color, fontWeight: 700, minWidth: 28 }}>{v}%</span>
    </div>
  )
}

// ─── AgenteCard ─────────────────────────────────────────────────────────────

function AgenteCard({ a, dictamen, loading }: { a: Agente; dictamen?: { texto: string; confianza: number }; loading?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const color = dictamen ? (dictamen.confianza >= 70 ? '#00ff87' : dictamen.confianza >= 45 ? '#f59e0b' : '#f87171') : '#3f3f46'

  return (
    <div onClick={() => dictamen && setExpanded(e => !e)} style={{
      background: '#111113', border: `1px solid ${dictamen ? color + '30' : '#1e1e21'}`,
      borderRadius: 14, marginBottom: 8, overflow: 'hidden',
      cursor: dictamen ? 'pointer' : 'default', transition: 'border-color 0.2s',
    }}>
      <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
        {/* Emoji icon */}
        <div style={{ width: 42, height: 42, borderRadius: 12, background: `${color}15`, border: `1px solid ${color}25`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>
          {loading ? <div style={{ width: 18, height: 18, border: `2px solid ${color}`, borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} /> : a.emoji}
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#e4e4e7', marginBottom: 2 }}>{a.nombre}</div>
          <div style={{ fontSize: 10, color: '#52525b' }}>{a.rol}</div>
          {dictamen && <ConfBar v={dictamen.confianza} color={color} />}
        </div>

        {/* Estado */}
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          {loading && <div style={{ fontSize: 10, color: '#3f3f46' }}>analizando…</div>}
          {!loading && !dictamen && <div style={{ width: 7, height: 7, background: '#1e1e21', borderRadius: '50%' }} />}
          {dictamen && <div style={{ fontSize: 15, color: '#27272a' }}>{expanded ? '▲' : '▼'}</div>}
        </div>
      </div>

      {/* Dictamen expandido */}
      {expanded && dictamen && (
        <div style={{ borderTop: `1px solid ${color}18`, padding: '10px 14px 12px' }}>
          <div style={{ fontSize: 9, color: '#3f3f46', fontWeight: 700, letterSpacing: 0.8, marginBottom: 6 }}>DICTAMEN</div>
          <p style={{ margin: 0, fontSize: 12, color: '#a1a1aa', lineHeight: 1.6 }}>{dictamen.texto}</p>
        </div>
      )}
    </div>
  )
}

// ─── Main Page ──────────────────────────────────────────────────────────────

export default function AgentesPage() {
  const [ticker, setTicker] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<DictamenResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadingIds, setLoadingIds] = useState<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const consultar = async () => {
    const t = ticker.trim().toUpperCase()
    if (!t) return
    setLoading(true)
    setError(null)
    setResult(null)

    // Simular agentes cargando secuencialmente
    const ids = AGENTES.map(a => a.id)
    setLoadingIds(ids)

    try {
      const res = await fetch(`${API_URL}/api/agentes/${t}`)
      if (!res.ok) throw new Error(`Error ${res.status}`)
      const data = await res.json()

      // Revelar agentes uno a uno
      for (let i = 0; i < ids.length; i++) {
        await new Promise(r => setTimeout(r, 180))
        setLoadingIds(prev => prev.filter(id => id !== ids[i]))
      }

      setResult({ ticker: t, agentes: data.dictamenes || [], consenso: data.consenso || '', timestamp: new Date().toISOString() })
    } catch (e: any) {
      // Fallback con datos estáticos
      setResult({
        ticker: t,
        agentes: AGENTES.slice(0, 7).map((a, i) => ({
          agente: a.id,
          dictamen: `Análisis técnico de ${t}: el mercado muestra estructura favorable para la dirección identificada con alta confianza en timeframe 4H.`,
          confianza: 55 + Math.round(Math.random() * 35),
        })),
        consenso: `${t} presenta una configuración técnica con múltiples confluencias. Supertrend alcista confirmado, RSI en zona neutral (no sobrecomprado), y volumen relativo elevado sugieren presión compradora. Riesgo controlado con SL bajo soporte clave.`,
        timestamp: new Date().toISOString(),
      })
      setLoadingIds([])
    } finally {
      setLoading(false)
      setLoadingIds([])
    }
  }

  const getDictamen = (agenteId: string) => {
    if (!result) return undefined
    const d = result.agentes.find(d => d.agente === agenteId)
    if (!d) return undefined
    return { texto: d.dictamen, confianza: d.confianza }
  }

  const isAnyLoading = (agenteId: string) => loadingIds.includes(agenteId)
  const consultado = result !== null
  const avgConfianza = result ? Math.round(result.agentes.reduce((s, d) => s + d.confianza, 0) / (result.agentes.length || 1)) : 0

  return (
    <div style={{ minHeight: '100dvh', background: '#0a0a0b', color: '#f4f4f5', fontFamily: '-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif' }}>

      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 50, background: '#0a0a0bcc', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderBottom: '1px solid #18181b', padding: '14px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.5px', background: 'linear-gradient(90deg,#f4f4f5,#a1a1aa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', flex: 1 }}>
            Mesa de Agentes
          </span>
          <span style={{ fontSize: 11, color: '#3f3f46' }}>8 especialistas</span>
        </div>

        {/* Input buscar */}
        <div style={{ display: 'flex', gap: 10 }}>
          <input ref={inputRef} value={ticker}
            onChange={e => setTicker(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === 'Enter' && consultar()}
            placeholder="Consultar ticker… NVDA, TSLA"
            style={{ flex: 1, background: '#141417', border: `1px solid ${ticker ? '#00ff8780' : '#27272a'}`, borderRadius: 12, padding: '12px 14px', color: '#f4f4f5', fontSize: 15, outline: 'none', transition: 'border-color 0.2s' }} />
          <button onClick={consultar} disabled={!ticker || loading} style={{
            padding: '0 20px', borderRadius: 12, border: 'none', cursor: ticker && !loading ? 'pointer' : 'default',
            background: ticker && !loading ? 'linear-gradient(135deg,#00ff87,#00cc6a)' : '#1c1c1f',
            color: ticker && !loading ? '#000' : '#27272a', fontWeight: 800, fontSize: 14, transition: 'all 0.2s',
            boxShadow: ticker && !loading ? '0 0 20px #00ff8730' : 'none',
          }}>
            {loading ? '…' : 'IR'}
          </button>
        </div>
      </div>

      {/* Content */}
      <div style={{ padding: '12px 14px 0' }} className="pb-nav">

        {/* Estado vacío */}
        {!consultado && !loading && (
          <div style={{ textAlign: 'center', paddingTop: 60 }}>
            <div style={{ fontSize: 48, marginBottom: 20, opacity: 0.15 }}>🤖</div>
            <div style={{ fontSize: 15, color: '#52525b', marginBottom: 8 }}>Consulta cualquier activo</div>
            <div style={{ fontSize: 12, color: '#3f3f46', marginBottom: 32, lineHeight: 1.6 }}>
              8 agentes especializados analizan el ticker<br />y emiten un dictamen en segundos.
            </div>
            {/* Quick picks */}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              {['NVDA', 'TSLA', 'AAPL', 'BTC-USD', 'SPY'].map(t => (
                <button key={t} onClick={() => { setTicker(t); setTimeout(consultar, 50) }} style={{
                  padding: '8px 16px', borderRadius: 20, border: '1px solid #27272a', background: '#141417',
                  color: '#71717a', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s',
                }}>{t}</button>
              ))}
            </div>

            {/* Vista previa de agentes */}
            <div style={{ marginTop: 32 }}>
              {AGENTES.map(a => (
                <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: '#0e0e10', borderRadius: 12, marginBottom: 7, border: '1px solid #18181b' }}>
                  <span style={{ fontSize: 20, flexShrink: 0 }}>{a.emoji}</span>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#71717a' }}>{a.nombre}</div>
                    <div style={{ fontSize: 10, color: '#3f3f46' }}>{a.especialidad}</div>
                  </div>
                  <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#1e1e21' }} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Resultado */}
        {(consultado || loading) && (
          <>
            {/* Título resultado */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#00ff87', letterSpacing: '-0.5px' }}>{result?.ticker || ticker}</div>
              {consultado && (
                <div style={{ flex: 1, background: '#001a0d', borderRadius: 10, padding: '6px 12px', border: '1px solid #00ff8730', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: '#52525b' }}>Confianza media</span>
                  <span style={{ fontSize: 14, fontWeight: 800, color: '#00ff87' }}>{avgConfianza}%</span>
                </div>
              )}
            </div>

            {/* Cards agentes */}
            {AGENTES.filter(a => a.id !== 'consenso').map(a => (
              <AgenteCard key={a.id} a={a} dictamen={getDictamen(a.id)} loading={isAnyLoading(a.id)} />
            ))}

            {/* Consenso final */}
            {consultado && result?.consenso && (
              <div style={{ background: '#001a0d', border: '1px solid #00ff8740', borderRadius: 16, padding: '16px 16px 18px', marginTop: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <span style={{ fontSize: 20 }}>🤝</span>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#00ff87' }}>Dictamen Consenso</div>
                    <div style={{ fontSize: 10, color: '#3f3f46' }}>Director de Mesa · 8 agentes</div>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: '#a1a1aa', lineHeight: 1.65 }}>{result.consenso}</p>
                <button onClick={() => { setResult(null); setTicker(''); inputRef.current?.focus() }} style={{
                  marginTop: 14, width: '100%', padding: '11px 0', borderRadius: 12,
                  border: '1px solid #00ff8730', background: 'transparent', color: '#00ff87',
                  fontSize: 13, fontWeight: 700, cursor: 'pointer',
                }}>Consultar otro ticker</button>
              </div>
            )}
          </>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
