/**
 * Versión visible de la plataforma (badge inferior derecho, layout.tsx).
 *
 * APP_VERSION: súbela a mano (siguiente número) cada vez que termines un
 * bloque de cambios importantes — así, si ves el mismo número que antes
 * tras una modificación, es señal segura de que el navegador está
 * sirviendo código en caché y no el más reciente.
 *
 * Esquema de versión (MAYOR.MENOR), formato corto a petición expresa desde
 * el 2026-12-10: ya NO se usa un tercer número de parche. El MENOR sube de
 * 0.1 en 0.1 en cada bloque de cambios (p.ej. 4.1 -> 4.2 -> 4.3 ...); al
 * llegar a .9 se sube el MAYOR y el menor vuelve a 0 (4.9 -> 5.0).
 * (Antes de esta fecha se usó MAYOR.MENOR.PARCHE; la serie 3.x.x queda
 * cerrada en 3.11.4 y esta nueva serie arranca en 4.1.)
 *
 * APP_BUILD_TIME: no la toques tú — se recalcula sola en cada arranque
 * del servidor (build time, no per-request), así que cambia aunque te
 * olvides de subir APP_VERSION.
 */
export const APP_VERSION = "4.5";
export const APP_BUILD_TIME = new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC";
