const DEFAULT_MOBILE_PORT = 3001;

export function mobileAppPort(): number {
  const raw = process.env.NEXT_PUBLIC_MOBILE_APP_PORT;
  if (!raw) {
    return DEFAULT_MOBILE_PORT;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MOBILE_PORT;
}

/** URL de la app Next en /mobile (mismo host que el escritorio, puerto 3001 por defecto). */
export function resolveMobileAppUrl(): string {
  if (typeof window === "undefined") {
    return `http://127.0.0.1:${mobileAppPort()}`;
  }
  const { protocol, hostname } = window.location;
  const host = hostname === "localhost" ? "127.0.0.1" : hostname;
  return `${protocol}//${host}:${mobileAppPort()}`;
}
