"use client";

/**
 * AlertasSeguimientoPanel
 * =======================
 * Alertas del usuario sobre los activos en seguimiento: por precio o por
 * cualquier indicador del screener (RSI, MACD, Supertrend, ADX, estocástico…).
 *
 * Se guardan y se evalúan en el servidor, así que siguen vigilando con el
 * navegador cerrado, y el aviso llega por correo y por Telegram a quien creó
 * la alerta. Antes esto vivía en el navegador (solo saltaba con la página
 * abierta) o en un archivo compartido sin dueño (todos los avisos acababan en
 * el mismo Telegram).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  OPERADOR_LABELS,
  alternarAlerta,
  borrarAlerta,
  crearAlerta,
  fetchEventosAlertas,
  fetchIndicadores,
  fetchMisAlertas,
  marcarEventosLeidos,
  rearmarAlerta,
  type EventoAlerta,
  type IndicadorDisponible,
  type MiAlerta,
} from "@/lib/misAlertasApi";

const TIMEFRAMES = ["4H", "1D", "1S"] as const;

export function AlertasSeguimientoPanel() {
  const [alertas, setAlertas] = useState<MiAlerta[]>([]);
  const [eventos, setEventos] = useState<EventoAlerta[]>([]);
  const [sinLeer, setSinLeer] = useState(0);
  const [indicadores, setIndicadores] = useState<IndicadorDisponible[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [abriendoForm, setAbriendoForm] = useState(false);

  // Formulario de alta
  const [ticker, setTicker] = useState("");
  const [timeframe, setTimeframe] = useState<string>("1D");
  const [campo, setCampo] = useState("precio");
  const [operador, setOperador] = useState("mayor_que");
  const [valor, setValor] = useState("");
  const [valorTexto, setValorTexto] = useState("");
  const [nota, setNota] = useState("");
  const [porCorreo, setPorCorreo] = useState(true);
  const [porTelegram, setPorTelegram] = useState(true);
  const [repetir, setRepetir] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const indicadorActual = useMemo(
    () => indicadores.find((i) => i.campo === campo),
    [indicadores, campo],
  );
  const esTexto = indicadorActual?.tipo === "texto";

  const recargar = useCallback(async () => {
    try {
      setError(null);
      const [a, e] = await Promise.all([fetchMisAlertas(), fetchEventosAlertas(30)]);
      setAlertas(a.alertas);
      setEventos(e.eventos);
      setSinLeer(e.sin_leer);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las alertas");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    fetchIndicadores()
      .then((d) => setIndicadores(d.indicadores))
      .catch(() => setIndicadores([]));
    recargar();
    const iv = setInterval(recargar, 60_000);
    return () => clearInterval(iv);
  }, [recargar]);

  // Al cambiar de indicador, ajustar el operador a uno válido para su tipo.
  useEffect(() => {
    if (!indicadorActual) return;
    const validos = indicadorActual.tipo === "texto"
      ? ["igual_a", "cambia_a"]
      : ["mayor_que", "menor_que", "cruza_arriba", "cruza_abajo"];
    if (!validos.includes(operador)) setOperador(validos[0]);
  }, [indicadorActual, operador]);

  async function onCrear() {
    if (!ticker.trim()) {
      setError("Escribe el ticker del activo");
      return;
    }
    setGuardando(true);
    try {
      setError(null);
      await crearAlerta({
        ticker: ticker.trim().toUpperCase(),
        timeframe,
        campo,
        operador,
        valor: esTexto ? null : Number(valor),
        valor_texto: esTexto ? valorTexto.trim() : null,
        nota: nota.trim() || null,
        notify_email: porCorreo,
        notify_telegram: porTelegram,
        repetir,
      });
      setTicker(""); setValor(""); setValorTexto(""); setNota("");
      setAbriendoForm(false);
      await recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la alerta");
    } finally {
      setGuardando(false);
    }
  }

  async function onAccion(fn: () => Promise<unknown>) {
    try {
      await fn();
      await recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Acción fallida");
    }
  }

  async function onVerEventos() {
    if (sinLeer > 0) {
      await marcarEventosLeidos().catch(() => {});
      setSinLeer(0);
    }
  }

  return (
    <section className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/40 p-4">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#2a2418]">Alertas de seguimiento</h3>
          <p className="text-[11px] text-zinc-500">
            Vigiladas en el servidor: avisan aunque cierres el navegador.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAbriendoForm((v) => !v)}
          className="rounded-md border border-blue-500/50 bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100"
        >
          {abriendoForm ? "Cancelar" : "+ Nueva alerta"}
        </button>
      </header>

      {error && (
        <p className="mb-3 rounded-lg border border-red-500/30 bg-red-900/5 px-3 py-2 text-[11px] text-red-400">
          {error}
        </p>
      )}

      {/* ── Alta de alerta ── */}
      {abriendoForm && (
        <div className="mb-4 rounded-lg border border-[#ddd8c4]/70 bg-[var(--background)]/40 p-3">
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-zinc-500">Activo</span>
              <input
                value={ticker}
                onChange={(e) => setTicker(e.target.value.toUpperCase())}
                placeholder="AAPL, BTC-USD, EURUSD=X…"
                className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-zinc-500">Temporalidad</span>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5"
              >
                {TIMEFRAMES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-zinc-500">Qué vigilar</span>
              <select
                value={campo}
                onChange={(e) => setCampo(e.target.value)}
                className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5"
              >
                {indicadores.map((i) => (
                  <option key={i.campo} value={i.campo}>{i.label}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-zinc-500">Condición</span>
              <select
                value={operador}
                onChange={(e) => setOperador(e.target.value)}
                className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5"
              >
                {(esTexto
                  ? ["igual_a", "cambia_a"]
                  : ["mayor_que", "menor_que", "cruza_arriba", "cruza_abajo"]
                ).map((op) => (
                  <option key={op} value={op}>{OPERADOR_LABELS[op]}</option>
                ))}
              </select>
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[10px] text-zinc-500">
                {esTexto ? "Estado (ej. alcista, bajista, BUY…)" : "Valor"}
              </span>
              {esTexto ? (
                <input
                  value={valorTexto}
                  onChange={(e) => setValorTexto(e.target.value)}
                  placeholder="alcista"
                  className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono"
                />
              ) : (
                <input
                  type="number"
                  step="any"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="70"
                  className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono"
                />
              )}
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[10px] text-zinc-500">Nota (opcional)</span>
              <input
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                placeholder="Para qué la pusiste"
                className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-zinc-600">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={porCorreo} onChange={(e) => setPorCorreo(e.target.checked)} />
              Avisar por correo
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={porTelegram} onChange={(e) => setPorTelegram(e.target.checked)} />
              Avisar por Telegram
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={repetir} onChange={(e) => setRepetir(e.target.checked)} />
              Repetir (no desactivar tras avisar)
            </label>
          </div>

          <button
            type="button"
            onClick={onCrear}
            disabled={guardando}
            className="mt-3 rounded-md border border-blue-500/50 bg-blue-50 px-4 py-1.5 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
          >
            {guardando ? "Guardando…" : "Crear alerta"}
          </button>
          <p className="mt-2 text-[10px] text-zinc-500">
            Para recibir avisos en Telegram tienes que vincular tu cuenta una vez, desde tu perfil.
          </p>
        </div>
      )}

      {/* ── Alertas guardadas ── */}
      {cargando ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--panel)]" />
          ))}
        </div>
      ) : alertas.length === 0 ? (
        <p className="rounded-lg border border-[#ddd8c4]/50 bg-[var(--background)]/30 px-3 py-4 text-center text-[11px] text-zinc-500">
          Todavía no tienes alertas. Crea una para que el servidor vigile por ti.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {alertas.map((a) => (
            <li
              key={a.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px] ${
                a.disparada
                  ? "border-emerald-500/30 bg-emerald-900/5"
                  : a.activa
                    ? "border-[#ddd8c4]/60 bg-[var(--background)]/30"
                    : "border-[#ddd8c4]/40 bg-[var(--background)]/10 opacity-60"
              }`}
            >
              <div className="min-w-0 flex-1">
                <span className="font-mono font-bold text-[#2a2418]">{a.ticker}</span>
                <span className="ml-1.5 text-[10px] text-zinc-500">{a.timeframe}</span>
                <span className="ml-2 text-[#8a7a60]">{a.descripcion}</span>
                {a.disparada && a.disparada_at && (
                  <span className="ml-2 text-emerald-500">
                    ✓ disparada {new Date(a.disparada_at).toLocaleString("es-ES")}
                  </span>
                )}
                {a.nota && <p className="text-[10px] text-zinc-500">📝 {a.nota}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="text-[10px] text-zinc-500">
                  {a.notify_email && "✉"} {a.notify_telegram && "✈"}
                </span>
                {a.disparada && (
                  <button
                    type="button"
                    onClick={() => onAccion(() => rearmarAlerta(a.id))}
                    className="rounded border border-[#ddd8c4] px-2 py-0.5 text-[10px] text-[#8a7a60] hover:border-blue-500/40"
                  >
                    Rearmar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAccion(() => alternarAlerta(a.id))}
                  className="rounded border border-[#ddd8c4] px-2 py-0.5 text-[10px] text-[#8a7a60] hover:border-blue-500/40"
                >
                  {a.activa ? "Pausar" : "Activar"}
                </button>
                <button
                  type="button"
                  onClick={() => onAccion(() => borrarAlerta(a.id))}
                  className="rounded border border-red-500/30 px-2 py-0.5 text-[10px] text-red-400 hover:border-red-500/60"
                >
                  Borrar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* ── Historial de disparos ── */}
      {eventos.length > 0 && (
        <details className="mt-4 rounded-lg border border-[#ddd8c4]/60 bg-[var(--background)]/20 px-3 py-2" onToggle={onVerEventos}>
          <summary className="cursor-pointer list-none text-[11px] font-semibold text-zinc-500">
            Historial de avisos ({eventos.length})
            {sinLeer > 0 && (
              <span className="ml-2 rounded-full bg-emerald-600/20 px-2 py-0.5 text-[10px] text-emerald-500">
                {sinLeer} sin leer
              </span>
            )}
          </summary>
          <ul className="mt-2 space-y-1">
            {eventos.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-2 text-[10px] text-zinc-500">
                <span className="min-w-0 flex-1">{e.mensaje}</span>
                <span className="shrink-0 tabular-nums">
                  {new Date(e.creado_at).toLocaleString("es-ES")}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
