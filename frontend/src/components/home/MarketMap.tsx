"use client";

import { useEffect, useMemo, useState, type ReactElement } from "react";
import { isSessionOpen } from "@/lib/marketTimezone";

/**
 * Mapa mundial plano en tonos marfil para la imagen de acceso (hero de la
 * home). Sustituye al antiguo "MarketGlobe" (globo 3D oscuro, con luces de
 * ciudad parpadeantes, sombra dia/noche y HUD de sesiones): demasiado
 * recargado para ser la primera imagen que ve alguien. Esta version es
 * deliberadamente simple y elegante: mapa plano, rejilla de coordenadas muy
 * sutil, continentes en beige y arcos dorados tenues conectando las plazas
 * financieras, con sus ciudades etiquetadas - igual que una lamina de rutas
 * aereas clasica. Cada plaza con bolsa real lleva un semaforo verde/rojo
 * segun si esa bolsa esta abierta ahora mismo; las ciudades que no son una
 * bolsa concreta (o cuyo horario no seguimos) se quedan en gris.
 */

interface Hub {
  id: string;
  city: string;
  code: string;
  lat: number;
  lon: number;
  /** Zona horaria IANA + horario local de apertura/cierre (decimal, 0-24).
   * Si falta, la plaza no tiene semaforo de apertura (se pinta en gris). */
  zone?: string;
  open?: number;
  close?: number;
}

/* Plazas financieras reales (mismas coordenadas y horarios que el antiguo
 * MarketGlobe) + unos pocos hubs puramente de ciudad, para la misma riqueza
 * visual que la lamina de referencia. */
