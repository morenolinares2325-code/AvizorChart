import { markNavBackIntent, navigateAppBack } from "@/lib/navTrail";
import {
  loadScreenerReturnContext,
  screenerResultsListPath,
} from "@/lib/screenerResultsSession";

function isChartPath(pathname: string): boolean {
  return pathname === "/grafico" || pathname.startsWith("/grafico/");
}

/** Un paso atrás: pila de rutas → retorno guardado → `from` → history → inicio. */
type AppRouter = { push: (href: string) => void; back: () => void };

export function goToPreviousScreen(router: AppRouter, pathname: string): void {
  if (navigateAppBack(router)) {
    return;
  }

  const params =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const from = params.get("from");
  const saved = loadScreenerReturnContext();

  if (isChartPath(pathname) && saved?.href) {
    pushWithBackIntent(router, saved.href);
    return;
  }

  if (from === "ojeador") {
    pushWithBackIntent(router, saved?.href ?? screenerResultsListPath("equity"));
    return;
  }

  if (from === "mesa") {
    pushWithBackIntent(router, saved?.href ?? "/screener?tab=direct");
    return;
  }

  if (saved?.href && saved.href !== pathname) {
    pushWithBackIntent(router, saved.href);
    return;
  }

  if (typeof window !== "undefined" && window.history.length > 1) {
    router.back();
    return;
  }

  router.push("/");
}

function pushWithBackIntent(router: AppRouter, href: string): void {
  markNavBackIntent();
  router.push(href);
}