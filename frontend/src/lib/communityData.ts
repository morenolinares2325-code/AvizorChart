export type CommunityTab = "embajadores" | "webs" | "foros";

export interface XPost {
  id: string;
  handle: string;
  name: string;
  verified: boolean;
  time: string;
  text: string;
  cashtags: string[];
  likes: number;
  rts: number;
  replies: number;
  sentiment: "bull" | "bear" | "neutral";
}

export interface ForumThread {
  id: string;
  board: string;
  title: string;
  author: string;
  replies: number;
  views: number;
  last: string;
  pinned?: boolean;
}

export interface Ambassador {
  id: string;
  name: string;
  handle: string;
  region: string;
  focus: string;
  xp: number;
}

export interface PartnerPage {
  id: string;
  name: string;
  kind: string;
  url: string;
  blurb: string;
}

/** Orden de bloques en Páginas amigas (Comunidad). */
export const PARTNER_CATEGORY_ORDER = [
  "Screeners y Análisis",
  "Noticias y Datos",
  "Flujo de Órdenes y Opciones",
  "Formación",
  "Español / Hispano",
  "Herramientas Especializadas",
] as const;

export type PartnerCategory = (typeof PARTNER_CATEGORY_ORDER)[number];

export function partnerPagesGrouped(): { category: PartnerCategory; pages: PartnerPage[] }[] {
  return PARTNER_CATEGORY_ORDER.map((category) => ({
    category,
    pages: PARTNER_PAGES.filter((page) => page.kind === category).sort((a, b) =>
      a.name.localeCompare(b.name, "es"),
    ),
  })).filter((group) => group.pages.length > 0);
}

export const X_POSTS: XPost[] = [
  {
    id: "1",
    handle: "zerohedge",
    name: "ZeroHedge",
    verified: true,
    time: "2m",
    text: "El VIX se comprime otra vez bajo 16 mientras el Nasdaq marca máximos. La complacencia es el trade. $SPX $QQQ",
    cashtags: ["SPX", "QQQ"],
    likes: 1840,
    rts: 612,
    replies: 203,
    sentiment: "bear",
  },
  {
    id: "2",
    handle: "DeItaone",
    name: "Walter Bloomberg",
    verified: true,
    time: "6m",
    text: "BREAKING: NVDA — demanda de data centers sigue por encima de oferta, según notas de sell-side. $NVDA",
    cashtags: ["NVDA"],
    likes: 4210,
    rts: 1502,
    replies: 388,
    sentiment: "bull",
  },
  {
    id: "3",
    handle: "unusual_whales",
    name: "unusual_whales",
    verified: true,
    time: "11m",
    text: "Flujo inusual: 18k calls $TSLA 280c semanales, sweep agresivo. Premium ~$2.4M. $TSLA",
    cashtags: ["TSLA"],
    likes: 990,
    rts: 274,
    replies: 141,
    sentiment: "bull",
  },
  {
    id: "4",
    handle: "FxHedging",
    name: "FX Desk",
    verified: false,
    time: "18m",
    text: "EURUSD rechaza 1.0880. Si pierde 1.0820 el siguiente imán es 1.0765. $EURUSD",
    cashtags: ["EURUSD"],
    likes: 312,
    rts: 48,
    replies: 67,
    sentiment: "bear",
  },
  {
    id: "5",
    handle: "AvizorChart",
    name: "AvizorChart.dev",
    verified: true,
    time: "24m",
    text: "Ojeador: compresión en $AMD con ATR cayendo 3 sesiones. La mesa de agentes queda en STANDBY hasta la vela de detonación.",
    cashtags: ["AMD"],
    likes: 156,
    rts: 41,
    replies: 22,
    sentiment: "neutral",
  },
  {
    id: "6",
    handle: "firstsquawk",
    name: "First Squawk",
    verified: true,
    time: "31m",
    text: "Oro consolida sobre 2.640. Flujos a $GLD coinciden con cobertura de duration. $GC $GLD",
    cashtags: ["GLD", "GC"],
    likes: 540,
    rts: 119,
    replies: 44,
    sentiment: "bull",
  },
  {
    id: "7",
    handle: "CryptoQuant",
    name: "CryptoQuant",
    verified: true,
    time: "44m",
    text: "Exchange netflow de $BTC sigue negativo. Menos oferta líquida, misma narrativa de supply shock. $BTC",
    cashtags: ["BTC"],
    likes: 2104,
    rts: 701,
    replies: 256,
    sentiment: "bull",
  },
  {
    id: "8",
    handle: "OptionsFlowHQ",
    name: "Options Flow HQ",
    verified: false,
    time: "1h",
    text: "Put/call de $SPY en 1.12 intradía. No es pánico, es cobertura de fin de mes.",
    cashtags: ["SPY"],
    likes: 188,
    rts: 22,
    replies: 19,
    sentiment: "neutral",
  },
];

