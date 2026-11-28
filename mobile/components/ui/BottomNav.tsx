'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const GOLD = '#c9a84c'
const DIM  = '#555566'

const TABS = [
  {
    href: '/', label: 'Listas',
    icon: (active: boolean) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <line x1="8" y1="6"  x2="21" y2="6"  stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinecap="round" />
        <line x1="8" y1="12" x2="21" y2="12" stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinecap="round" />
        <line x1="8" y1="18" x2="21" y2="18" stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="4" cy="6"  r="1.5" fill={active ? GOLD : DIM} />
        <circle cx="4" cy="12" r="1.5" fill={active ? GOLD : DIM} />
        <circle cx="4" cy="18" r="1.5" fill={active ? GOLD : DIM} />
      </svg>
    ),
  },
  {
    href: '/radar', label: 'Signal',
    icon: (active: boolean) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="2" fill={active ? GOLD : DIM} />
        <path d="M12 2a10 10 0 0 1 10 10" stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path d="M12 6a6 6 0 0 1 6 6"     stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path d="M12 10a2 2 0 0 1 2 2"    stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <line x1="2" y1="12" x2="12" y2="12" stroke={active ? GOLD : DIM} strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2" />
      </svg>
    ),
  },
  {
    href: '/chart', label: 'Gráfico',
    icon: (active: boolean) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <polyline points="3,17 8,10 13,13 18,6 21,8" stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
        <line x1="3" y1="21" x2="21" y2="21" stroke={active ? GOLD : '#333'} strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    href: '/alertas', label: 'Alertas',
    icon: (active: boolean) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    href: '/perfil', label: 'Perfil',
    icon: (active: boolean) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="8" r="4" stroke={active ? GOLD : DIM} strokeWidth="1.8" />
        <path d="M20 21a8 8 0 1 0-16 0" stroke={active ? GOLD : DIM} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
]

export default function BottomNav() {
  const pathname = usePathname()

  return (
    <nav style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 100,
      background: 'linear-gradient(180deg, #12121a 0%, #0f0f14 100%)',
      borderTop: '1px solid #2a2a38',
      paddingBottom: 'env(safe-area-inset-bottom)',
      display: 'flex',
    }}>
      {TABS.map(tab => {
        const active = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '10px 0 8px', textDecoration: 'none', gap: 4, position: 'relative' }}
          >
            {active && (
              <span style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: 2, borderRadius: '0 0 2px 2px', background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }} />
            )}
            {tab.icon(active)}
            <span style={{ fontSize: 9, fontWeight: active ? 700 : 400, color: active ? GOLD : DIM, letterSpacing: '0.3px' }}>
              {tab.label}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}
