"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isSessionOpen } from "@/lib/marketTimezone";

/* ─── 31 Mercados globales ───────────────────────────────────────── */
const MKTS = [
  { id: "ASX",     lat: -33.87, lon: 151.21, zone: "Australia/Sydney",                     open: 10,    close: 16   },
  { id: "NZX",     lat: -36.87, lon: 174.77, zone: "Pacific/Auckland",                     open: 10,    close: 17   },
  { id: "TSE",     lat:  35.68, lon: 139.69, zone: "Asia/Tokyo",                           open:  9,    close: 15.5 },
  { id: "KRX",     lat:  37.57, lon: 126.98, zone: "Asia/Seoul",                           open:  9,    close: 15.5 },
  { id: "TWSE",    lat:  25.05, lon: 121.56, zone: "Asia/Taipei",                          open:  9,    close: 13.5 },
  { id: "HKEX",    lat:  22.32, lon: 114.17, zone: "Asia/Hong_Kong",                       open:  9.5,  close: 16   },
  { id: "SSE",     lat:  31.23, lon: 121.47, zone: "Asia/Shanghai",                        open:  9.5,  close: 15   },
  { id: "SGX",     lat:   1.35, lon: 103.82, zone: "Asia/Singapore",                       open:  9,    close: 17   },
  { id: "IDX",     lat:  -6.21, lon: 106.85, zone: "Asia/Jakarta",                         open:  9,    close: 15.5 },
  { id: "BSE",     lat:  18.93, lon:  72.83, zone: "Asia/Kolkata",                         open:  9.25, close: 15.5 },
  { id: "DFM",     lat:  25.2,  lon:  55.27, zone: "Asia/Dubai",                           open: 10,    close: 14   },
  { id: "TADAWUL", lat:  24.69, lon:  46.72, zone: "Asia/Riyadh",                          open: 10,    close: 15   },
  { id: "TASE",    lat:  32.08, lon:  34.78, zone: "Asia/Jerusalem",                       open:  9.5,  close: 17.5 },
  { id: "EGX",     lat:  30.06, lon:  31.24, zone: "Africa/Cairo",                         open: 10,    close: 14.5 },
  { id: "NSE",     lat:   6.52, lon:   3.38, zone: "Africa/Lagos",                         open: 10,    close: 14.5 },
  { id: "JSE",     lat: -26.2,  lon:  28.04, zone: "Africa/Johannesburg",                  open:  9,    close: 17   },
  { id: "MOEX",    lat:  55.75, lon:  37.62, zone: "Europe/Moscow",                        open: 10,    close: 18.5 },
  { id: "LSE",     lat:  51.51, lon:  -0.13, zone: "Europe/London",                        open:  8,    close: 16.5 },
  { id: "XETRA",   lat:  50.11, lon:   8.68, zone: "Europe/Berlin",                        open:  9,    close: 17.5 },
  { id: "ENX",     lat:  48.86, lon:   2.35, zone: "Europe/Paris",                         open:  9,    close: 17.5 },
  { id: "BME",     lat:  40.42, lon:  -3.7,  zone: "Europe/Madrid",                        open:  9,    close: 17.5 },
  { id: "SIX",     lat:  47.38, lon:   8.54, zone: "Europe/Zurich",                        open:  9,    close: 17.5 },
  { id: "OMX",     lat:  59.33, lon:  18.07, zone: "Europe/Stockholm",                     open:  9,    close: 17.5 },
  { id: "TMX",     lat:  43.65, lon: -79.38, zone: "America/Toronto",                      open:  9.5,  close: 16   },
  { id: "NYSE",    lat:  40.71, lon: -74.01, zone: "America/New_York",                     open:  9.5,  close: 16   },
  { id: "BMV",     lat:  19.43, lon: -99.13, zone: "America/Mexico_City",                  open:  8.5,  close: 15   },
  { id: "B3",      lat: -23.55, lon: -46.63, zone: "America/Sao_Paulo",                    open: 10,    close: 17   },
  { id: "BYMA",    lat: -34.61, lon: -58.38, zone: "America/Argentina/Buenos_Aires",       open: 11,    close: 17   },
  { id: "BVC",     lat:   4.71, lon: -74.07, zone: "America/Bogota",                       open:  9.5,  close: 16   },
  { id: "BVL",     lat: -12.05, lon: -77.03, zone: "America/Lima",                         open:  9.25, close: 16   },
  { id: "SCL",     lat: -33.46, lon: -70.65, zone: "America/Santiago",                     open:  9.5,  close: 17   },
] as const;

const MKT_NAME: Record<string, string> = {
  ASX:"ASX", NZX:"NZX", TSE:"TSE", KRX:"KOSPI", TWSE:"TWSE",
  HKEX:"HKEX", SSE:"SSE", SGX:"SGX", IDX:"IDX", BSE:"BSE",
  NSE:"NSE", DSE:"DSE", TASE:"TASE", TADAWUL:"Tadawul", QSE:"QSE",
  DFM:"DFM", ADX:"ADX", EGX:"EGX", JSE:"JSE", LSE:"LSE",
  EURONEXT:"Euronext", FRA:"FRA", SIX:"SIX", OMX:"OMX", OSE:"OSE",
  WSE:"WSE", BME:"BME", BIT:"BIT", BIST:"BIST", NYSE:"NYSE",
  NASDAQ:"NASDAQ", TSX:"TSX", BMEX:"BME", B3:"B3", BCS:"BCS",
  MERVAL:"Merval", BVC:"BVC",
};


