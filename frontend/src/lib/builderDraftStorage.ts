const DRAFT_KEY = "avizor.builder.draft";

export interface BuilderDraft {
  name: string;
  source: string;
}

export function loadBuilderDraft(): BuilderDraft | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as BuilderDraft;
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    return {
      name: String(parsed.name ?? ""),
      source: String(parsed.source ?? ""),
    };
  } catch {
    return null;
  }
}

export function saveBuilderDraft(draft: BuilderDraft): void {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}
