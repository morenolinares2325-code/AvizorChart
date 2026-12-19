/**
 * Configuración base del sitio para SEO (metadatos, sitemap, robots.txt).
 * SITE_URL se puede sobreescribir con NEXT_PUBLIC_SITE_URL en producción
 * (útil para entornos de staging antes de apuntar el dominio final).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://avizorchart.dev").replace(/\/$/, "");

export const SITE_NAME = "AvizorChart.dev";

export const SITE_DESCRIPTION =
  "Plataforma SaaS de trading con detección técnica anticipada, screeners cuantitativos, Mesa de Agentes IA y ejecución multinivel.";

/** Imagen social por defecto (Open Graph / Twitter Card). */
export const SITE_OG_IMAGE = "/brand/avizor-hero.jpg";
