import type { Metadata } from "next";
import localFont from "next/font/local";
import { ChromeFrame } from "@/components/layout/ChromeFrame";
import { LiveTvShell } from "@/components/news/LiveTvShell";
import { AuthProvider } from "@/context/AuthContext";
import { APP_VERSION, APP_BUILD_TIME } from "@/lib/appVersion";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, SITE_OG_IMAGE } from "@/lib/siteConfig";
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
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Terminal cuantitativo`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "trading",
    "análisis técnico",
    "screener cuantitativo",
    "gráfico de bolsa",
    "forex",
    "criptomonedas",
    "inteligencia artificial trading",
    "terminal de trading",
  ],
  authors: [{ name: SITE_NAME }],
  icons: {
    icon: "/brand/avizor-mark.png?v=3",
    apple: "/brand/avizor-mark.png?v=3",
  },
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Terminal cuantitativo`,
    description: SITE_DESCRIPTION,
    images: [{ url: SITE_OG_IMAGE, width: 1024, height: 1024, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — Terminal cuantitativo`,
    description: SITE_DESCRIPTION,
    images: [SITE_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/brand/avizor-mark.png`,
  description: SITE_DESCRIPTION,
};

const WEBSITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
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
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_JSON_LD) }}
        />
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_JSON_LD) }}
        />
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