export const TRENDING = [
  { tag: "$NVDA", posts: "124K" },
  { tag: "$BTC", posts: "98K" },
  { tag: "$SPY", posts: "76K" },
  { tag: "$TSLA", posts: "54K" },
  { tag: "$EURUSD", posts: "21K" },
  { tag: "#FOMC", posts: "18K" },
];

export const FORUM_BOARDS = ["Índices", "Acciones", "Forex", "Cripto", "Opciones", "Psicotrading"];

export const FORUM_THREADS: ForumThread[] = [
  {
    id: "t1",
    board: "Índices",
    title: "¿Ruptura real de $QQQ o fakeout de apertura?",
    author: "scout_01",
    replies: 48,
    views: 1920,
    last: "hace 4 min",
    pinned: true,
  },
  {
    id: "t2",
    board: "Acciones",
    title: "Playbook de pre-detonación en semis ($NVDA / $AMD / $AVGO)",
    author: "elena.r",
    replies: 33,
    views: 1402,
    last: "hace 12 min",
    pinned: true,
  },
  {
    id: "t3",
    board: "Forex",
    title: "Londres: sesgo de $GBPUSD con NFP a 48h",
    author: "fx_london",
    replies: 19,
    views: 640,
    last: "hace 21 min",
  },
  {
    id: "t4",
    board: "Cripto",
    title: "Funding de $BTC en perpetuos y sesgo de apalancamiento",
    author: "onchain",
    replies: 61,
    views: 3104,
    last: "hace 29 min",
  },
  {
    id: "t5",
    board: "Opciones",
    title: "Spreads de crédito vs débito cuando IV rank > 50",
    author: "viktor",
    replies: 14,
    views: 501,
    last: "hace 41 min",
  },
  {
    id: "t6",
    board: "Psicotrading",
    title: "Regla de 3 pérdidas: cómo cortar la racha sin tilt",
    author: "adriana",
    replies: 27,
    views: 880,
    last: "hace 1 h",
  },
];

export const AMBASSADORS: Ambassador[] = [
  { id: "a1", name: "Lucía Navarro", handle: "@luciafx", region: "Madrid", focus: "Forex + índices EU", xp: 92 },
  { id: "a2", name: "Marco Silva", handle: "@silvaflow", region: "Lisboa", focus: "Opciones $SPY", xp: 88 },
  { id: "a3", name: "Ana Ríos", handle: "@anaonchain", region: "CDMX", focus: "Cripto y funding", xp: 84 },
  { id: "a4", name: "Owen Blake", handle: "@owendesk", region: "London", focus: "Futuros ES/NQ", xp: 90 },
];