const HUBS: Hub[] = [
  { id: "ASX", city: "Sidney", code: "SYD", lat: -33.87, lon: 151.21, zone: "Australia/Sydney", open: 10, close: 16 },
  { id: "NZX", city: "Auckland", code: "AKL", lat: -36.87, lon: 174.77, zone: "Pacific/Auckland", open: 10, close: 17 },
  { id: "TSE", city: "Tokio", code: "TYO", lat: 35.68, lon: 139.69, zone: "Asia/Tokyo", open: 9, close: 15.5 },
  { id: "KRX", city: "Seul", code: "SEL", lat: 37.57, lon: 126.98, zone: "Asia/Seoul", open: 9, close: 15.5 },
  { id: "TWSE", city: "Taipei", code: "TPE", lat: 25.05, lon: 121.56, zone: "Asia/Taipei", open: 9, close: 13.5 },
  { id: "HKEX", city: "Hong Kong", code: "HKG", lat: 22.32, lon: 114.17, zone: "Asia/Hong_Kong", open: 9.5, close: 16 },
  { id: "SSE", city: "Shanghai", code: "SHA", lat: 31.23, lon: 121.47, zone: "Asia/Shanghai", open: 9.5, close: 15 },
  { id: "SZX", city: "Shenzhen", code: "SZX", lat: 22.54, lon: 114.06, zone: "Asia/Shanghai", open: 9.5, close: 15 },
  { id: "SGX", city: "Singapur", code: "SIN", lat: 1.35, lon: 103.82, zone: "Asia/Singapore", open: 9, close: 17 },
  { id: "IDX", city: "Yakarta", code: "JKT", lat: -6.21, lon: 106.85, zone: "Asia/Jakarta", open: 9, close: 15.5 },
  { id: "KUL", city: "Kuala Lumpur", code: "KUL", lat: 3.14, lon: 101.69, zone: "Asia/Kuala_Lumpur", open: 9, close: 17 },
  { id: "BKK", city: "Bangkok", code: "BKK", lat: 13.76, lon: 100.5, zone: "Asia/Bangkok", open: 10, close: 16.5 },
  { id: "MNL", city: "Manila", code: "MNL", lat: 14.6, lon: 120.98, zone: "Asia/Manila", open: 9.5, close: 15.5 },
  { id: "MEL", city: "Melbourne", code: "MEL", lat: -37.81, lon: 144.96 },
  { id: "BSE", city: "Bombay", code: "BOM", lat: 18.93, lon: 72.83, zone: "Asia/Kolkata", open: 9.25, close: 15.5 },
  { id: "DFM", city: "Dubai", code: "DXB", lat: 25.2, lon: 55.27, zone: "Asia/Dubai", open: 10, close: 14 },
  { id: "TADAWUL", city: "Riad", code: "RUH", lat: 24.69, lon: 46.72, zone: "Asia/Riyadh", open: 10, close: 15 },
  { id: "TASE", city: "Tel Aviv", code: "TLV", lat: 32.08, lon: 34.78, zone: "Asia/Jerusalem", open: 9.5, close: 17.5 },
  { id: "EGX", city: "El Cairo", code: "CAI", lat: 30.06, lon: 31.24, zone: "Africa/Cairo", open: 10, close: 14.5 },
  { id: "IST", city: "Estambul", code: "IST", lat: 41.01, lon: 28.96, zone: "Europe/Istanbul", open: 10, close: 18 },
  { id: "NSE", city: "Lagos", code: "LOS", lat: 6.52, lon: 3.38, zone: "Africa/Lagos", open: 10, close: 14.5 },
  { id: "JSE", city: "Johannesburgo", code: "JNB", lat: -26.2, lon: 28.04, zone: "Africa/Johannesburg", open: 9, close: 17 },
  { id: "NBO", city: "Nairobi", code: "NBO", lat: -1.29, lon: 36.82, zone: "Africa/Nairobi", open: 9.5, close: 15 },
  { id: "MOEX", city: "Moscu", code: "MOW", lat: 55.75, lon: 37.62, zone: "Europe/Moscow", open: 10, close: 18.5 },
  { id: "LSE", city: "Londres", code: "LON", lat: 51.51, lon: -0.13, zone: "Europe/London", open: 8, close: 16.5 },
  { id: "XETRA", city: "Fráncfort", code: "FRA", lat: 50.11, lon: 8.68, zone: "Europe/Berlin", open: 9, close: 17.5 },
  { id: "AMS", city: "Amsterdam", code: "AMS", lat: 52.37, lon: 4.9, zone: "Europe/Amsterdam", open: 9, close: 17.5 },
  { id: "WAW", city: "Varsovia", code: "WAW", lat: 52.23, lon: 21.01, zone: "Europe/Warsaw", open: 9, close: 17 },
  { id: "ENX", city: "Paris", code: "PAR", lat: 48.86, lon: 2.35, zone: "Europe/Paris", open: 9, close: 17.5 },
  { id: "MIL", city: "Milan", code: "MIL", lat: 45.46, lon: 9.19, zone: "Europe/Rome", open: 9, close: 17.5 },
  { id: "BME", city: "Madrid", code: "MAD", lat: 40.42, lon: -3.7, zone: "Europe/Madrid", open: 9, close: 17.5 },
  { id: "SIX", city: "Zurich", code: "ZRH", lat: 47.38, lon: 8.54, zone: "Europe/Zurich", open: 9, close: 17.5 },
  { id: "OMX", city: "Estocolmo", code: "STO", lat: 59.33, lon: 18.07, zone: "Europe/Stockholm", open: 9, close: 17.5 },
  { id: "TMX", city: "Toronto", code: "TOR", lat: 43.65, lon: -79.38, zone: "America/Toronto", open: 9.5, close: 16 },
  { id: "CHI", city: "Chicago", code: "CHI", lat: 41.88, lon: -87.63 },
  { id: "SFO", city: "San Francisco", code: "SFO", lat: 37.77, lon: -122.42 },
  { id: "NYSE", city: "Nueva York", code: "NYC", lat: 40.71, lon: -74.01, zone: "America/New_York", open: 9.5, close: 16 },
  { id: "BMV", city: "Ciudad de Mexico", code: "MEX", lat: 19.43, lon: -99.13, zone: "America/Mexico_City", open: 8.5, close: 15 },
  { id: "B3", city: "Sao Paulo", code: "SAO", lat: -23.55, lon: -46.63, zone: "America/Sao_Paulo", open: 10, close: 17 },
  { id: "BYMA", city: "Buenos Aires", code: "BUE", lat: -34.61, lon: -58.38, zone: "America/Argentina/Buenos_Aires", open: 11, close: 17 },
  { id: "BVC", city: "Bogota", code: "BOG", lat: 4.71, lon: -74.07, zone: "America/Bogota", open: 9.5, close: 16 },
  { id: "SCL", city: "Santiago", code: "SCL", lat: -33.46, lon: -70.65, zone: "America/Santiago", open: 9.5, close: 17 },
];

/** Rutas destacadas entre las plazas principales (mismos pares que el mapa anterior). */
const ARC_PAIRS: [string, string][] = [
  ["NYSE", "LSE"], ["NYSE", "ENX"], ["NYSE", "TSE"], ["NYSE", "HKEX"],
  ["NYSE", "SGX"], ["NYSE", "B3"], ["NYSE", "TMX"], ["NYSE", "JSE"], ["NYSE", "ASX"],
  ["LSE", "XETRA"], ["LSE", "TSE"], ["LSE", "HKEX"], ["LSE", "SGX"], ["LSE", "NSE"],
  ["LSE", "TADAWUL"], ["LSE", "ASX"], ["LSE", "JSE"],
  ["XETRA", "SGX"], ["XETRA", "HKEX"],
  ["TSE", "SGX"], ["TSE", "ASX"], ["TSE", "KRX"],
  ["HKEX", "SSE"], ["HKEX", "SGX"],
  ["SGX", "ASX"], ["SGX", "NSE"],
  ["B3", "LSE"], ["B3", "ENX"],
];

