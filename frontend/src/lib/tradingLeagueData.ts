export type LeagueDifficulty = "Novato" | "Intermedio" | "Élite";

export interface LeagueLeaderboardRow {
  rank: number;
  trader: string;
  isBot: boolean;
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

export const ACTIVE_TOURNAMENTS: ActiveTournament[] = [
  {
    id: "nvda-momentum-cup",
    title: "NVDA Momentum Cup",
    subtitle: "Paper trading intradía vs bots de momentum",
    difficulty: "Intermedio",
    capital: 100_000,
    durationDays: 5,
    participants: 842,
    maxParticipants: 2000,
    universe: "Acciones USA · semiconductores",
    status: "live",
    rules: [
      "Capital simulado $100,000 · máximo 3 posiciones abiertas.",
      "Solo long/flat · sin apalancamiento ni ventas en corto.",
      "Horario NYSE 09:30–16:00 ET · órdenes fuera de sesión en cola.",
      "Comisión simulada 0.02% por lado · slippage 1 tick.",
    ],
    combatGuidelines: [
      "Los bots APEX y VORTEX reaccionan a rupturas de volumen en 5m.",
      "Penalización −2% del equity por drawdown diario superior al 4%.",
      "Bonus +0.5% al ranking por operaciones con R:R ≥ 2:1 verificado.",
      "El leaderboard se actualiza al cierre de cada vela de 5 minutos.",
    ],
    leaderboard: [
      { rank: 1, trader: "Bot VORTEX-7", isBot: true, pnlPct: 14.2, winRate: 68, trades: 41 },
      { rank: 2, trader: "QuantNinja_ES", isBot: false, pnlPct: 11.8, winRate: 62, trades: 36 },
      { rank: 3, trader: "Bot APEX-3", isBot: true, pnlPct: 9.4, winRate: 58, trades: 52 },
      { rank: 4, trader: "Tú (demo)", isBot: false, pnlPct: 3.1, winRate: 54, trades: 18, isYou: true },
      { rank: 5, trader: "SwingBot_M1", isBot: true, pnlPct: 2.6, winRate: 51, trades: 29 },
    ],
  },
  {
    id: "forex-london-open",
    title: "London Open FX Clash",
    subtitle: "G7 majors · bots de mean-reversion",
    difficulty: "Novato",
    capital: 50_000,
    durationDays: 3,
    participants: 1204,
    maxParticipants: 3000,
    universe: "Forex · EUR/USD, GBP/USD, USD/JPY",
    status: "open",
    rules: [
      "Capital $50,000 · apalancamiento simulado 10:1.",
      "Máximo 6 operaciones abiertas · tamaño mínimo 0.1 lotes.",
      "Spread fijo según par · sin swap overnight en torneo.",
    ],
    combatGuidelines: [
      "Bots MEAN-REV compiten en la primera hora de Londres.",
      "Ranking por PnL % ajustado por riesgo (Calmar simulado).",
      "Evita sobre-operar: más de 40 trades/día resta 1 punto de score.",
    ],
    leaderboard: [
      { rank: 1, trader: "Bot MEAN-REV-2", isBot: true, pnlPct: 6.8, winRate: 71, trades: 22 },
      { rank: 2, trader: "PipHunter", isBot: false, pnlPct: 5.2, winRate: 66, trades: 19 },
      { rank: 3, trader: "Bot SPREAD-X", isBot: true, pnlPct: 4.1, winRate: 59, trades: 31 },
    ],
  },
  {
    id: "crypto-volatility-arena",
    title: "Crypto Volatility Arena",
    subtitle: "BTC & ETH · bots de breakout 24/7",
    difficulty: "Élite",
    capital: 25_000,
    durationDays: 7,
    participants: 416,
    maxParticipants: 800,
    universe: "Cripto · BTC-USD, ETH-USD",
    status: "live",
    rules: [
      "Capital $25,000 · long/short permitido.",
      "Stop obligatorio a −3% por posición · liquidación simulada al −8%.",
      "Mercado 24/7 · ranking congelado los domingos 00:00 UTC.",
    ],
    combatGuidelines: [
      "Bots BREAKOUT-9 escalan en compresiones de 15m.",
      "Volatilidad alta: el score penaliza rachas de 5 pérdidas seguidas.",
      "Top 10 reciben badge de liga en el perfil Avizor.",
    ],
    leaderboard: [
      { rank: 1, trader: "Bot BREAKOUT-9", isBot: true, pnlPct: 22.5, winRate: 55, trades: 88 },
      { rank: 2, trader: "SatoshiSim", isBot: false, pnlPct: 17.3, winRate: 52, trades: 64 },
      { rank: 3, trader: "Bot WHALE-1", isBot: true, pnlPct: 15.9, winRate: 49, trades: 102 },
    ],
  },
];

export const UPCOMING_CHALLENGES: UpcomingChallenge[] = [
  {
    id: "earnings-survivor",
    title: "Earnings Survivor Series",
    teaser: "Sobrevive a la semana de resultados mega-cap con bots de gap.",
    opensAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 4 + 1000 * 60 * 60 * 6),
    capital: 75_000,
    format: "Eliminatorias · 32 plazas",
  },
  {
    id: "macro-fomc-duel",
    title: "FOMC Macro Duel",
    teaser: "Opera el día del Fed vs bots de tasas y DXY.",
    opensAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 11),
    capital: 100_000,
    format: "1 día · máxima volatilidad",
  },
  {
    id: "options-gamma-royale",
    title: "Options Gamma Royale",
    teaser: "Paper con griegas simuladas y bots market-maker.",
    opensAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 21),
    capital: 150_000,
    format: "Beta cerrada · lista de espera",
  },
];

export function findTournament(id: string): ActiveTournament | undefined {
  return ACTIVE_TOURNAMENTS.find((t) => t.id === id);
}
