"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, Images } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  EVENT_GALLERY_SLIDES,
  type EventGallerySlide,
} from "@/lib/eventsGalleryData";
import { CARD_GOLD_METAL, TEXT_GOLD_METAL } from "@/lib/uiClasses";

const GAP_PX = 8;

const TAG_CLASS: Record<EventGallerySlide["tag"], string> = {
  Expo: "border-sky-500/30 bg-sky-500/10 text-sky-100/90",
  Patrocinio: "border-emerald-500/30 bg-emerald-500/10 text-emerald-100/90",
  Marca: "border-violet-500/30 bg-violet-500/10 text-violet-100/90",
  "Wall Street": "border-amber-500/30 bg-amber-500/10 text-amber-100/90",
};

function useVisibleSlides(): number {
  const [visible, setVisible] = useState(1);

  useEffect(() => {
    const update = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) setVisible(3);
      else if (window.matchMedia("(min-width: 640px)").matches) setVisible(2);
      else setVisible(1);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return visible;
}

export function EventsGalleryCarousel() {
  const total = EVENT_GALLERY_SLIDES.length;
  const visible = useVisibleSlides();
  const maxIndex = Math.max(0, total - visible);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [slideStepPx, setSlideStepPx] = useState(0);
  const [slideWidthPx, setSlideWidthPx] = useState(0);

  useEffect(() => {
    setIndex((i) => Math.min(i, maxIndex));
  }, [maxIndex]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const measure = () => {
      const w = el.clientWidth;
      const slideW = (w - GAP_PX * (visible - 1)) / visible;
      setSlideWidthPx(slideW);
      setSlideStepPx(slideW + GAP_PX);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [visible]);

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => {
        const next = i + delta;
        if (next < 0) return maxIndex;
        if (next > maxIndex) return 0;
        return next;
      });
    },
    [maxIndex],
  );

  useEffect(() => {
    if (paused || total < 2) return;
    const t = window.setInterval(() => go(1), 4500);
    return () => window.clearInterval(t);
  }, [go, paused, total]);

  return (
    <div className="mt-8" id="eventos-galeria">
      <div
        className={`relative overflow-hidden rounded-2xl bg-white/[.03] px-4 py-8 sm:px-8 sm:py-10 ${CARD_GOLD_METAL}`}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
      >
        <div
          aria-hidden
          className="mx-auto mb-4 h-[3px] w-12 rounded-full"
          style={{ background: "linear-gradient(90deg,var(--gold),rgba(184,134,11,0.15))" }}
        />
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] ${TEXT_GOLD_METAL}`}>
              <Images className="h-3.5 w-3.5 opacity-80" strokeWidth={2.25} aria-hidden />
              Eventos
            </p>
            <h3 className="mt-2 text-lg font-bold tracking-tight text-[#2a2418] sm:text-xl">
              Galería y anuncios
            </h3>
            <p className="mt-1 max-w-xl text-sm text-zinc-400">
              Varias fotos a la vez, imagen completa. El carrusel corre solo.
            </p>
          </div>
          <p className="font-mono text-[11px] tabular-nums text-zinc-500">
            {index + 1}–{Math.min(index + visible, total)} / {total}
          </p>
        </div>

        <div className="relative">
          <div
            ref={viewportRef}
            className="overflow-hidden rounded-xl border border-[#ddd8c4]/25 bg-[var(--panel)]/60 px-2 py-3 sm:px-3"
          >
            <div
              className="flex transition-transform duration-700 ease-in-out will-change-transform"
              style={{
                gap: GAP_PX,
                transform: slideStepPx > 0 ? `translateX(-${index * slideStepPx}px)` : undefined,
              }}
            >
              {EVENT_GALLERY_SLIDES.map((s, i) => (
                <figure
                  key={s.id}
                  className="shrink-0 overflow-hidden rounded-lg border border-white/[0.08] bg-[var(--border)]"
                  style={{ width: slideWidthPx > 0 ? slideWidthPx : undefined }}
                >
                  <div className="relative flex h-40 w-full items-center justify-center sm:h-44 md:h-52 lg:h-56">
                    <Image
                      src={s.src}
                      alt={s.title}
                      fill
                      className="object-contain p-1.5"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      priority={i < visible}
                    />
                  </div>
                  <figcaption className="border-t border-white/[0.06] px-2.5 py-2">
                    <span
                      className={`mb-1 inline-block rounded-full border px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide ${TAG_CLASS[s.tag]}`}
                    >
                      {s.tag}
                    </span>
                    <p className="truncate text-xs font-bold text-zinc-100">{s.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-zinc-500">{s.caption}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => go(-1)}
            className="absolute -left-1 top-[36%] z-[2] flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/75 sm:left-0"
            aria-label="Anterior"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2.25} />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            className="absolute -right-1 top-[36%] z-[2] flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/75 sm:right-0"
            aria-label="Siguiente"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={2.25} />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {Array.from({ length: maxIndex + 1 }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-7 bg-[#1a56a0]" : "w-1.5 bg-zinc-600 hover:bg-zinc-400"
              }`}
              aria-label={`Posición ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
            />
          ))}
        </div>
      </div>
    </div>
  );
}