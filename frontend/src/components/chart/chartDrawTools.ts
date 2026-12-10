export type DrawPoint = { x: number; y: number; cat?: number; price?: number };

export type DrawToolId =
  | "cursor"
  | "magnet"
  | "lock"
  | "trendline"
  | "ray"
  | "extension"
  | "trend_arrow"
  | "horizontal"
  | "vertical"
  | "parallel_channel"
  | "regression_channel"
  | "trend_angle"
  | "fib_retracement"
  | "fib_extension"
  | "fib_fan"
  | "fib_timezone"
  | "fib_circle"
  | "fib_spiral"
  | "gann_fan"
  | "gann_square"
  | "gann_box"
  | "rectangle"
  | "oval"
  | "circle"
  | "circle_center"
  | "circle_filled"
  | "concentric_circles"
  | "circle_ring"
  | "arc"
  | "triangle"
  | "brush"
  | "bezier"
  | "path"
  | "highlighter"
  | "elliott_impulse"
  | "elliott_abc"
  | "xabcd"
  | "cyclic_triangle"
  | "head_shoulders"
  | "text_note"
  | "price_comment"
  | "arrow_label"
  | "signal_icon"
  | "notes_table"
  | "pitchfork"
  | "schiff_pitchfork"
  | "linear_regression"
  | "stdev_channel"
  | "fib_expansion"
  | "fib_channel"
  | "fib_arcs"
  | "gann_fan_down"
  | "gann_grid"
  | "diamond"
  | "rising_wedge"
  | "falling_wedge"
  | "flag"
  | "cup_handle"
  | "double_top"
  | "rounding_bottom"
  | "long_position"
  | "short_position"
  | "position_forecast"
  | "bar_pattern"
  | "ghost_feed"
  | "sector"
  | "anchored_vwap"
  | "volume_profile_fixed"
  | "volume_profile_anchored"
  | "price_range"
  | "date_range"
  | "date_price_range"
  | "emoji_sticker"
  | "pattern_template"
  | "buy_box"
  | "sell_box";

export type DrawGroupId =
  | "cursor"
  | "trend"
  | "fib"
  | "gann"
  | "shapes"
  | "waves"
  | "text"
  | "emoji"
  | "patterns"
  | "tradebox"
  | "forecast"
  | "magnet"
  | "lock";

export type DrawCapture = "none" | "drag" | "clicks" | "freehand";

export interface DrawToolDef {
  id: DrawToolId;
  label: string;
  hint: string;
  capture: DrawCapture;
  clicks?: number;
}

export interface DrawGroupDef {
  id: DrawGroupId;
  label: string;
  title: string;
  flyout: boolean;
  sections: { title: string; tools: DrawToolDef[] }[];
}

export interface UserDrawing {
  id: string;
  tool: DrawToolId;
  points: DrawPoint[];
  color: string;
  strokeWidth: number;
  label?: string;
  complete: boolean;
  /** Grados (0-360), sentido horario. Solo se usa en plantillas de patron por ahora. */
  rotation?: number;
  /** Distancia ENTRY-SL en precio real (positiva). Solo buy_box/sell_box. */
  riskPrice?: number;
  /** Ratio recompensa:riesgo para el TP (1 = 1:1, 2 = 1:2...). Solo buy_box/sell_box. */
  rr?: number;
  /** Opacidad (0-1) del relleno interior tenue de la plantilla de patron. */
  fillOpacity?: number;
}

export const EMOJI_STICKERS: string[] = [
  "🚀", "🔥", "💎", "📈", "📉", "💰", "🎯", "⚠️",
  "✅", "❌", "⭐", "🔔", "🐂", "🐻", "🧲", "🛑",
  "🟢", "🔴", "🟡", "💡", "🧠", "👀", "🙌", "😀",
  "😱", "😡", "🤑", "📌", "📍", "🔒", "🔓", "⏰",
];

