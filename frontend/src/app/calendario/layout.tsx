import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Calendario económico",
  description:
    "Calendario económico con los eventos y datos macro más relevantes para el trading.",
  alternates: { canonical: "/calendario" },
  openGraph: {
    title: "Calendario económico",
    description:
      "Calendario económico con los eventos y datos macro más relevantes para el trading.",
  },
  twitter: {
    title: "Calendario económico",
    description:
      "Calendario económico con los eventos y datos macro más relevantes para el trading.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
