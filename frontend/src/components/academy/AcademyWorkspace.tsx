"use client";

import { useState } from "react";
import { BookMarked, FlaskConical } from "lucide-react";
import { FormationDesk } from "@/components/academy/FormationDesk";
import { ReplayLab } from "@/components/academy/ReplayLab";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";
import { CARD_GREY_METAL, COMMUNITY_TAB, TEXT_GOLD_HOVER } from "@/lib/uiClasses";

type AcademyTab = "theory" | "lab";

const TABS: { id: AcademyTab; label: string; short: string; Icon: typeof FlaskConical }[] = [
  { id: "lab", label: "Formación Directa", short: "Directa", Icon: FlaskConical },
  { id: "theory", label: "Temario Trading", short: "Temario", Icon: BookMarked },
];

export function AcademyWorkspace() {
  const [tab, setTab] = useState<AcademyTab>("lab");

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-transparent">
      <header
        className={`pointer-events-none relative shrink-0 overflow-hidden border-b border-[#6e6ea8]/45 ${PL_IMMERSIVE} pr-4 ${CARD_GREY_METAL}`}
      >
        <div className="pointer-events-auto relative z-[2] flex h-[var(--immersive-mark-height)] min-w-0 items-center gap-3">
          <div className="hidden items-center gap-2 sm:flex">
            <span className="avizor-section-mark" aria-hidden />
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#e8e8f4]">
              Academia Avizor
            </p>
          </div>

          <nav
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-lg border border-white/[0.1] bg-black/25 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
            aria-label="Modos de academia"
          >
            {TABS.map(({ id, label, short, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  data-active={active ? "true" : "false"}
                  title={label}
                  className={`${COMMUNITY_TAB} ${TEXT_GOLD_HOVER} inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide sm:px-3 sm:text-[11px] ${
                    active ? "text-amber-50" : "text-zinc-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 opacity-90" strokeWidth={2} />
                  <span className="sm:hidden">{short}</span>
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </nav>

          <p className="ml-auto hidden max-w-[14rem] text-right font-mono text-[10px] font-medium uppercase leading-snug tracking-wider text-zinc-200 md:block">
            Formación directa · temario · interrogatorio
          </p>
        </div>
      </header>
      {tab === "theory" ? <FormationDesk /> : <ReplayLab />}
    </div>
  );
}
