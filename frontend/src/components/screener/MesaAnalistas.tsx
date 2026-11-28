"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, TrendingUp, BarChart2, Globe, Brain, Shield, Activity, GraduationCap, HeadphonesIcon, Mic } from "lucide-react";

// ─── Datos del equipo (reutiliza los de TeamSection) ─────────────────────
const ANALISTAS_MESA = [
  {
    id: "arthur",
    name: "Arthur Pendelton",
    role: "Director",
    photo: "/team/arthur-pendelton.jpg",
    despacho: "/screener?analista=arthur",
    especialidad: "Dirección estratégica y coordinación de análisis",
    icon: <Activity className="h-4 w-4" />,
    color: "text-purple-400",
  },
  {
    id: "richard",
    name: "Richard Holt",
    role: "Macro & Events Analyst",
    photo: "/team/richard-holt.jpg",
    despacho: "/screener?analista=richard",
    especialidad: "NFP, CPI, FOMC y eventos macroeconómicos globales",
    icon: <Globe className="h-4 w-4" />,
    color: "text-blue-400",
  },
  {
    id: "david",
    name: "David Chen",
    role: "Head Scout",
    photo: "/team/david-chen.jpg",
    despacho: "/screener?analista=david",
    especialidad: "Cribado cuantitativo y detección de oportunidades",
    icon: <TrendingUp className="h-4 w-4" />,
    color: "text-emerald-400",
  },
  {
    id: "marcus",
    name: "Marcus Vance",
    role: "Technical Analyst",
    photo: "/team/marcus-vance.jpg",
    despacho: "/screener?analista=marcus",
    especialidad: "S&P 500, RSI, MACD y análisis técnico avanzado",
    icon: <BarChart2 className="h-4 w-4" />,
    color: "text-amber-400",
  },
  {
    id: "elena",
    name: "Elena Rostova",
    role: "Fundamental Analyst",
    photo: "/team/elena-rostova.jpg",
    despacho: "/screener?analista=elena",
    especialidad: "Revenue, EPS, ingresos y análisis de fundamentales",
    icon: <TrendingUp className="h-4 w-4" />,
    color: "text-cyan-400",
  },
  {
    id: "sarah",
    name: "Sarah Jenkins",
    role: "Market Sentiment Analyst",
    photo: "/team/sarah-jenkins.jpg",
    despacho: "/screener?analista=sarah",
    especialidad: "Bullish/Bearish, volatilidad y sentimiento de mercado",
    icon: <Brain className="h-4 w-4" />,
    color: "text-pink-400",
  },
  {
    id: "viktor",
    name: "Viktor Krum",
    role: "Risk Manager",
    photo: "/team/viktor-krum.jpg",
    despacho: "/screener?analista=viktor",
    especialidad: "VaR, drawdown y gestión de riesgo de cartera",
    icon: <Shield className="h-4 w-4" />,
    color: "text-red-400",
  },
  {
    id: "adriana",
    name: "Adriana Vega",
    role: "Head of Tracking",
    photo: "/team/adriana-vega.jpg",
    despacho: "/screener?analista=adriana",
    especialidad: "Seguimiento de carteras, YTD y posiciones activas",
    icon: <Activity className="h-4 w-4" />,
    color: "text-orange-400",
  },
];

const OTROS_ROLES = [
  {
    id: "william",
    name: "Prof. William Hartley",
    role: "Head of Academy",
    photo: "/team/william-hartley.jpg",
    despacho: "/academia",
    especialidad: "Formación, estrategias y maestro de trading",
    icon: <GraduationCap className="h-4 w-4" />,
    color: "text-violet-400",
  },
  {
    id: "maya",
    name: "Maya Santos",
    role: "Customer Support",
    photo: "/team/maya-santos.jpg",
    despacho: "/soporte",
    especialidad: "Atención al cliente y soporte técnico",
    icon: <HeadphonesIcon className="h-4 w-4" />,
    color: "text-teal-400",
  },
  {
    id: "jake",
    name: 'Jake "The Hawk" Morrison',
    role: "Trading League Commentator",
    photo: "/team/jake-morrison.jpg",
    despacho: "/league",
    especialidad: "Narración en vivo de los torneos de la Trading League",
    icon: <Mic className="h-4 w-4" />,
    color: "text-yellow-400",
  },
];

// ─── Componente principal ─────────────────────────────────────────────────
export function MesaAnalistas() {
  return (
    <div className="space-y-10">
      {/* Mesa principal */}
      <div>
        <h2 className="mb-1 text-xl font-bold text-zinc-100">Mesa de Analistas</h2>
        <p className="mb-6 text-sm text-zinc-500">
          Accede al despacho de cada analista para ver su análisis en tiempo real.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ANALISTAS_MESA.map((a) => (
            <AnalistaCard key={a.id} analista={a} />
          ))}
        </div>
      </div>

      {/* Otros roles */}
      <div>
        <h3 className="mb-4 text-sm font-semibold uppercase tracking-widest text-zinc-500">
          Resto del equipo
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {OTROS_ROLES.map((a) => (
            <AnalistaCard key={a.id} analista={a} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Tarjeta ──────────────────────────────────────────────────────────────
function AnalistaCard({ analista }: { analista: (typeof ANALISTAS_MESA)[number] }) {
  return (
    <Link
      href={analista.despacho}
      className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0f0f1a] transition hover:border-[#6e6ea8]/60 hover:bg-[#13131f]"
    >
      {/* Foto */}
      <div className="relative aspect-video overflow-hidden">
        <Image
          src={analista.photo}
          alt={analista.name}
          fill
          className="object-cover object-top transition duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0f1a] via-[#0f0f1a]/20 to-transparent" />
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col p-4">
        <p className="font-bold text-zinc-100 leading-tight">{analista.name}</p>
        <p className={`mt-0.5 text-xs font-semibold ${analista.color}`}>{analista.role}</p>
        <p className="mt-2 text-xs text-zinc-500 leading-relaxed">{analista.especialidad}</p>
        <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-bull opacity-0 transition group-hover:opacity-100">
          Entrar al despacho <ArrowRight className="h-3 w-3" />
        </div>
      </div>
    </Link>
  );
}