const MAJOR_IDS = new Set(ARC_PAIRS.flat());

/* Proyeccion equirrectangular, igual que el antiguo mapa. */
/* Franja de latitud mostrada: ampliada respecto al original (70/-58) para
 * que el propio mapa real (sin inventar relleno) ya tenga una proporcion
 * mas cercana a la de una ventana de escritorio normal. Sigue dejando de
 * sobra a todas las plazas reales (la mas al norte, Estocolmo, a 59.3°; la
 * mas al sur, Melbourne, a -37.8°). */
const LAT_MAX = 88;
const LAT_MIN = -82;
const LAT_SPAN = LAT_MAX - LAT_MIN;
const VB_W = 1000;
/* Alto del contenido real (franja de latitud anterior). */
const CONTENT_H = Math.round((LAT_SPAN / 360) * VB_W);
/* Pequeno margen extra de "oceano vacio" arriba/abajo (ademas del propio
 * contenido ya ampliado), solo el minimo necesario para que el aspecto del
 * viewBox (ancho/alto) quede por debajo del de cualquier ventana de
 * escritorio normal (~1.65), asi "slice" recorta siempre en vertical -
 * dentro de este margen, invisible por ser el mismo color de fondo - y
 * nunca en horizontal, sin necesitar tanto relleno como antes porque ahora
 * el propio contenido ya aporta la mayor parte de esa altura. */
const TARGET_ASPECT = 1.65;
const VB_H = Math.round(VB_W / TARGET_ASPECT);
const PAD_Y = Math.max(0, Math.round((VB_H - CONTENT_H) / 2));

function project(lon: number, lat: number): [number, number] {
  return [
    ((lon + 180) / 360) * VB_W,
    PAD_Y + ((LAT_MAX - Math.max(LAT_MIN, Math.min(LAT_MAX, lat))) / LAT_SPAN) * CONTENT_H,
  ];
}

interface GeoFeature {
  t: string;
  c: number[][][];
}

const COLORS = {
  bg: "#faf8f2",
  land: "#e7ddc6",
  landStroke: "#c9b98e",
  grid: "rgba(90,74,40,0.12)",
  gridLabel: "rgba(80,66,38,0.45)",
  arc: "#c8972a",
  arcMajor: "#b4822a",
  markerRingMajor: "#c8972a",
  markerRingMinor: "#a9915f",
  labelCity: "#3a2f1a",
  labelCode: "#8c7c53",
  statusOpen: "#39ff6b",
  statusClosed: "#ff2d4d",
  statusUnknown: "#a39a86",
};

type MarketStatus = "open" | "closed" | "unknown";

function marketStatus(hub: Hub, now: Date): MarketStatus {
  if (!hub.zone || hub.open == null || hub.close == null) return "unknown";
  return isSessionOpen(now, hub.zone, hub.open, hub.close) ? "open" : "closed";
}

