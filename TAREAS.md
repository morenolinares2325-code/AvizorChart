# AvizorChart — Tareas y progreso

## ✅ Completado hoy

### Panel Admin (`/admin`)
- [x] Unificar tabs "Motor IA" y "Cascada" en una sola → Motor IA 🤖
- [x] Botón prominente "⚡ Ejecutar test IA" (tarjeta violeta al tope)
- [x] Botones "Probar" por proveedor individual + "Probar todos en paralelo"
- [x] Tab Embajadores: de placeholder "próximamente" a dashboard real con tarjetas por embajador (nombre, códigos, referidos, comisión estimada)
- [x] Acceso directo "Ir a Mis Códigos →" en tab Embajadores

### Panel Embajador (`/embajador`)
- [x] Crear página completa con 4 tipos de código
- [x] Clarificar lógica: "Crear embajador" = onboarding de nuevo embajador; "Afiliado" = código de referido para publicitar
- [x] Barra lateral de navegación fija (Resumen, Cómo funciona, Crear código, Mis códigos, Referidos)
- [x] Precios correctos: 29,99€ normal / 19,99€ con código / Gratis con código acceso
- [x] Eliminar campo "uso máximo" — ilimitado por defecto; acceso_gratis = uso único automático
- [x] Protección anti-fraude: embajador no puede usar su propio código de afiliado

### Suscripción
- [x] Flujo acceso gratis: NO pasa por Stripe, llama directamente a `redeem-free-access`
- [x] Página suscripción muestra "GRATIS" en verde al validar código acceso_gratis
- [x] `validate-code` devuelve `code_type` y `expires_at` al frontend

### Emails
- [x] Plantilla HTML email bienvenida (pago Stripe y acceso gratis)
- [x] Envío automático al activar suscripción (checkout_success + redeem_free_access)
- [x] Email incluye: nombre, plan, precio, código usado, fecha renovación/caducidad, botón acceso
- [x] Plantilla HTML email verificación de cuenta
- [x] Envío automático al registrarse + reenvío bajo demanda

### Flujo de verificación de email
- [x] Backend: columnas `email_verified` + `verification_token` en tabla users (con migración automática)
- [x] Backend: registro ya no loguea — genera token y envía email
- [x] Backend: `GET /api/auth/verify-email?token=xxx` — verifica y logua
- [x] Backend: `POST /api/auth/resend-verification` — reenvía enlace
- [x] Backend: login bloquea con `EMAIL_NOT_VERIFIED` si no verificado
- [x] Frontend: pantalla "Revisa tu correo" en LoginModal tras registro
- [x] Frontend: mensaje en login con botón Reenviar si no verificado
- [x] Frontend: página `/verificar-email` — estado loading/éxito/error + cuenta atrás → /suscripcion

---

## 🔧 Pendiente próximo día

### Email SMTP (configurar cuando toque)
- [ ] Configurar Gmail App Password y SMTP:
  1. myaccount.google.com → Contraseñas de aplicaciones → "AvizorChart"
  2. `curl -X POST http://localhost:8000/api/email/config` con credenciales
  3. Test con `curl -X POST http://localhost:8000/api/email/test`
- [ ] (Opcional) Añadir formulario config SMTP en panel `/admin` para no usar curl

### Seguridad
- [ ] Anti-fraude avanzado: cruzar por datos de pago/IP para detectar segunda cuenta del embajador

### Web general
- [ ] Revisar lista completa de pendientes de la web con Jose
- [ ] Cuando escale: migrar email de Gmail → Resend con dominio @avizorchart.dev

---

## 📌 Recordatorios
- Precios Stripe fijos: 29,99€/mes (normal) · 19,99€/mes (con código) · 0€ (acceso gratis)
- Comisión embajador: 50% de 19,99€ = ~10€/referido activo/mes
- NO tocar carpeta `frontend/` salvo admin, embajador y suscripción (excepción activa)
- Backend en puerto 8000, Frontend en puerto 3000
- Dos tipos de código para embajadores: "Crear embajador" (onboarding) + "Afiliado" (referido)
