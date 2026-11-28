/** Perfiles visuales de la Mesa (claves = API / dictámenes). */

export interface MesaAgentProfile {
  id: string;
  /** Id de persona en el motor IA (p. ej. arthur → richard). */
  personaId: string;
  name: string;
  /** Cargo mostrado en UI (alineado con landing y backend). */
  role: string;
  /** Enfoque al entrar al despacho. */
  specialty: string;
  /** Voz / carácter en el despacho. */
  personality: string;
  /** Slug en `/screener?analista=` (puede diferir del id API). */
  despachoSlug: string;
  photo: string;
  /** Escena de oficina / despacho (vista al entrar al informe). */
  despachoPhoto: string;
  color: string;
  order: number;
  isDirector?: boolean;
}

export const MESA_AGENT_ROSTER: Record<string, MesaAgentProfile> = {
  david: {
    id: "david",
    personaId: "david",
    name: "David Chen",
    personality: "Directo, cazador de setups; habla como ojeador de mercado.",
    role: "Head Scout · Ojeador",
    specialty:
      "Compara el activo con pares del sector: por qué elegirlo o descartarlo frente a alternativas similares.",
    despachoSlug: "david",
    photo: "/team/david-chen.jpg",
    despachoPhoto: "/team/despacho/david-chen.jpg",
    color: "#a855f7",
    order: 0,
  },
  marcus: {
    id: "marcus",
    personaId: "marcus",
    name: "Marcus Vance",
    personality: "Frío y cuantitativo; solo price action y confirmación.",
    role: "Analista técnico",
    specialty:
      "Gráfico puro: patrones, resistencias, indicadores, volumen y acción del precio (sin pisar fundamentales).",
    despachoSlug: "marcus",
    photo: "/team/marcus-vance.jpg",
    despachoPhoto: "/team/despacho/marcus-vance.jpg",
    color: "#3b82f6",
    order: 1,
  },
  elena: {
    id: "elena",
    personaId: "elena",
    name: "Elena Rostova",
    personality: "Escéptica; prioriza números y calidad del negocio.",
    role: "Analista fundamental",
    specialty: "Salud del negocio, márgenes, deuda y valoración del activo.",
    despachoSlug: "elena",
    photo: "/team/elena-rostova.jpg",
    despachoPhoto: "/team/despacho/elena-rostova.jpg",
    color: "#10b981",
    order: 2,
  },
  /** Clave API `arthur` → dictamen macro (Richard Holt). */
  arthur: {
    id: "arthur",
    personaId: "richard",
    name: "Richard Holt",
    personality: "Estratega macro; vigila calendario y catalizadores.",
    role: "Macro y eventos",
    specialty: "Noticias y eventos del activo: pasado, presente y calendario futuro (earnings, macro).",
    despachoSlug: "richard",
    photo: "/team/richard-holt.jpg",
    despachoPhoto: "/team/despacho/richard-holt.jpg",
    color: "#3b82f6",
    order: 3,
  },
  sarah: {
    id: "sarah",
    personaId: "sarah",
    name: "Sarah Jenkins",
    personality: "Lee flujos y psicología del mercado con tono analítico.",
    role: "Sentimiento de mercado",
    specialty:
      "Consenso, insiders, objetivos, shorts, flujos institucionales, sectores y clima global de riesgo.",
    despachoSlug: "sarah",
    photo: "/team/sarah-jenkins.jpg",
    despachoPhoto: "/team/despacho/sarah-jenkins.jpg",
    color: "#c084fc",
    order: 4,
  },
  viktor: {
    id: "viktor",
    personaId: "viktor",
    name: "Viktor Krum",
    personality: "Protector del capital; marcial y explícito con el riesgo.",
    role: "Gestor de riesgo",
    specialty: "Entry, SL, TP, exposición, invalidación y si la operación compensa el riesgo.",
    despachoSlug: "viktor",
    photo: "/team/viktor-krum.jpg",
    despachoPhoto: "/team/despacho/viktor-krum.jpg",
    color: "#ef4444",
    order: 5,
  },
  adrian: {
    id: "adrian",
    personaId: "adrian",
    name: "Adriana Vega",
    personality: "Operativa y metódica; foco en vigilancia post-señal.",
    role: "Jefa de seguimiento",
    specialty:
      "Seguimiento vivo: interferencias, giros, ampliación o salida; presente y escenarios próximos.",
    despachoSlug: "adriana",
    photo: "/team/adriana-vega.jpg",
    despachoPhoto: "/team/despacho/adriana-vega.jpg",
    color: "#00e5ff",
    order: 6,
  },
  /** Clave API `diana` → síntesis del director (Arthur Pendelton). */
  diana: {
    id: "diana",
    personaId: "arthur",
    name: "Arthur Pendelton",
    personality: "Ejecutivo decisivo; integra al equipo y cierra con veredicto claro.",
    role: "Director general",
    specialty:
      "Recoge al equipo, resuelve tensiones y da visto bueno a entrada/salida (aprobar, condicionar o rechazar).",
    despachoSlug: "arthur",
    photo: "/team/arthur-pendelton.jpg",
    despachoPhoto: "/team/despacho/arthur-pendelton.jpg",
    color: "#eab308",
    order: 7,
    isDirector: true,
  },
};

export const MESA_AGENT_PREVIEW = Object.values(MESA_AGENT_ROSTER).sort((a, b) => a.order - b.order);

export function getMesaAgentProfile(id: string): MesaAgentProfile | undefined {
  return MESA_AGENT_ROSTER[id];
}

export function mesaAnalystCards(): MesaAgentProfile[] {
  return MESA_AGENT_PREVIEW.filter((a) => !a.isDirector);
}

export function mesaDirectorProfile(): MesaAgentProfile | undefined {
  return MESA_AGENT_PREVIEW.find((a) => a.isDirector);
}
