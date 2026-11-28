/** Pantalla completa del monitor (Fullscreen API) para el mega gráfico. */

type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void>;
};

type FsElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void>;
};

export function getFullscreenElement(): Element | null {
  if (typeof document === "undefined") {
    return null;
  }
  const doc = document as FsDocument;
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function isFullscreenFor(el: HTMLElement | null): boolean {
  if (!el) {
    return false;
  }
  const active = getFullscreenElement();
  return active === el;
}

export async function enterMonitorFullscreen(el: HTMLElement): Promise<boolean> {
  if (typeof document === "undefined") {
    return false;
  }
  if (isFullscreenFor(el)) {
    return true;
  }
  try {
    const node = el as FsElement;
    if (el.requestFullscreen) {
      await el.requestFullscreen();
      return true;
    }
    if (node.webkitRequestFullscreen) {
      await node.webkitRequestFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export async function exitMonitorFullscreen(): Promise<void> {
  if (typeof document === "undefined") {
    return;
  }
  if (!getFullscreenElement()) {
    return;
  }
  try {
    const doc = document as FsDocument;
    if (document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    }
  } catch {
    /* usuario o navegador puede haber salido ya */
  }
}

export function subscribeFullscreenChange(handler: () => void): () => void {
  if (typeof document === "undefined") {
    return () => undefined;
  }
  const wrap = () => handler();
  document.addEventListener("fullscreenchange", wrap);
  document.addEventListener("webkitfullscreenchange", wrap);
  return () => {
    document.removeEventListener("fullscreenchange", wrap);
    document.removeEventListener("webkitfullscreenchange", wrap);
  };
}
