/**
 * Plantillas visuales de patrones chartistas (arrastrables y redimensionables).
 * No se calculan sobre datos reales: son "pegatinas" didacticas que el usuario
 * coloca manualmente sobre el grafico, al estilo de la lamina de referencia
 * "Essential Chart Patterns Cheat Sheet": zigzag de precio + directrices de
 * color segun categoria + TP (flecha), Entry y SL (lineas discontinuas).
 */

export type PatternBias = "bull" | "bear";
export type PatternCategory = "reversal" | "continuation";
export type PatternShapeKey = "double" | "triple" | "hs" | "wedge" | "pennant" | "flag" | "triangle" | "triangle_sym";

export interface PatternTemplateDef {
  id: string;
  label: string;
  category: PatternCategory;
  bias: PatternBias;
  shape: PatternShapeKey;
}

export const PATTERN_TEMPLATES: PatternTemplateDef[] = [
  { id: "pattern_double_bottom", label: "Doble suelo", category: "reversal", bias: "bull", shape: "double" },
  { id: "pattern_double_top", label: "Doble techo", category: "reversal", bias: "bear", shape: "double" },
  { id: "pattern_triple_bottom", label: "Triple suelo", category: "reversal", bias: "bull", shape: "triple" },
  { id: "pattern_triple_top", label: "Triple techo", category: "reversal", bias: "bear", shape: "triple" },
  { id: "pattern_inverse_hs", label: "H-C-H invertido", category: "reversal", bias: "bull", shape: "hs" },
  { id: "pattern_head_shoulders", label: "Hombro-Cabeza-Hombro", category: "reversal", bias: "bear", shape: "hs" },
  { id: "pattern_falling_wedge", label: "Cuna bajista (giro alcista)", category: "reversal", bias: "bull", shape: "wedge" },
  { id: "pattern_rising_wedge", label: "Cuna alcista (giro bajista)", category: "reversal", bias: "bear", shape: "wedge" },
  { id: "pattern_bull_pennant", label: "Banderin alcista", category: "continuation", bias: "bull", shape: "pennant" },
  { id: "pattern_bear_pennant", label: "Banderin bajista", category: "continuation", bias: "bear", shape: "pennant" },
  { id: "pattern_bull_flag", label: "Bandera alcista", category: "continuation", bias: "bull", shape: "flag" },
  { id: "pattern_bear_flag", label: "Bandera bajista", category: "continuation", bias: "bear", shape: "flag" },
  { id: "pattern_bull_triangle", label: "Triangulo ascendente", category: "continuation", bias: "bull", shape: "triangle" },
  { id: "pattern_bear_triangle", label: "Triangulo descendente", category: "continuation", bias: "bear", shape: "triangle" },
  { id: "pattern_sym_triangle_bull", label: "Triangulo simetrico (ruptura alcista)", category: "continuation", bias: "bull", shape: "triangle_sym" },
  { id: "pattern_sym_triangle_bear", label: "Triangulo simetrico (ruptura bajista)", category: "continuation", bias: "bear", shape: "triangle_sym" },
];

export function findPatternTemplate(id: string | undefined): PatternTemplateDef | undefined {
  if (!id) return undefined;
  return PATTERN_TEMPLATES.find((item) => item.id === id);
}

export const DEFAULT_PATTERN_TEMPLATE = PATTERN_TEMPLATES[0].id;

// ---------------------------------------------------------------------------
// Tamano
// ---------------------------------------------------------------------------

const BOX_W = 160;
const BOX_H = 130;
const ASPECT = BOX_H / BOX_W;

export const PATTERN_MIN_WIDTH = 90;
export const PATTERN_MAX_WIDTH = 1800;
export const PATTERN_DEFAULT_WIDTH = 190;

export function patternSize(width: number): { width: number; height: number } {
  const w = Math.max(PATTERN_MIN_WIDTH, Math.min(PATTERN_MAX_WIDTH, width || PATTERN_DEFAULT_WIDTH));
  return { width: w, height: Math.round(w * ASPECT) };
}

