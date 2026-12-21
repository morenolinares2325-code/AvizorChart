"use client";



import Image from "next/image";
import Link from "next/link";
import { Bookmark, LineChart, ArrowLeft, Crown, Loader2, RefreshCw, Send, Sparkles, X, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { sendTelegramSignal } from "@/lib/telegramApi";
import type { MesaAgentProfile } from "@/lib/mesaAgentRoster";
import { captureAppReturnHref, mesaChartPathForTicker } from "@/lib/screenerResultsSession";
import { appendTickerToDefaultWatchlist } from "@/lib/userPortfolios";
import type { MesaFieldContext } from "@/lib/mesaDespachoFields";
import type { DespachoIAResponse } from "@/lib/mesaDespachoApi";
import { mesaSanitizeUserCopy, splitMesaDeliberationConsejo } from "@/lib/mesaDictamenSummary";
import { MesaTecnicoResumen, type TecnicoResult } from "@/components/screener/MesaTecnicoResumen";

export interface TelegramSignalDraft {
  action: "BUY" | "SELL";
  price: string;
  tp: string;
  sl: string;
  note: string;
}

function telegramNumInput(value: number): string {
  if (!Number.isFinite(value)) {
    return "";
  }
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return value.toFixed(2);
  }
  if (abs >= 10) {
    return value.toFixed(2);
  }
  if (abs >= 1) {
    return value.toFixed(4);
  }
  return value.toFixed(6);
}

function buildTelegramDraft(
  ticker: string,
  timeframe: string,
  tecnico: TecnicoResult | null | undefined,
  analisis: string,
  consejo: string,
  analystName: string,
): TelegramSignalDraft {
  const symbol = ticker.trim().toUpperCase() || "—";
  if (!tecnico) {
    const snippet = (consejo || analisis).replace(/\s+/g, " ").trim().slice(0, 220);
    return {
      action: "BUY",
      price: "",
      tp: "",
      sl: "",
      note: [analystName, snippet, `TF ${timeframe}`].filter(Boolean).join(" · "),
    };
  }
  const action: "BUY" | "SELL" = tecnico.accion === "SELL" ? "SELL" : "BUY";
  const e = tecnico.ejecucion;
  const entrada = Number.isFinite(e.entrada) ? e.entrada : tecnico.precio;
  const resumenIa = consejo || analisis.replace(/\s+/g, " ").trim().slice(0, 200);
  const noteParts = [
    analystName ? `${analystName}` : null,
    resumenIa || null,
    `${symbol} · TF ${timeframe}`,
    `${tecnico.accion} · ${tecnico.modalidad}`,
    tecnico.estado_visual ? tecnico.estado_visual : null,
    tecnico.patron ? `Patrón: ${tecnico.patron}` : null,
    Number.isFinite(e.ratio_rb) ? `R:R 1:${e.ratio_rb.toFixed(1)}` : null,
  ].filter(Boolean);
  return {
    action,
    price: telegramNumInput(entrada),
    tp: telegramNumInput(e.tp1),
    sl: telegramNumInput(e.sl),
    note: noteParts.join(" · ").slice(0, 480),
  };
}

