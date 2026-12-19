import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Academia",
  description:
    "Formación práctica de trading con laboratorio de simulación (SIM) y contenido curricular progresivo.",
  alternates: { canonical: "/academia" },
  openGraph: {
    title: "Academia",
    description:
      "Formación práctica de trading con laboratorio de simulación (SIM) y contenido curricular progresivo.",
  },
  twitter: {
    title: "Academia",
    description:
      "Formación práctica de trading con laboratorio de simulación (SIM) y contenido curricular progresivo.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
