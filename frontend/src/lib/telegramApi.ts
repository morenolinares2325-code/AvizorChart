import { apiUrl } from "@/lib/marketApi";

export interface TelegramSignal {
  action: "BUY" | "SELL";
  orderType: "market" | "pending";
  symbol: string;
  price: number;
  tp?: number | null;
  sl?: number | null;
  note?: string;
}

export interface TelegramConfigStatus {
  token: string;
  chat_id: string;
  configured: boolean;
}

export async function fetchTelegramConfig(): Promise<TelegramConfigStatus> {
  const res = await fetch(apiUrl("/api/telegram/config"));
  if (!res.ok) throw new Error("Error al obtener configuración de Telegram");
  return res.json() as Promise<TelegramConfigStatus>;
}

export async function sendTelegramSignal(signal: TelegramSignal): Promise<{ ok: boolean; message_id: number }> {
  const res = await fetch(apiUrl("/api/telegram/signal"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: signal.action,
      symbol: signal.symbol,
      price: signal.price,
      tp: signal.tp ?? null,
      sl: signal.sl ?? null,
      note: signal.note ?? "",
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { detail?: string };
    throw new Error(err.detail ?? `Error HTTP ${res.status}`);
  }
  return res.json() as Promise<{ ok: boolean; message_id: number }>;
}

export async function testTelegramBot(): Promise<{ ok: boolean }> {
  const res = await fetch(apiUrl("/api/telegram/test"), { method: "POST" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { detail?: string };
    throw new Error(err.detail ?? "Error al probar bot");
  }
  return res.json() as Promise<{ ok: boolean }>;
}
