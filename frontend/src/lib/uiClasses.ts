/** Clase global — ver `.avizor-text-gold-hover` en globals.css */
export const TEXT_GOLD_HOVER = "avizor-text-gold-hover";

/** Texto oro metalizado estático — ver `.avizor-text-gold-metal` en globals.css */
export const TEXT_GOLD_METAL = "avizor-text-gold-metal";

/** Input ticker mega gráfico — ver `.avizor-ticker-metal` en globals.css */
export const TICKER_METAL = "avizor-ticker-metal";

/** Botones con etiqueta en barra del gráfico (tipo de gráfico, etc.) */
export const CHART_CHROME_LABEL = "avizor-chart-chrome-label";

/** CTA oro metalizado — ver `.avizor-btn-gold-metal` en globals.css */
export const BTN_GOLD_METAL = "avizor-btn-gold-metal";

/** CTA liga — gradiente esmeralda / rosa · Start */
export const BTN_LEAGUE_START = "avizor-btn-league-start";

/** Marco oro en tarjetas — ver `.avizor-card-gold-metal` en globals.css */
export const CARD_GOLD_METAL = "avizor-card-gold-metal";

/** Galleta gris metalizada (bloques explicativos) */
export const CARD_GREY_METAL = "avizor-card-grey-metal";

/** Marco dorado tenue alrededor del área del gráfico */
export const CHART_GOLD_FRAME = "avizor-chart-gold-frame";

/** Activa estilos de marco exterior (barra + rails) según data-chrome-frame */
export const CHART_CHROME_SKIN = "avizor-chart-chrome-skin";

/** @deprecated Usar CHART_CHROME_SKIN + data-chrome-frame */
export const CHART_CHROME_GOLD = "avizor-chart-chrome-skin";

/** Pastillas de la barra (timeframe, tipo de gráfico…) — alto contraste sobre oro */
export const CHART_CHROME_CHIP = "avizor-chart-chrome-chip";

/** Agrupa controles de la barra sin que se solapen */
export const CHART_BAR_ZONE = "avizor-chart-bar-zone";

/** Separador vertical entre zonas de la barra */
export const CHART_BAR_DIVIDER = "avizor-chart-bar-divider";

/** Botón / input con borde dorado en la barra del gráfico */
export const CHART_BAR_CONTROL = "avizor-chart-bar-control";

/** Paneles flotantes sobre el canvas (leyendas, indicadores activos) */
export const CHART_DARK_PANEL = "avizor-chart-dark-panel";

/** Bloque interno del panel (editor de trazo del indicador) */
export const CHART_DARK_PANEL_INSET = "avizor-chart-dark-panel-inset";

/** Navbar principal — fondo oro metal */
export const NAVBAR_GOLD_METAL = "avizor-navbar-gold-metal";

/** Enlace de nav con escala al hover */
export const NAV_LINK = "avizor-nav-link";

/** Pestaña activa — Comunidad */
export const COMMUNITY_TAB = "avizor-community-tab";

/** Galletas home (screener, mega gráfico, telex, TV, league, academia) */
export const CARD_HOME_COOKIE =
  `group relative overflow-hidden rounded-2xl bg-[var(--panel)] p-6 backdrop-blur-sm ${CARD_GOLD_METAL} ` +
  "transition-all duration-200 hover:-translate-y-1 hover:bg-[var(--background)]";

/** Borde verde pulsante (input de activo) — ver `.avizor-asset-pulse` en globals.css */
export const ASSET_PULSE_FRAME = "avizor-asset-pulse";

/** Pestaña modo screener (oro / verde / rojo) — ver `.avizor-screener-mode-tab` en globals.css */
export const SCREENER_MODE_TAB = "avizor-screener-mode-tab";

export const SCREENER_MODE_TAB_DELAYS = [
  "avizor-screener-mode-tab--delay-0",
  "avizor-screener-mode-tab--delay-1",
  "avizor-screener-mode-tab--delay-2",
] as const;
