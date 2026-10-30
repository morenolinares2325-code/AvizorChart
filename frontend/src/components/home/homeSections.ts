import type { LucideIcon } from "lucide-react";
import {
  CandlestickChart,
  GraduationCap,
  Rss,
  ScanLine,
  Trophy,
  Tv,
} from "lucide-react";

export interface HomeSectionNavItem {
  id: string;
  index: string;
  title: string;
  blurb: string;
  icon: LucideIcon;
}

/** Secciones del landing (hero = 01 implícito). */
export const HOME_SECTION_NAV: HomeSectionNavItem[] = [
  {
    id: "screener-cuantitativo",
    index: "02",
    title: "Screener",
    blurb: "Ruptura y cribado cuantitativo",
    icon: ScanLine,
  },
  {
    id: "mega-grafico",
    index: "03",
    title: "Mega Gráfico",
    blurb: "Velas multiactivo e indicadores",
    icon: CandlestickChart,
  },
  {
    id: "noticias",
    index: "04",
    title: "Noticias",
    blurb: "RSS, impacto y sentimiento local",
    icon: Rss,
  },
  {
    id: "tv-en-vivo",
    index: "05",
    title: "TV en vivo",
    blurb: "Canales financieros globales",
    icon: Tv,
  },
  {
    id: "trading-league",
    index: "06",
    title: "Trading League",
    blurb: "Torneos paper vs bots",
    icon: Trophy,
  },
  {
    id: "academia-comunidad",
    index: "07",
    title: "Academia",
    blurb: "Formación, comunidad y perfil",
    icon: GraduationCap,
  },
];

export const HOME_SECTION_IDS = ["hero", ...HOME_SECTION_NAV.map((s) => s.id)] as const;
