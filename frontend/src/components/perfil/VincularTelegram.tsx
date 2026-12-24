"use client";

/**
 * Vincula el Telegram personal del usuario con su cuenta.
 *
 * El canal de señales es común a todos; esto es distinto: es el chat privado
 * de cada usuario con el bot, que es donde le llegarán SUS alertas. Sin esta
 * vinculación el servidor no sabe a qué chat escribir, y las alertas solo
 * pueden avisar por correo.
 */

import { useEffect, useState } from "react";
import {
  desvincularTelegram,
  fetchEstadoTelegram,
  generarCodigoTelegram,
} from "@/lib/misAlertasApi";

export function VincularTelegram() {
  const [vinculado, setVinculado] = useState<boolean | null>(null);
  const [botDisponible, setBotDisponible] = useState(true);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [minutos, setMinutos] = useState(15);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function refrescar() {
    try {
      const e = await fetchEstadoTelegram();
      setVinculado(e.vinculado);
      setBotDisponible(e.bot_disponible);
      if (e.vinculado) setCodigo(null);
    } catch {
      setVinculado(false);
    }
  }

  useEffect(() => {
    refrescar();
  }, []);

  // Mientras se espera a que el usuario mande el código, se comprueba cada
  // 5 s si ya quedó vinculado, para que la tarjeta cambie sola.
  useEffect(() => {
    if (!codigo || vinculado) return;
    const iv = setInterval(refrescar, 5000);
    return () => clearInterval(iv);
  }, [codigo, vinculado]);

  async function onGenerar() {
    setOcupado(true);
    setError(null);
    try {
      const r = await generarCodigoTelegram();
      setCodigo(r.codigo);
      setMinutos(r.valido_minutos);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo generar el código");
    } finally {
      setOcupado(false);
    }
  }

  async function onDesvincular() {
    setOcupado(true);
    try {
      await desvincularTelegram();
      setCodigo(null);
      await refrescar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo desvincular");
    } finally {
      setOcupado(false);
    }
  }

  if (vinculado === null) return null;

  if (!botDisponible) {
    return (
      <p className="mt-3 rounded-lg border border-[#ddd8c4]/60 bg-[var(--background)]/30 px-3 py-2 text-[10px] text-zinc-500">
        Las alertas por Telegram todavía no están disponibles.
      </p>
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-[#ddd8c4]/70 bg-[var(--background)]/30 p-3">
      <p className="text-[11px] font-semibold text-[#8a7a60]">Tus alertas por Telegram</p>

      {vinculado ? (
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] text-emerald-600">✓ Vinculado a tu cuenta</span>
          <button
            type="button"
            onClick={onDesvincular}
            disabled={ocupado}
            className="rounded border border-[#ddd8c4] px-2 py-0.5 text-[10px] text-[#8a7a60] transition hover:border-red-500/40 hover:text-red-400 disabled:opacity-50"
          >
            Desvincular
          </button>
        </div>
      ) : codigo ? (
        <div className="mt-1.5">
          <p className="text-[11px] leading-5 text-zinc-600">
            Abre el bot de AvizorChart en Telegram y envíale este código:
          </p>
          <p className="my-2 text-center font-mono text-2xl font-bold tracking-[0.3em] text-[#2a2418]">
            {codigo}
          </p>
          <p className="text-center text-[10px] text-zinc-500">
            Caduca en {minutos} minutos · Esta tarjeta se actualizará sola al vincularse
          </p>
        </div>
      ) : (
        <div className="mt-1.5">
          <p className="mb-2 text-[11px] leading-5 text-zinc-600">
            Vincula tu Telegram una sola vez para recibir aquí las alertas de tus activos.
          </p>
          <button
            type="button"
            onClick={onGenerar}
            disabled={ocupado}
            className="w-full rounded-md border border-sky-500/40 bg-sky-50 py-1.5 text-[11px] font-bold text-sky-700 transition hover:bg-sky-100 disabled:opacity-50"
          >
            {ocupado ? "Generando…" : "Vincular mi Telegram"}
          </button>
        </div>
      )}

      {error && <p className="mt-2 text-[10px] text-red-400">{error}</p>}
    </div>
  );
}