/* ─── Clusters de luces de ciudad (lon, lat, radio_px, num_dots) ── */
const CITY_C = [
  // Asia-Pacífico
  { lon: 139.7, lat:  35.7, r: 20, n: 140 }, // Tokyo
  { lon: 135.5, lat:  34.7, r: 14, n:  75 }, // Osaka
  { lon: 126.9, lat:  37.6, r: 14, n:  80 }, // Seoul
  { lon: 116.4, lat:  39.9, r: 16, n:  95 }, // Beijing
  { lon: 121.5, lat:  31.2, r: 14, n:  80 }, // Shanghai
  { lon: 114.2, lat:  22.3, r: 12, n:  65 }, // Hong Kong
  { lon: 113.3, lat:  23.1, r:  9, n:  45 }, // Guangzhou
  { lon: 104.1, lat:  30.6, r:  8, n:  35 }, // Chengdu
  { lon: 120.3, lat:  36.1, r:  7, n:  30 }, // Qingdao
  // Sur de Asia
  { lon:  72.8, lat:  19.1, r: 14, n:  70 }, // Mumbai
  { lon:  77.2, lat:  28.6, r: 13, n:  65 }, // Delhi
  { lon:  88.4, lat:  22.6, r: 10, n:  50 }, // Kolkata
  { lon:  80.3, lat:  13.1, r:  9, n:  40 }, // Chennai
  { lon:  72.8, lat:  21.2, r:  7, n:  30 }, // Surat
  { lon:  78.5, lat:  17.4, r:  7, n:  30 }, // Hyderabad
  // SE Asia
  { lon: 100.5, lat:  13.8, r: 10, n:  50 }, // Bangkok
  { lon: 103.8, lat:   1.4, r:  9, n:  45 }, // Singapore
  { lon: 106.8, lat:  10.8, r:  8, n:  35 }, // Ho Chi Minh
  { lon: 106.8, lat:  -6.2, r: 12, n:  60 }, // Jakarta
  // Oriente Medio
  { lon:  46.7, lat:  24.7, r: 10, n:  50 }, // Riyadh
  { lon:  55.3, lat:  25.2, r:  9, n:  45 }, // Dubai
  { lon:  34.8, lat:  32.1, r:  7, n:  30 }, // Tel Aviv
  { lon:  31.2, lat:  30.1, r: 11, n:  55 }, // Cairo
  { lon:  28.9, lat:  41.0, r: 11, n:  55 }, // Istanbul
  // Africa
  { lon:   3.4, lat:   6.5, r:  9, n:  40 }, // Lagos
  { lon:  28.0, lat: -26.2, r:  9, n:  40 }, // Johannesburg
  { lon:  36.8, lat:  -1.3, r:  7, n:  30 }, // Nairobi
  { lon:  18.4, lat: -33.9, r:  8, n:  35 }, // Cape Town
  // Europa
  { lon:  37.6, lat:  55.75,r: 14, n:  75 }, // Moscow
  { lon:  30.5, lat:  50.5, r:  9, n:  40 }, // Kyiv
  { lon:  -0.1, lat:  51.5, r: 16, n:  95 }, // London
  { lon:   2.4, lat:  48.9, r: 14, n:  75 }, // Paris
  { lon:  13.4, lat:  52.5, r: 12, n:  65 }, // Berlin
  { lon:   8.7, lat:  50.1, r: 10, n:  50 }, // Frankfurt
  { lon:  12.5, lat:  41.9, r: 11, n:  55 }, // Rome
  { lon:   4.9, lat:  52.4, r: 10, n:  50 }, // Amsterdam
  { lon:   2.2, lat:  41.4, r:  9, n:  45 }, // Barcelona
  { lon:  18.1, lat:  59.3, r:  9, n:  40 }, // Stockholm
  { lon:   8.5, lat:  47.4, r:  9, n:  40 }, // Zurich
  { lon:  24.9, lat:  60.2, r:  7, n:  30 }, // Helsinki
  { lon:  14.5, lat:  50.1, r:  7, n:  30 }, // Prague
  { lon:  23.7, lat:  38.0, r:  8, n:  35 }, // Athens
  { lon:  -9.1, lat:  38.7, r:  8, n:  35 }, // Lisbon
  // North America
  { lon: -74.0, lat:  40.7, r: 20, n: 130 }, // New York
  { lon: -87.6, lat:  41.9, r: 16, n:  90 }, // Chicago
  { lon:-118.2, lat:  34.1, r: 16, n:  90 }, // LA
  { lon:-122.4, lat:  37.8, r: 12, n:  60 }, // SF
  { lon: -79.4, lat:  43.7, r: 12, n:  60 }, // Toronto
  { lon: -71.1, lat:  42.4, r: 10, n:  50 }, // Boston
  { lon: -80.2, lat:  25.8, r:  9, n:  40 }, // Miami
  { lon: -95.4, lat:  29.8, r: 10, n:  50 }, // Houston
  { lon: -99.1, lat:  19.4, r: 12, n:  65 }, // Mexico City
  { lon: -77.0, lat:  38.9, r: 10, n:  50 }, // Washington
  { lon:-104.9, lat:  39.7, r:  8, n:  35 }, // Denver
  { lon:-123.1, lat:  49.3, r:  9, n:  40 }, // Vancouver
  { lon: -73.6, lat:  45.5, r:  9, n:  40 }, // Montreal
  // South America
  { lon: -46.6, lat: -23.6, r: 15, n:  85 }, // São Paulo
  { lon: -43.2, lat: -22.9, r: 12, n:  60 }, // Rio
  { lon: -58.4, lat: -34.6, r: 11, n:  55 }, // Buenos Aires
  { lon: -70.7, lat: -33.5, r:  9, n:  40 }, // Santiago
  // Australia
  { lon: 144.9, lat: -37.8, r: 12, n:  60 }, // Melbourne
  { lon: 151.2, lat: -33.9, r: 11, n:  55 }, // Sydney
  { lon: 174.8, lat: -36.9, r:  7, n:  28 }, // Auckland
  { lon: 115.9, lat: -32.0, r:  7, n:  28 }, // Perth
  // Corredores adicionales densificación
  // US East Coast corridor (Boston-DC)
  { lon: -72.0, lat:  41.8, r:  7, n:  30 }, // Hartford-Springfield
  { lon: -74.6, lat:  40.2, r:  7, n:  28 }, // NJ corridor
  { lon: -75.2, lat:  39.9, r:  9, n:  40 }, // Philadelphia
  { lon: -76.6, lat:  39.3, r:  7, n:  28 }, // Baltimore
  // Rhin-Ruhr (mega-cluster Europa)
  { lon:   6.8, lat:  51.2, r: 10, n:  55 }, // Dusseldorf
  { lon:   7.0, lat:  51.5, r:  9, n:  45 }, // Ruhr-Nord
  { lon:   6.1, lat:  50.8, r:  8, n:  38 }, // Aachen-Liege
  { lon:   4.4, lat:  50.8, r:  9, n:  42 }, // Bruxelles
  { lon:   4.9, lat:  51.0, r:  7, n:  30 }, // Antwerp
  // UK cluster
  { lon:  -1.9, lat:  52.5, r: 10, n:  50 }, // Birmingham
  { lon:  -2.0, lat:  53.5, r:  9, n:  40 }, // Manchester
  { lon:  -3.2, lat:  55.9, r:  8, n:  35 }, // Glasgow
  // Nile Delta
  { lon:  31.3, lat:  30.1, r: 12, n:  60 }, // Cairo-delta
  { lon:  31.8, lat:  30.8, r:  8, n:  38 }, // Nile north
  { lon:  29.9, lat:  31.2, r:  6, n:  25 }, // Alexandria
  // India costera
  { lon:  73.0, lat:  18.5, r:  9, n:  40 }, // Mumbai suburb
  { lon:  80.0, lat:  13.0, r:  8, n:  35 }, // Chennai coast
  { lon:  76.3, lat:  10.0, r:  7, n:  28 }, // Kerala
  // China Yangtze
  { lon: 118.8, lat:  32.1, r: 11, n:  55 }, // Nanjing
  { lon: 120.2, lat:  30.3, r: 10, n:  50 }, // Hangzhou
  { lon: 114.3, lat:  30.6, r: 11, n:  55 }, // Wuhan
  // Japan Tokaido
  { lon: 136.9, lat:  35.2, r:  8, n:  38 }, // Nagoya
  { lon: 130.4, lat:  33.6, r:  8, n:  35 }, // Fukuoka
  // Korea industrial
  { lon: 128.6, lat:  35.9, r:  7, n:  28 }, // Daegu
  { lon: 129.1, lat:  35.1, r:  8, n:  35 }, // Busan
  // US Midwest/West
  { lon: -83.0, lat:  42.3, r:  9, n:  40 }, // Detroit
  { lon: -75.5, lat:  43.0, r:  7, n:  28 }, // Syracuse
  { lon: -81.7, lat:  41.5, r:  8, n:  35 }, // Cleveland
  { lon: -86.8, lat:  36.2, r:  7, n:  28 }, // Nashville
  { lon: -84.4, lat:  33.7, r:  9, n:  40 }, // Atlanta
  { lon:-122.3, lat:  47.6, r:  9, n:  40 }, // Seattle
  { lon:-112.1, lat:  33.4, r:  8, n:  35 }, // Phoenix
  // Canada
  { lon: -79.6, lat:  43.6, r:  8, n:  35 }, // Toronto-east
  { lon: -75.7, lat:  45.4, r:  7, n:  28 }, // Ottawa
];

