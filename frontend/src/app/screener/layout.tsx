import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Screener cuantitativo",
  description:
    "Cribador de activos con filtros técnicos avanzados, rankings y Mesa de Agentes IA para encontrar oportunidades de trading.",
  alternates: { canonical: "/screener" },
  openGraph: {
    title: "Screener cuantitativo",
    description:
      "Cribador de activos con filtros técnicos avanzados, rankings y Mesa de Agentes IA para encontrar oportunidades de trading.",
  },
  twitter: {
    title: "Screener cuantitativo",
    description:
      "Cribador de activos con filtros técnicos avanzados, rankings y Mesa de Agentes IA para encontrar oportunidades de trading.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
