import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Noticias y TV en directo",
  description:
    "Noticias de mercado en tiempo real y canales de televisión financiera en directo.",
  alternates: { canonical: "/noticias" },
  openGraph: {
    title: "Noticias y TV en directo",
    description:
      "Noticias de mercado en tiempo real y canales de televisión financiera en directo.",
  },
  twitter: {
    title: "Noticias y TV en directo",
    description:
      "Noticias de mercado en tiempo real y canales de televisión financiera en directo.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
