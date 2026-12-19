import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trading League",
  description:
    "Compite en torneos de trading simulado y sube en la clasificación de la Trading League.",
  alternates: { canonical: "/league" },
  openGraph: {
    title: "Trading League",
    description:
      "Compite en torneos de trading simulado y sube en la clasificación de la Trading League.",
  },
  twitter: {
    title: "Trading League",
    description:
      "Compite en torneos de trading simulado y sube en la clasificación de la Trading League.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
