import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AvizorBot",
  description:
    "Bot de trading automatizado con ejecución multinivel y gestión de señales.",
  alternates: { canonical: "/avizorbot" },
  openGraph: {
    title: "AvizorBot",
    description:
      "Bot de trading automatizado con ejecución multinivel y gestión de señales.",
  },
  twitter: {
    title: "AvizorBot",
    description:
      "Bot de trading automatizado con ejecución multinivel y gestión de señales.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
