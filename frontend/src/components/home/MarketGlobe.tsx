"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDisplayTimeZone } from "@/hooks/useDisplayTimeZone";
import {
  formatDisplayClock,
  isSessionOpen,
  timeZoneShortLabel,
} from "@/lib/marketTimezone";
import { timeZoneDisplayLabel } from "@/lib/userPrivateProfile";

/* ─── 31 Mercados globales (horario local IANA + DST) ─────────────── */
const MKTS = [
  { id: "ASX", name: "Sydney", lat: -33.87, lon: 151.21, zone: "Australia/Sydney", open: 10, close: 16 },
  { id: "NZX", name: "Auckland", lat: -36.87, lon: 174.77, zone: "Pacific/Auckland", open: 10, close: 17 },
  { id: "TSE", name: "Tokio", lat: 35.68, lon: 139.69, zone: "Asia/Tokyo", open: 9, close: 15.5 },
  { id: "KRX", name: "Seúl", lat: 37.57, lon: 126.98, zone: "Asia/Seoul", open: 9, close: 15.5 },
  { id: "TWSE", name: "Taipei", lat: 25.05, lon: 121.56, zone: "Asia/Taipei", open: 9, close: 13.5 },
  { id: "HKEX", name: "Hong Kong", lat: 22.32, lon: 114.17, zone: "Asia/Hong_Kong", open: 9.5, close: 16 },
  { id: "SSE", name: "Shanghái", lat: 31.23, lon: 121.47, zone: "Asia/Shanghai", open: 9.5, close: 15 },
  { id: "SGX", name: "Singapur", lat: 1.35, lon: 103.82, zone: "Asia/Singapore", open: 9, close: 17 },
  { id: "IDX", name: "Yakarta", lat: -6.21, lon: 106.85, zone: "Asia/Jakarta", open: 9, close: 15.5 },
  { id: "BSE", name: "Bombay", lat: 18.93, lon: 72.83, zone: "Asia/Kolkata", open: 9.25, close: 15.5 },
  { id: "DFM", name: "Dubai", lat: 25.2, lon: 55.27, zone: "Asia/Dubai", open: 10, close: 14 },
  { id: "TADAWUL", name: "Riad", lat: 24.69, lon: 46.72, zone: "Asia/Riyadh", open: 10, close: 15 },
  { id: "TASE", name: "Tel Aviv", lat: 32.08, lon: 34.78, zone: "Asia/Jerusalem", open: 9.5, close: 17.5 },
  { id: "EGX", name: "El Cairo", lat: 30.06, lon: 31.24, zone: "Africa/Cairo", open: 10, close: 14.5 },
  { id: "NSE", name: "Lagos", lat: 6.52, lon: 3.38, zone: "Africa/Lagos", open: 10, close: 14.5 },
  { id: "JSE", name: "Johannesburgo", lat: -26.2, lon: 28.04, zone: "Africa/Johannesburg", open: 9, close: 17 },
  { id: "MOEX", name: "Moscú", lat: 55.75, lon: 37.62, zone: "Europe/Moscow", open: 10, close: 18.5 },
  { id: "LSE", name: "Londres", lat: 51.51, lon: -0.13, zone: "Europe/London", open: 8, close: 16.5 },
  { id: "XETRA", name: "Fráncfort", lat: 50.11, lon: 8.68, zone: "Europe/Berlin", open: 9, close: 17.5 },
  { id: "ENX", name: "París", lat: 48.86, lon: 2.35, zone: "Europe/Paris", open: 9, close: 17.5 },
  /* BME: sesión continua ~09:00–17:30 Europe/Madrid (lun–vie) */
  { id: "BME", name: "Madrid", lat: 40.42, lon: -3.7, zone: "Europe/Madrid", open: 9, close: 17.5 },
  { id: "SIX", name: "Zúrich", lat: 47.38, lon: 8.54, zone: "Europe/Zurich", open: 9, close: 17.5 },
  { id: "OMX", name: "Estocolmo", lat: 59.33, lon: 18.07, zone: "Europe/Stockholm", open: 9, close: 17.5 },
  { id: "TMX", name: "Toronto", lat: 43.65, lon: -79.38, zone: "America/Toronto", open: 9.5, close: 16 },
  { id: "NYSE", name: "Nueva York", lat: 40.71, lon: -74.01, zone: "America/New_York", open: 9.5, close: 16 },
  { id: "BMV", name: "Ciudad México", lat: 19.43, lon: -99.13, zone: "America/Mexico_City", open: 8.5, close: 15 },
  { id: "B3", name: "São Paulo", lat: -23.55, lon: -46.63, zone: "America/Sao_Paulo", open: 10, close: 17 },
  { id: "BYMA", name: "Buenos Aires", lat: -34.61, lon: -58.38, zone: "America/Argentina/Buenos_Aires", open: 11, close: 17 },
  { id: "BVC", name: "Bogotá", lat: 4.71, lon: -74.07, zone: "America/Bogota", open: 9.5, close: 16 },
  { id: "BVL", name: "Lima", lat: -12.05, lon: -77.03, zone: "America/Lima", open: 9.25, close: 16 },
  { id: "SCL", name: "Santiago", lat: -33.46, lon: -70.65, zone: "America/Santiago", open: 9.5, close: 17 },
] as const;

