"use client";

import { useCallback } from "react";

type ConfettiStyle = "victory" | "gold" | "mk";

export function useConfetti() {
  const fire = useCallback(async (style: ConfettiStyle = "victory") => {
    const confetti = (await import("canvas-confetti")).default;

    if (style === "mk") {
      // Mortal Kombat: sangre roja + dorado oscuro, ráfaga de impacto
      const burst = (angle: number, spread: number) =>
        confetti({
          particleCount: 80,
          angle,
          spread,
          origin: { x: 0.5, y: 0.4 },
          colors: ["#ff0000", "#cc0000", "#ffd700", "#ff4500", "#8b0000"],
          shapes: ["circle", "square"],
          scalar: 1.2,
          gravity: 1.4,
          drift: 0,
          ticks: 300,
        });
      burst(60, 55);
      burst(120, 55);
      setTimeout(() => burst(90, 120), 200);
      setTimeout(() => {
        confetti({
          particleCount: 150,
          spread: 160,
          origin: { x: 0.5, y: 0.3 },
          colors: ["#ff0000", "#cc0000", "#ffd700", "#ff6600"],
          scalar: 0.8,
          ticks: 400,
        });
      }, 400);
      return;
    }

    if (style === "gold") {
      // Premio dorado: lluvia continua de oro y champán
      const duration = 3000;
      const end = Date.now() + duration;
      const frame = () => {
        confetti({
          particleCount: 6,
          angle: 60,
          spread: 55,
          origin: { x: 0 },
          colors: ["#ffd700", "#ffec6e", "#fff4a0", "#f0a500"],
        });
        confetti({
          particleCount: 6,
          angle: 120,
          spread: 55,
          origin: { x: 1 },
          colors: ["#ffd700", "#ffec6e", "#fff4a0", "#f0a500"],
        });
        if (Date.now() < end) requestAnimationFrame(frame);
      };
      frame();
      return;
    }

    // victory: confeti clásico arcoíris desde los lados
    const duration = 2500;
    const end = Date.now() + duration;
    const colors = ["#26ccff", "#a25afd", "#ff5e7e", "#88ff5a", "#fcff42", "#ffa62d", "#ff36ff"];
    const frame = () => {
      confetti({
        particleCount: 5,
        angle: 60,
        spread: 50,
        origin: { x: 0 },
        colors,
      });
      confetti({
        particleCount: 5,
        angle: 120,
        spread: 50,
        origin: { x: 1 },
        colors,
      });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, []);

  return { fire };
}