/* ─── Arcos de liquidez [from, to, colorIndex: 0=cyan 1=gold] ───── */
type MktId = (typeof MKTS)[number]["id"];
const ARC_PAIRS: [MktId, MktId][] = [
  ["NYSE",    "LSE"    ],
  ["NYSE",    "ENX"    ],
  ["NYSE",    "TSE"    ],
  ["NYSE",    "HKEX"   ],
  ["NYSE",    "SGX"    ],
  ["NYSE",    "B3"     ],
  ["NYSE",    "TMX"    ],
  ["NYSE",    "JSE"    ],
  ["NYSE",    "ASX"    ],
  ["LSE",     "XETRA"  ],
  ["LSE",     "TSE"    ],
  ["LSE",     "HKEX"   ],
  ["LSE",     "SGX"    ],
  ["LSE",     "NSE"    ],
  ["LSE",     "TADAWUL"],
  ["LSE",     "ASX"    ],
  ["LSE",     "JSE"    ],
  ["XETRA",   "SGX"    ],
  ["XETRA",   "HKEX"   ],
  ["TSE",     "SGX"    ],
  ["TSE",     "ASX"    ],
  ["TSE",     "KRX"    ],
  ["HKEX",    "SSE"    ],
  ["HKEX",    "SGX"    ],
  ["SGX",     "ASX"    ],
  ["SGX",     "NSE"    ],
  ["B3",      "LSE"    ],
  ["B3",      "ENX"    ],
];