/* Fase aleatoria fija por ciudad para que parpadeen de forma diferente */
const PHASE = MKTS.map(() => Math.random() * Math.PI * 2);

function isOpen(m: (typeof MKTS)[number], now: Date): boolean {
  return isSessionOpen(now, m.zone, m.open, m.close);
}

/* ─── Proyección equirrectangular sin Antártida ─────────────────── */
const LAT_MAX = 82, LAT_MIN = -58, LAT_SPAN = LAT_MAX - LAT_MIN;

function px(lon: number, lat: number, W: number, H: number): [number, number] {
  return [
    (lon + 180) / 360 * W,
    (LAT_MAX - Math.max(LAT_MIN, Math.min(LAT_MAX, lat))) / LAT_SPAN * H,
  ];
}

/* ─── Posición del sol ───────────────────────────────────────────── */
function sunPos(d: Date) {
  const JD = d.getTime() / 86400000 + 2440587.5;
  const n = JD - 2451545;
  const L = ((280.460 + 0.9856474 * n) % 360 + 360) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360 + 360) % 360 * Math.PI / 180;
  const λ = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * Math.PI / 180;
  const ε = 23.439 * Math.PI / 180;
  const decl = Math.asin(Math.sin(ε) * Math.sin(λ));
  const UT = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const GMST = (6.697375 + 0.0657098242 * n + UT) % 24;
  const RA = Math.atan2(Math.cos(ε) * Math.sin(λ), Math.cos(λ));
  const GHA = ((GMST * 15 - RA * 180 / Math.PI) % 360 + 360) % 360;
  /* Longitud subsolar (este +). Antes se usaba −GHA y quedaba ~180° desfasada (Asia/US invertidos). */
  let lon = (360 - GHA) % 360;
  if (lon > 180) lon -= 360;
  return { lat: decl * 180 / Math.PI, lon };
}

/** Verdadero si el sol está bajo el horizonte en (lon, lat). */
function isNightAt(lon: number, lat: number, sun: { lat: number; lon: number }): boolean {
  const φ = (lat * Math.PI) / 180;
  const δ = (sun.lat * Math.PI) / 180;
  const Δλ = ((lon - sun.lon) * Math.PI) / 180;
  return Math.sin(φ) * Math.sin(δ) + Math.cos(φ) * Math.cos(δ) * Math.cos(Δλ) < 0;
}