export const DRAW_PALETTE = [
  { id: "white", color: "#FFFFFF", label: "Blanco" },
  { id: "zinc-200", color: "#E4E4E7", label: "Gris claro" },
  { id: "zinc-500", color: "#71717A", label: "Gris" },
  { id: "zinc-900", color: "#18181B", label: "Negro" },
  { id: "red", color: "#FF3366", label: "Rojo" },
  { id: "orange", color: "#FB923C", label: "Naranja" },
  { id: "gold", color: "#FFD700", label: "Oro" },
  { id: "lime", color: "#A3E635", label: "Lima" },
  { id: "green", color: "#C8CCF0", label: "Verde terminal" },
  { id: "teal", color: "#2DD4BF", label: "Turquesa" },
  { id: "cyan", color: "#00E5FF", label: "Cian" },
  { id: "sky", color: "#38BDF8", label: "Celeste" },
  { id: "blue", color: "#2962FF", label: "Azul" },
  { id: "violet", color: "#8B5CF6", label: "Violeta" },
  { id: "lilac", color: "#C4B5FD", label: "Lila" },
  { id: "pink", color: "#F472B6", label: "Rosa" },
] as const;

export const STROKE_PRESETS = [
  { id: "thin", width: 1, label: "Fino" },
  { id: "mid", width: 2, label: "Medio" },
  { id: "thick", width: 4, label: "Grueso" },
] as const;

export const EMOJI_SIZE_PRESETS = [
  { id: "sm", width: 18, label: "Pequeño" },
  { id: "md", width: 26, label: "Medio" },
  { id: "lg", width: 38, label: "Grande" },
  { id: "xl", width: 52, label: "Muy grande" },
] as const;

export const EMOJI_MIN_SIZE = 12;
export const EMOJI_MAX_SIZE = 72;

export const TRADEBOX_DEFAULT_WIDTH = 220;
export const TRADEBOX_MIN_WIDTH = 80;
export const TRADEBOX_MAX_WIDTH = 900;
/** Rango del control de riesgo (px) en el panel; se traduce a precio real vía el chart. */
export const TRADEBOX_RISK_PX_MIN = 16;
export const TRADEBOX_RISK_PX_MAX = 360;
export const TRADEBOX_RISK_PX_DEFAULT = 60;
export const RR_PRESETS = [0.5, 1, 1.5, 2, 3, 4];

export const PATTERN_FILL_OPACITY_MIN = 0;
export const PATTERN_FILL_OPACITY_MAX = 0.6;
export const PATTERN_FILL_OPACITY_DEFAULT = 0.16;
export const PATTERN_FILL_OPACITY_STEP = 0.04;

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

