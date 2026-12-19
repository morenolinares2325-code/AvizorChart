import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cartera y listas",
  description:
    "Gestiona tu cartera, listas de seguimiento y portafolios de inversión.",
  alternates: { canonical: "/cartera" },
  openGraph: {
    title: "Cartera y listas",
    description:
      "Gestiona tu cartera, listas de seguimiento y portafolios de inversión.",
  },
  twitter: {
    title: "Cartera y listas",
    description:
      "Gestiona tu cartera, listas de seguimiento y portafolios de inversión.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
