import { apiUrl } from "@/lib/marketApi";

export interface SupportChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface SupportChatResponse {
  reply: string;
  escalated: boolean;
  ticket_id: string | null;
  ia_provider?: string | null;
  ia_model?: string | null;
}

const SESSION_KEY = "avizor.support.session";

export function getSupportSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = `sup-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return `sup-${Date.now()}`;
  }
}

export function getSupportUsuarioLabel(): string {
  if (typeof window === "undefined") return "visitante";
  try {
    return localStorage.getItem("avizor_profile_name")?.trim() || "visitante";
  } catch {
    return "visitante";
  }
}

export async function sendSupportMessage(
  message: string,
  history: SupportChatTurn[],
): Promise<SupportChatResponse> {
  const response = await fetch(apiUrl("/api/soporte/chat"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: getSupportSessionId(),
      message,
      history,
      usuario: getSupportUsuarioLabel(),
    }),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error((detail as { detail?: string }).detail ?? `HTTP ${response.status}`);
  }
  return (await response.json()) as SupportChatResponse;
}
