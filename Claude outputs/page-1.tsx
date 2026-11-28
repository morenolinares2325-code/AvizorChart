'use client'
import { useState, useEffect } from 'react'

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

export default function SettingsPage() {
  // ── Telegram ──────────────────────────────────────────────────────────────
  const [tgToken, setTgToken] = useState('')
  const [tgChat, setTgChat] = useState('')
  const [tgStatus, setTgStatus] = useState<string | null>(null)
  const [tgSaving, setTgSaving] = useState(false)

  // ── IBKR ──────────────────────────────────────────────────────────────────
  const [ibHost, setIbHost] = useState('127.0.0.1')
  const [ibPort, setIbPort] = useState('7497')
  const [ibClientId, setIbClientId] = useState('1')
  const [ibPaper, setIbPaper] = useState(true)
  const [ibStatus, setIbStatus] = useState<string | null>(null)
  const [ibConnected, setIbConnected] = useState(false)
  const [ibConnecting, setIbConnecting] = useState(false)

  // ── MT5 ───────────────────────────────────────────────────────────────────
  const [mt5Connected, setMt5Connected] = useState(false)
  const [mt5LastBeat, setMt5LastBeat] = useState<string | null>(null)
  const [mt5Pending, setMt5Pending] = useState(0)

  useEffect(() => {
    // Cargar config Telegram
    fetch(`${API}/api/telegram/config`)
      .then(r => r.json())
      .then(d => { setTgChat(d.chat_id || ''); })
      .catch(() => {})

    // Cargar config IBKR
    fetch(`${API}/api/broker/config`)
      .then(r => r.json())
      .then(d => {
        setIbHost(d.host || '127.0.0.1')
        setIbPort(String(d.port || 7497))
        setIbClientId(String(d.client_id || 1))
        setIbPaper(d.paper !== false)
        setIbConnected(d.connected || false)
      })
      .catch(() => {})

    // Estado MT5
    fetch(`${API}/api/mt5/status`)
      .then(r => r.json())
      .then(d => {
        setMt5Connected(d.connected)
        setMt5LastBeat(d.last_heartbeat)
        setMt5Pending(d.pending_orders || 0)
      })
      .catch(() => {})
  }, [])

  // ── Handlers Telegram ─────────────────────────────────────────────────────
  const saveTelegram = async () => {
    setTgSaving(true)
    setTgStatus(null)
    try {
      await fetch(`${API}/api/telegram/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tgToken, chat_id: tgChat })
      })
      setTgStatus('✅ Guardado')
    } catch { setTgStatus('❌ Error guardando') }
    finally { setTgSaving(false) }
  }

  const testTelegram = async () => {
    setTgStatus(null)
    try {
      const r = await fetch(`${API}/api/telegram/test`, { method: 'POST' })
      const d = await r.json()
      setTgStatus(r.ok ? '✅ Mensaje enviado correctamente' : `❌ ${d.detail}`)
    } catch { setTgStatus('❌ Error de conexión') }
  }

  // ── Handlers IBKR ─────────────────────────────────────────────────────────
  const saveAndConnectIBKR = async () => {
    setIbConnecting(true)
    setIbStatus(null)
    try {
      await fetch(`${API}/api/broker/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ host: ibHost, port: parseInt(ibPort), client_id: parseInt(ibClientId), paper: ibPaper })
      })
      const r = await fetch(`${API}/api/broker/connect`, { method: 'POST' })
      const d = await r.json()
      if (r.ok) {
        setIbConnected(true)
        setIbStatus(`✅ Conectado — Cuenta: ${d.account} ${d.paper ? '(Paper)' : '(Live)'}`)
      } else {
        setIbConnected(false)
        setIbStatus(`❌ ${d.detail}`)
      }
    } catch { setIbStatus('❌ Error conectando con IB Gateway') }
    finally { setIbConnecting(false) }
  }

  const disconnectIBKR = async () => {
    await fetch(`${API}/api/broker/disconnect`, { method: 'POST' })
    setIbConnected(false)
    setIbStatus('Desconectado')
  }

  return (
    <div style={{ minHeight: '100dvh', background: '#0f172a', color: '#e2e8f0', fontFamily: 'system-ui, sans-serif', padding: '1rem' }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>⚙️ Conexiones</h1>

      {/* ── TELEGRAM ───────────────────────────────────────────────────────── */}
      <Section title="📲 Telegram Bot">
        <Field label="Token del Bot" value={tgToken} onChange={setTgToken} placeholder="123456:ABC..." type="password" />
        <Field label="Chat ID" value={tgChat} onChange={setTgChat} placeholder="-100123456789" />
        <Row>
          <Btn onClick={saveTelegram} disabled={tgSaving} color="#0ea5e9">
            {tgSaving ? 'Guardando...' : 'Guardar'}
          </Btn>
          <Btn onClick={testTelegram} color="#334155">Probar</Btn>
        </Row>
        {tgStatus && <StatusMsg text={tgStatus} />}
        <p style={{ fontSize: 11, color: '#475569', marginTop: 8 }}>
          Crea el bot en @BotFather. El Chat ID es el ID de tu grupo o canal.
        </p>
      </Section>

      {/* ── IBKR ───────────────────────────────────────────────────────────── */}
      <Section title="🏛️ Interactive Brokers">
        <Row>
          <div style={{ flex: 2 }}>
            <Field label="Host / IP" value={ibHost} onChange={setIbHost} placeholder="127.0.0.1" />
          </div>
          <div style={{ flex: 1 }}>
            <Field label="Puerto" value={ibPort} onChange={setIbPort} placeholder="7497" type="number" />
          </div>
          <div style={{ flex: 1 }}>
            <Field label="Client ID" value={ibClientId} onChange={setIbClientId} placeholder="1" type="number" />
          </div>
        </Row>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, cursor: 'pointer', fontSize: 14 }}>
          <input type="checkbox" checked={ibPaper} onChange={e => { setIbPaper(e.target.checked); setIbPort(e.target.checked ? '7497' : '7496') }}
            style={{ width: 16, height: 16 }} />
          Paper Trading (simulador) — puerto {ibPaper ? '7497' : '7496'}
        </label>
        <Row>
          {!ibConnected
            ? <Btn onClick={saveAndConnectIBKR} disabled={ibConnecting} color="#6366f1">
                {ibConnecting ? 'Conectando...' : 'Guardar y conectar'}
              </Btn>
            : <Btn onClick={disconnectIBKR} color="#ef4444">Desconectar</Btn>
          }
          <Dot ok={ibConnected} label={ibConnected ? 'Conectado' : 'Desconectado'} />
        </Row>
        {ibStatus && <StatusMsg text={ibStatus} />}
        <p style={{ fontSize: 11, color: '#475569', marginTop: 8 }}>
          Requiere IB Gateway o TWS abierto con API Socket habilitada.
        </p>
      </Section>

      {/* ── MT5 ────────────────────────────────────────────────────────────── */}
      <Section title="🤖 MetaTrader 5 Bridge">
        <Row>
          <Dot ok={mt5Connected} label={mt5Connected ? 'EA conectado' : 'EA desconectado'} />
        </Row>
        {mt5LastBeat && (
          <p style={{ fontSize: 12, color: '#64748b', margin: '4px 0' }}>
            Último ping: {new Date(mt5LastBeat).toLocaleString()}
          </p>
        )}
        {mt5Pending > 0 && (
          <p style={{ fontSize: 12, color: '#f59e0b', margin: '4px 0' }}>
            {mt5Pending} orden(es) pendiente(s) de ejecutar
          </p>
        )}
        <p style={{ fontSize: 12, color: '#475569', margin: '12px 0 4px' }}>
          Instala el EA <strong>AvizorBridge.ex5</strong> en MetaTrader 5.<br />
          El EA hace polling automático a <code style={{ color: '#7dd3fc' }}>localhost:8000/api/mt5/pending</code>
        </p>
        <a href="http://localhost:3000/downloads/AvizorBridge.ex5"
          style={{ display: 'inline-block', marginTop: 8, padding: '10px 16px', borderRadius: 8, background: '#1e293b', color: '#7dd3fc', fontSize: 13, textDecoration: 'none', border: '1px solid #334155' }}>
          ⬇ Descargar AvizorBridge.ex5
        </a>
      </Section>
    </div>
  )
}

