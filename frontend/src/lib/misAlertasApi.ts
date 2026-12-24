"use client";

import { apiUrl } from "@/lib/marketApi";

/**
 * Alertas del usuario, guardadas y evaluadas en el servidor.
 *
 * Antes había dos sistemas: uno en el navegador (solo saltaba con la página
 * abierta) y otro en el servidor sin dueño (todos los avisos acababan en el
 * mismo Telegram). Esto los sustituye: cada alerta pertenece a una cuenta y
 * se evalúa en el servidor, así que funciona 24/7 aunque cierres el navegador.
 */

export type TipoIndicador = "num" | "texto";

export interface IndicadorDisponible {
  campo: string;
  label: string;
  tipo: TipoIndicador;
}

export interface MiAlerta {
  id: string;
  ticker: string;
  timeframe: string;
  campo: string;
  campo_label: string;
  operador: string;
  valor: number | null;
  valor_texto: string | null;
  nota: string | null;
  notify_email: boolean;
  notify_telegram: boolean;
  repetir: boolean;
  activa: boolean;
  disparada: boolean;
  disparada_at: string | null;
  valor_disparo: number | null;
  created_at: string;
  descripcion: string;
}

export interface EventoAlerta {
  id: number;
  alert_id: string;
  ticker: string;
  mensaje: string;
  valor: number | null;
  creado_at: string;
  leido: boolean;
}

export interface NuevaAlerta {
  ticker: string;
  timeframe?: string;
  campo: string;
  operador: string;
  valor?: number | null;
  valor_texto?: string | null;
  nota?: string | null;
  notify_email?: boolean;
  notify_telegram?: boolean;
  repetir?: boolean;
}

export const OPERADOR_LABELS: Record<string, string> = {
  mayor_que: "por encima de",
  menor_que: "por debajo de",
  cruza_arriba: "cruza al alza",
  cruza_abajo: "cruza a la baja",
  igual_a: "es",
  cambia_a: "cambia a",
};

async function pedir<T>(ruta: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(ruta), { credentials: "include", ...init });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail ?? `Error HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export function fetchIndicadores() {
  return pedir<{
    indicadores: IndicadorDisponible[];
    operadores_num: string[];
    operadores_texto: string[];
  }>("/api/mis-alertas/indicadores");
}

export function fetchMisAlertas() {
  return pedir<{ alertas: MiAlerta[] }>("/api/mis-alertas");
}

export function crearAlerta(body: NuevaAlerta) {
  return pedir<MiAlerta>("/api/mis-alertas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function borrarAlerta(id: string) {
  return pedir<{ ok: boolean }>(`/api/mis-alertas/${id}`, { method: "DELETE" });
}

export function alternarAlerta(id: string) {
  return pedir<{ ok: boolean; activa: boolean }>(`/api/mis-alertas/${id}/activar`, {
    method: "PATCH",
  });
}

export function rearmarAlerta(id: string) {
  return pedir<{ ok: boolean }>(`/api/mis-alertas/${id}/rearmar`, { method: "POST" });
}

export function fetchEventosAlertas(limite = 50) {
  return pedir<{ eventos: EventoAlerta[]; sin_leer: number }>(
    `/api/mis-alertas/eventos?limite=${limite}`,
  );
}

export function marcarEventosLeidos() {
  return pedir<{ ok: boolean }>("/api/mis-alertas/eventos/leidos", { method: "POST" });
}

// ── Vinculación de Telegram ────────────────────────────────────────────────

export function fetchEstadoTelegram() {
  return pedir<{ vinculado: boolean; bot_disponible: boolean }>("/api/telegram-usuario/estado");
}

export function generarCodigoTelegram() {
  return pedir<{ codigo: string; valido_minutos: number; instrucciones: string }>(
    "/api/telegram-usuario/codigo",
    { method: "POST" },
  );
}

export function desvincularTelegram() {
  return pedir<{ ok: boolean }>("/api/telegram-usuario/vinculo", { method: "DELETE" });
}
