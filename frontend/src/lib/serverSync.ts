"use client";

/**
 * Sincronización genérica de datos de usuario con el servidor, para que lo
 * guardado (indicadores, alertas, etc.) viaje con la cuenta y no se pierda
 * al cambiar de navegador o de dispositivo. Mismo patrón que Cartera:
 * localStorage siempre primero (instantáneo), el servidor solo cuando hay
 * sesión iniciada, con un pequeño retraso para no disparar una llamada por
 * cada cambio.
 */
import { apiUrl } from "@/lib/marketApi";

const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Guarda en el servidor (con retraso) los datos de una clave permitida. */
export function syncToServer(dataKey: string, data: unknown): void {
  const prev = debounceTimers.get(dataKey);
  if (prev) clearTimeout(prev);
  const t = setTimeout(() => {
    debounceTimers.delete(dataKey);
    fetch(apiUrl(`/api/user-data/${dataKey}`), {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data }),
    }).catch(() => {
      // Sin conexión con el servidor: se queda solo en este navegador por ahora.
    });
  }, 700);
  debounceTimers.set(dataKey, t);
}

/** Trae de el servidor los datos guardados de una clave, o null si nunca se guardó / falla. */
export async function fetchFromServer<T>(dataKey: string): Promise<T | null> {
  try {
    const res = await fetch(apiUrl(`/api/user-data/${dataKey}`), { credentials: "include" });
    if (!res.ok) return null;
    const json = (await res.json()) as { data: T | null };
    return json.data ?? null;
  } catch {
    return null;
  }
}
