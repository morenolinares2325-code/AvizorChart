/**
 * Rastro de pantallas en sessionStorage para «volver atrás» sin depender solo del history del navegador.
 */

const NAV_TRAIL_KEY = "avizor.nav.trail.v1";
const MAX_TRAIL = 40;

let skipNextTrailPush = false;

function loadTrail(): string[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.sessionStorage.getItem(NAV_TRAIL_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return [];
  }
}

function saveTrail(trail: string[]): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.setItem(NAV_TRAIL_KEY, JSON.stringify(trail));
  } catch {
    /* ignore */
  }
}

function normalizeHref(href: string): string {
  const trimmed = href.trim();
  if (!trimmed || trimmed === "/") {
    return "/";
  }
  if (trimmed.startsWith("/tv/popout")) {
    return trimmed.split("?")[0] ?? trimmed;
  }
  return trimmed;
}

function isTrailableHref(href: string): boolean {
  if (!href || href.startsWith("/tv/popout")) {
    return false;
  }
  return true;
}

/** Registra la pantalla de la que se sale al cambiar de ruta. */
export function pushNavTrail(href: string): void {
  if (!isTrailableHref(href)) {
    return;
  }
  const entry = normalizeHref(href);
  const trail = loadTrail();
  if (trail[trail.length - 1] === entry) {
    return;
  }
  trail.push(entry);
  while (trail.length > MAX_TRAIL) {
    trail.shift();
  }
  saveTrail(trail);
}

export function peekNavTrail(): string | null {
  const trail = loadTrail();
  return trail.length > 0 ? trail[trail.length - 1] : null;
}

/** Destino del paso atrás (y lo saca de la pila). */
export function popNavTrail(): string | null {
  const trail = loadTrail();
  if (trail.length === 0) {
    return null;
  }
  const target = trail.pop() ?? null;
  saveTrail(trail);
  return target;
}

export function markNavBackIntent(): void {
  skipNextTrailPush = true;
}

export function consumeSkipNavTrailPush(): boolean {
  if (!skipNextTrailPush) {
    return false;
  }
  skipNextTrailPush = false;
  return true;
}

export function navigateAppBack(router: { push: (href: string) => void }): boolean {
  const target = popNavTrail();
  if (!target) {
    return false;
  }
  markNavBackIntent();
  router.push(target);
  return true;
}