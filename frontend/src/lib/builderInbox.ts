const KEY = "avizor.builder.inbox.v1";

export interface BuilderInbox {
  name: string;
  source: string;
}

export function sendPineToBuilder(payload: BuilderInbox): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(KEY, JSON.stringify({ ...payload, at: Date.now() }));
}

export function takeBuilderInbox(): BuilderInbox | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(KEY);
    window.localStorage.removeItem(KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as { name?: unknown; source?: unknown };
    const source = String(parsed.source ?? "").trim();
    if (!source) {
      return null;
    }
    return { name: String(parsed.name ?? "Indicador Pine").trim() || "Indicador Pine", source };
  } catch {
    return null;
  }
}
