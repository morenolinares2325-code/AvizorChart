"use client";

/**
 * Puente entre las alertas del gráfico y las alertas del servidor.
 *
 * El problema que resuelve
 * ------------------------
 * Las alertas creadas en el gráfico vivían solo en el navegador: se evaluaban
 * vela a vela en la propia página, así que dejaban de vigilar en cuanto
 * cerrabas la pestaña. Y para avisar por Telegram guardaban el token del bot
 * y el chat EN EL NAVEGADOR, en texto plano, uno por alerta.
 *
 * Ahora, cuando una alerta del gráfico pide aviso por Telegram o correo, se
 * registra además en el servidor (ver routers/user_alerts.py), que la vigila
 * 24/7 y avisa a la cuenta de quien la creó. El gráfico conserva el aviso
 * visual inmediato mientras lo estés mirando, que para eso sí es útil.
 *
 * Qué se puede trasladar y qué no
 * -------------------------------
 * El servidor evalúa los indicadores que ya calcula el screener. Las alertas
 * sobre el precio y sobre los indicadores habituales (RSI, MACD, ADX,
 * estocástico, Williams, CCI, Bollinger, Supertrend) se trasladan. Las de un
 * indicador que el servidor no calcula no se pueden trasladar: en ese caso se
 * dice claramente en la interfaz, en vez de dejar creer que vigila cuando no.
 */

import type { ChartAlert } from "@/components/chart/chartAlertTypes";
import { crearAlerta, type NuevaAlerta } from "@/lib/misAlertasApi";

/** Indicador del gráfico → campo que el servidor sabe evaluar. */
const MAPA_CAMPOS: { patron: RegExp; campo: string }[] = [
  { patron: /(^|[^a-z])price|precio|close|cierre/i, campo: "precio" },
  { patron: /rsi/i,                                 campo: "rsi" },
  { patron: /macd.*hist|hist.*macd/i,               campo: "macd_hist" },
  { patron: /macd/i,                                campo: "macd_hist" },
  { patron: /adx/i,                                 campo: "adx" },
  { patron: /stoch.*d|%d/i,                         campo: "stoch_d" },
  { patron: /stoch|%k/i,                            campo: "stoch_k" },
  { patron: /williams|%r/i,                         campo: "williams_r" },
  { patron: /cci/i,                                 campo: "cci" },
  { patron: /bollinger|bb.*%b|%b/i,                 campo: "bb_pct_b" },
  { patron: /supertrend/i,                          campo: "supertrend_dir" },
  { patron: /atr/i,                                 campo: "atr_pct" },
  { patron: /vwap/i,                                campo: "vwap_dist_pct" },
];

const MAPA_OPERADORES: Record<string, string> = {
  above: "mayor_que",
  below: "menor_que",
  cross_above: "cruza_arriba",
  cross_below: "cruza_abajo",
};

/** Temporalidades que el servidor vigila. El gráfico admite más. */
const TIMEFRAMES_SERVIDOR = new Set(["4H", "1D", "1S", "1W"]);

export interface ResultadoTraslado {
  trasladada: boolean;
  motivo?: string;
}

function campoDesde(alerta: ChartAlert): string | null {
  const texto = `${alerta.indicatorId} ${alerta.indicatorLabel} ${alerta.custom?.plot ?? ""} ${alerta.custom?.plotLabel ?? ""}`;
  for (const { patron, campo } of MAPA_CAMPOS) {
    if (patron.test(texto)) return campo;
  }
  return null;
}

function timeframeServidor(intervalo: string): string | null {
  const tf = (intervalo || "").toUpperCase().replace("1W", "1S");
  return TIMEFRAMES_SERVIDOR.has(tf) || tf === "1S" ? (tf === "1W" ? "1S" : tf) : null;
}

/**
 * Convierte una alerta del gráfico en una del servidor, si se puede.
 * Devuelve null cuando el servidor no sabe evaluar ese indicador o condición.
 */
export function mapearAlertaGrafico(alerta: ChartAlert): NuevaAlerta | null {
  const quiereAvisoRemoto =
    alerta.channels.includes("telegram") || alerta.channels.includes("email");
  if (!quiereAvisoRemoto) return null;

  const campo = campoDesde(alerta);
  if (!campo) return null;

  const timeframe = timeframeServidor(alerta.interval);
  if (!timeframe) return null;

  // Supertrend es de texto: la dirección se deduce del lado de la alerta.
  if (campo === "supertrend_dir") {
    return {
      ticker: alerta.ticker.toUpperCase(),
      timeframe,
      campo,
      operador: "cambia_a",
      valor_texto: alerta.side === "buy" ? "alcista" : "bajista",
      nota: alerta.conditionLabel,
      notify_email: alerta.channels.includes("email"),
      notify_telegram: alerta.channels.includes("telegram"),
    };
  }

  // El resto necesita un nivel numérico concreto, que solo existe en las
  // condiciones personalizadas (umbral o cruce de nivel).
  const regla = alerta.custom;
  if (!regla || typeof regla.level !== "number") return null;

  const operador = MAPA_OPERADORES[regla.compare];
  if (!operador) return null;

  return {
    ticker: alerta.ticker.toUpperCase(),
    timeframe,
    campo,
    operador,
    valor: regla.level,
    nota: alerta.conditionLabel,
    notify_email: alerta.channels.includes("email"),
    notify_telegram: alerta.channels.includes("telegram"),
  };
}

/** ¿Podría esta alerta vigilarse en el servidor? (para avisar en la interfaz) */
export function puedeVigilarseEnServidor(alerta: ChartAlert): boolean {
  return mapearAlertaGrafico(alerta) !== null;
}

/**
 * Registra en el servidor la alerta del gráfico, si procede.
 * Nunca lanza: un fallo aquí no debe impedir crear la alerta visual.
 */
export async function trasladarAlServidor(alerta: ChartAlert): Promise<ResultadoTraslado> {
  const cuerpo = mapearAlertaGrafico(alerta);
  if (!cuerpo) {
    const remoto = alerta.channels.includes("telegram") || alerta.channels.includes("email");
    return {
      trasladada: false,
      motivo: remoto
        ? "El servidor no puede vigilar este indicador o temporalidad: la alerta solo avisará mientras tengas la página abierta."
        : undefined,
    };
  }
  try {
    await crearAlerta(cuerpo);
    return { trasladada: true };
  } catch (err) {
    return {
      trasladada: false,
      motivo: err instanceof Error ? err.message : "No se pudo registrar en el servidor",
    };
  }
}
