'use client'
import { useState, useEffect } from 'react'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// ── Colores del sistema ────────────────────────────────────────────────────────
const C = {
  bg:       '#0f0f1a',
  card:     '#13131f',
  border:   '#1e1e2e',
  border2:  '#2a2a3a',
  text:     '#e8e8f2',
  muted:    '#555566',
  muted2:   '#3a3a50',
  gold:     '#c9a84c',
  green:    '#00d87a',
  red:      '#f06464',
  blue:     '#4a9eff',
  purple:   '#a78bfa',
}

// ── Helpers UI ────────────────────────────────────────────────────────────────
function Card({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, marginBottom: 14, overflow: 'hidden' }}>
      <div style={{ padding: '14px 16px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 16 }}>{icon}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: C.muted, letterSpacing: 1, textTransform: 'uppercase' as const }}>{title}</span>
      </div>
      <div style={{ padding: '14px 16px' }}>{children}</div>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string
}) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 10, color: C.muted, marginBottom: 4, letterSpacing: 0.5 }}>{label}</div>
      <input
        type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, background: C.bg, border: `1px solid ${C.border2}`, color: C.text, fontSize: 14, boxSizing: 'border-box' as const, outline: 'none', fontFamily: 'inherit' }}
      />
    </div>
  )
}

function Btn({ onClick, disabled, color, children, outline }: { onClick: () => void; disabled?: boolean; color?: string; children: React.ReactNode; outline?: boolean }) {
  const bg = outline ? 'transparent' : (color || C.gold)
  const border = outline ? `1px solid ${color || C.border2}` : 'none'
  const textColor = outline ? (color || C.muted) : (color === C.card ? C.text : C.bg)
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ padding: '10px 16px', borderRadius: 8, border, background: bg, color: textColor, fontWeight: 700, fontSize: 13, cursor: disabled ? 'wait' : 'pointer', opacity: disabled ? 0.5 : 1, transition: 'opacity 0.15s', fontFamily: 'inherit', whiteSpace: 'nowrap' as const }}>
      {children}
    </button>
  )
}

function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: ok ? C.green : C.muted }}>
      <div style={{ width: 7, height: 7, borderRadius: '50%', background: ok ? C.green : C.muted2, boxShadow: ok ? `0 0 6px ${C.green}` : 'none' }} />
      {label}
    </div>
  )
}

