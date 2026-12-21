import { apiUrl } from "@/lib/marketApi";

export interface EmailConfigStatus {
  host: string;
  port: number;
  user: string;
  password: string;
  from_name: string;
  from_addr: string;
  configured: boolean;
  subscribers_count: number;
}

export async function fetchEmailConfig(): Promise<EmailConfigStatus> {
  const res = await fetch(apiUrl("/api/email/config"), { credentials: "include" });
  if (!res.ok) throw new Error("Error al obtener config de email");
  return res.json() as Promise<EmailConfigStatus>;
}

// Versión pública y mínima, para el indicador "SMTP activo" que ve
// cualquier usuario — no requiere ser admin, no expone host/usuario.
export async function fetchEmailStatus(): Promise<{ configured: boolean; subscribers_count: number }> {
  const res = await fetch(apiUrl("/api/email/status"));
  if (!res.ok) throw new Error("Error al obtener estado de email");
  return res.json() as Promise<{ configured: boolean; subscribers_count: number }>;
}

export async function saveEmailConfig(cfg: {
  host: string; port: number; user: string; password: string;
  from_name?: string; from_addr?: string;
}): Promise<{ ok: boolean }> {
  const res = await fetch(apiUrl("/api/email/config"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cfg),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { detail?: string };
    throw new Error(err.detail ?? `Error HTTP ${res.status}`);
  }
  return res.json() as Promise<{ ok: boolean }>;
}

export async function testEmailSend(to: string): Promise<{ ok: boolean; sent: number }> {
  const res = await fetch(apiUrl("/api/email/test"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { detail?: string };
    throw new Error(err.detail ?? `Error HTTP ${res.status}`);
  }
  return res.json() as Promise<{ ok: boolean; sent: number }>;
}

export async function subscribeEmail(email: string, name?: string): Promise<{ ok: boolean; already_subscribed: boolean; total: number }> {
  const res = await fetch(apiUrl("/api/email/subscribers"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, name: name ?? "" }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { detail?: string };
    throw new Error(err.detail ?? `Error HTTP ${res.status}`);
  }
  return res.json() as Promise<{ ok: boolean; already_subscribed: boolean; total: number }>;
}

export async function unsubscribeEmail(email: string): Promise<{ ok: boolean }> {
  const res = await fetch(apiUrl(`/api/email/subscribers/${encodeURIComponent(email)}`), {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { detail?: string };
    throw new Error(err.detail ?? `Error HTTP ${res.status}`);
  }
  return res.json() as Promise<{ ok: boolean }>;
}
