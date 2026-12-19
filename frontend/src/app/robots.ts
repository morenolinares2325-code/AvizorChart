import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteConfig";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/builder",
        "/perfil",
        "/forgot-password",
        "/reset-password",
        "/verificar-email",
        "/soporte",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
