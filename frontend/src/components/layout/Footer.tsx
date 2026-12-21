"use client";
import React from "react";
import { SectionAgentBoost } from "@/components/home/SectionAgentBoost";
import { PLATFORM_BLURB, SUPPORT_EMAIL } from "@/lib/footerContent";
import { BTN_GOLD_METAL, TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import { ChevronDown, Headphones, MessageCircle } from "lucide-react";
import Link from "next/link";

const LEGAL_SECTIONS = [
  {
    id: "terminos",
    label: "Términos del Servicio",
    content: [
      { title: "1. Objeto", text: "AvizorChart es un servicio de software como servicio (SaaS) de carácter informativo y formativo orientado al análisis bursátil cuantitativo. No constituye asesoramiento financiero personalizado, gestión de patrimonios ni intermediación de valores." },
      { title: "2. Acceso y suscripción", text: "El acceso a las funcionalidades completas requiere la contratación de una suscripción de pago. El usuario puede cancelar en cualquier momento desde su perfil. Los reembolsos se rigen por la Política de reembolsos recogida en este mismo apartado." },
      { title: "3. Uso permitido", text: "El usuario se compromete a utilizar la Plataforma conforme a la ley, la moral y el orden público. Queda prohibido compartir credenciales, realizar ingeniería inversa, raspar datos de forma automatizada o utilizar la Plataforma para fines comerciales no autorizados." },
      { title: "4. Propiedad intelectual", text: "Todos los contenidos, diseños, algoritmos y marcas son propiedad exclusiva de AvizorChart o de sus licenciantes. El usuario no adquiere ningún derecho de propiedad intelectual por el hecho de acceder al servicio." },
      { title: "5. Descargo de responsabilidad", text: "Las señales, screeners, gráficos y análisis tienen carácter exclusivamente informativo. AvizorChart no garantiza resultados ni exactitud de los datos de mercado en tiempo real. El trading de activos financieros conlleva un riesgo sustancial de pérdida. El usuario opera siempre bajo su propia responsabilidad." },
      { title: "6. Modificaciones", text: "AvizorChart se reserva el derecho de modificar estos Términos con un preaviso mínimo de 30 días. El uso continuado de la Plataforma tras la notificación implica la aceptación de los nuevos términos." },
      { title: "7. Ley aplicable y jurisdicción", text: "Estos Términos se rigen por la legislación española. Para cualquier controversia, las partes se someten a los Juzgados y Tribunales de España, con renuncia expresa a cualquier otro fuero." },
    ],
  },
  {
    id: "privacidad",
    label: "Política de Privacidad",
    content: [
      { title: "1. Responsable del tratamiento", text: "El responsable del tratamiento de los datos personales es AvizorChart. Para cualquier consulta puede contactar a través de soporte@avizorchart.dev." },
      { title: "2. Datos que recogemos", text: "Recogemos los datos facilitados al registrarse (nombre y correo electrónico) y datos de uso de la Plataforma. Los datos de pago son gestionados exclusivamente por Stripe. No almacenamos datos de tarjeta de crédito en nuestros sistemas." },
      { title: "3. Finalidad y base legal", text: "Los datos se tratan para: (a) gestionar el acceso y la suscripción — base legal: ejecución de contrato; (b) mejorar la Plataforma mediante análisis de uso — base legal: interés legítimo; (c) cumplir obligaciones legales aplicables." },
      { title: "4. Conservación de datos", text: "Los datos se conservan durante la vigencia de la suscripción y hasta 5 años después de su cancelación, salvo que la normativa fiscal o mercantil exija un plazo mayor." },
      { title: "5. Derechos del usuario", text: "Puede ejercer los derechos de acceso, rectificación, supresión, limitación, portabilidad y oposición escribiendo a soporte@avizorchart.dev. También puede presentar una reclamación ante la Agencia Española de Protección de Datos (aepd.es)." },
      { title: "6. Transferencias internacionales", text: "Algunos proveedores de infraestructura (Vercel, Stripe) pueden procesar datos fuera del Espacio Económico Europeo con las garantías adecuadas (Cláusulas Contractuales Tipo de la Comisión Europea)." },
    ],
  },
  {
    id: "reembolsos",
    label: "Política de Reembolsos",
    content: [
      { title: "Cómo solicitar un reembolso", text: "Si no está satisfecho con el servicio, puede solicitar un reembolso escribiendo a soporte@avizorchart.dev indicando el motivo. Cada solicitud se revisa y resuelve de forma individual; no existe un plazo fijo garantizado ni un reembolso automático." },
      { title: "Criterios de evaluación", text: "Para resolver la solicitud se tiene en cuenta, entre otros factores, el tiempo transcurrido desde el pago y el uso efectivo que se haya hecho de la Plataforma durante ese período (análisis, señales y herramientas utilizadas)." },
      { title: "Un reembolso por cuenta", text: "Cada persona o cuenta tiene derecho, como máximo, a un único reembolso a lo largo de toda su relación con AvizorChart. Las suscripciones contratadas después de haber recibido un reembolso no son reembolsables." },
      { title: "Uso indebido de la política", text: "AvizorChart se reserva el derecho a denegar un reembolso, así como a restringir o cancelar el acceso, ante indicios de uso abusivo del servicio o de la propia política de reembolsos (por ejemplo, ciclos repetidos de alta, uso intensivo y solicitud de devolución)." },
      { title: "Cancelación sin reembolso", text: "Cancelar la suscripción desde el perfil detiene la renovación futura, pero no genera por sí sola la devolución del importe ya facturado del período en curso; para eso debe solicitarse expresamente el reembolso conforme a lo anterior." },
    ],
  },
  {
    id: "cookies",
    label: "Normativa de Cookies",
    content: [
      { title: "¿Qué son las cookies?", text: "Las cookies son pequeños archivos de texto que un sitio web almacena en el dispositivo del usuario al visitarlo. Se utilizan para mantener sesiones, recordar preferencias y analizar el uso del servicio." },
      { title: "Cookies estrictamente necesarias", text: "Son imprescindibles para el funcionamiento de la Plataforma y no pueden desactivarse. Incluyen la cookie de sesión de autenticación (JWT httpOnly) que identifica al usuario registrado. No requieren consentimiento." },
      { title: "Cookies funcionales", text: "Permiten recordar preferencias del usuario como el tema visual o los filtros aplicados. Se almacenan en localStorage del navegador y persisten entre sesiones." },
      { title: "Cookies de pago", text: "El procesador de pagos Stripe utiliza cookies propias durante el proceso de suscripción para garantizar la seguridad de la transacción." },
      { title: "Sin cookies de publicidad", text: "AvizorChart no utiliza cookies de terceros con fines publicitarios, de seguimiento entre sitios ni de elaboración de perfiles comerciales." },
      { title: "Cómo gestionar las cookies", text: "Puede configurar su navegador para rechazar o eliminar cookies en cualquier momento. Tenga en cuenta que desactivar las cookies necesarias puede impedir el acceso a las funcionalidades que requieren autenticación." },
    ],
  },
] as const;

function LegalAccordion() {
  const [open, setOpen] = React.useState<string | null>(null);
  return (
    <div className="mt-6 divide-y divide-white/[0.06]">
      {LEGAL_SECTIONS.map((sec) => (
        <div key={sec.id} id={sec.id}>
          <button
            type="button"
            onClick={() => setOpen((v) => (v === sec.id ? null : sec.id))}
            className="flex w-full items-center justify-between gap-3 py-3 text-left"
          >
            <span className={`text-xs font-semibold transition hover:text-[#2a2418] ${TEXT_GOLD_HOVER} text-zinc-400`}>
              {sec.label}
            </span>
            <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform duration-300 ${open === sec.id ? "rotate-180" : ""}`} />
          </button>
          <div className={`overflow-hidden transition-all duration-500 ${open === sec.id ? "max-h-[1200px] pb-5 opacity-100" : "max-h-0 opacity-0"}`}>
            <div className="space-y-3 text-xs leading-relaxed text-zinc-500">
              {sec.content.map((item) => (
                <div key={item.title}>
                  <span className="font-semibold text-zinc-400">{item.title} — </span>
                  {item.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-[#ddd8c4]/60 bg-[var(--background)]">
      <div className="mx-auto max-w-[1600px] gap-10 px-4 py-12">
        <div>
          <p className="text-sm font-semibold tracking-tight text-[#2a2418]">AvizorChart.dev</p>
          <div className="mt-5 flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-3">
            <SectionAgentBoost
              href="/soporte"
              photo="/team/maya-santos.jpg"
              photoAlt="Maya Santos"
              kicker="Atención al usuario"
              name="Maya Santos"
              agentLabel="Customer Support"
              tagline="Chat de soporte: suscripción, pagos, averías y onboarding de la plataforma."
              icon={Headphones}
              photoSize="large"
              className="min-w-0 max-w-xl flex-1"
            />
            <Link
              href="/soporte"
              className={`${BTN_GOLD_METAL} inline-flex h-auto min-h-[3.5rem] shrink-0 items-center justify-center gap-2 self-stretch rounded-2xl px-5 py-3 text-sm font-bold tracking-wide shadow-[0_0_18px_rgba(201,162,39,0.35)] transition hover:shadow-[0_0_24px_rgba(201,162,39,0.5)] sm:min-h-0 sm:w-[7.25rem] sm:flex-col sm:gap-1.5 sm:py-4`}
            >
              <MessageCircle className="h-5 w-5 shrink-0" aria-hidden />
              Chat
            </Link>
          </div>

          <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_0.8fr_0.8fr]">
            <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">{PLATFORM_BLURB}</p>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Legal</p>
              <LegalAccordion />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Soporte</p>
              <p className="mt-3 text-sm text-zinc-400">
                Chat con Maya en{" "}
                <Link href="/soporte" className={`text-accent-400 hover:underline ${TEXT_GOLD_HOVER}`}>
                  /soporte
                </Link>{" "}
                o escribe a{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent-400 hover:underline">
                  {SUPPORT_EMAIL}
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[#ddd8c4]/60 bg-[var(--panel)]">
        <div className="mx-auto max-w-[1600px] px-4 py-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-bear">
            Descargo de responsabilidad
          </p>
          <p className="mt-3 max-w-5xl text-xs leading-relaxed text-zinc-500">
            El trading de acciones, índices, divisas, materias primas, criptoactivos y productos
            derivados conlleva un riesgo sustancial de pérdida, incluido el apalancamiento, y puede
            no ser adecuado para todos los inversores. Las señales, screeners, gráficos y dictámenes
            de la Mesa de Agentes IA tienen carácter informativo y formativo. El rendimiento pasado
            no garantiza resultados futuros. AvizorChart no ejecuta ni garantiza operaciones salvo
            que el usuario configure de forma expresa un conector (Telegram, broker API o MetaTrader
            5) bajo su propia responsabilidad.
          </p>
          <p className="mt-4 text-[11px] text-zinc-600">
            © {new Date().getFullYear()} AvizorChart.dev. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
}