export const DRAW_GROUPS: DrawGroupDef[] = [
  {
    id: "cursor",
    label: "Cursor",
    title: "Cursor",
    flyout: false,
    sections: [
      {
        title: "Navegación",
        tools: [
          {
            id: "cursor",
            label: "Cursor",
            hint: "Panorámica y lectura OHLCV",
            capture: "none",
          },
        ],
      },
    ],
  },
  {
    id: "trend",
    label: "Líneas",
    title: "Líneas y tendencia",
    flyout: true,
    sections: [
      {
        title: "Líneas y tendencia",
        tools: [
          { id: "trendline", label: "Línea de tendencia", hint: "Clic y arrastra dos puntos", capture: "drag" },
          { id: "ray", label: "Rayo", hint: "Extiende en una dirección", capture: "drag" },
          { id: "extension", label: "Línea de extensión", hint: "Extiende en ambos sentidos", capture: "drag" },
          { id: "trend_arrow", label: "Flecha de tendencia", hint: "Vector con punta", capture: "drag" },
          { id: "horizontal", label: "Línea horizontal", hint: "Bloquea el eje Y", capture: "drag" },
          { id: "vertical", label: "Línea vertical", hint: "Bloquea el eje X", capture: "drag" },
          { id: "parallel_channel", label: "Canal paralelo", hint: "Tres clics: base y ancho", capture: "clicks", clicks: 3 },
          { id: "regression_channel", label: "Canal de regresión", hint: "Tres clics sobre el tramo", capture: "clicks", clicks: 3 },
          { id: "trend_angle", label: "Línea de ángulo de tendencia", hint: "Muestra el ángulo del trazo", capture: "drag" },
          { id: "pitchfork", label: "Pitchfork de Andrews", hint: "Tres pivotes", capture: "clicks", clicks: 3 },
          { id: "schiff_pitchfork", label: "Pitchfork de Schiff", hint: "Tres pivotes desplazados", capture: "clicks", clicks: 3 },
          { id: "linear_regression", label: "Regresión lineal", hint: "Tramo de ajuste", capture: "drag" },
          { id: "stdev_channel", label: "Canal de desviación", hint: "Regresión ± σ", capture: "drag" },
        ],
      },
    ],
  },
  {
    id: "fib",
    label: "Fibonacci",
    title: "Fibonacci",
    flyout: true,
    sections: [
      {
        title: "Fibonacci",
        tools: [
          { id: "fib_retracement", label: "Retrocesos de Fibonacci", hint: "Dos puntos de swing", capture: "drag" },
          { id: "fib_extension", label: "Extensión de Fib basada en tendencia", hint: "Proyección de tramo", capture: "drag" },
          { id: "fib_fan", label: "Abanico de Fibonacci", hint: "Radios desde el origen", capture: "drag" },
          { id: "fib_timezone", label: "Zonas horarias de Fib", hint: "Intervalos temporales", capture: "drag" },
          { id: "fib_circle", label: "Círculo de Fibonacci", hint: "Arcos concéntricos", capture: "drag" },
          { id: "fib_spiral", label: "Espiral de Fibonacci", hint: "Espiral áurea", capture: "drag" },
          { id: "fib_expansion", label: "Expansión de Fibonacci", hint: "Proyección 1.272–2.618", capture: "drag" },
          { id: "fib_channel", label: "Canal de Fibonacci", hint: "Tres puntos de canal", capture: "clicks", clicks: 3 },
          { id: "fib_arcs", label: "Arcos de Fibonacci", hint: "Arcos desde el origen", capture: "drag" },
        ],
      },
    ],
  },
  {
    id: "gann",
    label: "Gann",
    title: "Gann",
    flyout: true,
    sections: [
      {
        title: "Gann",
        tools: [
          { id: "gann_fan", label: "Abanico de Gann", hint: "1x1, 1x2, 2x1", capture: "drag" },
          { id: "gann_square", label: "Cuadrado de Gann", hint: "Malla angular", capture: "drag" },
          { id: "gann_box", label: "Caja de Gann", hint: "Caja de tiempo-precio", capture: "drag" },
          { id: "gann_fan_down", label: "Abanico de Gann descendente", hint: "1x1, 1x2, 2x1 bajista", capture: "drag" },
          { id: "gann_grid", label: "Rejilla de Gann", hint: "Malla 1x1 completa", capture: "drag" },
        ],
      },
    ],
  },
  {
    id: "shapes",
    label: "Figuras",
    title: "Figuras y pinceles",
    flyout: true,
    sections: [
      {
        title: "Círculos",
        tools: [
          { id: "circle", label: "Círculo perfecto", hint: "Arrastra el diámetro; radio igual en X e Y", capture: "drag" },
          { id: "circle_center", label: "Círculo desde el centro", hint: "Clic en el centro y arrastra el radio", capture: "drag" },
          { id: "circle_filled", label: "Círculo relleno", hint: "Disco semitransparente desde el centro", capture: "drag" },
          { id: "concentric_circles", label: "Círculos concéntricos", hint: "Anillos 25–100% del radio", capture: "drag" },
          { id: "circle_ring", label: "Anillo / donut", hint: "Tres clics: centro, radio interior y exterior", capture: "clicks", clicks: 3 },
          { id: "arc", label: "Arco circular", hint: "Tres clics sobre el arco", capture: "clicks", clicks: 3 },
          { id: "oval", label: "Óvalo / elipse", hint: "Arrastra el bounding box", capture: "drag" },
        ],
      },
      {
        title: "Figuras geométricas y pinceles",
        tools: [
          { id: "rectangle", label: "Rectángulo / Zona S-R", hint: "Arrastra una zona", capture: "drag" },
          { id: "triangle", label: "Triángulo", hint: "Tres clics", capture: "clicks", clicks: 3 },
          { id: "brush", label: "Rotulador / Pincel libre", hint: "Mantén pulsado y arrastra", capture: "freehand" },
          { id: "bezier", label: "Curva de Bezier", hint: "Cuatro puntos de control", capture: "clicks", clicks: 4 },
          { id: "path", label: "Ruta de puntos (Path)", hint: "Clics · doble clic para cerrar", capture: "clicks", clicks: 12 },
          { id: "highlighter", label: "Resaltador de zonas", hint: "Banda semitransparente", capture: "drag" },
          { id: "diamond", label: "Diamante", hint: "Cuatro vértices", capture: "clicks", clicks: 4 },
          { id: "rising_wedge", label: "Cuña alcista", hint: "Cuatro pivotes", capture: "clicks", clicks: 4 },
          { id: "falling_wedge", label: "Cuña bajista", hint: "Cuatro pivotes", capture: "clicks", clicks: 4 },
          { id: "flag", label: "Bandera / pennant", hint: "Tres puntos", capture: "clicks", clicks: 3 },
          { id: "cup_handle", label: "Taza con asa", hint: "Cinco pivotes", capture: "clicks", clicks: 5 },
          { id: "double_top", label: "Doble techo / suelo", hint: "Cuatro pivotes", capture: "clicks", clicks: 4 },
          { id: "rounding_bottom", label: "Suelo redondeado", hint: "Arrastra el arco", capture: "drag" },
        ],
      },
    ],
  },
  {
    id: "waves",
    label: "Ondas",
    title: "Elliott y armónicos",
    flyout: true,
    sections: [
      {
        title: "Ondas de Elliott y patrones armónicos",
        tools: [
          { id: "elliott_impulse", label: "Impulso de Elliott (Wave 1-5)", hint: "Seis pivotes (0 a 5)", capture: "clicks", clicks: 6 },
          { id: "elliott_abc", label: "Onda correctiva (ABC)", hint: "Cuatro pivotes", capture: "clicks", clicks: 4 },
          { id: "xabcd", label: "Patrón XABCD armónico", hint: "Cinco pivotes", capture: "clicks", clicks: 5 },
          { id: "cyclic_triangle", label: "Triángulo cíclico", hint: "Cuatro vértices", capture: "clicks", clicks: 4 },
          { id: "head_shoulders", label: "Cabeza y hombros", hint: "Siete pivotes H&S", capture: "clicks", clicks: 7 },
        ],
      },
    ],
  },
  {
    id: "text",
    label: "Texto",
    title: "Anotaciones",
    flyout: true,
    sections: [
      {
        title: "Anotaciones y texto",
        tools: [
          { id: "text_note", label: "Nota de texto flotante", hint: "Un clic para anclar", capture: "clicks", clicks: 1 },
          { id: "price_comment", label: "Comentario anclado al precio", hint: "Etiqueta en el nivel", capture: "clicks", clicks: 1 },
          { id: "arrow_label", label: "Etiqueta con flecha", hint: "Origen y destino", capture: "drag" },
          { id: "signal_icon", label: "Iconos de alerta visual", hint: "Señal de compra / venta", capture: "clicks", clicks: 1 },
          { id: "notes_table", label: "Tabla de notas", hint: "Tarjeta de bitácora", capture: "clicks", clicks: 1 },
        ],
      },
    ],
  },
  {
    id: "emoji",
    label: "Emoticonos",
    title: "Emoticonos y stickers",
    flyout: true,
    sections: [
      {
        title: "Emoticonos",
        tools: [
          { id: "emoji_sticker", label: "Colocar emoticono", hint: "Elige uno y haz clic en el gráfico", capture: "clicks", clicks: 1 },
        ],
      },
    ],
  },
  {
    id: "patterns",
    label: "Patrones",
    title: "Plantillas de patrones",
    flyout: true,
    sections: [
      {
        title: "Plantillas de patrones",
        tools: [
          { id: "pattern_template", label: "Colocar plantilla de patrón", hint: "Elige una plantilla y haz clic en el gráfico", capture: "clicks", clicks: 1 },
        ],
      },
    ],
  },
  {
    id: "tradebox",
    label: "BUY / SELL",
    title: "Cajas de entrada BUY / SELL",
    flyout: true,
    sections: [
      {
        title: "Cajas ENTRY · TP · SL",
        tools: [
          { id: "buy_box", label: "Caja BUY", hint: "Clic en el gráfico para colocar el ENTRY. Ajusta tamaño, riesgo y ratio TP en el panel.", capture: "clicks", clicks: 1 },
          { id: "sell_box", label: "Caja SELL", hint: "Clic en el gráfico para colocar el ENTRY. Ajusta tamaño, riesgo y ratio TP en el panel.", capture: "clicks", clicks: 1 },
        ],
      },
    ],
  },
  {
    id: "forecast",
    label: "Proyección",
    title: "Previsión, volumen y medidores",
    flyout: true,
    sections: [
      {
        title: "previsión",
        tools: [
          {
            id: "position_forecast",
            label: "Previsión de la posición",
            hint: "Proyección del tramo operativo",
            capture: "drag",
          },
          {
            id: "bar_pattern",
            label: "Patrón de barras",
            hint: "Secuencia de velas de referencia",
            capture: "drag",
          },
          {
            id: "ghost_feed",
            label: "Ghost feed",
            hint: "Continuación fantasma del precio",
            capture: "drag",
          },
          {
            id: "sector",
            label: "Sector",
            hint: "Sector angular de precio-tiempo",
            capture: "drag",
          },
        ],
      },
      {
        title: "en función del volumen",
        tools: [
          {
            id: "anchored_vwap",
            label: "VWAP anclado",
            hint: "Selecciona el punto inicial de cálculo",
            capture: "drag",
          },
          {
            id: "volume_profile_fixed",
            label: "Perfil de volumen de rango fijo",
            hint: "Histograma en un rango delimitado",
            capture: "drag",
          },
          {
            id: "volume_profile_anchored",
            label: "Perfil de volumen anclado",
            hint: "Perfil desde un ancla hasta el presente",
            capture: "drag",
          },
        ],
      },
      {
        title: "medidores",
        tools: [
          {
            id: "price_range",
            label: "Rango de precios",
            hint: "Mide el recorrido vertical",
            capture: "drag",
          },
          {
            id: "date_range",
            label: "Rango de fechas",
            hint: "Mide el tramo temporal",
            capture: "drag",
          },
          {
            id: "date_price_range",
            label: "Rango de fecha y precio",
            hint: "Mide tiempo y recorrido juntos",
            capture: "drag",
          },
        ],
      },
    ],
  },
  {
    id: "magnet",
    label: "Imán",
    title: "Imán",
    flyout: false,
    sections: [],
  },
  {
    id: "lock",
    label: "Bloquear",
    title: "Bloquear dibujos",
    flyout: false,
    sections: [],
  },
];

