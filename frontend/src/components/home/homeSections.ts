import type { LucideIcon } from "lucide-react";
import {
  Bot,
  ChartCandlestick,
  GraduationCap,
  Radio,
  ScanLine,
  Table2,
  Trophy,
  Users,
} from "lucide-react";

export interface HomeSectionNavItem {
  id: string;
  index: string;
  title: string;
  blurb: string;
  icon: LucideIcon;
}

/** Secciones del landing (hero = inicio; 01 equipo, 02 screener, …). */
export const HOME_SECTION_NAV: HomeSectionNavItem[] = [
  {
    id: "equipo",
    index: "01",
    title: "Equipo",
    blurb: "Mesa de analistas y presentación",
    icon: Users,
  },
  {
    id: "avizorbot",
    index: "02",
    title: "AvizorBOT",
    blurb: "Panel web y EA MQL5 para MT5",
    icon: Bot,
  },
  {
    id: "screener-cuantitativo",
    index: "03",
    title: "Screener",
    blurb: "Ruptura y cribado cuantitativo",
    icon: ScanLine,
  },
  {
    id: "mega-grafico",
    index: "04",
    title: "Mega Gráfico",
    blurb: "Velas multiactivo e indicadores",
    icon: ChartCandlestick,
  },
  {
    id: "carteras-listas",
    index: "05",
    title: "Cartera",
    blurb: "Listas y ticker grid · Mesa",
    icon: Table2,
  },
  {
    id: "noticias",
    index: "06",
    title: "Noticias / TV",
    blurb: "Telex, titulares y TV financiera global",
    icon: Radio,
  },
  {
    id: "trading-league",
    index: "07",
    title: "Trading League",
    blurb: "Torneos paper · liga global",
    icon: Trophy,
  },
  {
    id: "academia-comunidad",
    index: "08",
    title: "Academia",
    blurb: "Maestro de trading, comunidad y perfil",
    icon: GraduationCap,
  },
];

export const HOME_SECTION_IDS = ["hero", ...HOME_SECTION_NAV.map((s) => s.id)] as const;