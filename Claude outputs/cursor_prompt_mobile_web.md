# CURSOR PROMPT — Integrar resumen Mobile App en Web + Zona Conexiones

## Contexto
El proyecto tiene una app móvil PWA en `mobile/` (puerto 3001) con radar, señales y alertas.
Necesitamos dos cosas en el frontend web (puerto 3000):

---

## TAREA 1 — Widget "App Móvil" en el Dashboard/Inicio

En la página principal del dashboard web (normalmente `app/page.tsx` o `app/dashboard/page.tsx`),
añade un widget/card compacto llamado **"App Móvil"** visible en el sidebar derecho o en la zona
de paneles resumen. Si no hay sidebar, añádelo como card pequeña en la sección superior.

### Contenido del widget:

```tsx
// Componente: components/widgets/MobileAppWidget.tsx

'use client'
import { useState, useEffect } from 'react'
import QRCode from 'qrcode'  // npm install qrcode @types/qrcode

export function MobileAppWidget() {
  const [qrDataUrl, setQrDataUrl] = useState('')
  const mobileUrl = typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:3001`
    : 'http://localhost:3001'

  useEffect(() => {
    QRCode.toDataURL(mobileUrl, { width: 120, margin: 1, color: { dark: '#00ff87', light: '#0e0e0e' } })
      .then(setQrDataUrl)
  }, [mobileUrl])

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-white">App Móvil</span>
        <span className="text-[10px] text-[#00ff87] bg-[#00ff8715] border border-[#00ff8730] rounded px-2 py-0.5">
          ACTIVA
        </span>
      </div>

      {/* QR */}
      <div className="flex gap-3 items-center">
        {qrDataUrl && (
          <div className="bg-[#0e0e0e] p-1.5 rounded-lg border border-[#1e1e1e]">
            <img src={qrDataUrl} width={80} height={80} alt="QR App" />
          </div>
        )}
        <div className="flex-1">
          <p className="text-[11px] text-[#666] mb-2">Escanea para abrir en móvil</p>
          <a
            href={mobileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-center text-[11px] font-semibold text-[#00ff87] bg-[#00ff8715] border border-[#00ff8730] rounded-lg py-1.5 hover:bg-[#00ff8725] transition-colors"
          >
            Abrir →
          </a>
          <button
            onClick={() => navigator.clipboard?.writeText(mobileUrl)}
            className="w-full mt-1.5 text-center text-[10px] text-[#444] hover:text-[#666] transition-colors"
          >
            Copiar enlace
          </button>
        </div>
      </div>

      {/* Mini stats */}
      <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-[#1a1a1a]">
        {[
          { label: 'Radar', value: '5 acc.' },
          { label: 'Señales', value: '2 new' },
          { label: 'Alertas', value: '4 act.' },
        ].map(({ label, value }) => (
          <div key={label} className="text-center">
            <div className="text-xs font-semibold text-white">{value}</div>
            <div className="text-[9px] text-[#555] mt-0.5">{label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

**Instalación de dependencia:**
```bash
cd <raiz_del_proyecto_web>
npm install qrcode @types/qrcode
```

**Dónde insertar el widget:**
- Si existe un sidebar derecho en el dashboard → añádelo arriba del todo
- Si no hay sidebar → añádelo como card en la primera fila del grid de panels
- Si hay un componente `RightPanel` o `DashboardSidebar` → importar y añadir ahí

---

## TAREA 2 — Sección "Aplicación Móvil" en la zona de Conexiones/Configuración

Busca dónde están las conexiones o integraciones en la web. Puede ser:
- `app/settings/page.tsx`
- `app/configuracion/page.tsx`
- `components/settings/` o similar
- Un modal de configuración

Añade una nueva sección/card llamada **"Aplicación Móvil"** con este contenido:

```tsx
// En la página/sección de configuración existente, añadir:

function MobileAppConfig() {
  const [pushEnabled, setPushEnabled] = useState(false)
  const [installable, setInstallable] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)

  // Detectar si PWA es instalable
  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setInstallable(true)
    })
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const result = await deferredPrompt.userChoice
    if (result.outcome === 'accepted') setInstallable(false)
  }

  const handlePush = async () => {
    const reg = await navigator.serviceWorker?.ready
    if (!reg) return
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: process.env.NEXT_PUBLIC_VAPID_KEY
    })
    // TODO: enviar sub a /api/notificaciones/suscribir
    console.log('Push subscription:', sub)
    setPushEnabled(true)
  }

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-5">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 rounded-xl bg-[#00ff8715] border border-[#00ff8730] flex items-center justify-center text-base">
          📱
        </div>
        <div>
          <div className="text-sm font-semibold text-white">Aplicación Móvil</div>
          <div className="text-[11px] text-[#555]">AvizorChart PWA — puerto 3001</div>
        </div>
        <div className="ml-auto text-[10px] text-[#00ff87] font-semibold">CONECTADA</div>
      </div>

      {/* Options list */}
      <div className="space-y-3">
        {/* Install PWA */}
        <div className="flex items-center justify-between py-3 border-b border-[#1a1a1a]">
          <div>
            <div className="text-sm text-white">Instalar en dispositivo</div>
            <div className="text-[11px] text-[#555] mt-0.5">Añadir a pantalla de inicio como app nativa</div>
          </div>
          {installable ? (
            <button
              onClick={handleInstall}
              className="text-[11px] font-semibold text-[#00ff87] bg-[#00ff8715] border border-[#00ff8730] rounded-lg px-3 py-1.5 hover:bg-[#00ff8725]"
            >
              Instalar
            </button>
          ) : (
            <span className="text-[11px] text-[#444]">Ya instalada</span>
          )}
        </div>

        {/* Push Notifications */}
        <div className="flex items-center justify-between py-3 border-b border-[#1a1a1a]">
          <div>
            <div className="text-sm text-white">Notificaciones push</div>
            <div className="text-[11px] text-[#555] mt-0.5">Recibir señales Avizor en tiempo real</div>
          </div>
          <button
            onClick={handlePush}
            className={`relative w-11 h-6 rounded-full transition-colors ${pushEnabled ? 'bg-[#00ff87]' : 'bg-[#333]'}`}
          >
            <div className={`absolute top-1 w-4 h-4 rounded-full transition-all ${pushEnabled ? 'left-6 bg-black' : 'left-1 bg-[#666]'}`} />
          </button>
        </div>

        {/* Sync */}
        <div className="flex items-center justify-between py-3 border-b border-[#1a1a1a]">
          <div>
            <div className="text-sm text-white">Sincronización automática</div>
            <div className="text-[11px] text-[#555] mt-0.5">Radar y alertas se actualizan cada 60s</div>
          </div>
          <span className="text-[11px] text-[#00ff87]">Activa</span>
        </div>

        {/* URL */}
        <div className="flex items-center justify-between py-3">
          <div>
            <div className="text-sm text-white">URL de acceso</div>
            <div className="text-[11px] text-[#555] mt-0.5 font-mono">localhost:3001</div>
          </div>
          <button
            onClick={() => navigator.clipboard?.writeText('http://localhost:3001')}
            className="text-[11px] text-[#555] hover:text-[#888] transition-colors"
          >
            Copiar
          </button>
        </div>
      </div>
    </div>
  )
}
```

**Dónde insertar:**
- Buscar el archivo de configuración/conexiones existente
- Añadir `<MobileAppConfig />` como una sección nueva con título "Dispositivos y Apps"
- Si hay otras integraciones (Telegram, Broker, etc.) ponerlo en la misma sección al final

---

## NOTAS PARA CURSOR

- NO crear páginas nuevas, solo añadir a las existentes
- Mantener el mismo estilo visual que ya tiene el proyecto (colores, bordes, tipografía)
- Si no existe una página de configuración, crearla en `app/settings/page.tsx` con layout mínimo
- El QR apunta a `window.location.hostname:3001` para funcionar tanto en local como en red
- Las variables de entorno VAPID se añadirán después, por ahora comentar esa línea si falla
