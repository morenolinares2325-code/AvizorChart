export interface NavItem {
  href: string;
  label: string;
  /** Pestaña de /perfil para resaltar enlace (solo rutas perfil). */
  perfilTab?: "cuenta" | "conexion";
}

export const PRIMARY_NAV: readonly NavItem[] = [
  { href: "/screener", label: "Screener" },
  { href: "/grafico", label: "Mega Gráfico" },
  { href: "/cartera", label: "Cartera" },
  { href: "/noticias", label: "Noticias/TV" },
  { href: "/league", label: "League" },
  { href: "/comunidad", label: "Comunidad" },
  { href: "/academia", label: "Academia" },
  { href: "/perfil", label: "Zona Privada", perfilTab: "cuenta" },
] as const;

export function isPrimaryNavActive(
  pathname: string,
  perfilTab: string | null,
  item: NavItem,
): boolean {
  const base = item.href.split("?")[0];
  if (pathname !== base && !pathname.startsWith(`${base}/`)) {
    return false;
  }
  if (item.perfilTab) {
    const current = perfilTab === "conexion" ? "conexion" : "cuenta";
    return current === item.perfilTab;
  }
  return true;
}
