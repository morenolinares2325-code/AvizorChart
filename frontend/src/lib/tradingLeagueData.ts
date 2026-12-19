import type { LeagueGender } from "@/lib/tradingLeaguePlayers";

export type LeagueDifficulty = "Novato" | "Intermedio" | "Élite";

export interface LeagueLeaderboardRow {
  rank: number;
  trader: string;
  country: string;
  gender: LeagueGender;
  /** @deprecated Solo legacy; rivales son jugadores simulados */
  isBot?: boolean;
  pnlPct: number;
  winRate: number;
  trades: number;
  isYou?: boolean;
}

export interface ActiveTournament {
  id: string;
  title: string;
  subtitle: string;
  difficulty: LeagueDifficulty;
  capital: number;
  durationDays: number;
  participants: number;
  maxParticipants: number;
  universe: string;
  coverImage: string;
  rules: string[];
  combatGuidelines: string[];
  leaderboard: LeagueLeaderboardRow[];
  status: "open" | "live";
}

export interface UpcomingChallenge {
  id: string;
  title: string;
  teaser: string;
  opensAt: Date;
  capital: number;
  format: string;
}

type SeedRow = {
  trader: string;
  country: string;
  gender: LeagueGender;
  isYou?: boolean;
};

function seedLeaderboard(entries: SeedRow[]): LeagueLeaderboardRow[] {
  return entries.map((e, i) => ({
    rank: i + 1,
    trader: e.trader,
    country: e.country,
    gender: e.gender,
    pnlPct: 0,
    winRate: 0,
    trades: 0,
    isYou: e.isYou,
  }));
}