function arcPath(x1: number, y1: number, x2: number, y2: number): string {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 - Math.min(dist * 0.22, 130);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function MarketMap() {
  const [geo, setGeo] = useState<GeoFeature[] | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/world_small.json")
      .then((res) => res.json())
      .then((data: GeoFeature[]) => {
        if (!cancelled) setGeo(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Semaforo de apertura: se calcula en cliente (evita desajustes de hidratacion
  // SSR/cliente) y se refresca cada minuto, de sobra para un indicador abierto/cerrado.
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const landPaths = useMemo(() => {
    if (!geo) return [];
    return geo.map((feature, idx) => {
      const d = feature.c
        .map((ring) => {
          const pts = ring.map(([lon, lat]) => project(lon, lat));
          return pts.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ") + " Z";
        })
        .join(" ");
      return <path key={idx} d={d} fill={COLORS.land} stroke={COLORS.landStroke} strokeWidth={0.7} />;
    });
  }, [geo]);

  const hubPx = useMemo(() => {
    const map = new Map<string, [number, number]>();
    for (const hub of HUBS) map.set(hub.id, project(hub.lon, hub.lat));
    return map;
  }, []);

  const gridLines = useMemo(() => {
    const lines: ReactElement[] = [];
    for (let lon = -180; lon <= 180; lon += 30) {
      const [x] = project(lon, 0);
      // Los meridianos solo cubren la franja real de contenido (no el margen
      // de oceano arriba/abajo), para que no "floten" sueltos en el relleno.
      lines.push(<line key={`v${lon}`} x1={x} y1={PAD_Y} x2={x} y2={PAD_Y + CONTENT_H} stroke={COLORS.grid} strokeWidth={0.6} />);
    }
    for (let lat = Math.ceil(LAT_MIN / 10) * 10; lat <= LAT_MAX; lat += 10) {
      const [, y] = project(0, lat);
      lines.push(<line key={`h${lat}`} x1={0} y1={y} x2={VB_W} y2={y} stroke={COLORS.grid} strokeWidth={0.6} />);
      lines.push(
        <text key={`hl${lat}`} x={VB_W - 6} y={y - 3} textAnchor="end" fontSize={8} fill={COLORS.gridLabel} fontFamily="ui-monospace, monospace">
          {Math.abs(Math.round(lat))}°
        </text>,
      );
    }
    return lines;
  }, []);

  return (
    <div className="absolute inset-0" aria-hidden>
      <style>{`
        @keyframes avizorHubPulse {
          0%   { transform: scale(0.85); opacity: 0.55; }
          70%  { transform: scale(1.9);  opacity: 0; }
          100% { transform: scale(1.9);  opacity: 0; }
        }
        .avizor-hub-pulse {
          transform-origin: center;
          transform-box: fill-box;
          animation: avizorHubPulse 3.2s ease-out infinite;
        }
        @keyframes avizorStatusPulse {
          0%, 100% { opacity: 1; }
          50%      { opacity: 0.45; }
        }
        .avizor-status-open {
          animation: avizorStatusPulse 2s ease-in-out infinite;
        }
      `}</style>
      {/* preserveAspectRatio="slice": el mapa cubre todo el alto/ancho del hero,
          sin dejar franjas vacias arriba/abajo (recorta algo de los lados, igual
          que cualquier imagen de fondo a pantalla completa). */}
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <rect x={0} y={0} width={VB_W} height={VB_H} fill={COLORS.bg} />
        {gridLines}
        {landPaths}
        {ARC_PAIRS.map(([a, b], idx) => {
          const pa = hubPx.get(a);
          const pb = hubPx.get(b);
          if (!pa || !pb) return null;
          const isMajor = idx < 9; // las que salen de NYSE, algo mas marcadas
          return (
            <path
              key={`${a}-${b}`}
              d={arcPath(pa[0], pa[1], pb[0], pb[1])}
              fill="none"
              stroke={isMajor ? COLORS.arcMajor : COLORS.arc}
              strokeWidth={isMajor ? 1.1 : 0.8}
              strokeLinecap="round"
              opacity={isMajor ? 0.55 : 0.32}
            />
          );
        })}
        {HUBS.map((hub) => {
          const p = hubPx.get(hub.id);
          if (!p) return null;
          const [x, y] = p;
          const major = MAJOR_IDS.has(hub.id);
          const ringR = major ? 6.5 : 4.2;
          const dotR = major ? 2.8 : 2;
          // Antes de montar en cliente (now === null) se pinta "unknown" (gris)
          // para que el primer render coincida siempre con el del servidor.
          const status: MarketStatus = now ? marketStatus(hub, now) : "unknown";
          const statusColor =
            status === "open" ? COLORS.statusOpen : status === "closed" ? COLORS.statusClosed : COLORS.statusUnknown;
          return (
            <g key={hub.id}>
              {major ? (
                <circle cx={x} cy={y} r={ringR} fill="none" stroke={COLORS.markerRingMajor} strokeWidth={1} className="avizor-hub-pulse" />
              ) : null}
              <circle cx={x} cy={y} r={ringR} fill="none" stroke={major ? COLORS.markerRingMajor : COLORS.markerRingMinor} strokeWidth={major ? 1.1 : 0.8} opacity={0.75} />
              <circle
                cx={x}
                cy={y}
                r={dotR}
                fill={statusColor}
                stroke="rgba(255,255,255,0.65)"
                strokeWidth={0.5}
                style={
                  status !== "unknown"
                    ? { filter: `drop-shadow(0 0 2.4px ${statusColor}) drop-shadow(0 0 5px ${statusColor})` }
                    : undefined
                }
                className={status === "open" ? "avizor-status-open" : undefined}
              />
              <text x={x + ringR + 4} y={y + 2.5} fontSize={major ? 8.6 : 7.4} fontWeight={600} fill={COLORS.labelCity} fontFamily="ui-sans-serif, system-ui, sans-serif" letterSpacing={0.2}>
                {hub.city.toUpperCase()}
              </text>
              <text x={x + ringR + 4} y={y + 2.5 + (major ? 9.5 : 8.3)} fontSize={major ? 7 : 6} fill={COLORS.labelCode} fontFamily="ui-monospace, monospace">
                {hub.code}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
