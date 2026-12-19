"use client";

import { useEffect, useState } from "react";
import { HOME_SECTION_NAV } from "@/components/home/homeSections";
import { TEXT_GOLD_HOVER } from "@/lib/uiClasses";

const OBSERVE_IDS = ["hero", ...HOME_SECTION_NAV.map((s) => s.id)];

export function HomeScrollSpine() {
  const [active, setActive] = useState<string>("hero");

  useEffect(() => {
    const elements = OBSERVE_IDS.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const top = visible[0]?.target.id;
        if (top) setActive(top);
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0, 0.12, 0.35, 0.6] },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 md:flex lg:right-5"
      aria-label="Secciones del inicio"
    >
      <a
        href="#hero"
        className={`group flex items-center justify-end gap-2 rounded-full py-1 pl-2 pr-1 transition ${
          active === "hero" ? "opacity-100" : "opacity-45 hover:opacity-80"
        }`}
      >
        <span
          className={`max-w-0 overflow-hidden whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-zinc-400 transition-all group-hover:max-w-[8rem] group-focus-visible:max-w-[8rem] ${TEXT_GOLD_HOVER} ${
            active === "hero" ? "text-accent-400" : ""
          }`}
        >
          Inicio
        </span>
        <span
          className={`h-2 w-2 rounded-full ring-2 ring-offset-2 ring-offset-zinc-950 transition ${
            active === "hero" ? "bg-bull ring-bull/40" : "bg-zinc-600 ring-transparent"
          }`}
        />
      </a>
      {HOME_SECTION_NAV.map((item) => {
        const on = active === item.id;
        return (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`group flex items-center justify-end gap-2 rounded-full py-1 pl-2 pr-1 transition ${
              on ? "opacity-100" : "opacity-45 hover:opacity-80"
            }`}
          >
            <span
              className={`max-w-0 overflow-hidden whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-zinc-400 transition-all group-hover:max-w-[9rem] group-focus-visible:max-w-[9rem] ${TEXT_GOLD_HOVER} ${
                on ? "text-accent-400" : ""
              }`}
            >
              {item.title}
            </span>
            <span
              className={`h-2 w-2 rounded-full ring-2 ring-offset-2 ring-offset-zinc-950 transition ${
                on ? "bg-bull ring-bull/40" : "bg-zinc-600 ring-transparent"
              }`}
            />
          </a>
        );
      })}
    </nav>
  );
}
