"use client";

import { Loader2, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  sendSupportMessage,
  type SupportChatTurn,
} from "@/lib/supportApi";
import { SupportBrandBar } from "@/components/support/SupportBrandBar";
import { SupportContactBlock } from "@/components/support/SupportContactBlock";
import { SupportMetaBlock } from "@/components/support/SupportMetaBlock";
import { CARD_GOLD_METAL, CARD_GREY_METAL } from "@/lib/uiClasses";

const QUICK_PROMPTS = [
  "Problema con mi suscripción o plan",
  "Cobro o factura incorrecta",
  "La plataforma va lenta o da error",
  "No puedo acceder a mi cuenta",
  "Conexión MT5 o broker",
] as const;

const WELCOME: SupportChatTurn = {
  role: "assistant",
  content: "Hola, soy Maya. ¿En qué puedo ayudarte?",
};

function Bubble({ turn }: { turn: SupportChatTurn }) {
  const mine = turn.role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[min(28rem,85%)] rounded-xl px-3 py-2.5 text-[13px] leading-relaxed shadow-sm ${
          mine
            ? "bg-bull/15 text-[#2a2418] ring-1 ring-bull/25"
            : "bg-[var(--panel)] text-[#2a2418] ring-1 ring-[#ddd8c4]/60"
        }`}
      >
        <p className="whitespace-pre-wrap">{turn.content}</p>
      </div>
    </div>
  );
}

export function SupportWorkspace() {
  const [history, setHistory] = useState<SupportChatTurn[]>([WELCOME]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTicket, setLastTicket] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [history, pending]);

  const submit = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || pending) return;
      setError(null);
      setPending(true);
      const userTurn: SupportChatTurn = { role: "user", content: trimmed };
      setHistory((h) => [...h, userTurn]);
      setDraft("");
      try {
        const res = await sendSupportMessage(trimmed, history);
        setHistory((h) => [...h, { role: "assistant", content: res.reply }]);
        if (res.ticket_id) setLastTicket(res.ticket_id);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "No se pudo enviar el mensaje";
        setError(msg);
        setHistory((h) => h.slice(0, -1));
        setDraft(trimmed);
      } finally {
        setPending(false);
      }
    },
    [history, pending],
  );

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto overflow-x-hidden bg-transparent pl-immersive pt-3 sm:pt-4">
      <div className="flex flex-col gap-3 p-4 pb-10 sm:p-5 sm:pl-4">
        <div
          className={`${CARD_GREY_METAL} mx-auto flex w-full max-w-3xl flex-col overflow-hidden lg:max-w-4xl`}
        >
          <SupportBrandBar />

          {lastTicket ? (
            <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-sm text-amber-700">
              Expediente:{" "}
              <span className="font-mono font-semibold text-amber-700">{lastTicket}</span>
            </div>
          ) : null}

          <div
            className={`mx-3 mb-3 mt-2 flex min-h-0 max-h-[min(52vh,26rem)] flex-col overflow-hidden rounded-2xl ${CARD_GOLD_METAL}`}
          >
            <div
              ref={scrollRef}
              className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5 sm:px-4"
              role="log"
              aria-live="polite"
              aria-label="Chat con Maya Santos"
            >
              {history.map((turn, i) => (
                <Bubble key={`${turn.role}-${i}`} turn={turn} />
              ))}
              {pending ? (
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Maya está escribiendo…
                </div>
              ) : null}
            </div>

            <div className="border-t border-[#ddd8c4]/50 bg-[var(--background)] px-3 py-2.5 sm:px-4">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={pending}
                  onClick={() => void submit(q)}
                  className="rounded-full border border-[#ddd8c4] bg-[var(--background)] px-2.5 py-1 text-[10px] font-medium text-[#8a7a60] transition hover:border-[#1a56a0]/30 hover:text-[#2a2418] disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
            {error ? (
              <p className="mb-2 text-xs text-red-400" role="alert">
                {error}
              </p>
            ) : null}
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void submit(draft);
              }}
            >
              <label className="sr-only" htmlFor="support-input">
                Mensaje a soporte
              </label>
              <input
                id="support-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={pending}
                placeholder="Describe tu consulta (pagos, acceso, error de página…)"
                className="min-w-0 flex-1 rounded-xl border border-[#ddd8c4] bg-[var(--background)] px-4 py-2.5 text-sm text-[#2a2418] placeholder:text-[#8a7a60]/60 focus:border-[#1a56a0]/40 focus:outline-none focus:ring-1 focus:ring-[#1a56a0]/30"
                maxLength={2000}
                autoComplete="off"
              />
              <button
                type="submit"
                disabled={pending || !draft.trim()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-bull px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-accent-400 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                Enviar
              </button>
            </form>
            <p className="mt-1.5 text-[10px] text-zinc-600">
              No es asesoramiento financiero. Casos graves generan un expediente interno para
              revisión humana.
            </p>
            </div>
          </div>
        </div>

        <SupportMetaBlock />
        <SupportContactBlock />
      </div>
    </div>
  );
}
