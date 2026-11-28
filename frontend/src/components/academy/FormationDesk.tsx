"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  Clock,
  GraduationCap,
  ChevronRight,
  AlertTriangle,
  CheckSquare,
  Dumbbell,
  Lightbulb,
  Target,
  FileDown,
  Lock,
} from "lucide-react";
import { ACADEMY_MODULES, type AcademyLesson } from "@/lib/academyCurriculum";
import { ACADEMY_FILES, downloadAcademyFile } from "@/lib/academyLibrary";

const LEVELS: Record<string, { label: string; color: string }> = {
  base:       { label: "Base",       color: "text-emerald-400 border-emerald-400/30 bg-emerald-400/10" },
  intermedio: { label: "Intermedio", color: "text-amber-400  border-amber-400/30  bg-amber-400/10"  },
  avanzado:   { label: "Avanzado",   color: "text-rose-400   border-rose-400/30   bg-rose-400/10"   },
};

const LEVEL_DOT: Record<string, string> = {
  base: "bg-emerald-400",
  intermedio: "bg-amber-400",
  avanzado: "bg-rose-400",
};

// ─── Callout box keywords ───────────────────────────────────────────────────
const CALLOUT_PATTERNS: { regex: RegExp; icon: React.ReactNode; color: string; label: string }[] = [
  {
    regex: /^(Errores típicos|Errores comunes)/i,
    icon: <AlertTriangle className="h-4 w-4" />,
    color: "border-rose-500/40 bg-rose-500/10 text-rose-300",
    label: "Errores típicos",
  },
  {
    regex: /^(Checklist|Checklist pre|Checklist de|Checklist retest)/i,
    icon: <CheckSquare className="h-4 w-4" />,
    color: "border-[#C8CCF0]/40 bg-[#C8CCF0]/10 text-[#C8CCF0]",
    label: "Checklist",
  },
  {
    regex: /^(Ejercicio|Práctica|Replay Lab|Práctica Replay)/i,
    icon: <Dumbbell className="h-4 w-4" />,
    color: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    label: "Práctica",
  },
  {
    regex: /^(Frase de tesis|Frase clave)/i,
    icon: <Lightbulb className="h-4 w-4" />,
    color: "border-purple-500/40 bg-purple-500/10 text-purple-300",
    label: "Clave",
  },
  {
    regex: /^(Gestión|Gestión psicológica|Gestión de)/i,
    icon: <Target className="h-4 w-4" />,
    color: "border-sky-500/40 bg-sky-500/10 text-sky-300",
    label: "Gestión",
  },
  {
    regex: /^(En AvizorChart|Panel simulador)/i,
    icon: <Target className="h-4 w-4" />,
    color: "border-[#C8CCF0]/30 bg-[#C8CCF0]/5 text-zinc-300",
    label: "AvizorChart",
  },
];

