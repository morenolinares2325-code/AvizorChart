import type { Metadata } from "next";
import localFont from "next/font/local";
import { ChromeFrame } from "@/components/layout/ChromeFrame";
import { LiveTvShell } from "@/components/news/LiveTvShell";
import { AuthProvider } from "@/context/AuthContext";
import { APP_VERSION, APP_BUILD_TIME } from "@/lib/appVersion";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "AvizorChart.dev — Terminal cuantitativo",
  description:
    "Plataforma SaaS de trading con detección técnica anticipada, screeners cuantitativos, Mesa de Agentes IA y ejecución multinivel.",
  icons: {
    icon: "/brand/avizor-mark.png?v=3",
    apple: "/brand/avizor-mark.png?v=3",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" style={{ colorScheme: "light" }} suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-background font-sans text-foreground antialiased`}
      >
        <AuthProvider>
          <LiveTvShell>
            <ChromeFrame>{children}</ChromeFrame>
          </LiveTvShell>
        </AuthProvider>
        {/* Badge de versión — esquina inferior derecha, siempre visible */}
        <div style={{
          position: "fixed",
          bottom: "10px",
          right: "12px",
          zIndex: 9999,
          background: "rgba(20,16,8,0.82)",
          border: "1px solid rgba(255,210,80,0.35)",
          borderRadius: "6px",
          padding: "2px 8px",
          fontFamily: "ui-monospace, monospace",
          fontSize: "10px",
          fontWeight: 700,
          color: "rgba(255,220,100,0.75)",
          letterSpacing: "0.08em",
          pointerEvents: "none",
          userSelect: "none",
        }}>
          v{APP_VERSION} · {APP_BUILD_TIME}
        </div>
      </body>
    </html>
  );
}
