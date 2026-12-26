import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const root = path.dirname(fileURLToPath(import.meta.url));
const oakscriptSrc = path.resolve(root, "../src/lib/oakscript/src");

const require = createRequire(import.meta.url);
const nextMajor = Number.parseInt(require("next/package.json").version.split(".")[0], 10);

const oakscriptResolve = {
  alias: { oakscriptjs: oakscriptSrc },
  extensionAlias: {
    ".js": [".ts", ".tsx", ".js", ".jsx"],
  },
  fullySpecified: false,
};

const backendOrigin = process.env.AVIZOR_API_URL ?? "http://127.0.0.1:8000";

/** @type {import('next').NextConfig} */
const nextConfig = {
  compress: true,

  // Permite compilar a una carpeta aparte y cambiarla por la buena solo cuando
  // el build ha terminado bien (ver deploy.sh). Antes el despliegue borraba
  // .next ANTES de compilar: si el build fallaba o se interrumpía, la web se
  // quedaba sin nada que servir y nginx devolvía 502 hasta que alguien lo veía.
  // En vivo no se toca: sin la variable, Next usa .next como siempre.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Varias paginas (home, academia, screener, etc.) tardan mas de los 60s por
  // defecto en generarse de forma estatica durante el build; sin esto, Next
  // las mata con SIGTERM y las reintenta, alargando el build varios minutos
  // en balde. Esto solo afecta a "npm run build", no al rendimiento en vivo.
  staticPageGenerationTimeout: 180,
  eslint: {
    // El build de produccion no debe bloquearse por avisos de estilo (ESLint);
    // los errores reales de TypeScript se siguen comprobando aparte.
    ignoreDuringBuilds: true,
  },


  async headers() {
    const isDev = process.env.NODE_ENV !== "production";
    return [
      // Assets estáticos: caché agresiva — SOLO en producción, donde Next.js
      // hashea el contenido en el nombre del archivo (un cambio = URL nueva).
      // En desarrollo el nombre del chunk se reutiliza en cada recompilación,
      // así que una caché "immutable" de 1 año deja al navegador sirviendo
      // código viejo para siempre: aquí forzamos "no-store" para que cada
      // recarga traiga siempre el último build del dev server.
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: isDev ? "no-store" : "public, max-age=31536000, immutable",
          },
        ],
      },
      // Imágenes y fuentes públicas
      {
        source: "/brand/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=3600" },
        ],
      },
      {
        source: "/team/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=3600" },
        ],
      },
      // Datos de mercado: caché corta coherente con el TTL del backend
      {
        source: "/api/market/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=60, stale-while-revalidate=120" },
        ],
      },
      // Patrones técnicos: caché 5 min
      {
        source: "/api/patterns/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=300, stale-while-revalidate=600" },
        ],
      },
      // Auth: nunca cachear
      {
        source: "/api/auth/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },

  transpilePackages: ["lightweight-charts", "lightweight-charts-indicators", "oakscriptjs"],

  async rewrites() {
    return [
      { source: "/api/market/:path*", destination: `${backendOrigin}/api/market/:path*` },
      { source: "/api/patterns/:path*", destination: `${backendOrigin}/api/patterns/:path*` },
      { source: "/api/alertas/:path*", destination: `${backendOrigin}/api/alertas/:path*` },
      { source: "/api/builder/:path*", destination: `${backendOrigin}/api/builder/:path*` },
      { source: "/api/academy/:path*", destination: `${backendOrigin}/api/academy/:path*` },
      { source: "/api/indicators/:path*", destination: `${backendOrigin}/api/indicators/:path*` },
      { source: "/api/screener/:path*", destination: `${backendOrigin}/api/screener/:path*` },
      { source: "/api/analizar/:path*", destination: `${backendOrigin}/api/analizar/:path*` },
      { source: "/api/agentes/:path*", destination: `${backendOrigin}/api/agentes/:path*` },
      { source: "/api/analizar/:path*", destination: `${backendOrigin}/api/analizar/:path*` },
      { source: "/api/admin/:path*",   destination: `${backendOrigin}/api/admin/:path*` },
      { source: "/api/telegram/:path*", destination: `${backendOrigin}/api/telegram/:path*` },
      { source: "/api/broker/:path*",   destination: `${backendOrigin}/api/broker/:path*` },
      { source: "/api/mt5/:path*",      destination: `${backendOrigin}/api/mt5/:path*` },
      { source: "/api/soporte/:path*", destination: `${backendOrigin}/api/soporte/:path*` },
      { source: "/api/usuario/:path*", destination: `${backendOrigin}/api/usuario/:path*` },
      { source: "/api/email/:path*",   destination: `${backendOrigin}/api/email/:path*` },
      { source: "/api/bot/:path*",     destination: `${backendOrigin}/api/bot/:path*` },
      { source: "/api/auth/:path*",    destination: `${backendOrigin}/api/auth/:path*` },
      { source: "/api/suscripcion/:path*", destination: `${backendOrigin}/api/suscripcion/:path*` },
      // Faltaban estos cuatro: las alertas de usuario, la vinculación de
      // Telegram, los datos guardados y la Cartera daban 404 en producción
      // porque Next no sabía a dónde reenviarlos.
      { source: "/api/mis-alertas/:path*", destination: `${backendOrigin}/api/mis-alertas/:path*` },
      { source: "/api/mis-alertas", destination: `${backendOrigin}/api/mis-alertas` },
      { source: "/api/telegram-usuario/:path*", destination: `${backendOrigin}/api/telegram-usuario/:path*` },
      { source: "/api/user-data/:path*", destination: `${backendOrigin}/api/user-data/:path*` },
      { source: "/api/cartera/:path*", destination: `${backendOrigin}/api/cartera/:path*` },
      { source: "/api/alertas", destination: `${backendOrigin}/api/alertas` },
    ];
  },

  webpack: (config) => {
    // Polling del filesystem — necesario para detectar cambios desde la VM Linux en Windows
    config.watchOptions = {
      poll: 500,
      aggregateTimeout: 300,
      ignored: ["**/node_modules/**", "**/.git/**", "**/.next/**"],
    };
    config.resolve.alias = {
      ...config.resolve.alias,
      ...oakscriptResolve.alias,
    };
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      ...oakscriptResolve.extensionAlias,
    };
    config.resolve.fullySpecified = oakscriptResolve.fullySpecified;
    return config;
  },
};

if (nextMajor >= 16) {
  nextConfig.turbopack = {
    resolveAlias: oakscriptResolve.alias,
  };
}

export default nextConfig;
