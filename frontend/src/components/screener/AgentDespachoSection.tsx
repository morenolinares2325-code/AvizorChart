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
import { CARD_GOLD_METAL } from "@/lib/uiClasses";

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
  const rawAnalisis = iaLive?.dictamen ? mesaSanitizeUserCopy(iaLive.dictamen) : "";
  const { cuerpo: analisis, consejo } = splitMesaDeliberationConsejo(rawAnalisis);
  const telegramDraft = useMemo(
    () => buildTelegramDraft(ticker, timeframe, tecnico, analisis, consejo, profile.name),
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
      className="relative min-h-[min(88vh,54rem)] overflow-hidden rounded-2xl border border-[#6e6ea8]/40"
      aria-labelledby="despacho-heading"
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: "#121018",
          backgroundImage: `
            radial-gradient(ellipse 65% 55% at 15% 15%, ${profile.color}28, transparent 52%),
            radial-gradient(ellipse 50% 40% at 90% 85%, ${profile.color}12, transparent),
            linear-gradient(168deg, #1a1510 0%, #0d0c12 42%, #08080c 100%)
          `,
        }}
      />

      <div className="relative border-b border-white/[0.06] bg-black/35 px-4 py-3">
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
          Cambiar despacho
        </p>
        <div className="flex gap-2.5 overflow-x-auto pb-1.5 pt-0.5 scrollbar-thin">
          {teamStrip.map((member) => {
            const active = member.id === slot;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => onSelectSlot(member.id)}
                className={`flex shrink-0 flex-col items-center gap-1.5 rounded-xl border px-2.5 py-2.5 transition ${
                  active
                    ? "border-amber-400/60 bg-amber-950/40 shadow-[0_0_0_1px_rgba(251,191,36,0.35)]"
                    : "border-white/12 bg-white/[0.04] hover:border-amber-500/30 hover:bg-white/[0.07]"
                }`}
                style={{ minWidth: "5.75rem" }}
              >
                <span
                  className="relative block h-14 w-14 overflow-hidden rounded-lg border-2 shadow-md"
                  style={{ borderColor: active ? "#fbbf24aa" : `${member.color}88` }}
                >
                  <Image
                    src={member.despachoPhoto ?? member.photo}
                    alt=""
                    fill
                    className="object-cover object-center"
                    sizes="56px"
                  />
                </span>
                <span className="max-w-[5.5rem] truncate text-center text-[11px] font-semibold leading-tight text-zinc-100">
                  {member.name.split(" ")[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative flex min-h-[min(72vh,40rem)] flex-col lg:min-h-[calc(88vh-5rem)] lg:flex-row lg:items-stretch">
        <aside
          className={`flex shrink-0 flex-col items-center border-b px-4 py-6 lg:w-[22.5rem] lg:border-b-0 lg:border-r lg:px-6 lg:py-8 ${
            isDirector ? "border-amber-500/20 bg-black/20" : "border-white/[0.06]"
          }`}
        >
          <div className="mb-4 w-full max-w-[19.5rem] text-center lg:max-w-none">
            <div
              className={`mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full border ${
                isDirector ? "border-amber-400/50 bg-amber-950/40" : "border-white/15 bg-white/[0.06]"
              }`}
            >
              {isDirector ? (
                <Crown className="h-5 w-5 text-amber-400" />
              ) : (
                <Sparkles className="h-5 w-5" style={{ color: profile.color }} />
              )}
            </div>
            <h2 id="despacho-heading" className="text-lg font-semibold tracking-tight text-zinc-50 sm:text-xl">
              {profile.name}
            </h2>
            <p className={`mt-1 text-sm ${isDirector ? "text-amber-200/75" : "text-zinc-400"}`}>{profile.role}</p>
            <p className="mt-2 font-mono text-[11px] text-accent-400/95">
              {ticker.toUpperCase()} · {timeframe}
            </p>
          </div>
          <div
            className={`relative aspect-[3/4] w-full max-w-[19.5rem] overflow-hidden rounded-2xl border-[3px] shadow-[0_24px_56px_rgba(0,0,0,0.55)] lg:max-w-none ${
              isDirector ? "border-amber-500/60" : ""
            }`}
            style={{ borderColor: isDirector ? undefined : `${profile.color}99` }}
          >
            <Image
              src={profile.despachoPhoto ?? profile.photo}
              alt={`Despacho de ${profile.name}`}
              fill
              className="object-cover object-center"
              sizes="(max-width: 1024px) 80vw, 320px"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
          </div>
        </aside>

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col p-3 sm:p-4">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
              <div className={`${CARD_GOLD_METAL} w-full max-w-2xl rounded-2xl border border-amber-500/45 bg-gradient-to-br from-[#1c1a14] to-[#121018] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.4)]`}>
                {loadingIa ? (
                  <div className="flex items-center gap-2 text-[15px] text-zinc-400">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-400/90" />
                    Redactando…
                  </div>
                ) : analisis || consejo ? (
                  <div className="space-y-3">
                    {analisis ? (
                      <p className="whitespace-pre-wrap text-[15px] leading-[1.55] text-zinc-50 sm:text-base">{analisis}</p>
                    ) : null}
                    {consejo ? (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-200/80">
                          Consejo de deliberación
                        </p>
                        <p className="mt-1 text-[15px] font-medium leading-snug text-amber-50/95 sm:text-base">{consejo}</p>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-[15px] text-zinc-500">Preparando informe…</p>
                )}
              </div>
              {iaError ? (
                <p className="mt-2 max-w-2xl text-xs text-amber-300/90">
                  {iaError.replace(/motor ia[^.]*\./gi, "El analista no pudo actualizar el informe ahora.")}
                </p>
              ) : null}

              <div className="mt-4 flex w-full max-w-2xl flex-col gap-2.5 sm:flex-row sm:items-stretch">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-zinc-400/40 bg-zinc-900/60 px-4 text-sm font-semibold text-zinc-100 shadow-[0_0_22px_rgba(228,228,231,0.12)] transition hover:border-zinc-300/55 hover:bg-zinc-800/70"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  Volver a la Mesa
                </button>
                {onRefresh ? (
                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={loadingIa}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-amber-400/55 bg-amber-950/45 px-4 text-sm font-semibold text-amber-50 shadow-[0_0_28px_rgba(251,191,36,0.22)] transition hover:border-amber-300/70 hover:bg-amber-950/65 disabled:opacity-50"
                  >
                    {loadingIa ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <RefreshCw className="h-4 w-4 shrink-0" />}
                    Actualizar
                  </button>
                ) : null}
              
                <button
                  type="button"
                  onClick={() => { appendTickerToDefaultWatchlist(ticker); router.push("/cartera"); }}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-sky-500/40 bg-sky-950/30 px-4 text-sm font-semibold text-sky-200 shadow-[0_0_22px_rgba(14,165,233,0.15)] transition hover:border-sky-400/55 hover:bg-sky-950/50"
                >
                  <Bookmark className="h-4 w-4 shrink-0" />
                  Lista de Seguimiento
                </button>
                <Link
                  href={mesaChartPathForTicker(ticker)}
                  onClick={() => captureAppReturnHref()}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-emerald-400/50 bg-emerald-950/40 px-4 text-sm font-semibold text-emerald-50 shadow-[0_0_28px_rgba(52,211,153,0.2)] transition hover:border-emerald-300/65 hover:bg-emerald-950/55"
                >
                  <LineChart className="h-4 w-4 shrink-0" />
                  Ver Gráfico
                </Link>
              </div>


              {tecnico ? (
                <MesaTecnicoResumen data={tecnico} timeframe={timeframe} embedded />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
    </>
  );
}