/* ─── Sesiones del timeline ──────────────────────────────────────── */
const SESSIONS = [
  { label: "SYD",  startH: 22, endH: 31,   color: "rgba(96,165,250,0.5)"  },
  { label: "TYO",  startH:  0, endH:  6,   color: "rgba(52,211,153,0.5)"  },
  { label: "LDN",  startH:  7, endH: 17,   color: "rgba(56,189,248,0.6)"  },
  { label: "NYC",  startH: 13.5, endH: 20, color: "rgba(239,100,80,0.5)"  },
];

/* Fase aleatoria fija por nodo */
const PHASE = MKTS.map((_, i) => Math.sin(i * 7.3) * Math.PI);

/* ─── Proyección equirrectangular ────────────────────────────────── */
const LAT_MAX = 70, LAT_MIN = -58, LAT_SPAN = LAT_MAX - LAT_MIN;

function mapPx(lon: number, lat: number, W: number, H: number): [number, number] {
  return [
    (lon + 180) / 360 * W,
    (LAT_MAX - Math.max(LAT_MIN, Math.min(LAT_MAX, lat))) / LAT_SPAN * H,
  ];
}

/* ─── Posición real del sol ──────────────────────────────────────── */
function sunPos(d: Date) {
  const JD = d.getTime() / 86400000 + 2440587.5;
  const n  = JD - 2451545;
  const L  = ((280.460 + 0.9856474 * n) % 360 + 360) % 360;
  const g  = ((357.528 + 0.9856003 * n) % 360 + 360) % 360 * Math.PI / 180;
  const λ  = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * Math.PI / 180;
  const ε  = 23.439 * Math.PI / 180;
  const decl = Math.asin(Math.sin(ε) * Math.sin(λ));
  const UT   = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const GMST = (6.697375 + 0.0657098242 * n + UT) % 24;
  const RA   = Math.atan2(Math.cos(ε) * Math.sin(λ), Math.cos(λ));
  const GHA  = ((GMST * 15 - RA * 180 / Math.PI) % 360 + 360) % 360;
  let lon    = (360 - GHA) % 360;
  if (lon > 180) lon -= 360;
  return { lat: decl * 180 / Math.PI, lon };
}

function isNightAt(lon: number, lat: number, sun: { lat: number; lon: number }): boolean {
  const φ  = (lat * Math.PI) / 180;
  const δ  = (sun.lat * Math.PI) / 180;
  const Δλ = ((lon - sun.lon) * Math.PI) / 180;
  return Math.sin(φ) * Math.sin(δ) + Math.cos(φ) * Math.cos(δ) * Math.cos(Δλ) < 0;
}

/* ─── Pseudo-random determinista ────────────────────────────────── */
function det(s: number): number {
  return Math.abs(Math.sin(s * 127.1 + 311.7) * 43758.5453) % 1;
}

/* ─── Bezier cuadrático ──────────────────────────────────────────── */
function bz(x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, pt: number): [number, number] {
  const p = Math.max(0, Math.min(1, pt)), q = 1 - p;
  return [q*q*x1 + 2*q*p*cx + p*p*x2, q*q*y1 + 2*q*p*cy + p*p*y2];
}

/* ─── HUD State ──────────────────────────────────────────────────── */
interface HudState {
  utcStr: string;
  openCount: number;
  asiaOpen: boolean;
  europeOpen: boolean;
  americasOpen: boolean;
  utcFraction: number;
}

