import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bot, Download } from "lucide-react";
import { CARD_HOME_COOKIE } from "@/lib/uiClasses";

const MT5_EA_DOWNLOAD = "/downloads/AvizorBot.mq5";

const HIGHLIGHTS = [
  "Seguimiento de señales y desk de analistas en panel web",
  "Scanner multi-timeframe con reglas de cuentas de fondeo",
  "Ejecución automática en MetaTrader 5 vía EA MQL5",
] as const;

/** Tarjeta interior de la sección 02 AvizorBOT en el landing. */
export function AvizorBotHomePromo() {
  return (
    <article
      className={`group relative mt-10 overflow-hidden rounded-2xl p-6 backdrop-blur-sm sm:p-8 ${CARD_HOME_COOKIE}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 top-0 h-56 w-56 rounded-full bg-[#00E5A0]/[0.07] blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-12 bottom-0 h-48 w-48 rounded-full bg-[#7EB2FF]/[0.08] blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[.035] to-transparent transition-transform duration-500 group-hover:translate-x-full"
      />
      <div className="relative z-[1] grid gap-8 lg:grid-cols-[minmax(0,260px)_1fr] lg:items-center lg:gap-10">
        <div className="mx-auto w-full max-w-[260px] lg:mx-0">
          <div className="overflow-hidden rounded-xl border border-[#00E5A0]/25 bg-[#080c12]/90 shadow-[0_0_32px_rgba(0,229,160,0.12)]">
            <Image
              src="/brand/avizorbot-landing.jpg"
              alt="AvizorBOT — robot de trading MQL5"
              width={520}
              height={520}
              className="h-auto w-full object-cover"
            />
          </div>
          <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            EA nativo · MQL5
          </p>
        </div>

        <div className="min-w-0 text-center lg:text-left">
          <p className="text-sm leading-relaxed text-zinc-400 sm:text-[15px]">
            Conecta la mesa, el scanner y el seguimiento por analistas con tu terminal MT5. El
            Expert Advisor ejecuta las reglas del panel: timeframes, límites de fondeo y activos en
            seguimiento.
          </p>

          <ul className="mt-5 space-y-2 text-left text-sm text-zinc-400">
            {HIGHLIGHTS.map((line) => (
              <li key={line} className="flex items-start gap-2">
                <Bot className="mt-0.5 h-4 w-4 shrink-0 text-[#00E5A0]" strokeWidth={2.25} aria-hidden />
                <span>{line}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Link
              href="/avizorbot"
              className="inline-flex items-center gap-2 rounded-full border border-[#00E5A0]/45 bg-gradient-to-b from-[#0a2a22] to-[#071a14] px-5 py-2.5 text-sm font-bold text-[#8dffd0] shadow-[0_0_20px_rgba(0,229,160,0.15)] transition hover:border-[#00E5A0]/70 hover:shadow-[0_0_28px_rgba(0,229,160,0.28)]"
            >
              Abrir panel
              <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
            </Link>
            <a
              href={MT5_EA_DOWNLOAD}
              download="AvizorBot.mq5"
              className="inline-flex items-center gap-2 rounded-full border border-[#7EB2FF]/45 bg-gradient-to-b from-[#1a3358] to-[#0f1f38] px-5 py-2.5 text-sm font-bold text-[#c8e4ff] shadow-[0_0_18px_rgba(126,178,255,0.12)] transition hover:border-[#9ec9ff]"
            >
              <Download className="h-4 w-4 text-[#7EB2FF]" strokeWidth={2.25} />
              Descargar EA MQL5
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}