function Alert({ text }: { text: string }) {
  const ok = text.startsWith('✅')
  return (
    <div style={{ padding: '10px 12px', borderRadius: 8, background: ok ? '#00d87a18' : '#f0646418', border: `1px solid ${ok ? '#00d87a44' : '#f0646444'}`, fontSize: 13, color: ok ? C.green : C.red, marginTop: 10 }}>
      {text}
    </div>
  )
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function PerfilPage() {
  // Telegram
  const [tgToken, setTgToken] = useState('')
  const [tgChat,  setTgChat]  = useState('')
  const [tgOk,    setTgOk]    = useState(false)
  const [tgMsg,   setTgMsg]   = useState<string|null>(null)
  const [tgBusy,  setTgBusy]  = useState(false)

  // IBKR
  const [ibHost,   setIbHost]   = useState('127.0.0.1')
  const [ibPort,   setIbPort]   = useState('7497')
  const [ibClient, setIbClient] = useState('1')
  const [ibPaper,  setIbPaper]  = useState(true)
  const [ibOk,     setIbOk]     = useState(false)
  const [ibAccount,setIbAccount]= useState('')
  const [ibMsg,    setIbMsg]    = useState<string|null>(null)
  const [ibBusy,   setIbBusy]   = useState(false)

  // MT5
  const [mt5Ok,      setMt5Ok]      = useState(false)
  const [mt5Secs,    setMt5Secs]    = useState<number|null>(null)
  const [mt5Pending, setMt5Pending] = useState(0)

  useEffect(() => {
    // Cargar config Telegram
    fetch(`${API}/api/telegram/config`).then(r => r.json()).then(d => {
      setTgOk(d.configured)
      setTgChat(d.chat_id || '')
    }).catch(() => {})

    // Cargar config IBKR
    fetch(`${API}/api/broker/config`).then(r => r.json()).then(d => {
      setIbHost(d.host || '127.0.0.1')
      setIbPort(String(d.port || 7497))
      setIbClient(String(d.client_id || 1))
      setIbPaper(d.paper !== false)
      setIbOk(d.connected || false)
    }).catch(() => {})

    // Estado MT5
    const checkMt5 = () => {
      fetch(`${API}/api/mt5/status`).then(r => r.json()).then(d => {
        setMt5Ok(d.connected)
        setMt5Secs(d.seconds_ago)
        setMt5Pending(d.pending_orders || 0)
      }).catch(() => {})
    }
    checkMt5()
    const timer = setInterval(checkMt5, 15000)
    return () => clearInterval(timer)
  }, [])

  // ── Handlers Telegram ───────────────────────────────────────────────────────
  const saveTg = async () => {
    setTgBusy(true); setTgMsg(null)
    try {
      const r = await fetch(`${API}/api/telegram/config`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tgToken, chat_id: tgChat })
      })
      if (r.ok) { setTgOk(true); setTgMsg('✅ Configuración guardada') }
      else setTgMsg('❌ Error guardando')
    } catch { setTgMsg('❌ Sin conexión con el backend') } finally { setTgBusy(false) }
  }

  const testTg = async () => {
    setTgBusy(true); setTgMsg(null)
    try {
      const r = await fetch(`${API}/api/telegram/test`, { method: 'POST' })
      const d = await r.json()
      setTgMsg(r.ok ? '✅ Mensaje enviado — revisa el canal' : `❌ ${d.detail}`)
    } catch { setTgMsg('❌ Sin conexión con el backend') } finally { setTgBusy(false) }
  }

  // ── Handlers IBKR ──────────────────────────────────────────────────────────
  const connectIb = async () => {
    setIbBusy(true); setIbMsg(null)
    try {
      await fetch(`${API}/api/broker/config`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ host: ibHost, port: parseInt(ibPort), client_id: parseInt(ibClient), paper: ibPaper })
      })
      const r = await fetch(`${API}/api/broker/connect`, { method: 'POST' })
      const d = await r.json()
      if (r.ok) { setIbOk(true); setIbAccount(d.account); setIbMsg(`✅ Conectado — Cuenta: ${d.account} ${d.paper ? '(Paper)' : '(Live)'}`) }
      else { setIbOk(false); setIbMsg(`❌ ${d.detail}`) }
    } catch { setIbMsg('❌ No se pudo conectar — ¿Está IB Gateway abierto?') } finally { setIbBusy(false) }
  }

  const disconnectIb = async () => {
    await fetch(`${API}/api/broker/disconnect`, { method: 'POST' })
    setIbOk(false); setIbAccount(''); setIbMsg('Desconectado')
  }

  return (
    <div style={{ minHeight: '100dvh', background: C.bg, color: C.text, fontFamily: 'system-ui, -apple-system, sans-serif', padding: '0 0 80px' }}>

      {/* Header */}
      <div style={{ padding: '20px 16px 16px', borderBottom: `1px solid ${C.border}` }}>
        <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.5px' }}>Conexiones</div>
        <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>Telegram · Interactive Brokers · MetaTrader 5</div>
      </div>

      <div style={{ padding: '16px' }}>

        {/* ── TELEGRAM ─────────────────────────────────────────────────────── */}
        <Card title="Telegram Bot" icon="📲">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <StatusBadge ok={tgOk} label={tgOk ? 'Bot configurado' : 'Sin configurar'} />
          </div>

          <Field label="TOKEN DEL BOT" value={tgToken} onChange={setTgToken} placeholder="123456789:ABC-DEF..." type="password" />
          <Field label="CHAT ID (grupo o canal)" value={tgChat} onChange={setTgChat} placeholder="-100123456789" />

          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <Btn onClick={saveTg} disabled={tgBusy || !tgToken || !tgChat} color={C.gold}>
              {tgBusy ? 'Guardando…' : 'Guardar'}
            </Btn>
            <Btn onClick={testTg} disabled={tgBusy || !tgOk} outline color={C.muted}>
              Enviar prueba
            </Btn>
          </div>

          {tgMsg && <Alert text={tgMsg} />}

          <div style={{ marginTop: 12, padding: '10px 12px', background: C.bg, borderRadius: 8, fontSize: 11, color: C.muted2, lineHeight: 1.6 }}>
            1. Crea el bot en <span style={{ color: C.gold }}>@BotFather</span> → /newbot<br />
            2. Añade el bot a tu grupo/canal como administrador<br />
            3. Obtén el Chat ID con <span style={{ color: C.gold }}>@userinfobot</span>
          </div>
        </Card>

        {/* ── IBKR ─────────────────────────────────────────────────────────── */}
        <Card title="Interactive Brokers" icon="🏛️">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <StatusBadge ok={ibOk} label={ibOk ? `Conectado${ibAccount ? ` · ${ibAccount}` : ''}` : 'Desconectado'} />
            {ibOk && <span style={{ fontSize: 11, color: ibPaper ? '#f59e0b' : C.red }}>{ibPaper ? 'PAPER' : 'LIVE'}</span>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
            <Field label="HOST / IP" value={ibHost} onChange={setIbHost} placeholder="127.0.0.1" />
            <Field label="PUERTO" value={ibPort} onChange={setIbPort} placeholder="7497" type="number" />
            <Field label="CLIENT ID" value={ibClient} onChange={setIbClient} placeholder="1" type="number" />
          </div>

          {/* Toggle Paper/Live */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            {[{label:'Paper (simulador)', paper:true, port:'7497'}, {label:'Live (real)', paper:false, port:'7496'}].map(o => (
              <button key={String(o.paper)} onClick={() => { setIbPaper(o.paper); setIbPort(o.port) }}
                style={{ flex: 1, padding: '8px 0', borderRadius: 8, border: `1px solid ${ibPaper === o.paper ? (o.paper ? '#f59e0b' : C.red) : C.border2}`, background: ibPaper === o.paper ? (o.paper ? '#f59e0b18' : '#f0646418') : 'transparent', color: ibPaper === o.paper ? (o.paper ? '#f59e0b' : C.red) : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                {o.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {!ibOk
              ? <Btn onClick={connectIb} disabled={ibBusy} color={C.blue}>
                  {ibBusy ? 'Conectando…' : 'Conectar con IB Gateway'}
                </Btn>
              : <Btn onClick={disconnectIb} outline color={C.red}>Desconectar</Btn>
            }
          </div>

          {ibMsg && <Alert text={ibMsg} />}

          <div style={{ marginTop: 12, padding: '10px 12px', background: C.bg, borderRadius: 8, fontSize: 11, color: C.muted2, lineHeight: 1.6 }}>
            Requiere <span style={{ color: C.gold }}>IB Gateway</span> o <span style={{ color: C.gold }}>TWS</span> abierto con API Socket habilitada.<br />
            Paper: puerto 7497 · Live: puerto 7496
          </div>
        </Card>

        {/* ── MT5 ──────────────────────────────────────────────────────────── */}
        <Card title="MetaTrader 5 Bridge" icon="🤖">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <StatusBadge ok={mt5Ok} label={mt5Ok ? `EA conectado${mt5Secs != null ? ` · ${mt5Secs}s` : ''}` : 'EA desconectado'} />
            {mt5Pending > 0 && (
              <span style={{ fontSize: 11, background: '#f59e0b22', color: '#f59e0b', padding: '2px 8px', borderRadius: 20, border: '1px solid #f59e0b44' }}>
                {mt5Pending} orden{mt5Pending > 1 ? 'es' : ''} pendiente{mt5Pending > 1 ? 's' : ''}
              </span>
            )}
          </div>

          <div style={{ padding: '12px 14px', background: C.bg, borderRadius: 10, marginBottom: 14 }}>
            <div style={{ fontSize: 11, color: C.muted, marginBottom: 8 }}>INSTRUCCIONES</div>
            <div style={{ fontSize: 12, color: C.muted2, lineHeight: 1.8 }}>
              1. Descarga e instala <span style={{ color: C.gold }}>AvizorBridge.ex5</span> en MetaTrader 5<br />
              2. Adjunta el EA a cualquier gráfico (parámetro URL: <code style={{ color: C.blue }}>localhost:8000</code>)<br />
              3. El EA hace polling automático cada 5 segundos<br />
              4. Las señales de esta app se ejecutan automáticamente en MT5
            </div>
          </div>

          <a href="http://localhost:3000/downloads/AvizorBridge.ex5"
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', background: C.bg, borderRadius: 10, border: `1px solid ${C.border2}`, color: C.blue, fontSize: 13, textDecoration: 'none', fontWeight: 600 }}>
            <span>⬇</span> Descargar AvizorBridge.ex5
          </a>

          <div style={{ marginTop: 10, fontSize: 11, color: C.muted2, lineHeight: 1.6 }}>
            Endpoint que usa el EA: <code style={{ color: C.muted, fontSize: 10 }}>GET /api/mt5/pending</code><br />
            El estado se refresca cada 15 segundos automáticamente.
          </div>
        </Card>

      </div>
    </div>
  )
}