const ASIA_IDS     = new Set(["ASX","NZX","TSE","KRX","TWSE","HKEX","SSE","SGX","IDX","BSE","DFM","TADAWUL","TASE","EGX","NSE","JSE"]);
const EUROPE_IDS   = new Set(["LSE","XETRA","ENX","BME","SIX","OMX","MOEX"]);
const AMERICAS_IDS = new Set(["NYSE","TMX","BMV","B3","BYMA","BVC","BVL","SCL"]);

function isOpen(m: (typeof MKTS)[number], now: Date): boolean {
  return isSessionOpen(now, m.zone, m.open, m.close);
}

/* ─── Cache de dots de luces ─────────────────────────────────────── */
interface DotCache {
  dots: { x: number; y: number; s: number; blink: number; lon: number; lat: number }[];
  W: number; H: number;
}

/* ─── Componente ─────────────────────────────────────────────────── */
export function MarketGlobe() {
  const [canvasNode, setCanvasNode] = useState<HTMLCanvasElement | null>(null);
  const geoRef    = useRef<Array<{ t: string; c: number[][][] }> | null>(null);
  const rafRef    = useRef<number>(0);
  const dotsCache = useRef<DotCache | null>(null);
  const dayTexRef   = useRef<HTMLImageElement | null>(null);
  const nightTexRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useCallback((node: HTMLCanvasElement | null) => setCanvasNode(node), []);

  const [hud, setHud] = useState<HudState>({
    utcStr: "--:--:--", openCount: 0,
    asiaOpen: false, europeOpen: false, americasOpen: false, utcFraction: 0,
  });

  /* ── Carga GeoJSON ── */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const res = await fetch("/world_small.json");
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (!cancelled) geoRef.current = data;
          return;
        } catch {
          await new Promise(r => setTimeout(r, 350 * (attempt + 1)));
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  /* ── Carga texturas día/noche ── */
  useEffect(() => {
    const loadImg = (src: string) => {
      const img = new Image();
      img.src = src;
      return img;
    };
    const day   = loadImg("/textures/earth_day.png");
    const night = loadImg("/textures/earth_night.png");
    day.onload   = () => { dayTexRef.current   = day;   };
    night.onload = () => { nightTexRef.current = night; };
  }, []);

  /* ── HUD ticker ── */
  useEffect(() => {
    const update = () => {
      const now = new Date();
      const h = now.getUTCHours(), m = now.getUTCMinutes(), s = now.getUTCSeconds();
      const pad = (n: number) => n.toString().padStart(2, "0");
      const openMkts = MKTS.filter(mkt => isOpen(mkt, now));
      setHud({
        utcStr: `${pad(h)}:${pad(m)}:${pad(s)}`,
        openCount: openMkts.length,
        asiaOpen:     openMkts.some(m => ASIA_IDS.has(m.id)),
        europeOpen:   openMkts.some(m => EUROPE_IDS.has(m.id)),
        americasOpen: openMkts.some(m => AMERICAS_IDS.has(m.id)),
        utcFraction: (h + m / 60 + s / 3600) / 24,
      });
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  /* ── Animación canvas ── */
  useEffect(() => {
    const canvas = canvasNode;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let t = 0, running = true;

    function resize(): boolean {
      if (!canvas || !ctx) return false;
      // Fallback robusto: clientWidth puede ser 0 en VS Code webview o iframes
      const W = canvas.clientWidth  || canvas.offsetWidth  || (canvas.parentElement?.clientWidth  ?? 0) || window.innerWidth;
      const H = canvas.clientHeight || canvas.offsetHeight || (canvas.parentElement?.clientHeight ?? 0) || window.innerHeight;
      if (W < 2 || H < 2) return false;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.floor(W * dpr), bh = Math.floor(H * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw; canvas.height = bh;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        dotsCache.current = null; // invalida cache al resize
      }
      return true;
    }

    function getLightDots(W: number, H: number) {
      const c = dotsCache.current;
      if (c && c.W === W && c.H === H) return c.dots;
      const dots: DotCache["dots"] = [];
      const sx = W / 1920, sy = H / 1080;
      for (let ci = 0; ci < CITY_C.length; ci++) {
        const city = CITY_C[ci];
        const [cx, cy] = mapPx(city.lon, city.lat, W, H);
        for (let i = 0; i < city.n * 2; i++) {
          const seed = ci * 1000 + i;
          const ang  = det(seed) * Math.PI * 2;
          const dist = det(seed + 0.5) * city.r;
          dots.push({
            x: cx + Math.cos(ang) * dist * sx,
            y: cy + Math.sin(ang) * dist * sy,
            s: 0.5 + det(seed + 0.7) * 1.1,
            blink: det(seed + 0.3) * 6.28,
            lon: city.lon,
            lat: city.lat,
          });
        }
      }
      dotsCache.current = { dots, W, H };
      return dots;
    }

    const scheduleFrame = () => {
      if (!running) return;
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(drawFrame);
    };

    const ro = new ResizeObserver(() => scheduleFrame());
    ro.observe(canvas);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    // Timeout fallback: fuerza el primer render aunque ResizeObserver tarde (VS Code webview, iframes)
    const initTimer = setTimeout(() => scheduleFrame(), 80);

    function drawFrame() {
      if (!canvas || !ctx) return;
      if (!resize()) { rafRef.current = requestAnimationFrame(drawFrame); return; }

      const W = canvas.clientWidth  || canvas.offsetWidth  || window.innerWidth;
      const H = canvas.clientHeight || canvas.offsetHeight || window.innerHeight;
      t += 0.016;
      ctx.clearRect(0, 0, W, H);

      /* ── 1. Fondo base oscuro (fallback mientras carga textura) ── */
      ctx.fillStyle = "#020c1e";
      ctx.fillRect(0, 0, W, H);

      /* ── 2. Textura diurna — mapa topográfico base ── */
      if (dayTexRef.current) {
        const _iw = dayTexRef.current.naturalWidth;
        const _ih = dayTexRef.current.naturalHeight;
        const _sy = (90 - LAT_MAX) / 180 * _ih;
        const _sh = LAT_SPAN / 180 * _ih;
        ctx.globalAlpha = 0.88;
        ctx.drawImage(dayTexRef.current, 0, _sy, _iw, _sh, 0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      /* ── 3. Terminador solar — cálculo ── */
      const now = new Date();
      const sun = sunPos(now);
      const δ   = sun.lat * Math.PI / 180;
      const STEPS = 500;
      const termPts: [number, number][] = [];

      for (let i = 0; i <= STEPS; i++) {
        const λ  = ((i / STEPS) * 360 - 180) * Math.PI / 180;
        const Δλ = λ - sun.lon * Math.PI / 180;
        const tLat = Math.atan(-Math.cos(Δλ) / Math.tan(δ)) * 180 / Math.PI;
        if (isFinite(tLat)) termPts.push(mapPx(i / STEPS * 360 - 180, tLat, W, H));
      }

      let nightAbove = false;
      if (termPts.length > 2) {
        const probeLon  = ((sun.lon + 180 + 540) % 360) - 180;
        const termIdx   = Math.min(STEPS, Math.max(0, Math.round(((probeLon + 180) / 360) * STEPS)));
        const termY     = termPts[termIdx]?.[1] ?? H / 2;
        const [, probeY] = mapPx(probeLon, 0, W, H);
        const probeNight = isNightAt(probeLon, 0, sun);
        nightAbove = probeNight ? probeY < termY : probeY > termY;

        /* ── 4. Textura nocturna clipeada a zona de noche ── */
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(termPts[0][0], termPts[0][1]);
        for (const p of termPts) ctx.lineTo(p[0], p[1]);
        if (nightAbove) { ctx.lineTo(W, 0); ctx.lineTo(0, 0); }
        else             { ctx.lineTo(W, H); ctx.lineTo(0, H); }
        ctx.closePath();
        ctx.clip();
        if (nightTexRef.current) {
          const _niw = nightTexRef.current.naturalWidth;
          const _nih = nightTexRef.current.naturalHeight;
          const _nsy = (90 - LAT_MAX) / 180 * _nih;
          const _nsh = LAT_SPAN / 180 * _nih;
          ctx.globalAlpha = 0.98;
          ctx.drawImage(nightTexRef.current, 0, _nsy, _niw, _nsh, 0, 0, W, H);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = "rgba(0,2,14,0.90)";
          ctx.fill();
        }
        ctx.restore();

        /* ── 5. Halo crepuscular — 4 capas ── */
        ctx.save();
        ([
          [32, "rgba(255,135,15,0.04)",  40, "rgba(255,145,20,0.45)"],
          [12, "rgba(255,155,30,0.09)",  18, "rgba(255,165,40,0.7)" ],
          [ 3, "rgba(255,175,60,0.3)",   10, "rgba(255,190,80,0.9)" ],
          [0.8,"rgba(230,215,180,0.55)",  6, "rgba(255,235,200,1)"  ],
        ] as [number, string, number, string][]).forEach(([lw, clr, blur, glow]) => {
          ctx.beginPath();
          ctx.moveTo(termPts[0][0], termPts[0][1]);
          for (const p of termPts) ctx.lineTo(p[0], p[1]);
          ctx.lineWidth   = lw;
          ctx.strokeStyle = clr;
          ctx.shadowColor = glow;
          ctx.shadowBlur  = blur;
          ctx.stroke();
        });
        ctx.restore();
      }

      /* ── 6b. Grilla coordenadas + etiquetas (encima de texturas) ── */
      ctx.save();
      ctx.strokeStyle = "rgba(30,160,210,0.14)";
      ctx.lineWidth = 0.6;
      for (let lon = -180; lon <= 180; lon += 30) {
        ctx.beginPath();
        const [x] = mapPx(lon, 0, W, H);
        ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let lat = -60; lat <= 80; lat += 30) {
        ctx.beginPath();
        const [, y] = mapPx(0, lat, W, H);
        ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      ctx.fillStyle = "rgba(100,180,220,0.70)";
      ctx.font = `${Math.max(9, W * 0.007)}px 'Space Mono', monospace`;
      ctx.textAlign = "left";
      for (let lat = -60; lat <= 80; lat += 30) {
        const [, y] = mapPx(0, lat, W, H);
        ctx.fillText(`${lat}°`, 4, y - 3);
      }
      ctx.restore();

      /* ── 6. Arcos entre mercados ABIERTOS — cyan puro ── */
      const mktMap = new Map(MKTS.map(m => [m.id, { m, open: isOpen(m, now) }]));
      ctx.save();

      for (const [aId, bId] of ARC_PAIRS) {
        const a = mktMap.get(aId), b = mktMap.get(bId);
        if (!a?.open || !b?.open) continue;

        const [x1, y1] = mapPx(a.m.lon, a.m.lat, W, H);
        const [x2, y2] = mapPx(b.m.lon, b.m.lat, W, H);
        const mcx  = (x1 + x2) / 2;
        const arcH = Math.max(80, Math.abs(x2 - x1) * 0.55);
        const mcy  = Math.min(y1, y2) - arcH;

        // Glow exterior amplio
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mcx, mcy, x2, y2);
        ctx.strokeStyle = "rgba(0,220,230,0.07)"; ctx.lineWidth = 20; ctx.stroke();

        // Glow medio
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mcx, mcy, x2, y2);
        ctx.strokeStyle = "rgba(0,210,230,0.18)"; ctx.lineWidth = 6; ctx.stroke();

        // Línea core cyan
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mcx, mcy, x2, y2);
        ctx.strokeStyle = "rgba(30,220,240,0.80)";
        ctx.lineWidth   = 1.4;
        ctx.shadowColor = "rgba(0,230,255,0.9)";
        ctx.shadowBlur  = 8;
        ctx.stroke();
        ctx.shadowBlur  = 0;
      }
      ctx.restore();

      /* ── 7. Nodos de mercado — estilo Bloomberg circles ── */
      // Escala base: ~18px radio a 1400px de ancho
      const SCALE_R = Math.max(16, W * 0.015);

      for (let i = 0; i < MKTS.length; i++) {
        const m    = MKTS[i];
        const open = mktMap.get(m.id)?.open ?? false;
        const [mx, my] = mapPx(m.lon, m.lat, W, H);
        const pulse = 0.88 + 0.12 * Math.sin(t * 2.8 + PHASE[i]);

        // Radio adaptado al largo del ticker (chars > 4 amplían el círculo)
        const extraR = Math.max(0, (m.id.length - 3) * 3.2);
        const BASE_R = SCALE_R + extraR;

        ctx.save();

        if (open) {
          const R = BASE_R * pulse;
          // Font proporcional al radio — fijo en 9px mínimo para legibilidad
          const fSize = Math.max(8, Math.min(R * 0.60, R * 0.90 / Math.max(1, m.id.length * 0.65)));

          /* Halo exterior suave */
          const gr = ctx.createRadialGradient(mx, my, R * 0.5, mx, my, R * 2.2);
          gr.addColorStop(0, "rgba(0,220,240,0.20)");
          gr.addColorStop(1, "rgba(0,180,220,0)");
          ctx.fillStyle = gr;
          ctx.beginPath(); ctx.arc(mx, my, R * 2.2, 0, Math.PI * 2); ctx.fill();

          /* Relleno del círculo */
          ctx.fillStyle = "rgba(2,10,28,0.82)";
          ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.fill();

          /* Borde cyan */
          ctx.strokeStyle = "rgba(0,210,235,0.90)";
          ctx.lineWidth   = 1.5;
          ctx.shadowColor = "rgba(0,230,255,0.9)";
          ctx.shadowBlur  = 8;
          ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.stroke();
          ctx.shadowBlur  = 0;

          /* Ticker dentro */
          ctx.font         = `bold ${fSize}px 'Space Mono', monospace`;
          ctx.textAlign    = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle    = "rgba(0,240,255,0.95)";
          ctx.shadowColor  = "rgba(0,230,255,0.7)";
          ctx.shadowBlur   = 5;
          ctx.fillText(m.id, mx, my);
          ctx.shadowBlur   = 0;

          /* Nombre corto debajo */
          if (W > 480) {
            const label = MKT_NAME[m.id] ?? m.id;
            ctx.font         = `${Math.max(6, fSize * 0.72)}px 'Space Mono', monospace`;
            ctx.fillStyle    = "rgba(130,220,255,0.70)";
            ctx.textBaseline = "top";
            ctx.fillText(label, mx, my + R + 3);
          }
        } else {
          /* Cerrado — círculo dim */
          const Rd = BASE_R * 0.72;
          const fSize = Math.max(7, Rd * 0.58);

          ctx.fillStyle = "rgba(18,38,58,0.60)";
          ctx.beginPath(); ctx.arc(mx, my, Rd, 0, Math.PI * 2); ctx.fill();

          ctx.strokeStyle = "rgba(50,100,135,0.32)";
          ctx.lineWidth   = 0.9;
          ctx.beginPath(); ctx.arc(mx, my, Rd, 0, Math.PI * 2); ctx.stroke();

          ctx.font         = `${fSize}px 'Space Mono', monospace`;
          ctx.textAlign    = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle    = "rgba(70,130,160,0.50)";
          ctx.fillText(m.id, mx, my);

          if (W > 500) {
            const label = MKT_NAME[m.id] ?? m.id;
            ctx.font         = `${Math.max(5.5, fSize * 0.70)}px 'Space Mono', monospace`;
            ctx.fillStyle    = "rgba(55,95,125,0.38)";
            ctx.textBaseline = "top";
            ctx.fillText(label, mx, my + Rd + 2);
          }
        }

        ctx.restore();
      }

            if (running) rafRef.current = requestAnimationFrame(drawFrame);
    }

    scheduleFrame();
    return () => {
      running = false;
      clearTimeout(initTimer);
      cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, [canvasNode]);

  const uf = hud.utcFraction;

  return (
    <>
      {/* Canvas principal */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-[1] h-full w-full"
        aria-hidden
        style={{ display: "block" }}
      />

      {/* ── HUD Bar superior ── */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 z-[2]"
        style={{
          background: "linear-gradient(180deg,rgba(2,8,20,0.60) 0%,rgba(2,8,20,0.40) 30%,rgba(2,8,20,0.10) 65%,rgba(2,8,20,0) 100%)",
          backdropFilter: "blur(3px)",
          WebkitBackdropFilter: "blur(3px)",
          paddingBottom: "3rem",
        }}
      >
        <div className="flex items-center justify-between px-4 py-2 gap-2">
          {/* Izquierda: título */}
          <span className="text-[8px] font-mono tracking-[0.35em] text-cyan-400/40 uppercase hidden sm:block">
            ◈ GLOBAL MARKETS
          </span>

          {/* Centro: sesiones regionales */}
          <div className="flex items-center gap-4 sm:gap-6">
            {[
              { label: "APAC",  active: hud.asiaOpen,     color: "rgba(0,220,180,1)"  },
              { label: "EUR",   active: hud.europeOpen,   color: "rgba(56,189,248,1)" },
              { label: "AMER",  active: hud.americasOpen, color: "rgba(239,100,80,1)" },
            ].map(({ label, active, color }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div
                  className="w-1.5 h-1.5 rounded-full transition-all duration-700"
                  style={{
                    background: active ? color : "rgba(80,100,120,0.4)",
                    boxShadow:  active ? `0 0 8px ${color}` : "none",
                  }}
                />
                <span
                  className="text-[8px] sm:text-[9px] font-mono tracking-widest transition-colors duration-700"
                  style={{ color: active ? "rgba(180,255,230,0.8)" : "rgba(80,100,120,0.55)" }}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>

          {/* Derecha: open count + reloj */}
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[8px] font-mono tracking-widest text-cyan-500/50 hidden sm:block">
              {hud.openCount} OPEN
            </span>
            <span className="text-[9px] sm:text-[10px] font-mono tracking-widest text-cyan-300/60">
              UTC {hud.utcStr}
            </span>
          </div>
        </div>
      </div>

      {/* ── Timeline 24h inferior ── */}
      <div
        className="pointer-events-none absolute bottom-0 left-0 right-0 z-[2]"
        style={{ background: "linear-gradient(0deg,rgba(2,8,20,0.9) 0%,rgba(2,8,20,0) 100%)" }}
      >
        <div className="px-4 pb-2 pt-4">
          <div className="relative w-full h-5 mb-1">
            {SESSIONS.map(s => {
              const start = s.startH / 24 * 100;
              const width = (Math.min(s.endH, 24) - s.startH) / 24 * 100;
              const wrapW = s.endH > 24 ? (s.endH - 24) / 24 * 100 : 0;
              return (
                <div key={s.label}>
                  <div
                    className="absolute top-1 h-2 rounded-sm"
                    style={{ left: `${start}%`, width: `${width}%`, background: s.color, boxShadow: `0 0 6px ${s.color}` }}
                  />
                  {wrapW > 0 && (
                    <div
                      className="absolute top-1 h-2 rounded-sm"
                      style={{ left: 0, width: `${wrapW}%`, background: s.color, boxShadow: `0 0 6px ${s.color}` }}
                    />
                  )}
                  <span
                    className="absolute top-0 text-[7px] font-mono tracking-widest"
                    style={{
                      left: `${start + Math.min(width, 24 - s.startH) / 2}%`,
                      transform: "translateX(-50%)",
                      color: s.color.replace(/[\d.]+\)$/, "0.9)"),
                    }}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
            <div
              className="absolute top-0 bottom-0 w-px"
              style={{ left: `${uf * 100}%`, background: "rgba(255,255,255,0.75)", boxShadow: "0 0 6px rgba(255,255,255,0.5)" }}
            />
          </div>
          <div className="relative w-full h-3">
            {[0, 3, 6, 9, 12, 15, 18, 21].map(h => (
              <span key={h} className="absolute text-[7px] font-mono text-white/15 -translate-x-1/2" style={{ left: `${(h / 24) * 100}%` }}>
                {h.toString().padStart(2, "0")}h
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
