import Image from "next/image";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/footerContent";
import { TEXT_GOLD_HOVER } from "@/lib/uiClasses";

/** Cabecera del chat: Maya grande · datos en el centro · logo de marca. */
export function SupportBrandBar() {
  return (
    <div
      className="flex flex-col gap-4 border-b border-white/[0.08] bg-[#252538]/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-5"
      role="banner"
    >
      <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-6">
        <div className="relative h-40 w-40 shrink-0 overflow-hidden rounded-2xl border border-white/10 shadow-[0_10px_32px_rgba(0,0,0,0.45)] sm:h-48 sm:w-48 md:h-52 md:w-52">
          <Image
            src="/team/maya-santos.jpg"
            alt="Maya Santos"
            fill
            className="object-cover object-top"
            sizes="(max-width:640px) 160px, 208px"
            priority
          />
        </div>

        <div className="min-w-0 flex-1 py-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#d0d4f8]">
            Atención al usuario
          </p>
          <h1 className="mt-1 text-xl font-bold leading-tight text-zinc-50 sm:text-2xl">Maya Santos</h1>
          <p className="mt-0.5 text-sm font-medium text-zinc-300">Customer Support</p>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="mt-2 inline-flex items-center text-sm text-accent-400 hover:text-accent-300 hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>

        <Link
          href="/"
          className="group hidden shrink-0 flex-col items-center gap-1 sm:flex"
          title="Ir al inicio"
          aria-label="AvizorChart.dev — inicio"
        >
          <span className="flex h-40 items-center md:h-52">
            <Image
              src="/brand/avizor-mark.png?v=3"
              alt=""
              width={80}
              height={88}
              className="h-[72%] w-auto max-h-full object-contain opacity-90 transition group-hover:opacity-100 group-hover:drop-shadow-[0_0_12px_rgba(208,212,248,0.55)]"
            />
          </span>
          <span className="text-center text-[13px] font-semibold leading-tight text-zinc-100">
            AvizorChart
            <span className="text-[#C8CCF0]/75">.dev</span>
          </span>
        </Link>
      </div>

      <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-2">
        <Link
          href="/"
          className="group flex items-center gap-2 sm:hidden"
          title="Ir al inicio"
        >
          <Image
            src="/brand/avizor-mark.png?v=3"
            alt=""
            width={40}
            height={44}
            className="h-10 w-auto object-contain opacity-90"
          />
          <span className="text-sm font-semibold text-zinc-100">
            AvizorChart<span className="text-[#C8CCF0]/75">.dev</span>
          </span>
        </Link>
        <Link
          href="/comunidad"
          className={`shrink-0 text-xs text-zinc-500 ${TEXT_GOLD_HOVER}`}
        >
          Comunidad →
        </Link>
      </div>
    </div>
  );
}