export const PARTNER_PAGES: PartnerPage[] = [
  {
    id: "p1",
    name: "TradingView",
    kind: "Screeners y Análisis",
    url: "https://www.tradingview.com",
    blurb: "Referencia de charting colaborativo y ideas públicas.",
  },
  {
    id: "p2",
    name: "BabyPips",
    kind: "Formación",
    url: "https://www.babypips.com",
    blurb: "School of Pipsology: base de forex para operadores nuevos.",
  },
  {
    id: "p3",
    name: "Investopedia",
    kind: "Formación",
    url: "https://www.investopedia.com",
    blurb: "Definiciones, estrategias y calendario económico.",
  },
  {
    id: "p4",
    name: "CME Group",
    kind: "Herramientas Especializadas",
    url: "https://www.cmegroup.com",
    blurb: "Especificaciones de contratos, volumen y open interest.",
  },
  {
    id: "p5",
    name: "FXStreet",
    kind: "Noticias y Datos",
    url: "https://www.fxstreet.com",
    blurb: "Cobertura intradía de divisas y macro.",
  },
  {
    id: "p6",
    name: "DailyFX",
    kind: "Noticias y Datos",
    url: "https://www.dailyfx.com",
    blurb: "Sesgo técnico y fundamental de IG.",
  },
  {
    id: "p7",
    name: "Seeking Alpha",
    kind: "Noticias y Datos",
    url: "https://seekingalpha.com",
    blurb: "Tesis long/short y transcripts de earnings.",
  },
  {
    id: "p8",
    name: "StockCharts",
    kind: "Screeners y Análisis",
    url: "https://stockcharts.com",
    blurb: "Market carpets, breadth y charting clásico.",
  },
  {
    id: "p9",
    name: "Finviz",
    kind: "Screeners y Análisis",
    url: "https://finviz.com",
    blurb: "Screener de acciones con mapa de calor y filtros avanzados.",
  },
  {
    id: "p10",
    name: "Koyfin",
    kind: "Screeners y Análisis",
    url: "https://www.koyfin.com",
    blurb: "Alternativa gratuita a Bloomberg, dashboards macro.",
  },
  {
    id: "p11",
    name: "TIKR",
    kind: "Screeners y Análisis",
    url: "https://www.tikr.com",
    blurb: "Análisis fundamental, estados financieros y comparativas.",
  },
  {
    id: "p12",
    name: "Macrotrends",
    kind: "Screeners y Análisis",
    url: "https://www.macrotrends.net",
    blurb: "Gráficos históricos de ratios fundamentales a 20 años.",
  },
  {
    id: "p13",
    name: "TrendSpider",
    kind: "Screeners y Análisis",
    url: "https://trendspider.com",
    blurb: "Análisis técnico automatizado con IA.",
  },
  {
    id: "p14",
    name: "Simply Wall St",
    kind: "Screeners y Análisis",
    url: "https://simplywall.st",
    blurb: "Análisis fundamental visual e intuitivo.",
  },
  {
    id: "p15",
    name: "Bloomberg",
    kind: "Noticias y Datos",
    url: "https://www.bloomberg.com",
    blurb: "Referente mundial de noticias financieras.",
  },
  {
    id: "p16",
    name: "Reuters",
    kind: "Noticias y Datos",
    url: "https://www.reuters.com",
    blurb: "Agencia de noticias financieras con cobertura rápida.",
  },
  {
    id: "p17",
    name: "MarketWatch",
    kind: "Noticias y Datos",
    url: "https://www.marketwatch.com",
    blurb: "Noticias y datos de mercados USA en tiempo real.",
  },
  {
    id: "p18",
    name: "Investing.com",
    kind: "Noticias y Datos",
    url: "https://www.investing.com",
    blurb: "Cotizaciones globales y calendario económico.",
  },
  {
    id: "p19",
    name: "Benzinga",
    kind: "Noticias y Datos",
    url: "https://www.benzinga.com",
    blurb: "Breaking news y earnings en tiempo real.",
  },
  {
    id: "p20",
    name: "The Motley Fool",
    kind: "Noticias y Datos",
    url: "https://www.fool.com",
    blurb: "Ideas de inversión y análisis fundamental.",
  },
  {
    id: "p21",
    name: "Unusual Whales",
    kind: "Flujo de Órdenes y Opciones",
    url: "https://unusualwhales.com",
    blurb: "Flujo de opciones, dark pool y compras del Congreso.",
  },
  {
    id: "p22",
    name: "MarketBeat",
    kind: "Flujo de Órdenes y Opciones",
    url: "https://www.marketbeat.com",
    blurb: "Ratings de analistas, dividendos, splits e insiders.",
  },
  {
    id: "p23",
    name: "OpenInsider",
    kind: "Flujo de Órdenes y Opciones",
    url: "http://openinsider.com",
    blurb: "Compras y ventas de insiders en tiempo real.",
  },
  {
    id: "p24",
    name: "Whale Wisdom",
    kind: "Flujo de Órdenes y Opciones",
    url: "https://whalewisdom.com",
    blurb: "Seguimiento de fondos institucionales y 13F.",
  },
  {
    id: "p25",
    name: "Warrior Trading",
    kind: "Formación",
    url: "https://www.warriortrading.com",
    blurb: "Day trading y escaneos pre-market.",
  },
  {
    id: "p26",
    name: "Rayner Teo",
    kind: "Formación",
    url: "https://www.tradingwithrayner.com",
    blurb: "Price action y estrategias gratuitas.",
  },
  {
    id: "p27",
    name: "TradingStrategy.info",
    kind: "Formación",
    url: "https://tradingstrategy.info",
    blurb: "Base de datos de estrategias backtestadas.",
  },
  {
    id: "p28",
    name: "Estrategias de Inversión",
    kind: "Español / Hispano",
    url: "https://www.estrategiasdeinversion.com",
    blurb: "Análisis del mercado español.",
  },
  {
    id: "p29",
    name: "Rankia",
    kind: "Español / Hispano",
    url: "https://www.rankia.com",
    blurb: "Foro y análisis en español, referencia hispana.",
  },
  {
    id: "p30",
    name: "OroyFinanzas",
    kind: "Español / Hispano",
    url: "https://www.oroyfinanzas.com",
    blurb: "Especializado en oro y materias primas.",
  },
  {
    id: "p31",
    name: "Infobolsa",
    kind: "Español / Hispano",
    url: "https://www.infobolsa.es",
    blurb: "Datos de la Bolsa de Madrid e IBEX 35.",
  },
  {
    id: "p32",
    name: "Bolsamania",
    kind: "Español / Hispano",
    url: "https://www.bolsamania.com",
    blurb: "Noticias bursátiles españolas en tiempo real.",
  },
  {
    id: "p33",
    name: "Mataf",
    kind: "Herramientas Especializadas",
    url: "https://www.mataf.net",
    blurb: "Volatilidad Forex, correlaciones e índice de divisas.",
  },
  {
    id: "p34",
    name: "Multpl",
    kind: "Herramientas Especializadas",
    url: "https://www.multpl.com",
    blurb: "PER Shiller y ratios históricos del S&P 500.",
  },
  {
    id: "p35",
    name: "FRED",
    kind: "Herramientas Especializadas",
    url: "https://fred.stlouisfed.org",
    blurb: "Base de datos macroeconómica de la Reserva Federal.",
  },
  {
    id: "p36",
    name: "SEC EDGAR",
    kind: "Herramientas Especializadas",
    url: "https://www.sec.gov/edgar",
    blurb: "Documentos oficiales de empresas cotizadas en USA.",
  },
  {
    id: "p37",
    name: "Earnings Whispers",
    kind: "Herramientas Especializadas",
    url: "https://www.earningswhispers.com",
    blurb: "Calendario de earnings con estimaciones whisper.",
  },
  {
    id: "p38",
    name: "ChartMill",
    kind: "Herramientas Especializadas",
    url: "https://www.chartmill.com",
    blurb: "Screener técnico con análisis de sectores.",
  },
];