export const ACTIVE_TOURNAMENTS: ActiveTournament[] = [
  {
    id: "trading-battle-64",
    title: "Trading Battle Arena",
    subtitle: "Bracket 1v1 · arenas aisladas · avanza solo el ganador del duelo",
    difficulty: "Élite",
    capital: 100_000,
    durationDays: 14,
    participants: 32,
    maxParticipants: 32,
    universe: "Cada cruce = 2 traders en paper independiente · sin mesa común",
    coverImage: "/league/tournaments/trading-battle-arena.jpg",
    status: "live",
    rules: [
      "Formato duelo: solo compiten dos traders por arena; el perdedor abandona el cuadro.",
      "No es un torneo masivo en un mismo gráfico: paralelismo por enfrentamientos.",
      "Ventana de ronda compartida; el PnL % ajustado decide al clasificado.",
      "32 plazas · eliminación directa hasta coronar al TBT Champion.",
    ],
    combatGuidelines: [
      "Entra en «Clasificación» para ver resultados simulados del resto de duelos.",
      "Tu rival opera en otra arena: compara métricas al pulsar el cruce.",
      "Sigue el cuadro completo o enfócate en «Ronda actual / Mis duelos».",
      "La final enfrenta a los dos últimos ganadores de llave.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Marcus Whitfield", country: "US", gender: "m" },
      { trader: "Lin Wei", country: "SG", gender: "f" },
      { trader: "Grace Nakamura", country: "JP", gender: "f" },
    ]),
  },
  {
    id: "mortal-kombat-trading",
    title: "Mortal Kombat Trading",
    subtitle: "Torre top 10 · duelos 1v1 · KO por trades hasta Shao Kahn",
    difficulty: "Élite",
    capital: 100_000,
    durationDays: 12,
    participants: 10,
    maxParticipants: 10,
    universe: "Torre lineal #10→#1 · arena aislada por duelo",
    coverImage: "/league/tournaments/mortal-kombat-trading-banner.jpg",
    status: "live",
    rules: [
      "Formato torre: 10 duelos seguidos contra el ranking MK (del #10 al jefe #1).",
      "Cada combate usa barras de vida: empiezas con 100 HP.",
      "Trade ganador: −10 HP al rival. Trade fallado: −5 HP a ti (autodaño).",
      "Gana el duelo quien deje al rival en 0 HP; luego avanzas de fase en el cuadro.",
    ],
    combatGuidelines: [
      "Mira «Vitalidad del duelo» en la arena para seguir HP en vivo.",
      "Tu rival en R1 sale del mock del bracket (p. ej. otro fighter del roster).",
      "El bracket y standings comparten la misma lógica que Trading Battle Arena.",
      "Corona al campeón del torneo cuando ganes la final del cuadro.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Scorpion", country: "JP", gender: "m" },
      { trader: "Sub-Zero", country: "CN", gender: "m" },
      { trader: "Raiden", country: "JP", gender: "m" },
    ]),
  },
  {
    id: "nueva-york-trading-masters",
    title: "Nueva York Trading Masters",
    subtitle: "Prove Your Edge · paper intradía · apertura Wall Street",
    difficulty: "Élite",
    capital: 150_000,
    durationDays: 5,
    participants: 1_842,
    maxParticipants: 2_500,
    universe: "NYSE & NASDAQ · blue chips, tech y índices USA",
    coverImage: "/league/tournaments/nueva-york-trading-masters.jpg",
    status: "live",
    rules: [
      "Capital simulado $150,000 · máximo 3 posiciones abiertas.",
      "Sesión NYSE 09:30–16:00 ET · órdenes fuera de horario en cola.",
      "Comisión 0.02% por lado · slippage 1 tick en acciones.",
      "Solo long/flat · sin apalancamiento en este bracket.",
    ],
    combatGuidelines: [
      "La mesa suele perseguir rupturas del premarket con volumen relativo > 1.4.",
      "Penalización −3% de score por drawdown intradía superior al 5%.",
      "Bonus por operaciones cerradas con R:R ≥ 2:1 verificado en replay.",
      "Ranking actualizado al cierre de cada vela de 5 minutos.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Marcus Whitfield", country: "US", gender: "m" },
      { trader: "Lin Wei", country: "SG", gender: "f" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Grace Nakamura", country: "JP", gender: "f" },
      { trader: "Alex Rivera", country: "US", gender: "nb" },
      { trader: "Sofía Martínez", country: "ES", gender: "f" },
      { trader: "James O'Connor", country: "IE", gender: "m" },
      { trader: "Priya Sharma", country: "IN", gender: "f" },
    ]),
  },
  {
    id: "londres-market-cup",
    title: "Londres Market Cup",
    subtitle: "Join the Challenge · G10 majors · primera hora de Londres",
    difficulty: "Novato",
    capital: 50_000,
    durationDays: 3,
    participants: 892,
    maxParticipants: 1_500,
    universe: "Forex · EUR/USD, GBP/USD, USD/JPY, EUR/GBP",
    coverImage: "/league/tournaments/londres-market-cup.jpg",
    status: "open",
    rules: [
      "Capital $50,000 · apalancamiento simulado 10:1.",
      "Máximo 6 operaciones abiertas · tamaño mínimo 0.1 lotes.",
      "Spread fijo por par · sin swap overnight durante el torneo.",
    ],
    combatGuidelines: [
      "El 70% de la mesa concentra operaciones entre 08:00 y 10:00 GMT.",
      "Ranking por PnL % ajustado por drawdown (Calmar simulado).",
      "Evita sobre-operar: más de 35 trades/día resta 1 punto de score.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Chloé Dubois", country: "FR", gender: "f" },
      { trader: "Emma Johansson", country: "SE", gender: "f" },
      { trader: "Omar Al-Hassan", country: "AE", gender: "m" },
      { trader: "Liam O'Brien", country: "IE", gender: "m" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Hannah Müller", country: "DE", gender: "f" },
      { trader: "Natália Kowalska", country: "PL", gender: "f" },
      { trader: "Marco Rossi", country: "IT", gender: "m" },
    ]),
  },
  {
    id: "singapur-capital-clash",
    title: "Singapur Capital Clash",
    subtitle: "The Market Is Your Arena · Asia-Pacífico · ADR y momentum",
    difficulty: "Intermedio",
    capital: 75_000,
    durationDays: 4,
    participants: 634,
    maxParticipants: 1_200,
    universe: "SGX proxies · USD/SGD, USD/HKD, Asia tech ADR",
    coverImage: "/league/tournaments/singapur-capital-clash.jpg",
    status: "live",
    rules: [
      "Capital $75,000 · máximo 4 posiciones · apalancamiento 2:1 simulado.",
      "Ventanas Asia 01:00–08:00 UTC y solape con Europa permitidas.",
      "Stop sugerido −2.5% por trade · obligatorio al −5% en posición.",
    ],
    combatGuidelines: [
      "Los mejores del ranking filtran señales en 15m con volumen creciente.",
      "Bonus por mantener win rate > 45% con al menos 12 trades.",
      "Penalización por concentración > 40% en un solo activo.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Lin Wei", country: "SG", gender: "f" },
      { trader: "Mei-Ling Chan", country: "HK", gender: "f" },
      { trader: "Chen Liang", country: "CN", gender: "m" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Hana Park", country: "KR", gender: "f" },
      { trader: "Yuki Tanaka", country: "JP", gender: "m" },
      { trader: "Priya Sharma", country: "IN", gender: "f" },
      { trader: "Viktor Novák", country: "CZ", gender: "m" },
    ]),
  },
  {
    id: "dubai-gold-league",
    title: "Dubái Gold League",
    subtitle: "Rise to the Top · oro spot · macro DXY · commodities 24h",
    difficulty: "Élite",
    capital: 200_000,
    durationDays: 7,
    participants: 318,
    maxParticipants: 500,
    universe: "XAU/USD · GLD · DXY · petróleo WTI proxy",
    coverImage: "/league/tournaments/dubai-gold-league.jpg",
    status: "live",
    rules: [
      "Capital $200,000 · long/short permitido en oro y DXY.",
      "Stop obligatorio a −2.5% por posición · liquidación simulada al −6%.",
      "Comisión 0.03% · máximo 2 posiciones en oro simultáneas.",
    ],
    combatGuidelines: [
      "La élite del ranking opera rupturas de rango en 1h con confirmación en 4h.",
      "Score pondera consistencia: penaliza 4 pérdidas seguidas (−2% ranking).",
      "Top 5 reciben badge «Gold League» en el perfil Avizor.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Ahmed El-Rashid", country: "AE", gender: "m" },
      { trader: "Omar Al-Hassan", country: "AE", gender: "m" },
      { trader: "Elena Volkov", country: "RU", gender: "f" },
      { trader: "Marcus Whitfield", country: "US", gender: "m" },
      { trader: "Fatima Benali", country: "MA", gender: "f" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Kofi Mensah", country: "GH", gender: "m" },
      { trader: "Ingrid Larsson", country: "NO", gender: "f" },
    ]),
  },
  {
    id: "tokio-trading-challenge",
    title: "Tokio Trading Challenge",
    subtitle: "Where Strategy Wins · Nikkei & JPY · sesión Asia",
    difficulty: "Intermedio",
    capital: 80_000,
    durationDays: 5,
    participants: 1_105,
    maxParticipants: 1_800,
    universe: "USD/JPY · EWJ · tech Asia · índices Japón proxy",
    coverImage: "/league/tournaments/tokio-trading-challenge.jpg",
    status: "open",
    rules: [
      "Capital $80,000 · máximo 5 trades abiertos · apalancamiento 3:1.",
      "Horario focal 00:00–06:00 UTC (Tokio) con extensión Europa.",
      "Comisión forex 0.8 pip equivalente · acciones 0.02%.",
    ],
    combatGuidelines: [
      "Los líderes usan compresiones de 5m previas a expansión de rango.",
      "Ranking favorece profit factor > 1.3 con mínimo 15 operaciones.",
      "Cooldown de 3 velas tras 3 stop seguidos (regla de conducta simulada).",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Yuki Tanaka", country: "JP", gender: "m" },
      { trader: "Grace Nakamura", country: "JP", gender: "f" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Hana Park", country: "KR", gender: "f" },
      { trader: "Chen Liang", country: "CN", gender: "m" },
      { trader: "Lin Wei", country: "SG", gender: "f" },
      { trader: "Alex Rivera", country: "US", gender: "nb" },
      { trader: "Erik Hansen", country: "DK", gender: "m" },
    ]),
  },
  {
    id: "madrid-trading-open",
    title: "Madrid Trading Open",
    subtitle: "Compete Against the Best · IBEX 35 · swing en sesión EU",
    difficulty: "Novato",
    capital: 40_000,
    durationDays: 3,
    participants: 456,
    maxParticipants: 1_000,
    universe: "IBEX proxy · EUR/USD · bancos EU listados",
    coverImage: "/league/tournaments/madrid-trading-open.jpg",
    status: "open",
    rules: [
      "Capital $40,000 · sin apalancamiento · máximo 3 posiciones.",
      "Sesión europea 08:00–16:30 CET · ideal para primer torneo.",
      "Comisión 0.025% · educación: SL/TP obligatorios en cada entrada.",
    ],
    combatGuidelines: [
      "Ranking simple por PnL % · ideal para aprender gestión de riesgo.",
      "Bonus +0.3% por respetar tope de riesgo diario del 2%.",
      "Mentoría automática si el drawdown supera el 6% en un día.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Sofía Martínez", country: "ES", gender: "f" },
      { trader: "Santiago Iglesias", country: "ES", gender: "m" },
      { trader: "Marco Rossi", country: "IT", gender: "m" },
      { trader: "Isabelle Costa", country: "PT", gender: "f" },
      { trader: "Chloé Dubois", country: "FR", gender: "f" },
      { trader: "Tomás Ribeiro", country: "PT", gender: "m" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Diego Morales", country: "MX", gender: "m" },
    ]),
  },
  {
    id: "johannesburgo-market-summit",
    title: "Johannesburgo Market Summit",
    subtitle: "Enter the Arena · emergentes África · rand y mining",
    difficulty: "Intermedio",
    capital: 60_000,
    durationDays: 6,
    participants: 287,
    maxParticipants: 600,
    universe: "ZAR crosses · mining ADR · oro vs rand",
    coverImage: "/league/tournaments/johannesburgo-market-summit.jpg",
    status: "live",
    rules: [
      "Capital $60,000 · apalancamiento 4:1 en FX · 1:1 en acciones.",
      "Máximo 4 posiciones · stops obligatorios en FX.",
      "Volatilidad EM: límite de tamaño 8% equity por trade.",
    ],
    combatGuidelines: [
      "La mesa suele operar noticias de commodities al abrir Johannesburgo.",
      "Score ajusta por correlación: diversificar al menos 2 sectores.",
      "Penalización leve por operar solo un par todo el torneo.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Thabo Molefe", country: "ZA", gender: "m" },
      { trader: "Amara Okonkwo", country: "NG", gender: "f" },
      { trader: "Aisha Mwangi", country: "KE", gender: "f" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Kofi Mensah", country: "GH", gender: "m" },
      { trader: "Fatima Benali", country: "MA", gender: "f" },
      { trader: "Erik Hansen", country: "DK", gender: "m" },
      { trader: "Lucas Ferreira", country: "BR", gender: "m" },
    ]),
  },
  {
    id: "sidney-pacific-cup",
    title: "Sídney Pacific Cup",
    subtitle: "Take Your Shot · ASX & Pacífico · apertura Sídney",
    difficulty: "Novato",
    capital: 55_000,
    durationDays: 4,
    participants: 721,
    maxParticipants: 1_400,
    universe: "AUD/USD · NZD/USD · materias primas Pacífico",
    coverImage: "/league/tournaments/sidney-pacific-cup.jpg",
    status: "open",
    rules: [
      "Capital $55,000 · apalancamiento 5:1 en majors AUD.",
      "Foco 22:00–02:00 UTC (Sídney) · hasta 5 operaciones abiertas.",
      "Sin swap · spread competitivo simulado en AUD/NZD.",
    ],
    combatGuidelines: [
      "Ranking por PnL % con mínimo 8 operaciones para clasificar.",
      "Los mejores combinan ruptura de Asia con confirmación en 15m.",
      "Tutorial integrado en el primer día del torneo.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Olivia Bennett", country: "AU", gender: "f" },
      { trader: "Lin Wei", country: "SG", gender: "f" },
      { trader: "Hana Park", country: "KR", gender: "f" },
      { trader: "Yuki Tanaka", country: "JP", gender: "m" },
      { trader: "Mei-Ling Chan", country: "HK", gender: "f" },
      { trader: "Alex Rivera", country: "US", gender: "nb" },
      { trader: "Zara Khan", country: "PK", gender: "f" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
    ]),
  },
  {
    id: "toronto-trading-league",
    title: "Toronto Trading League",
    subtitle: "Register Now · TSX & energy · banca y recursos canadienses",
    difficulty: "Intermedio",
    capital: 90_000,
    durationDays: 5,
    participants: 512,
    maxParticipants: 900,
    universe: "CAD majors · energy TSX proxy · USDCAD",
    coverImage: "/league/tournaments/toronto-trading-league.jpg",
    status: "live",
    rules: [
      "Capital $90,000 · máximo 3 posiciones · apalancamiento 2:1.",
      "Solape Toronto–NYSE permitido · comisión 0.02%.",
      "Stops obligatorios en energy y miners.",
    ],
    combatGuidelines: [
      "La mesa líder opera correlación petróleo–CAD en 1h.",
      "Bonus por drawdown máximo < 4% en la semana del torneo.",
      "Ranking actualizado cada hora durante sesión americana.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Noah Tremblay", country: "CA", gender: "m" },
      { trader: "Marcus Whitfield", country: "US", gender: "m" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Olivia Bennett", country: "AU", gender: "f" },
      { trader: "Ingrid Larsson", country: "NO", gender: "f" },
      { trader: "James O'Connor", country: "IE", gender: "m" },
      { trader: "Elena Volkov", country: "RU", gender: "f" },
      { trader: "Diego Morales", country: "MX", gender: "m" },
    ]),
  },
  {
    id: "sao-paulo-trading-arena",
    title: "São Paulo Trading Arena",
    subtitle: "Trade With Precision · B3 & LATAM · commodities locales",
    difficulty: "Élite",
    capital: 70_000,
    durationDays: 4,
    participants: 967,
    maxParticipants: 1_600,
    universe: "B3 proxies · USD/BRL · soja, hierro, petróleo LATAM",
    coverImage: "/league/tournaments/sao-paulo-trading-arena.jpg",
    status: "open",
    rules: [
      "Capital $70,000 · long/short · apalancamiento 5:1 en FX BRL.",
      "Máximo 4 posiciones · stop −3% obligatorio por trade.",
      "Sesión B3 13:00–20:00 UTC · forex BRL 24/5.",
    ],
    combatGuidelines: [
      "Los finalistas del ranking suelen escalar en tendencias de 15m.",
      "Volatilidad extrema: penalización por margen de seguridad < 25%.",
      "Top 20 pasan a bracket «Arena Pro» del mes siguiente.",
    ],
    leaderboard: seedLeaderboard([
      { trader: "Rafael Souza", country: "BR", gender: "m" },
      { trader: "Lucas Ferreira", country: "BR", gender: "m" },
      { trader: "Diego Morales", country: "MX", gender: "m" },
      { trader: "Javier Prado", country: "PE", gender: "m" },
      { trader: "Tú", country: "ES", gender: "m", isYou: true },
      { trader: "Alex Rivera", country: "US", gender: "nb" },
      { trader: "Isabelle Costa", country: "PT", gender: "f" },
      { trader: "Marco Rossi", country: "IT", gender: "m" },
    ]),
  },
];

export const UPCOMING_CHALLENGES: UpcomingChallenge[] = [
  {
    id: "nvda-momentum-cup",
    title: "NVDA Momentum Cup",
    teaser: "Vuelve el clásico de semiconductores con mesa global de momentum.",
    opensAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 5),
    capital: 100_000,
    format: "5 días · acciones USA",
  },
  {
    id: "crypto-volatility-arena",
    title: "Crypto Volatility Arena",
    teaser: "BTC y ETH 24/7 · long/short con stops obligatorios.",
    opensAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 12),
    capital: 25_000,
    format: "7 días · cripto",
  },
  {
    id: "earnings-survivor",
    title: "Earnings Survivor Series",
    teaser: "Sobrevive a la semana de resultados mega-cap con traders de gap.",
    opensAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 18),
    capital: 75_000,
    format: "Eliminatorias · 32 plazas",
  },
];

export function findTournament(id: string): ActiveTournament | undefined {
  return ACTIVE_TOURNAMENTS.find((t) => t.id === id);
}
