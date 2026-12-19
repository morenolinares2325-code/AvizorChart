import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteConfig";

/** Rutas públicas indexables. Las privadas (cuenta, auth, admin, builder) quedan fuera. */
const PUBLIC_ROUTES: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
  { path: "", priority: 1.0, changeFrequency: "daily" },
  { path: "/grafico", priority: 0.9, changeFrequency: "daily" },
  { path: "/screener", priority: 0.9, changeFrequency: "daily" },
  { path: "/avizorbot", priority: 0.8, changeFrequency: "daily" },
  { path: "/cartera", priority: 0.7, changeFrequency: "weekly" },
  { path: "/noticias", priority: 0.7, changeFrequency: "hourly" },
  // "/market-news" es solo un redirect a "/noticias" (ver market-news/page.tsx): se omite para evitar contenido duplicado.
  { path: "/calendario", priority: 0.6, changeFrequency: "daily" },
  { path: "/league", priority: 0.6, changeFrequency: "weekly" },
  { path: "/academia", priority: 0.7, changeFrequency: "weekly" },
  { path: "/comunidad", priority: 0.6, changeFrequency: "weekly" },
  { path: "/embajador", priority: 0.4, changeFrequency: "monthly" },
  { path: "/suscripcion", priority: 0.5, changeFrequency: "monthly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return PUBLIC_ROUTES.map(({ path, priority, changeFrequency }) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));
}