/* ─── Estrella de 4 puntas (localizador) ───────────────────────── */
function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  const pts = 4;
  const inner = r * 0.35;
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const angle = (i * Math.PI) / pts - Math.PI / 2;
    const rad = i % 2 === 0 ? r : inner;
    const px2 = x + Math.cos(angle) * rad;
    const py2 = y + Math.sin(angle) * rad;
    i === 0 ? ctx.moveTo(px2, py2) : ctx.lineTo(px2, py2);
  }
  ctx.closePath();
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function MarketGlobe() {
  const displayTimeZone = useDisplayTimeZone();
  const displayTzRef = useRef(displayTimeZone);
  displayTzRef.current = displayTimeZone;

  const [canvasNode, setCanvasNode] = useState<HTMLCanvasElement | null>(null);
  const geoRef = useRef<Array<{ t: string; c: number[][][] }> | null>(null);
  const rafRef = useRef<number>(0);
  const canvasRef = useCallback((node: HTMLCanvasElement | null) => {
    setCanvasNode(node);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        try {
          const res = await fetch("/world_small.json");
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (!cancelled) geoRef.current = data;
          return;
        } catch {
          await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasNode;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let t = 0;
    let running = true;

    function resize(): boolean {
      if (!canvas || !ctx) return false;
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      if (W < 2 || H < 2) return false;
      const dpr = window.devicePixelRatio || 1;
      const bw = Math.floor(W * dpr);
      const bh = Math.floor(H * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      return true;
    }

    const scheduleFrame = () => {
      if (!running) return;
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(drawFrame);
    };

    const ro = new ResizeObserver(() => {
      scheduleFrame();
    });
    ro.observe(canvas);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    function drawFrame() {
      if (!canvas || !ctx) return;
      if (!resize()) {
        rafRef.current = requestAnimationFrame(drawFrame);
        return;
      }
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      t += 0.025;

      ctx.clearRect(0, 0, W, H);

      /* ── Fondo oceánico más claro ── */
      const ocean = ctx.createLinearGradient(0, 0, 0, H);
      ocean.addColorStop(0, "#141c28");
      ocean.addColorStop(1, "#1a2433");
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, W, H);

      /* ── Grilla suave ── */
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.045)";
      ctx.lineWidth = 0.4;
      for (let lon = -180; lon <= 180; lon += 30) {
        ctx.beginPath();
        const [x] = px(lon, 0, W, H);
        ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let lat = -60; lat <= 80; lat += 30) {
        ctx.beginPath();
        const [, y] = px(0, lat, W, H);
        ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      ctx.restore();

      /* ── Continentes en tono plata/gris claro ── */
      const geo = geoRef.current;
      if (geo) {
        const drawPolygon = (rings: number[][][]) => {
          const outer = rings[0];
          if (!outer || outer.length < 2) return;
          ctx!.beginPath();
          for (let i = 0; i < outer.length; i++) {
            const [x, y] = px(outer[i][0], outer[i][1], W, H);
            i === 0 ? ctx!.moveTo(x, y) : ctx!.lineTo(x, y);
          }
          ctx!.closePath();
        };

        /* Relleno plata/gris + contorno oro metalizado fino (solo silueta) */
        ctx.save();
        const fillLand = (color: string) => {
          ctx.shadowBlur = 0;
          ctx.fillStyle = color;
          for (const f of geo) {
            if (f.t === "P") {
              drawPolygon(f.c);
              ctx.fill();
            } else for (const ring of f.c) {
              drawPolygon([ring]);
              ctx.fill();
            }
          }
        };
        fillLand("#3d4a5c");
        fillLand("#4a5668");

        const strokeLand = (width: number, color: string, blur: number, glow?: string) => {
          ctx.lineWidth = width;
          ctx.strokeStyle = color;
          ctx.shadowColor = glow ?? "transparent";
          ctx.shadowBlur = blur;
          ctx.lineJoin = "round";
          ctx.lineCap = "round";
          for (const f of geo) {
            if (f.t === "P") {
              drawPolygon(f.c);
              ctx.stroke();
            } else for (const ring of f.c) {
              drawPolygon([ring]);
              ctx.stroke();
            }
          }
        };
        strokeLand(0.9, "rgba(55, 38, 10, 0.65)", 0);
        strokeLand(0.48, "rgba(212, 168, 58, 0.88)", 6, "rgba(251, 191, 36, 0.42)");
        strokeLand(0.2, "rgba(255, 245, 220, 0.42)", 1.2, "rgba(255, 220, 150, 0.18)");
        ctx.restore();
      }

      /* ── Noche / terminador solar ── */
      const now = new Date();
      const sun = sunPos(now);
      const δ = sun.lat * Math.PI / 180;
      const STEPS = 360;
      const termPts: [number, number][] = [];
      for (let i = 0; i <= STEPS; i++) {
        const λ = ((i / STEPS) * 360 - 180) * Math.PI / 180;
        const Δλ = λ - sun.lon * Math.PI / 180;
        const tLat = Math.atan(-Math.cos(Δλ) / Math.tan(δ)) * 180 / Math.PI;
        if (isFinite(tLat)) termPts.push(px(i / STEPS * 360 - 180, tLat, W, H));
      }

      ctx.save();
      /* Cerrar el polígono de noche hacia el borde que contiene el meridiano antisol (medianoche). */
      const probeLon = ((sun.lon + 180 + 540) % 360) - 180;
      const termIdx = Math.min(STEPS, Math.max(0, Math.round(((probeLon + 180) / 360) * STEPS)));
      const termY = termPts[termIdx]?.[1] ?? H / 2;
      const [, probeY] = px(probeLon, 0, W, H);
      const probeNight = isNightAt(probeLon, 0, sun);
      const nightAbove = probeNight ? probeY < termY : probeY > termY;
      ctx.beginPath();
      if (termPts.length > 2) {
        ctx.moveTo(termPts[0][0], termPts[0][1]);
        for (const p of termPts) ctx.lineTo(p[0], p[1]);
      }
      if (nightAbove) { ctx.lineTo(W, 0); ctx.lineTo(0, 0); }
      else             { ctx.lineTo(W, H); ctx.lineTo(0, H); }
      ctx.closePath();
      ctx.fillStyle = "rgba(0,2,8,0.52)";
      ctx.fill();

      if (termPts.length > 2) {
        ctx.beginPath();
        ctx.moveTo(termPts[0][0], termPts[0][1]);
        for (const p of termPts) ctx.lineTo(p[0], p[1]);
        ctx.shadowColor = "rgba(200,220,255,0.45)";
        ctx.shadowBlur = 10;
        ctx.strokeStyle = "rgba(200,220,255,0.22)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();

      /* ── Puntos de mercado con efecto estrella ── */
      for (let i = 0; i < MKTS.length; i++) {
        const m = MKTS[i];
        const open = isOpen(m, now);
        const [mx, my] = px(m.lon, m.lat, W, H);

        /* Parpadeo con fase propia — siempre activo */
        const blink   = 0.5 + 0.5 * Math.sin(t * 2.5 + PHASE[i]);
        const twinkle = 0.6 + 0.4 * Math.sin(t * 4.8 + PHASE[i] * 1.3);

        /* Colores: blanco brillante si abierto, plateado si cerrado */
        const colR = open ? 255 : 160;
        const colG = open ? 255 : 175;
        const colB = open ? 255 : 200;
        const intensity = open ? 1 : 0.38;

        ctx.save();

        /* Halo exterior difuso */
        const haloR = (open ? 9 : 5) + (open ? 5 : 2) * blink;
        const grad = ctx.createRadialGradient(mx, my, 0, mx, my, haloR);
        grad.addColorStop(0, `rgba(${colR},${colG},${colB},${0.35 * blink * intensity})`);
        grad.addColorStop(1, `rgba(${colR},${colG},${colB},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mx, my, haloR, 0, Math.PI * 2);
        ctx.fill();

        /* Anillo pulsante */
        ctx.beginPath();
        ctx.arc(mx, my, (open ? 5 : 3) + (open ? 4 : 2) * blink, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${colR},${colG},${colB},${(open ? 0.55 : 0.2) * (1 - blink)})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();

        /* Estrella de 4 puntas */
        ctx.shadowColor = `rgba(${colR},${colG},${colB},${open ? 1 : 0.6})`;
        ctx.shadowBlur = (open ? 14 : 6) * twinkle;
        ctx.fillStyle = `rgb(${colR},${colG},${colB})`;
        drawStar(ctx, mx, my, (open ? 5.5 : 3) * twinkle, twinkle * intensity);

        /* Núcleo central */
        ctx.shadowBlur = open ? 6 : 3;
        ctx.fillStyle = `rgb(${colR},${colG},${colB})`;
        ctx.beginPath();
        ctx.arc(mx, my, open ? 1.8 : 1.2, 0, Math.PI * 2);
        ctx.globalAlpha = twinkle * intensity;
        ctx.fill();
        ctx.globalAlpha = 1;

        /* Etiqueta de mercado (solo abiertos, solo pantallas medianas+) */
        if (open && W > 768) {
          ctx.font = "bold 8.5px 'Inter', system-ui, sans-serif";
          ctx.shadowColor = "rgba(0,0,0,0.9)";
          ctx.shadowBlur = 4;
          ctx.fillStyle = "rgba(255,255,255,0.82)";
          ctx.globalAlpha = 1;
          ctx.fillText(m.id, mx + 6, my - 3);
        }

        ctx.restore();
      }



      if (running) rafRef.current = requestAnimationFrame(drawFrame);
    }

    scheduleFrame();

    return () => {
      running = false;
      cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, [canvasNode]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full"
      aria-hidden
      style={{ display: "block" }}
    />
  );
}
