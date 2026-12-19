import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mega Gráfico",
  description:
    "Gráfico profesional multipanel con indicadores avanzados, volumen en tiempo real y herramientas de dibujo para acciones, forex y criptomonedas.",
  alternates: { canonical: "/grafico" },
  openGraph: {
    title: "Mega Gráfico",
    description:
      "Gráfico profesional multipanel con indicadores avanzados, volumen en tiempo real y herramientas de dibujo para acciones, forex y criptomonedas.",
  },
  twitter: {
    title: "Mega Gráfico",
    description:
      "Gráfico profesional multipanel con indicadores avanzados, volumen en tiempo real y herramientas de dibujo para acciones, forex y criptomonedas.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
