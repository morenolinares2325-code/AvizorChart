"use client";

import { useEffect, useRef, useState } from "react";
import type { ActiveTournament } from "@/lib/tradingLeagueData";
import { rollArenaMatch } from "@/lib/tradingLeagueMatch";
import type { ArenaMatchRoll } from "@/lib/tradingLeagueTypes";
import { Loader2, Trophy, Zap } from "lucide-react";

const PREFIGHT_SECONDS = 5;

interface MatchBriefingProps {
  tournament: ActiveTournament;
  attemptNonce: string;
  onReady: (match: ArenaMatchRoll) => void;
  onCancel: () => void;
}

export function MatchBriefing({ tournament, attemptNonce, onReady, onCancel }: MatchBriefingProps) {
  const [seconds, setSeconds] = useState(PREFIGHT_SECONDS);
  const [phase, setPhase] = useState<"countdown" | "rolling" | "reveal">("countdown");
  const [match, setMatch] = useState<ArenaMatchRoll | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  /* Particle effect on canvas */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    type Particle = { x: number; y: number; vx: number; vy: number; alpha: number; size: number; hue: number };
    const particles: Particle[] = Array.from({ length: 38 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.5,
      vy: -Math.random() * 0.6 - 0.2,
      alpha: Math.random(),
      size: Math.random() * 2.5 + 0.5,
      hue: Math.random() > 0.5 ? 270 : 45,
    }));

    let animId: number;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 90%, 70%, ${p.alpha})`;
        ctx.fill();
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.004;
        if (p.alpha <= 0) {
          p.x = Math.random() * canvas.width;
          p.y = canvas.height + 4;
          p.alpha = 0.8;
          p.vy = -Math.random() * 0.6 - 0.2;
        }
      }
      animId = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animId);
  }, []);

  useEffect(() => {
    if (phase !== "countdown") return;
    if (seconds <= 0) { setPhase("rolling"); return; }
    const id = window.setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [seconds, phase]);

  useEffect(() => {
    if (phase !== "rolling") return;
    const id = window.setTimeout(() => {
      const rolled = rollArenaMatch(tournament.id, attemptNonce);
      setMatch(rolled);
      setPhase("reveal");
    }, 900);
    return () => window.clearTimeout(id);
  }, [phase, tournament.id, attemptNonce]);

  useEffect(() => {
    if (phase !== "reveal" || !match) return;
    const id = window.setTimeout(() => onReady(match), 1600);
    return () => window.clearTimeout(id);
  }, [phase, match, onReady]);

  /* Ring radius for SVG countdown */
  const R = 44;
  const CIRC = 2 * Math.PI * R;
  const progress = seconds / PREFIGHT_SECONDS;

  return (
    <div className="relative flex min-h-[460px] flex-col items-center justify-center overflow-hidden rounded-2xl p-8 text-center"
      style={{
        background: "radial-gradient(ellipse at 50% 0%, #3b1f6e 0%, #1a1030 45%, #0d0a1c 100%)",
        boxShadow: "0 0 60px rgba(139,92,246,0.25) inset, 0 8px 40px rgba(0,0,0,0.6)",
        border: "1px solid rgba(139,92,246,0.35)",
      }}
    >
      {/* Particle canvas background */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
      />

      {/* Top glow line */}
      <div className="absolute inset-x-0 top-0 h-px"
        style={{ background: "linear-gradient(90deg, transparent, #a855f7, #eab308, #a855f7, transparent)" }}
      />

      {/* Tournament badge */}
      <div className="relative z-10 mb-1 flex items-center gap-1.5 rounded-full border border-yellow-500/40 bg-yellow-500/10 px-3 py-1">
        <Trophy className="h-3 w-3 text-yellow-400" aria-hidden />
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-yellow-300">
          Sala de espera
        </span>
      </div>

      {/* Tournament name — HERO */}
      <h2
        className="relative z-10 mt-3 max-w-xs text-balance text-3xl font-extrabold leading-tight tracking-tight"
        style={{
          background: "linear-gradient(135deg, #e9d5ff 10%, #c084fc 40%, #fbbf24 80%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          filter: "drop-shadow(0 0 18px rgba(192,132,252,0.55))",
        }}
      >
        {tournament.title}
      </h2>

      <p className="relative z-10 mt-2 max-w-sm text-sm leading-relaxed text-purple-200/70">
        Activo y temporalidad aleatorios al iniciar. Cada intento es único.
      </p>

      {/* Divider */}
      <div className="relative z-10 my-6 h-px w-40 rounded-full"
        style={{ background: "linear-gradient(90deg, transparent, rgba(167,139,250,0.5), transparent)" }}
      />

      {/* Countdown ring */}
      {phase === "countdown" ? (
        <div className="relative z-10 flex flex-col items-center gap-3">
          <div className="relative">
            <svg width="110" height="110" viewBox="0 0 110 110" className="-rotate-90">
              {/* Background ring */}
              <circle cx="55" cy="55" r={R} fill="none" stroke="rgba(139,92,246,0.18)" strokeWidth="6" />
              {/* Progress arc */}
              <circle
                cx="55" cy="55" r={R}
                fill="none"
                stroke="url(#ringGrad)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={CIRC}
                strokeDashoffset={CIRC * (1 - progress)}
                style={{ transition: "stroke-dashoffset 0.9s linear" }}
              />
              <defs>
                <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#c084fc" />
                  <stop offset="100%" stopColor="#fbbf24" />
                </linearGradient>
              </defs>
            </svg>
            <span
              className="absolute inset-0 flex items-center justify-center font-mono text-5xl font-black tabular-nums"
              style={{
                background: "linear-gradient(135deg, #e9d5ff, #fbbf24)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
              suppressHydrationWarning
            >
              {seconds}
            </span>
          </div>
          <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-purple-300/80">
            <Zap className="h-3 w-3 text-yellow-400" aria-hidden />
            Iniciando combate…
          </p>
        </div>
      ) : null}

      {phase === "rolling" ? (
        <div className="relative z-10 flex flex-col items-center gap-3">
          <Loader2 className="h-9 w-9 animate-spin text-purple-400" aria-hidden />
          <p className="font-mono text-[12px] font-semibold tracking-wide text-purple-200/80">
            Generando escenario de combate…
          </p>
        </div>
      ) : null}

      {phase === "reveal" && match ? (
        <div className="relative z-10 mt-2 rounded-xl px-7 py-5 text-center"
          style={{
            background: "linear-gradient(135deg, rgba(139,92,246,0.18), rgba(234,179,8,0.10))",
            border: "1px solid rgba(234,179,8,0.35)",
            boxShadow: "0 0 24px rgba(234,179,8,0.12) inset",
          }}
        >
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-yellow-400/80">
            Escenario asignado
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-white">
            {match.ticker} · {match.interval}
          </p>
          <p className="mt-1 font-mono text-[10px] text-zinc-500">seed {match.seed}</p>
        </div>
      ) : null}

      <button
        type="button"
        onClick={onCancel}
        className="relative z-10 mt-8 text-sm text-zinc-500 transition hover:text-zinc-300"
      >
        Cancelar y volver al lobby
      </button>

      {/* Bottom glow line */}
      <div className="absolute inset-x-0 bottom-0 h-px"
        style={{ background: "linear-gradient(90deg, transparent, rgba(139,92,246,0.5), transparent)" }}
      />
    </div>
  );
}