// ─── Lesson body renderer ────────────────────────────────────────────────────
function renderBody(body: string) {
  const rawBlocks = body.split("\n\n").map((b) => b.trim()).filter(Boolean);
  const output: React.ReactNode[] = [];
  let key = 0;

  for (const block of rawBlocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    const firstLine = lines[0];

    // ── Callout box ──────────────────────────────────────────────────────────
    const callout = CALLOUT_PATTERNS.find((p) => p.regex.test(firstLine));
    if (callout) {
      const bodyLines = lines.slice(1);
      const bullets = bodyLines.filter((l) => l.startsWith("•") || l.startsWith("-") || l.startsWith("·") || l.match(/^\[/));
      const prose = bodyLines.filter((l) => !l.startsWith("•") && !l.startsWith("-") && !l.startsWith("·") && !l.match(/^\[/));

      output.push(
        <div key={key++} className={`rounded-lg border p-4 ${callout.color}`}>
          <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest opacity-80">
            {callout.icon}
            {callout.label}
          </div>
          {prose.length > 0 && <p className="mb-2 text-[13px] leading-6 opacity-90">{prose.join(" ")}</p>}
          {bullets.length > 0 && (
            <ul className="space-y-1">
              {bullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2 text-[13px] leading-5 opacity-90">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />
                  <span>{b.replace(/^[•\-·]\s*/, "").replace(/^\[.\]\s*/, "")}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
      continue;
    }

    // ── Section heading (line in CAPS or ends with \n then body) ─────────────
    const isHeading =
      firstLine === firstLine.toUpperCase() && firstLine.length > 3 && !firstLine.startsWith("•") && !firstLine.startsWith("-");

    if (isHeading && lines.length >= 1) {
      output.push(
        <div key={key++}>
          <h3 className="mb-2 mt-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C8CCF0]/70">
            {firstLine}
          </h3>
          {lines.slice(1).length > 0 && (
            <div className="space-y-1.5">
              {renderInlineLines(lines.slice(1), key)}
            </div>
          )}
        </div>
      );
      key += 20;
      continue;
    }

    // ── All-bullet block ─────────────────────────────────────────────────────
    const allBullets = lines.every((l) => l.startsWith("•") || l.startsWith("-") || l.startsWith("·"));
    if (allBullets) {
      output.push(
        <ul key={key++} className="space-y-1.5">
          {lines.map((b, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[14px] leading-6 text-zinc-300">
              <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#C8CCF0]/60" />
              <span>{b.replace(/^[•\-·]\s*/, "")}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // ── Mixed: heading line + bullets/prose ─────────────────────────────────
    const hasBullets = lines.some((l) => l.startsWith("•") || l.startsWith("-") || l.startsWith("·"));
    if (hasBullets) {
      const proseParts: string[] = [];
      const bulletParts: string[] = [];
      let headerLine = "";

      lines.forEach((l, idx) => {
        if (idx === 0 && !l.startsWith("•") && !l.startsWith("-") && !l.startsWith("·")) {
          headerLine = l;
        } else if (l.startsWith("•") || l.startsWith("-") || l.startsWith("·")) {
          bulletParts.push(l);
        } else {
          proseParts.push(l);
        }
      });

      output.push(
        <div key={key++} className="space-y-2">
          {headerLine && (
            <p className="font-semibold text-zinc-100 text-[14px]">{headerLine}</p>
          )}
          {proseParts.length > 0 && (
            <p className="text-[14px] leading-6 text-zinc-300">{proseParts.join(" ")}</p>
          )}
          {bulletParts.length > 0 && (
            <ul className="space-y-1.5 pl-1">
              {bulletParts.map((b, i) => (
                <li key={i} className="flex items-start gap-2.5 text-[14px] leading-6 text-zinc-300">
                  <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#C8CCF0]/60" />
                  <span>{b.replace(/^[•\-·]\s*/, "")}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
      continue;
    }

    // ── Formula / code block detection ───────────────────────────────────────
    const isFormula = lines.some((l) => /[=×÷\(\)×\/]/.test(l) && l.length < 80 && !l.includes("."));
    if (isFormula && lines.length <= 4) {
      output.push(
        <div key={key++} className="rounded-md border border-[#38384a] bg-zinc-900 px-4 py-3 font-mono text-[13px] text-[#C8CCF0]">
          {lines.map((l, i) => <div key={i}>{l}</div>)}
        </div>
      );
      continue;
    }

    // ── Plain prose paragraph ────────────────────────────────────────────────
    output.push(
      <p key={key++} className="text-[14px] leading-7 text-zinc-300">
        {lines.join(" ")}
      </p>
    );
  }

  return output;
}

function renderInlineLines(lines: string[], baseKey: number): React.ReactNode[] {
  return lines.map((l, i) => {
    if (l.startsWith("•") || l.startsWith("-") || l.startsWith("·")) {
      return (
        <div key={baseKey + i} className="flex items-start gap-2.5 text-[14px] leading-6 text-zinc-300">
          <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#C8CCF0]/60" />
          <span>{l.replace(/^[•\-·]\s*/, "")}</span>
        </div>
      );
    }
    return (
      <p key={baseKey + i} className="text-[14px] leading-6 text-zinc-300">{l}</p>
    );
  });
}

// ─── Component ───────────────────────────────────────────────────────────────
export function FormationDesk() {
  const first = ACADEMY_MODULES[0]?.lessons[0];
  const [moduleId, setModuleId] = useState(ACADEMY_MODULES[0]?.id ?? "");
  const [lessonId, setLessonId] = useState(first?.id ?? "");
  const currentModule = ACADEMY_MODULES.find((m) => m.id === moduleId) ?? ACADEMY_MODULES[0];
  const lesson: AcademyLesson | undefined =
    currentModule?.lessons.find((l) => l.id === lessonId) ?? currentModule?.lessons[0];

  const { index, total } = useMemo(() => {
    const flat = ACADEMY_MODULES.flatMap((mod) => mod.lessons.map((l) => ({ mod: mod.id, lesson: l.id })));
    return { index: flat.findIndex((x) => x.lesson === lesson?.id), total: flat.length };
  }, [lesson?.id]);

  function select(mod: string, id: string) {
    setModuleId(mod);
    setLessonId(id);
  }

  function goNext() {
    const flat = ACADEMY_MODULES.flatMap((mod) => mod.lessons.map((l) => ({ mod: mod.id, lesson: l.id })));
    const next = flat[index + 1];
    if (next) select(next.mod, next.lesson);
  }

  function goPrev() {
    const flat = ACADEMY_MODULES.flatMap((mod) => mod.lessons.map((l) => ({ mod: mod.id, lesson: l.id })));
    const prev = flat[index - 1];
    if (prev) select(prev.mod, prev.lesson);
  }

  const totalLessons = ACADEMY_MODULES.reduce((acc, m) => acc + m.lessons.length, 0);
  const completedLessons = index + 1;

  const renderedBody = useMemo(() => lesson ? renderBody(lesson.body) : [], [lesson]);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[300px_1fr]">
      {/* ── Sidebar ─────────────────────────────────────────────────────────── */}
      <aside className="min-h-0 overflow-y-auto border-r border-[#38384a] bg-black">
        {/* Progress bar */}
        <div className="border-b border-[#38384a] px-4 py-3">
          <div className="mb-1 flex items-center justify-between">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Progreso</p>
            <p className="font-mono text-[10px] text-zinc-500">{completedLessons}/{totalLessons} lecciones</p>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-[#C8CCF0]/60 transition-all duration-500"
              style={{ width: `${(completedLessons / totalLessons) * 100}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">
            7 módulos · lectura guiada · sin vídeos
          </p>
        </div>

        {/* Modules */}
        <div className="p-2 space-y-1.5">
          {ACADEMY_MODULES.map((mod, modIdx) => {
            const lv = LEVELS[mod.level];
            const isOpen = moduleId === mod.id;
            return (
              <div key={mod.id} className={`overflow-hidden rounded-lg border transition-colors ${isOpen ? "border-[#C8CCF0]/20" : "border-[#38384a]"}`}>
                <button
                  type="button"
                  onClick={() => select(mod.id, mod.lessons[0]?.id ?? "")}
                  className={`flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors ${isOpen ? "bg-[#C8CCF0]/5" : "bg-black hover:bg-zinc-900"}`}
                >
                  <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 font-mono text-[10px] text-zinc-400">
                    {modIdx + 1}
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className={`mb-1 inline-block rounded-sm border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider ${lv.color}`}>
                      {lv.label}
                    </span>
                    <span className="block text-[13px] font-medium leading-tight text-zinc-100">{mod.title}</span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-zinc-500">{mod.blurb}</span>
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-[#38384a] bg-black">
                    {mod.lessons.map((item, lIdx) => {
                      const isActive = lessonId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => select(mod.id, item.id)}
                          className={`flex w-full items-center gap-2.5 px-3 py-2 pl-11 text-left transition-colors ${
                            isActive ? "bg-[#C8CCF0]/10 text-[#C8CCF0]" : "text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200"
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isActive ? "bg-[#C8CCF0]" : "bg-zinc-700"}`} />
                          <span className="text-[12px]">{item.title}</span>
                          <span className="ml-auto font-mono text-[10px] opacity-50">{item.minutes}m</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Manuales */}
        <div className="border-t border-[#38384a] px-4 py-3">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">Manuales Avizor</p>
          <div className="space-y-1">
            {ACADEMY_FILES.map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => downloadAcademyFile(file)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white"
              >
                <FileDown className="h-3.5 w-3.5 shrink-0 text-[#C8CCF0]/60" />
                <span className="text-[12px]">{file.title}</span>
                <span className="ml-auto font-mono text-[10px] text-zinc-600">{file.size}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* ── Lesson viewer ───────────────────────────────────────────────────── */}
      <section className="min-h-0 overflow-y-auto bg-black">
        {lesson ? (
          <article className="mx-auto max-w-2xl px-4 py-6 sm:px-8">
            {/* Header */}
            <div className="mb-6 rounded-xl border border-[#38384a] bg-zinc-950 p-5">
              <div className="mb-3 flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${LEVELS[currentModule?.level ?? "base"].color}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${LEVEL_DOT[currentModule?.level ?? "base"]}`} />
                  {LEVELS[currentModule?.level ?? "base"].label}
                </span>
                <span className="font-mono text-[10px] text-zinc-500">
                  {currentModule?.title}
                </span>
              </div>

              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-white">
                {lesson.title}
              </h1>

              <p className="mt-2 text-[14px] leading-6 text-zinc-400 italic">
                {lesson.summary}
              </p>

              <div className="mt-4 flex items-center gap-4 border-t border-[#38384a] pt-3">
                <div className="flex items-center gap-1.5 text-zinc-500">
                  <Clock className="h-3.5 w-3.5" />
                  <span className="font-mono text-[11px]">{lesson.minutes} min de lectura</span>
                </div>
                <div className="flex items-center gap-1.5 text-zinc-500">
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span className="font-mono text-[11px]">Lección {index + 1} de {total}</span>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="space-y-5">
              {renderedBody}
            </div>

            {/* Nav buttons */}
            <div className="mt-10 flex items-center justify-between border-t border-[#38384a] pt-5">
              <button
                type="button"
                onClick={goPrev}
                disabled={index === 0}
                className="flex items-center gap-1.5 rounded-lg border border-[#38384a] px-4 py-2 font-mono text-[12px] text-zinc-400 transition-colors hover:border-zinc-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              >
                ← Anterior
              </button>

              <span className="font-mono text-[11px] text-zinc-600">
                {index + 1} / {total}
              </span>

              <button
                type="button"
                onClick={goNext}
                disabled={index === total - 1}
                className="flex items-center gap-1.5 rounded-lg border border-[#C8CCF0]/30 bg-[#C8CCF0]/10 px-4 py-2 font-mono text-[12px] text-[#C8CCF0] transition-colors hover:bg-[#C8CCF0]/20 disabled:cursor-not-allowed disabled:opacity-30"
              >
                Siguiente →
              </button>
            </div>
          </article>
        ) : (
          <div className="flex h-full items-center justify-center text-zinc-600">
            <Lock className="h-6 w-6" />
          </div>
        )}
      </section>
    </div>
  );
}
