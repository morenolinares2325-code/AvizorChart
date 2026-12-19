export interface CarteraCardViewPrefs {
  mesaSignal: boolean;
  patternMoment: boolean;
  projections: boolean;
  nextSignal: boolean;
}

const KEY = "avizor.cartera.view.v1";

export const DEFAULT_CARTERA_VIEW: CarteraCardViewPrefs = {
  mesaSignal: true,
  patternMoment: true,
  projections: true,
  nextSignal: true,
};

export function loadCarteraViewPrefs(): CarteraCardViewPrefs {
  if (typeof window === "undefined") {
    return DEFAULT_CARTERA_VIEW;
  }
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      return DEFAULT_CARTERA_VIEW;
    }
    const parsed = JSON.parse(raw) as Partial<CarteraCardViewPrefs>;
    return {
      mesaSignal: parsed.mesaSignal ?? true,
      patternMoment: parsed.patternMoment ?? true,
      projections: parsed.projections ?? true,
      nextSignal: parsed.nextSignal ?? true,
    };
  } catch {
    return DEFAULT_CARTERA_VIEW;
  }
}

export function saveCarteraViewPrefs(prefs: CarteraCardViewPrefs): void {
  window.localStorage.setItem(KEY, JSON.stringify(prefs));
}
