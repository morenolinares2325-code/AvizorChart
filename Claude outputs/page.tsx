'use client'
import { useState, useEffect } from 'react'

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

type Action = 'BUY' | 'SELL' | 'CLOSE'

interface Signal {
  action: Action
  symbol: string
  price: string
  tp: string
  sl: string
  note: string
}

export default function SignalsPage() {
  const [form, setForm] = useState<Signal>({
    action: 'BUY', symbol: '', price: '', tp: '', sl: '', note: ''
  })
  const [tgOk, setTgOk] = useState<boolean | null>(null)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  // Comprobar si Telegram está configurado
  useEffect(() => {
    fetch(`${API}/api/telegram/config`)
      .then(r => r.json())
      .then(d => setTgOk(d.configured))
      .catch(() => setTgOk(false))
  }, [])

  const set = (k: keyof Signal, v: string) =>
    setForm(f => ({ ...f, [k]: v }))

  const handleSend = async () => {
    if (!form.symbol || !form.price) return
    setSending(true)
    setResult(null)
    try {
      const res = await fetch(`${API}/api/telegram/signal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: form.action,
          symbol: form.symbol.toUpperCase(),
          price: parseFloat(form.price),
          tp: form.tp ? parseFloat(form.tp) : undefined,
          sl: form.sl ? parseFloat(form.sl) : undefined,
          note: form.note || undefined,
        })
      })
      const data = await res.json()
      if (res.ok) setResult('✅ Señal enviada a Telegram')
      else setResult(`❌ ${data.detail}`)
    } catch {
      setResult('❌ Error de conexión con el backend')
    } finally {
      setSending(false)
    }
  }

  const handleSendIBKR = async () => {
    if (!form.symbol || !form.price) return
    setSending(true)
    setResult(null)
    try {
      const res = await fetch(`${API}/api/broker/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: form.symbol.toUpperCase(),
          action: form.action === 'CLOSE' ? 'SELL' : form.action,
          quantity: 1,
          order_type: 'MKT',
        })
      })
      const data = await res.json()
      if (res.ok) setResult(`✅ Orden IBKR enviada — Ticket #${data.orderId}`)
      else setResult(`❌ ${data.detail}`)
    } catch {
      setResult('❌ Error de conexión con IBKR')
    } finally {
      setSending(false)
    }
  }

  const handleSendMT5 = async () => {
    if (!form.symbol) return
    setSending(true)
    setResult(null)
    try {
      const res = await fetch(`${API}/api/mt5/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: form.symbol.toUpperCase(),
          action: form.action,
          volume: 0.01,
          sl: form.sl ? parseFloat(form.sl) : undefined,
          tp: form.tp ? parseFloat(form.tp) : undefined,
          comment: form.note || 'Avizor',
        })
      })
      const data = await res.json()
      if (res.ok) setResult(`✅ Orden enviada a MT5 — ID: ${data.order_id?.slice(0, 8)}...`)
      else setResult(`❌ ${data.detail}`)
    } catch {
      setResult('❌ Error de conexión con MT5 bridge')
    } finally {
      setSending(false)
    }
  }

  const colAction: Record<Action, string> = {
    BUY: '#22c55e', SELL: '#ef4444', CLOSE: '#94a3b8'
  }

  return (
    <div style={{ minHeight: '100dvh', background: '#0f172a', color: '#e2e8f0', fontFamily: 'system-ui, sans-serif', padding: '1rem' }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>📡 Señales</h1>
      <p style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>Envía una señal a Telegram, IBKR o MT5</p>

      {/* Acción */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {(['BUY', 'SELL', 'CLOSE'] as Action[]).map(a => (
          <button key={a} onClick={() => set('action', a)}
            style={{
              flex: 1, padding: '10px 0', borderRadius: 8, border: '2px solid',
              borderColor: form.action === a ? colAction[a] : '#1e293b',
              background: form.action === a ? colAction[a] + '22' : '#1e293b',
              color: form.action === a ? colAction[a] : '#64748b',
              fontWeight: 700, fontSize: 14, cursor: 'pointer'
            }}>{a}</button>
        ))}
      </div>

      {/* Símbolo y precio */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
        <Field label="Símbolo" value={form.symbol} onChange={v => set('symbol', v)} placeholder="AAPL" />
        <Field label="Precio" value={form.price} onChange={v => set('price', v)} placeholder="185.00" type="number" />
      </div>

      {/* TP y SL */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
        <Field label="Take Profit" value={form.tp} onChange={v => set('tp', v)} placeholder="opcional" type="number" />
        <Field label="Stop Loss" value={form.sl} onChange={v => set('sl', v)} placeholder="opcional" type="number" />
      </div>

      {/* Nota */}
      <Field label="Nota" value={form.note} onChange={v => set('note', v)} placeholder="Comentario opcional" />

      <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* Telegram */}
        <button onClick={handleSend} disabled={sending || !form.symbol || !form.price}
          style={{
            padding: '14px', borderRadius: 10, border: 'none',
            background: tgOk === false ? '#1e293b' : '#0ea5e9',
            color: tgOk === false ? '#475569' : '#fff',
            fontWeight: 700, fontSize: 15, cursor: sending ? 'wait' : 'pointer',
            opacity: !form.symbol || !form.price ? 0.5 : 1,
          }}>
          {tgOk === false ? '📵 Telegram no configurado' : sending ? 'Enviando...' : '📲 Enviar a Telegram'}
        </button>

        {/* IBKR */}
        <button onClick={handleSendIBKR} disabled={sending || !form.symbol}
          style={{
            padding: '14px', borderRadius: 10, border: 'none',
            background: '#6366f1', color: '#fff',
            fontWeight: 700, fontSize: 15, cursor: sending ? 'wait' : 'pointer',
            opacity: !form.symbol ? 0.5 : 1,
          }}>
          {sending ? 'Enviando...' : '🏛️ Ejecutar en IBKR'}
        </button>

        {/* MT5 */}
        <button onClick={handleSendMT5} disabled={sending || !form.symbol}
          style={{
            padding: '14px', borderRadius: 10, border: 'none',
            background: '#8b5cf6', color: '#fff',
            fontWeight: 700, fontSize: 15, cursor: sending ? 'wait' : 'pointer',
            opacity: !form.symbol ? 0.5 : 1,
          }}>
          {sending ? 'Enviando...' : '🤖 Ejecutar en MT5'}
        </button>
      </div>

      {/* Resultado */}
      {result && (
        <div style={{
          marginTop: 16, padding: 14, borderRadius: 10,
          background: result.startsWith('✅') ? '#16a34a22' : '#dc262622',
          border: `1px solid ${result.startsWith('✅') ? '#16a34a' : '#dc2626'}`,
          fontSize: 14, color: result.startsWith('✅') ? '#4ade80' : '#f87171'
        }}>{result}</div>
      )}

      {/* Configurar Telegram */}
      {tgOk === false && (
        <a href="/settings" style={{ display: 'block', marginTop: 16, textAlign: 'center', color: '#0ea5e9', fontSize: 13, textDecoration: 'underline' }}>
          → Configura el bot de Telegram en Ajustes
        </a>
      )}
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string
}) {
  return (
    <div>
      <label style={{ fontSize: 11, color: '#64748b', display: 'block', marginBottom: 4 }}>{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: '100%', padding: '10px 12px', borderRadius: 8,
          background: '#1e293b', border: '1px solid #334155',
          color: '#e2e8f0', fontSize: 14, boxSizing: 'border-box',
          outline: 'none',
        }}
      />
    </div>
  )
}