// ---------------------------------------------------------------------------
// Geometria canonica (orientacion alcista). La bajista se obtiene reflejando
// verticalmente (y' = BOX_H - y), lo que invierte techos/suelos y TP/Entry/SL
// a la vez (igual que en la lamina: en un patron bajista el SL queda arriba
// y el TP abajo).
// ---------------------------------------------------------------------------

type Pt = [number, number];

interface GuideDef {
  from: Pt;
  to: Pt;
}

interface ShapeGeom {
  zigzag: Pt[];
  guides?: GuideDef[];
  tp: number;
  entry: number;
  sl: number;
}

const SHAPES: Record<PatternShapeKey, ShapeGeom> = {
  double: {
    zigzag: [[8, 30], [34, 96], [62, 55], [90, 96], [118, 30], [152, 12]],
    guides: [{ from: [34, 96], to: [128, 96] }],
    tp: 8,
    entry: 55,
    sl: 104,
  },
  triple: {
    zigzag: [[6, 28], [26, 94], [48, 54], [70, 94], [92, 54], [114, 94], [136, 28], [155, 10]],
    guides: [{ from: [26, 94], to: [136, 94] }],
    tp: 8,
    entry: 54,
    sl: 100,
  },
  hs: {
    zigzag: [[6, 55], [24, 80], [46, 62], [66, 100], [86, 62], [106, 80], [126, 55], [146, 25], [158, 10]],
    guides: [{ from: [38, 62], to: [116, 62] }],
    tp: 8,
    entry: 68,
    sl: 106,
  },
  wedge: {
    zigzag: [[6, 30], [28, 58], [46, 42], [66, 66], [84, 52], [100, 72], [114, 60], [126, 38], [150, 10]],
    guides: [
      { from: [6, 30], to: [126, 45] },
      { from: [28, 58], to: [114, 66] },
    ],
    tp: 8,
    entry: 45,
    sl: 74,
  },
  pennant: {
    zigzag: [[6, 118], [22, 20], [40, 46], [54, 30], [66, 42], [76, 34], [84, 38], [104, 14]],
    guides: [
      { from: [22, 20], to: [84, 33] },
      { from: [40, 46], to: [84, 40] },
    ],
    tp: 8,
    entry: 33,
    sl: 50,
  },
  flag: {
    zigzag: [[6, 118], [22, 20], [42, 52], [56, 32], [74, 58], [88, 38], [100, 62], [118, 16]],
    guides: [
      { from: [22, 20], to: [100, 42] },
      { from: [42, 52], to: [100, 66] },
    ],
    tp: 8,
    entry: 42,
    sl: 70,
  },
  triangle: {
    // Medio-triangulo: la resistencia plana y la directriz de minimos
    // crecientes CONVERGEN en el mismo vertice de la derecha (ruptura),
    // en vez de quedar como dos lineas sueltas sin juntarse.
    zigzag: [[6, 40], [24, 96], [46, 40], [64, 82], [86, 40], [104, 68], [128, 40]],
    guides: [
      { from: [6, 40], to: [128, 40] },
      { from: [20, 98], to: [128, 40] },
    ],
    tp: 10,
    entry: 40,
    sl: 100,
  },
  triangle_sym: {
    // Triangulo simetrico: las dos directrices CONVERGEN en el mismo
    // vertice de la derecha (el pico se cierra), en vez de quedar abiertas.
    zigzag: [[6, 15], [26, 92], [50, 34], [70, 78], [94, 44], [112, 58], [128, 50]],
    guides: [
      { from: [6, 15], to: [128, 50] },
      { from: [20, 95], to: [128, 50] },
    ],
    tp: 8,
    entry: 50,
    sl: 100,
  },
};

function mirrorY(value: number): number {
  return BOX_H - value;
}

function orientedShape(shape: PatternShapeKey, bias: PatternBias): ShapeGeom {
  const base = SHAPES[shape];
  if (bias === "bull") {
    return base;
  }
  return {
    zigzag: base.zigzag.map(([x, y]) => [x, mirrorY(y)] as Pt),
    guides: (base.guides ?? []).map((g) => ({
      from: [g.from[0], mirrorY(g.from[1])] as Pt,
      to: [g.to[0], mirrorY(g.to[1])] as Pt,
    })),
    tp: mirrorY(base.tp),
    entry: mirrorY(base.entry),
    sl: mirrorY(base.sl),
  };
}