/** Modal compacto para enviar una señal de trading a Telegram */
function TelegramSignalModal({
  ticker,
  draft,
  onClose,
}: {
  ticker: string;
  draft: TelegramSignalDraft;
  onClose: () => void;
}) {
  const [action, setAction] = useState<"BUY" | "SELL">(draft.action);
  const [price, setPrice] = useState(draft.price);
  const [tp, setTp] = useState(draft.tp);
  const [sl, setSl] = useState(draft.sl);
  const [note, setNote] = useState(draft.note);
  const [orderType, setOrderType] = useState<"market" | "pending">("market");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    setAction(draft.action);
    setPrice(draft.price);
    setTp(draft.tp);
    setSl(draft.sl);
    setNote(draft.note);
    setResult(null);
  }, [draft]);

  async function handleSend() {
    const priceNum = parseFloat(price);
    if (!price || isNaN(priceNum)) return;
    setSending(true);
    setResult(null);
    try {
      await sendTelegramSignal({
        action,
        orderType,
        symbol: ticker.toUpperCase(),
        price: priceNum,
        tp: tp ? parseFloat(tp) : null,
        sl: sl ? parseFloat(sl) : null,
        note: note.trim() || undefined,
      });
      setResult({ ok: true, msg: "✅ Señal enviada a Telegram" });
      setTimeout(onClose, 1800);
    } catch (err) {
      setResult({ ok: false, msg: err instanceof Error ? err.message : "Error al enviar" });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#6e6ea8]/60 bg-[#0d0c14] shadow-[0_24px_64px_rgba(0,0,0,0.7)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-2">
            <Send className="h-4 w-4 text-[#2AABEE]" />
            <h3 className="text-sm font-semibold text-zinc-100">Enviar señal · Telegram</h3>
            <span className="font-mono text-xs font-bold text-[#00ff87]">{ticker.toUpperCase()}</span>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-500 hover:text-zinc-200 transition">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <p className="border-b border-white/[0.06] px-5 py-2.5 text-[11px] leading-snug text-zinc-500">
          Pre-relleno con el motor técnico y el dictamen del despacho. Ajusta lo que necesites y envía.
        </p>

        <div className="space-y-4 px-5 py-5">
          {/* BUY / SELL toggle */}
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Dirección</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAction("BUY")}
                className={`flex-1 rounded-xl border py-2.5 text-sm font-bold transition ${
                  action === "BUY"
                    ? "border-emerald-400/60 bg-emerald-900/50 text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.2)]"
                    : "border-white/10 bg-white/[0.04] text-zinc-400 hover:border-emerald-500/30 hover:text-emerald-400"
                }`}
              >
                🟢 COMPRA
              </button>
              <button
                type="button"
                onClick={() => setAction("SELL")}
                className={`flex-1 rounded-xl border py-2.5 text-sm font-bold transition ${
                  action === "SELL"
                    ? "border-red-400/60 bg-red-900/50 text-red-300 shadow-[0_0_16px_rgba(248,113,113,0.2)]"
                    : "border-white/10 bg-white/[0.04] text-zinc-400 hover:border-red-500/30 hover:text-red-400"
                }`}
              >
                🔴 VENTA
              </button>
            </div>
          </div>

          {/* Market / Pending */}
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Tipo de orden</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOrderType("market")}
                className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition ${
                  orderType === "market"
                    ? "border-zinc-400/60 bg-zinc-700/60 text-zinc-100"
                    : "border-white/10 bg-white/[0.04] text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Market
              </button>
              <button
                type="button"
                onClick={() => setOrderType("pending")}
                className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition ${
                  orderType === "pending"
                    ? "border-amber-400/60 bg-amber-900/40 text-amber-200"
                    : "border-white/10 bg-white/[0.04] text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Pending
              </button>
            </div>
          </div>

          {/* Price */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              Precio de entrada <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              step="any"
              min="0"
              placeholder="ej. 185.50"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#6e6ea8]/50 bg-[#1a1a2e] px-3 py-2.5 font-mono text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/20"
            />
          </div>

          {/* TP / SL row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-emerald-500/80">
                Take Profit
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="opcional"
                value={tp}
                onChange={(e) => setTp(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-emerald-500/25 bg-[#1a1a2e] px-3 py-2.5 font-mono text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-emerald-400/50 focus:ring-1 focus:ring-emerald-400/15"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-red-500/80">
                Stop Loss
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="opcional"
                value={sl}
                onChange={(e) => setSl(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-red-500/25 bg-[#1a1a2e] px-3 py-2.5 font-mono text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-red-400/50 focus:ring-1 focus:ring-red-400/15"
              />
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              Nota (opcional)
            </label>
            <textarea
              rows={3}
              maxLength={480}
              placeholder="Comentario de la señal para Telegram…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1.5 w-full resize-y rounded-xl border border-[#6e6ea8]/50 bg-[#1a1a2e] px-3 py-2.5 text-sm leading-snug text-zinc-100 placeholder-zinc-600 outline-none focus:border-[#2AABEE]/50 focus:ring-1 focus:ring-[#2AABEE]/20"
            />
          </div>

          {/* Result feedback */}
          {result ? (
            <p className={`rounded-lg px-3 py-2 text-sm font-medium ${result.ok ? "bg-emerald-900/30 text-emerald-300" : "bg-red-900/30 text-red-300"}`}>
              {result.msg}
            </p>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex gap-2 border-t border-white/[0.07] px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-zinc-700 bg-zinc-800/60 py-2.5 text-sm font-semibold text-zinc-300 transition hover:bg-zinc-700/60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={sending || !price}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#2AABEE]/50 bg-[#2AABEE]/15 py-2.5 text-sm font-bold text-[#2AABEE] shadow-[0_0_20px_rgba(42,171,238,0.15)] transition hover:bg-[#2AABEE]/25 disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Enviar señal
          </button>
        </div>
      </div>
    </div>
  );
}


/** Sección individual del trabajador: posicionamiento operativo en el activo. */
export function AgentDespachoSection({
  profile,
  slot,
  dictamen,
  ticker,
  timeframe,
  fieldContext: _fieldContext,
  iaLive,
  loadingIa,
  iaError,
  onRefresh,
  onBack,
  teamStrip,
  onSelectSlot,
  tecnico,
}: {
  profile: MesaAgentProfile;
  slot: string;
  dictamen: string;
  ticker: string;
  timeframe: string;
  fieldContext: MesaFieldContext | null;
  iaLive?: DespachoIAResponse | null;
  loadingIa?: boolean;
  iaError?: string | null;
  onRefresh?: () => void;
  onBack: () => void;
  teamStrip: MesaAgentProfile[];
  onSelectSlot: (slot: string) => void;
  tecnico?: TecnicoResult | null;
}) {
  const isDirector = profile.isDirector === true;
  const router = useRouter();
  const [showTelegramModal, setShowTelegramModal] = useState(false);
  const [botRisk, setBotRisk]               = useState("1.0");
  const [botLoading, setBotLoading]         = useState(false);
  void _fieldContext;
  void slot;
  void dictamen;
  void botRisk;
  void setBotRisk;
  void botLoading;
  void setBotLoading;
  const rawAnalisis = iaLive?.dictamen ? mesaSanitizeUserCopy(iaLive.dictamen) : "";
  const { cuerpo: analisis, consejo } = splitMesaDeliberationConsejo(rawAnalisis);
  const telegramDraft = useMemo(
    () => buildTelegramDraft(ticker, timeframe, tecnico, analisis, consejo ?? "", profile.name),
    [ticker, timeframe, tecnico, analisis, consejo, profile.name],
  );

  return (
    <>
    {showTelegramModal ? (
      <TelegramSignalModal
        ticker={ticker}
        draft={telegramDraft}
        onClose={() => setShowTelegramModal(false)}
      />
    ) : null}

    <section
      id={`despacho-${slot}`}
      className="relative overflow-hidden rounded-2xl"
      style={{ border: "1px solid var(--border)", background: "var(--background)" }}
      aria-labelledby="despacho-heading"
    >
      {/* ── BARRA SUPERIOR: miniaturas circulares del equipo ── */}
      <div
        className="flex items-center gap-1 overflow-x-auto px-4 py-3 scrollbar-thin"
        style={{ borderBottom: "1px solid var(--border)", background: "var(--panel)" }}
      >
        <span className="mr-2 shrink-0 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
          Equipo
        </span>
        {teamStrip.map((member) => {
          const active = member.id === slot;
          return (
            <button
              key={member.id}
              type="button"
              title={member.name}
              onClick={() => onSelectSlot(member.id)}
              className="group flex shrink-0 flex-col items-center gap-1 px-1 transition"
            >
              <span
                className="relative block h-10 w-10 overflow-hidden rounded-full transition-all"
                style={{
                  border: active
                    ? "2.5px solid var(--gold)"
                    : `2px solid ${member.color}55`,
                  boxShadow: active ? "0 0 0 3px rgba(184,134,11,0.18)" : "none",
                }}
              >
                <Image
                  src={member.photo}
                  alt={member.name}
                  fill
                  className="object-cover object-center"
                  sizes="40px"
                />
              </span>
              <span
                className="max-w-[3.5rem] truncate text-center text-[9px] font-semibold leading-tight"
                style={{ color: active ? "var(--gold)" : "var(--muted)" }}
              >
                {member.name.split(" ")[0]}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── CUERPO PRINCIPAL: foto | análisis | operativa ── */}
      <div className="flex min-h-[min(80vh,48rem)] flex-col lg:flex-row lg:items-stretch">

        {/* ── COLUMNA IZQUIERDA: foto del analista ── */}
        <aside
          className="flex shrink-0 flex-col items-center px-5 py-6 lg:w-72 lg:py-8"
          style={{
            borderRight: "1px solid var(--border)",
            background: isDirector
              ? "linear-gradient(160deg,#fdf8ed,var(--panel) 70%,#fef5d4)"
              : "var(--panel)",
          }}
        >
          {/* Badge rol */}
          <div className="mb-3 flex flex-col items-center text-center">
            <div
              className="mb-2 flex h-9 w-9 items-center justify-center rounded-full border"
              style={{
                borderColor: isDirector ? "#b8860b88" : `${profile.color}66`,
                background: isDirector ? "rgba(184,134,11,0.12)" : `${profile.color}18`,
              }}
            >
              {isDirector ? (
                <Crown className="h-4.5 w-4.5" style={{ color: "#b8860b" }} />
              ) : (
                <Sparkles className="h-4.5 w-4.5" style={{ color: profile.color }} />
              )}
            </div>
            <h2
              id="despacho-heading"
              className="text-base font-bold leading-tight"
              style={{ color: "var(--foreground)" }}
            >
              {profile.name}
            </h2>
            <p
              className="mt-0.5 text-[12px] font-medium"
              style={{ color: isDirector ? "#b8860b" : "var(--muted)" }}
            >
              {profile.role}
            </p>
            <p className="mt-1.5 font-mono text-[11px]" style={{ color: "var(--accent)" }}>
              {ticker.toUpperCase()} · {timeframe}
            </p>
          </div>

          {/* Foto grande con fondo claro */}
          <div
            className="relative w-full overflow-hidden rounded-2xl"
            style={{
              aspectRatio: "3/4",
              border: `3px solid ${isDirector ? "#b8860b88" : profile.color + "88"}`,
              boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
              background: "var(--panel)",
            }}
          >
            <Image
              src={profile.despachoPhoto ?? profile.photo}
              alt={`Despacho de ${profile.name}`}
              fill
              className="object-cover object-center"
              sizes="(max-width:1024px) 70vw, 288px"
              priority
            />

          </div>
        </aside>

        {/* ── COLUMNA CENTRAL + DERECHA (2 paneles iguales) ── */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Botonera */}
          <div
            className="flex flex-wrap gap-2 px-4 py-3"
            style={{ borderBottom: "1px solid var(--border)" }}
          >
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold transition"
              style={{
                borderColor: "var(--border)",
                background: "var(--panel)",
                color: "var(--foreground)",
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver a la Mesa
            </button>
            {onRefresh ? (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loadingIa}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold transition disabled:opacity-50"
                style={{
                  borderColor: "var(--gold)55",
                  background: "rgba(184,134,11,0.08)",
                  color: "var(--gold)",
                }}
              >
                {loadingIa ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Actualizar
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => { appendTickerToDefaultWatchlist(ticker); router.push("/cartera"); }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold transition"
              style={{
                borderColor: "var(--accent)44",
                background: "rgba(26,86,160,0.07)",
                color: "var(--accent)",
              }}
            >
              <Bookmark className="h-3.5 w-3.5" />
              Lista de Seguimiento
            </button>
            <Link
              href={mesaChartPathForTicker(ticker)}
              onClick={() => captureAppReturnHref()}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold transition"
              style={{
                borderColor: "var(--bull)44",
                background: "rgba(26,122,64,0.07)",
                color: "var(--bull)",
              }}
            >
              <LineChart className="h-3.5 w-3.5" />
              Ver Gráfico
            </Link>
          </div>

          {/* Dos columnas equitativas: Análisis | Operativa */}
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">

            {/* Panel Análisis del agente */}
            <div
              className="flex min-w-0 flex-1 flex-col p-4 sm:p-5"
              style={{ borderRight: "1px solid var(--border)" }}
            >
              <p
                className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]"
                style={{ color: "var(--muted)" }}
              >
                Análisis · {profile.name.split(" ")[0]}
              </p>

              <div
                className="flex-1 overflow-y-auto rounded-xl p-4"
                style={{
                  background: "var(--panel)",
                  border: "1px solid var(--border)",
                }}
              >
                {loadingIa ? (
                  <div className="flex items-center gap-2 text-sm" style={{ color: "var(--muted)" }}>
                    <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--gold)" }} />
                    Redactando…
                  </div>
                ) : analisis || consejo ? (
                  <div className="space-y-3">
                    {analisis ? (
                      <p
                        className="whitespace-pre-wrap text-[14px] leading-[1.6]"
                        style={{ color: "var(--foreground)" }}
                      >
                        {analisis}
                      </p>
                    ) : null}
                    {consejo ? (
                      <div
                        className="rounded-lg px-3 py-2.5"
                        style={{
                          border: "1px solid rgba(184,134,11,0.3)",
                          background: "rgba(184,134,11,0.07)",
                        }}
                      >
                        <p
                          className="text-[10px] font-semibold uppercase tracking-[0.14em]"
                          style={{ color: "var(--gold)" }}
                        >
                          Consejo de deliberación
                        </p>
                        <p
                          className="mt-1 text-[14px] font-medium leading-snug"
                          style={{ color: "var(--foreground)" }}
                        >
                          {consejo}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-[14px]" style={{ color: "var(--muted)" }}>
                    Preparando informe…
                  </p>
                )}
                {iaError ? (
                  <p className="mt-3 text-xs" style={{ color: "var(--bear)" }}>
                    {iaError.replace(/motor ia[^.]*\./gi, "El analista no pudo actualizar el informe ahora.")}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Panel Operativa */}
            <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
              <p
                className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]"
                style={{ color: "var(--muted)" }}
              >
                Operativa · {ticker.toUpperCase()}
              </p>

              <div className="flex-1 overflow-y-auto">
                {tecnico ? (
                  <MesaTecnicoResumen data={tecnico} timeframe={timeframe} embedded />
                ) : (
                  <div
                    className="flex h-32 items-center justify-center rounded-xl text-sm"
                    style={{
                      border: "1px dashed var(--border)",
                      color: "var(--muted)",
                    }}
                  >
                    Sin datos operativos
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Aviso de riesgo — visible, no solo en la letra pequeña del footer */}
          <p
            className="border-t px-4 py-2 text-[10px] leading-snug sm:px-5"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
          >
            Contenido informativo y formativo, no es asesoramiento de inversión. El rendimiento
            pasado no garantiza resultados futuros. Operar conlleva riesgo de pérdida.
          </p>
        </div>
      </div>
    </section>
    </>
  );
}
