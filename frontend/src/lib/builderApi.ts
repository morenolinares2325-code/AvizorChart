import { apiUrl } from "@/lib/marketApi";
import type { BuiltIndicator } from "@/components/chart/chartIndicatorBuilder";
import type { AdaptResult, ScriptLanguage } from "@/lib/scriptAdapter";

export interface BuilderEChartsPayload {
  markLines: unknown[];
  markAreas: unknown[];
  markPoints?: unknown[];
  graphic?: unknown[];
  primitives: Array<{ type?: string; name?: string; color?: string; source?: unknown }>;
}

export interface BuilderTranspileResult extends AdaptResult {
  status?: string;
  script_type?: string;
  echarts: BuilderEChartsPayload;
  orders: unknown[];
}

function asLanguage(value: unknown): ScriptLanguage {
  if (value === "mql5" || value === "pine" || value === "avizor" || value === "typescript" || value === "ctrader") {
    return value;
  }
  if (value === "pinescript") {
    return "pine";
  }
  return "pine";
}

export interface PineGroqPlot {
  title?: string;
  method?: string;
  source?: string;
  period?: number;
  color?: string;
  width?: number;
  pane?: string;
  style?: string;
  steps?: boolean;
}

export interface PineGroqResult {
  name: string;
  generatedCode: string;
  plots: PineGroqPlot[];
  zones: Array<{ name?: string; y0?: number; y1?: number; color?: string; pane?: string }>;
  levels: Array<{ name?: string; price?: number; color?: string; steps?: boolean }>;
  signals: Array<{ side?: string; title?: string; color?: string }>;
  notes: string[];
}

export interface DevTechAiResult {
  headline: string;
  reply: string;
  patchedSource: string;
  apply: boolean;
}

export async function askDevTech(input: {
  source: string;
  name?: string;
  issues?: string[];
  question?: string;
}): Promise<DevTechAiResult> {
  let response: Response;
  try {
    response = await fetch(apiUrl("/api/builder/dev-tech"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: input.source,
        name: input.name ?? "",
        issues: input.issues ?? [],
        question: input.question ?? "",
      }),
    });
  } catch {
    throw new Error("No hay conexión con FastAPI en http://127.0.0.1:8000.");
  }
  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) {
        detail = body.detail;
      }
    } catch {
      detail = (await response.text()) || detail;
    }
    throw new Error(detail);
  }
  const payload = (await response.json()) as Record<string, unknown>;
  return {
    headline: String(payload.headline ?? "Pine reescrito"),
    reply: String(payload.reply ?? ""),
    patchedSource: String(payload.patchedSource ?? "").trim(),
    apply: Boolean(payload.apply),
  };
}

export async function compilePineWithGroq(source: string, name = ""): Promise<PineGroqResult> {
  let response: Response;
  try {
    response = await fetch(apiUrl("/api/builder/pine-groq"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source, name }),
    });
  } catch {
    throw new Error("No hay conexión con FastAPI en http://127.0.0.1:8000.");
  }
  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) {
        detail = body.detail;
      }
    } catch {
      detail = (await response.text()) || detail;
    }
    throw new Error(detail);
  }
  const payload = (await response.json()) as Record<string, unknown>;
  return {
    name: String(payload.name ?? name ?? "Indicador Pine"),
    generatedCode: String(payload.generatedCode ?? ""),
    plots: Array.isArray(payload.plots) ? (payload.plots as PineGroqPlot[]) : [],
    zones: Array.isArray(payload.zones) ? (payload.zones as PineGroqResult["zones"]) : [],
    levels: Array.isArray(payload.levels) ? (payload.levels as PineGroqResult["levels"]) : [],
    signals: Array.isArray(payload.signals) ? (payload.signals as PineGroqResult["signals"]) : [],
    notes: Array.isArray(payload.notes) ? payload.notes.map((item) => String(item)) : [],
  };
}

export async function transpileOnServer(
  source: string,
  name = "",
  language?: ScriptLanguage,
): Promise<BuilderTranspileResult> {
  let response: Response;
  try {
    response = await fetch(apiUrl("/api/builder/transpile"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source, name, language }),
    });
  } catch {
    throw new Error(
      "No hay conexión con FastAPI en http://127.0.0.1:8000. Arranca el backend para convertir Pine/MQL5.",
    );
  }
  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) {
        detail = body.detail;
      }
    } catch {
      detail = (await response.text()) || detail;
    }
    throw new Error(detail);
  }
  const payload = (await response.json()) as Record<string, unknown>;
  const plots = Array.isArray(payload.plots) ? (payload.plots as BuiltIndicator[]) : [];
  const echarts = (payload.echarts as BuilderEChartsPayload | undefined) ?? {
    markLines: [],
    markAreas: [],
    markPoints: [],
    graphic: [],
    primitives: [],
  };
  return {
    status: String(payload.status ?? "success"),
    language: asLanguage(payload.language),
    name: String(payload.name ?? name ?? "Indicador"),
    avizor: String(payload.avizor ?? ""),
    plots,
    notes: Array.isArray(payload.notes) ? payload.notes.map((item) => String(item)) : [],
    script_type: payload.script_type ? String(payload.script_type) : undefined,
    echarts,
    orders: Array.isArray(payload.orders) ? payload.orders : [],
  };
}