/** Color de la directriz / flecha TP, segun la categoria exacta de la lamina de referencia. */
function categoryAccent(def: PatternTemplateDef): string {
  if (def.category === "continuation") {
    return def.bias === "bull" ? "#14B8A6" : "#F43F5E"; // teal / rose-red
  }
  return def.bias === "bull" ? "#22C55E" : "#DC2626"; // green / crimson
}

// ---------------------------------------------------------------------------
// Render SVG (markup interno, sin <svg> envolvente - se incrusta tal cual).
// ---------------------------------------------------------------------------

/** Verde para sesgo alcista (compra), rojo para bajista (venta) - mismo par
 * de colores que las cajas BUY/SELL, para que el relleno se lea de un vistazo. */
function fillColor(bias: PatternBias): string {
  return bias === "bull" ? "#22C55E" : "#EF4444";
}

/**
 * Poligono interior a rellenar tenuemente: si hay dos directrices (canal /
 * triangulo / cuna) es el cuadrilatero entre ambas; si solo hay una
 * (soporte/resistencia/clavicular) se cierra con el propio recorrido del
 * precio para delimitar el area de la figura.
 */
function fillPolygon(geom: { zigzag: Pt[]; guides?: GuideDef[] }): Pt[] {
  const guides = geom.guides ?? [];
  if (guides.length >= 2) {
    const g1 = guides[0];
    const g2 = guides[1];
    return [g1.from, g1.to, g2.to, g2.from];
  }
  if (guides.length === 1) {
    return [...geom.zigzag, guides[0].to, guides[0].from];
  }
  return geom.zigzag;
}

export function buildPatternSvg(
  templateId: string,
  cx: number,
  cy: number,
  width: number,
  rotation = 0,
  fillOpacity = 0.16,
): string {
  const def = findPatternTemplate(templateId);
  if (!def) {
    return "";
  }
  const { width: w, height: h } = patternSize(width);
  const geom = orientedShape(def.shape, def.bias);
  const sx = w / BOX_W;
  const sy = h / BOX_H;
  const left = cx - w / 2;
  const top = cy - h / 2;
  const px = (x: number) => left + x * sx;
  const py = (y: number) => top + y * sy;

  // Lo que importa es la ESTRUCTURA del patron (directrices de soporte /
  // resistencia / clavicular / canal), no el trazo del precio ni TP/Entry/SL
  // (quitados a peticion expresa). El interior se tinta tenuemente segun
  // compra/venta, con opacidad ajustable desde el panel.
  const accent = categoryAccent(def);
  const fill = fillColor(def.bias);
  const structureStrokeW = Math.max(2.4, Math.min(5.5, w / 48));
  const rotAttr = rotation ? ` transform="rotate(${rotation.toFixed(2)} ${cx.toFixed(1)} ${cy.toFixed(1)})"` : "";

  let s = `<g data-pattern="${def.id}" style="cursor:grab;"${rotAttr}>`;

  // Relleno interior tenue (verde = compra, rojo = venta).
  const poly = fillPolygon(geom).map(([x, y]) => `${px(x).toFixed(1)},${py(y).toFixed(1)}`).join(" ");
  s += `<polygon points="${poly}" fill="${fill}" fill-opacity="${Math.max(0, Math.min(0.6, fillOpacity)).toFixed(3)}" stroke="none" />`;

  // Directrices estructurales (soporte/resistencia/clavicular/canal): el
  // elemento principal y mas visible del dibujo, coloreado por categoria.
  s += `<g style="filter:drop-shadow(0 0 5px rgba(0,0,0,0.9));">`;
  for (const guide of geom.guides ?? []) {
    const x1 = px(guide.from[0]);
    const y1 = py(guide.from[1]);
    const x2 = px(guide.to[0]);
    const y2 = py(guide.to[1]);
    s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${accent}" stroke-width="${structureStrokeW.toFixed(1)}" stroke-linecap="round" />`;
  }
  s += "</g>";

  s += "</g>";
  return s;
}
