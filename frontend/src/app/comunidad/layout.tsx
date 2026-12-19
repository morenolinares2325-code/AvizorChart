import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Comunidad",
  description:
    "Foros, embajadores y comunidad de traders de AvizorChart.",
  alternates: { canonical: "/comunidad" },
  openGraph: {
    title: "Comunidad",
    description:
      "Foros, embajadores y comunidad de traders de AvizorChart.",
  },
  twitter: {
    title: "Comunidad",
    description:
      "Foros, embajadores y comunidad de traders de AvizorChart.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