/** Foros externos (Comunidad → Foros). Misma forma que PartnerPage. */
export const TRADING_FORUM_CATEGORY_ORDER = [
  "Foros Internacionales",
  "Reddit",
  "Español",
] as const;

export type TradingForumCategory = (typeof TRADING_FORUM_CATEGORY_ORDER)[number];

export const TRADING_FORUM_LINKS: PartnerPage[] = [
  {
    id: "f1",
    name: "Elite Trader",
    kind: "Foros Internacionales",
    url: "https://www.elitetrader.com",
    blurb: "Comunidad profesional de traders retail e institucionales.",
  },
  {
    id: "f2",
    name: "Trade2Win",
    kind: "Foros Internacionales",
    url: "https://www.trade2win.com",
    blurb: "Foro UK: estrategia, psicología y mercados globales.",
  },
  {
    id: "f3",
    name: "StockTwits",
    kind: "Foros Internacionales",
    url: "https://www.stocktwits.com",
    blurb: "Red social de tickers, ideas y sentimiento en tiempo real.",
  },
  {
    id: "f4",
    name: "BabyPips Forum",
    kind: "Foros Internacionales",
    url: "https://forums.babypips.com",
    blurb: "Foro oficial de la comunidad forex de BabyPips.",
  },
  {
    id: "f5",
    name: "Futures.io",
    kind: "Foros Internacionales",
    url: "https://futures.io",
    blurb: "Futuros, order flow, automatización y trading discrecional.",
  },
  {
    id: "f6",
    name: "MQL5 Forum",
    kind: "Foros Internacionales",
    url: "https://www.mql5.com/en/forum",
    blurb: "Foro MetaTrader: EAs, indicadores y algoritmos.",
  },
  {
    id: "f7",
    name: "r/Trading",
    kind: "Reddit",
    url: "https://www.reddit.com/r/trading",
    blurb: "Discusión general de mercados, métodos y herramientas.",
  },
  {
    id: "f8",
    name: "r/Daytrading",
    kind: "Reddit",
    url: "https://www.reddit.com/r/Daytrading",
    blurb: "Intradía, setups, gestión de riesgo y journal.",
  },
  {
    id: "f9",
    name: "r/WallStreetBets",
    kind: "Reddit",
    url: "https://www.reddit.com/r/wallstreetbets",
    blurb: "Sentimiento retail extremo, opciones y meme stocks.",
  },
  {
    id: "f10",
    name: "r/Stocks",
    kind: "Reddit",
    url: "https://www.reddit.com/r/stocks",
    blurb: "Inversión y análisis de acciones USA.",
  },
  {
    id: "f11",
    name: "r/SwingTrading",
    kind: "Reddit",
    url: "https://www.reddit.com/r/swingtrading",
    blurb: "Operativa multi-día, técnica y seguimiento de posiciones.",
  },
  {
    id: "f12",
    name: "r/Investing",
    kind: "Reddit",
    url: "https://www.reddit.com/r/investing",
    blurb: "Largo plazo, valor, dividendos y macro.",
  },
  {
    id: "f13",
    name: "Rankia Foros",
    kind: "Español",
    url: "https://www.rankia.com/foros",
    blurb: "Foro líder de finanzas personales y bolsa en español.",
  },
  {
    id: "f14",
    name: "Foro de Traders",
    kind: "Español",
    url: "https://www.forodetraders.com",
    blurb: "Comunidad hispana de trading discrecional y formación.",
  },
  {
    id: "f15",
    name: "Infobolsa Foro",
    kind: "Español",
    url: "https://www.infobolsa.es/foro",
    blurb: "Debate sobre IBEX 35 y valores cotizados en España.",
  },
  {
    id: "f16",
    name: "Estrategias de Inversión Foro",
    kind: "Español",
    url: "https://www.estrategiasdeinversion.com/foro",
    blurb: "Foro de análisis y opinión del mercado español.",
  },
];

export function tradingForumLinksGrouped(): { category: TradingForumCategory; pages: PartnerPage[] }[] {
  return TRADING_FORUM_CATEGORY_ORDER.map((category) => ({
    category,
    pages: TRADING_FORUM_LINKS.filter((link) => link.kind === category).sort((a, b) =>
      a.name.localeCompare(b.name, "es"),
    ),
  })).filter((group) => group.pages.length > 0);
}
