"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { DevTechAvatar } from "@/components/builder/DevTechAvatar";
import {
  APPLY_LABEL,
  adviceFromAi,
  DEV_TECH,
  greetDevTech,
  type DevTechAdvice,
} from "@/components/builder/devTechAssist";
import { askDevTech } from "@/lib/builderApi";

interface ChatLine {
  id: string;
  from: "nico" | "you";
  text: string;
  advice?: DevTechAdvice;
}

interface DevTechPanelProps {
  source: string;
  name: string;
  advice: DevTechAdvice | null;
  lastError: string | null;
  busy: boolean;
  thinking: boolean;
  onApply: (source: string) => void;
  onAdvice: (advice: DevTechAdvice) => void;
}

export function DevTechPanel({
  source,
  name,
  advice,
  lastError,
  busy,
  thinking,
  onApply,
  onAdvice,
}: DevTechPanelProps) {
  const [draft, setDraft] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [lines, setLines] = useState<ChatLine[]>(() => [
    { id: "hi", from: "nico", text: greetDevTech() },
  ]);
  const scroller = useRef<HTMLDivElement>(null);
  const seen = useRef<string | null>(null);

  useEffect(() => {
    if (!advice || seen.current === advice.id) {
      return;
    }
    seen.current = advice.id;
    const text = advice.patchedSource ? `${advice.headline}\n\n${advice.patchedSource}` : advice.body;
    setLines((current) => {
      const keep = current.filter((line) => line.id === "hi" || line.from === "you");
      return [...keep, { id: advice.id, from: "nico", text, advice }];
    });
  }, [advice]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [lines, thinking, chatBusy]);

  async function send() {
    const text = draft.trim();
    if (!text || chatBusy) {
      return;
    }
    setDraft("");
    setChatBusy(true);
    setLines((current) => [...current.filter((line) => line.id === "hi" || line.from === "you"), { id: `you-${Date.now()}`, from: "you", text }]);
    try {
      const ai = await askDevTech({
        source,
        name,
        issues: lastError ? [lastError] : [],
        question: text,
      });
      onAdvice(adviceFromAi(ai.headline, ai.reply, ai.patchedSource));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Groq no respondió.";
      setLines((current) => [
        ...current,
        {
          id: `nico-${Date.now()}`,
          from: "nico",
          text: `No he podido hablar con Groq (${message}). Arranca FastAPI en :8000 y que GROQ_API_KEY esté en backend/.env. Mientras, usa el parche local si lo ves arriba.`,
        },
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  const canFix = Boolean(advice?.patchedSource) && !busy;

  return (
    <section className="flex min-h-0 flex-1">
      <aside className="flex w-[22rem] shrink-0 flex-col border-r border-[#1e222d] bg-gradient-to-b from-[#121826] to-[#0b0e14] px-5 py-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#2962ff]">{DEV_TECH.role}</p>
        <div className="mt-3 overflow-hidden rounded-2xl border border-[#2962ff]/35 shadow-[0_0_40px_rgba(41,98,255,0.22)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={DEV_TECH.avatar}
            alt={`${DEV_TECH.name}, ${DEV_TECH.role}, en la oficina`}
            width={352}
            height={468}
            className="h-[24rem] w-full object-cover object-[center_18%]"
          />
        </div>
        <div className="mt-4 min-w-0">
          <p className="flex items-center gap-2 text-[22px] font-semibold text-white">
            {DEV_TECH.name}
            <span className="h-2.5 w-2.5 rounded-full bg-[#0ecb81] shadow-[0_0_8px_#0ecb81]" />
          </p>
          <p className="mt-1 font-mono text-[11px] leading-4 text-[#848e9c]">{DEV_TECH.tagline}</p>
          <p className="mt-3 text-[13px] leading-5 text-[#c9d1d9]">
            Enchufado a Groq. Si el Pine peta, lo reescribo con plot(), na y style_stepline. Direction no se pinta.
          </p>
        </div>
        <button
          type="button"
          disabled={!canFix}
          onClick={() => advice?.patchedSource && onApply(advice.patchedSource)}
          className="mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-[#0ecb81]/50 bg-[#0ecb81]/15 px-3 font-mono text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0ecb81] hover:bg-[#0ecb81]/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" />
          {busy ? "Compilando…" : APPLY_LABEL}
        </button>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-auto px-5 py-4">
          {lines.map((line) => (
            <article key={line.id} className={`flex gap-3 ${line.from === "you" ? "justify-end" : "items-start"}`}>
              {line.from === "nico" ? <DevTechAvatar size={48} glow /> : null}
              <div
                className={`max-w-[min(40rem,85%)] rounded-2xl px-4 py-3 text-[14px] leading-6 ${
                  line.from === "nico"
                    ? "rounded-tl-md border border-[#1e222d] bg-[#12151c] text-[#eaecef]"
                    : "rounded-tr-md bg-[#2962ff]/20 text-white"
                }`}
              >
                <p className="whitespace-pre-wrap">{line.text}</p>
                {line.advice?.patchedSource ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onApply(line.advice!.patchedSource!)}
                    className="mt-3 inline-flex h-9 items-center gap-2 rounded-md border border-[#0ecb81]/40 bg-[#0ecb81]/10 px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0ecb81]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {APPLY_LABEL}
                  </button>
                ) : null}
              </div>
            </article>
          ))}
          {thinking || chatBusy ? (
            <article className="flex items-start gap-3">
              <DevTechAvatar size={48} glow />
              <p className="rounded-2xl rounded-tl-md border border-[#2962ff]/30 bg-[#12151c] px-4 py-3 font-mono text-[12px] text-[#2962ff]">
                {chatBusy ? "Consultando Groq…" : "Reescribiendo el Pine con la IA…"}
              </p>
            </article>
          ) : null}
        </div>

        <form
          className="flex shrink-0 gap-2 border-t border-[#1e222d] px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Pídeme que te reescriba el Supertrend, un RSI, o pega el error…"
            className="h-11 min-w-0 flex-1 rounded-md border border-[#1e222d] bg-black/40 px-3 font-mono text-[13px] text-white outline-none placeholder:text-[#848e9c] focus:border-[#2962ff]/50"
          />
          <button
            type="submit"
            disabled={chatBusy}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#2962ff]/40 text-[#2962ff] hover:bg-[#2962ff]/15 disabled:opacity-40"
            aria-label="Enviar"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
