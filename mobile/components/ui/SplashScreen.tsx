'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'

export default function SplashScreen() {
  const [phase, setPhase] = useState<'show' | 'fade' | 'done'>('show')

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('fade'), 2000)
    const t2 = setTimeout(() => setPhase('done'), 2600)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [])

  if (phase === 'done') return null

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'linear-gradient(160deg, #0f0f14 0%, #1a1a22 50%, #0f0f14 100%)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      transition: 'opacity 0.6s ease',
      opacity: phase === 'fade' ? 0 : 1,
      pointerEvents: phase === 'fade' ? 'none' : 'all',
    }}>
      {/* Brillo radial detrás del logo */}
      <div style={{
        position: 'absolute', width: 320, height: 320, borderRadius: '50%',
        background: 'radial-gradient(circle, #c9a84c08 0%, transparent 70%)',
        animation: 'glowPulse 2s ease-in-out infinite',
      }} />

      {/* Logo */}
      <div style={{
        width: 180, height: 180, position: 'relative',
        animation: 'logoIn 0.7s cubic-bezier(0.34,1.56,0.64,1) forwards',
        opacity: 0,
        filter: 'drop-shadow(0 0 24px #c9a84c30)',
      }}>
        <Image
          src="/logo.png"
          alt="AvizorChart"
          fill
          style={{ objectFit: 'contain' }}
          priority
        />
      </div>

      {/* Nombre de la app */}
      <div style={{
        marginTop: 24,
        animation: 'fadeUp 0.5s 0.4s ease forwards',
        opacity: 0,
        textAlign: 'center',
      }}>
        <div style={{
          fontSize: 28, fontWeight: 900, letterSpacing: '-0.5px',
          background: 'linear-gradient(90deg, #c9a84c, #f0d080, #c9a84c)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        }}>
          AvizorChart
        </div>
        <div style={{
          fontSize: 11, color: '#555566', marginTop: 5,
          letterSpacing: 3, textTransform: 'uppercase',
        }}>
          Trading · Signals · Analysis
        </div>
      </div>

      {/* Barra de carga */}
      <div style={{
        position: 'absolute', bottom: 60, left: '50%', transform: 'translateX(-50%)',
        width: 120, height: 2, background: '#22222e', borderRadius: 2, overflow: 'hidden',
      }}>
        <div style={{
          height: '100%', borderRadius: 2,
          background: 'linear-gradient(90deg, #c9a84c, #f0d080)',
          animation: 'loadBar 1.8s ease forwards',
        }} />
      </div>

      <style>{`
        @keyframes logoIn {
          from { opacity:0; transform:scale(0.7) }
          to   { opacity:1; transform:scale(1) }
        }
        @keyframes fadeUp {
          from { opacity:0; transform:translateY(12px) }
          to   { opacity:1; transform:translateY(0) }
        }
        @keyframes glowPulse {
          0%,100% { transform:scale(1); opacity:0.5 }
          50%      { transform:scale(1.3); opacity:1 }
        }
        @keyframes loadBar {
          from { width:0% }
          to   { width:100% }
        }
      `}</style>
    </div>
  )
}