export const TOOL_COLOR: Record<string, string> = {
  trend: "#38bdf8",
  fib: "#fbbf24",
  gann: "#fb923c",
  shapes: "#c4b5fd",
  waves: "#4ade80",
  text: "#e4e4e7",
  emoji: "#FFD700",
  patterns: "#FFD700",
  tradebox: "#38bdf8",
  forecast: "#C8CCF0",
};

/** Solo barra rápida del rail (Academia / lab); no aparece en el flyout Proyección. */
const TRADE_BOX_TOOLS: DrawToolDef[] = [
  {
    id: "long_position",
    label: "Caja BUY · entry / TP / SL",
    hint: "ENTRY→STOP · handles SL/TP/ancho · arrastra la caja para mover",
    capture: "drag",
  },
  {
    id: "short_position",
    label: "Caja SELL · entry / TP / SL",
    hint: "ENTRY→STOP · handles SL/TP/ancho · arrastra la caja para mover",
    capture: "drag",
  },
];

export function findTool(id: DrawToolId): DrawToolDef | null {
  const tradeBox = TRADE_BOX_TOOLS.find((tool) => tool.id === id);
  if (tradeBox) {
    return tradeBox;
  }
  for (const group of DRAW_GROUPS) {
    for (const section of group.sections) {
      const found = section.tools.find((tool) => tool.id === id);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

export function groupForTool(id: DrawToolId): DrawGroupId {
  for (const group of DRAW_GROUPS) {
    for (const section of group.sections) {
      if (section.tools.some((tool) => tool.id === id)) {
        return group.id;
      }
    }
  }
  return "cursor";
}

function hexRgb(color: string): [number, number, number] | null {
  const raw = color.trim();
  if (raw.startsWith("rgb")) {
    const match = raw.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
    if (!match) {
      return null;
    }
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  const hex = raw.startsWith("#") ? raw.slice(1) : raw;
  const full =
    hex.length === 3 ? `${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}` : hex.slice(0, 6);
  if (full.length < 6) {
    return null;
  }
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function toHex(rgb: [number, number, number]): string {
  return `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

export function colorForTool(id: DrawToolId, _scheme: "dark" | "light" = "dark"): string {
  if (id === "long_position" || id === "buy_box") {
    return "#22C55E";
  }
  if (id === "short_position" || id === "sell_box") {
    return "#EF4444";
  }
  return TOOL_COLOR[groupForTool(id)] ?? "#38bdf8";
}

/**
 * Color que se pinta en pantalla. Muestra el color elegido tal cual; solo lo
 * aclara/oscurece lo mínimo (manteniendo el tono) si sobre el fondo del tema
 * quedaría casi invisible.
 */
export function inkForScheme(color: string, scheme: "dark" | "light"): string {
  const rgb = hexRgb(color);
  if (!rgb) {
    return color;
  }
  const bg: [number, number, number] = scheme === "light" ? [255, 255, 255] : [5, 5, 8];
  const minContrast = 1.6;
  if (contrastRatio(rgb, bg) >= minContrast) {
    return color;
  }
  const target: [number, number, number] = scheme === "light" ? [0, 0, 0] : [255, 255, 255];
  for (let step = 1; step <= 10; step += 1) {
    const t = step / 10;
    const mixed = rgb.map((value, index) => Math.round(value + (target[index] - value) * t)) as [
      number,
      number,
      number,
    ];
    if (contrastRatio(mixed, bg) >= minContrast) {
      return toHex(mixed);
    }
  }
  return scheme === "light" ? "#18181B" : "#E4E4E7";
}

export function isTradeBox(id: DrawToolId): boolean {
  return id === "long_position" || id === "short_position";
}

export function cursorForTool(id: DrawToolId, locked: boolean): string {
  if (locked && id !== "cursor") {
    return "not-allowed";
  }
  if (id === "cursor") {
    return "crosshair";
  }
  if (id === "text_note" || id === "price_comment" || id === "notes_table") {
    return "text";
  }
  if (id === "brush" || id === "highlighter") {
    return "crosshair";
  }
  return "crosshair";
}