// ── Componentes auxiliares ────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 16 }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 14, color: '#94a3b8' }}>{title}</h2>
      {children}
    </div>
  )
}
function Field({ label, value, onChange, placeholder, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string
}) {
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={{ fontSize: 11, color: '#64748b', display: 'block', marginBottom: 4 }}>{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a', border: '1px solid #334155', color: '#e2e8f0', fontSize: 14, boxSizing: 'border-box' }} />
    </div>
  )
}
function Btn({ onClick, disabled, color, children }: { onClick: () => void; disabled?: boolean; color: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ flex: 1, padding: '11px 0', borderRadius: 8, border: 'none', background: color, color: '#fff', fontWeight: 600, fontSize: 14, cursor: disabled ? 'wait' : 'pointer', opacity: disabled ? 0.6 : 1 }}>
      {children}
    </button>
  )
}
function Row({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>{children}</div>
}
function Dot({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: ok ? '#4ade80' : '#64748b' }}>
      <div style={{ width: 8, height: 8, borderRadius: '50%', background: ok ? '#22c55e' : '#475569' }} />
      {label}
    </div>
  )
}
function StatusMsg({ text }: { text: string }) {
  const ok = text.startsWith('✅')
  return (
    <div style={{ padding: '10px 12px', borderRadius: 8, background: ok ? '#16a34a22' : '#dc262622', border: `1px solid ${ok ? '#16a34a' : '#dc2626'}`, fontSize: 13, color: ok ? '#4ade80' : '#f87171', marginTop: 8 }}>
      {text}
    </div>
  )
}
