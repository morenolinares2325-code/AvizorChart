import type { Metadata, Viewport } from 'next'
import './globals.css'
import BottomNav from '@/components/ui/BottomNav'
import SwRegister from '@/components/ui/SwRegister'
import SplashScreen from '@/components/ui/SplashScreen'

export const metadata: Metadata = {
  title: 'AvizorChart',
  description: 'Trading & Technical Analysis',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'AvizorChart',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0f0f14',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body style={{ background: '#0f0f14', color: '#e8e8f2', margin: 0 }}>
        <SplashScreen />
        <SwRegister />
        <main className="pb-nav min-h-screen">
          {children}
        </main>
        <BottomNav />
      </body>
    </html>
  )
}
