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
  transpilePackages: ["lightweight-charts", "lightweight-charts-indicators"],

  async rewrites() {
    return [
      { source: "/api/market/:path*", destination: `${backendOrigin}/api/market/:path*` },
      { source: "/api/patterns/:path*", destination: `${backendOrigin}/api/patterns/:path*` },
      { source: "/api/alerts/:path*", destination: `${backendOrigin}/api/alerts/:path*` },
      { source: "/api/builder/:path*", destination: `${backendOrigin}/api/builder/:path*` },
      { source: "/api/academy/:path*", destination: `${backendOrigin}/api/academy/:path*` },
      { source: "/api/indicators/:path*", destination: `${backendOrigin}/api/indicators/:path*` },
    ];
  },

  webpack: (config) => {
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
