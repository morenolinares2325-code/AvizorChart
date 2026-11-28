import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Rutas públicas (accesibles sin login)
const PUBLIC_PATHS = ["/", "/suscripcion", "/suscripcion/success"];

export function middleware(request: NextRequest) {
  // ── Modo desarrollo: sin restricción de cookies ───────────────────────
  if (process.env.NODE_ENV === "development") return NextResponse.next();
  // ─────────────────────────────────────────────────────────────────────
  const { pathname } = request.nextUrl;

  // Permitir rutas públicas, archivos estáticos y API
  if (
    PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/fonts") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Verificar cookie de sesión
  const token = request.cookies.get("avizor_token")?.value;
  if (!token) {
    // Redirigir a inicio con modal de login
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.searchParams.set("login", "1");
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
