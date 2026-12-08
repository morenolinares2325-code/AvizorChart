"use client";
import { WelcomeBanner } from "@/components/auth/WelcomeBanner";
import { LoginModal } from "@/components/auth/LoginModal";
import { useAuth } from "@/context/AuthContext";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NAV_LINK, NAVBAR_GOLD_METAL, TEXT_GOLD_HOVER } from "@/lib/uiClasses";
import { isPrimaryNavActive, PRIMARY_NAV } from "@/lib/navigation";
import { MarketClock } from "@/components/layout/MarketClock";
import {
  isOnScreenerResultsList,
  loadScreenerReturnContext,
} from "@/lib/screenerResultsSession";

function NavLoginModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <LoginModal open={open} onClose={onClose} />;
}

function AuthNavSection() {
  const { user, loading } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);

  if (loading) return <div className="w-20 h-8 animate-pulse bg-white/5 rounded-lg" />;
  if (user) return <WelcomeBanner />;

  return null;
}

export function Navbar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const perfilTab = searchParams.get("tab");
  const screenerRestore = searchParams.get("restore");
  const [open, setOpen] = useState(false);

  const [brandNav, setBrandNav] = useState({
    href: "/",
    aria: "AvizorChart.dev — inicio",
    title: "Inicio",
  });

  useEffect(() => {
    const screenerReturn = loadScreenerReturnContext();
    const onOjeadorDrilldown =
      pathname === "/grafico" ||
      pathname === "/cartera" ||
      (pathname === "/screener" &&
        (searchParams.get("from") === "ojeador" ||
          searchParams.get("run") === "1" ||
          Boolean(searchParams.get("ticker")?.trim())));
    const alreadyOnOjeadorList = isOnScreenerResultsList(pathname, perfilTab, screenerRestore);

    if (onOjeadorDrilldown && screenerReturn && !alreadyOnOjeadorList) {
      setBrandNav({
        href: screenerReturn.href,
        aria: screenerReturn.label,
        title: screenerReturn.label,
      });
      return;
    }
  setBrandNav({
    href: "/",
    aria: pathname === "/" ? "AvizorChart.dev — inicio" : "Volver al menú principal",
    title: pathname === "/" ? "Inicio" : "Volver al inicio",
  });
  }, [pathname, perfilTab, screenerRestore, searchParams]);

  return (
    <header
      data-avizor-navbar
      style={{ color: "rgb(255 251 235 / 0.9)" }}
      className={`fixed inset-x-0 top-0 z-50 border-b border-amber-500/25 backdrop-blur-md ${NAVBAR_GOLD_METAL}`}
    >
      {/* Línea de acento superior */}
      <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-amber-200/55 to-transparent" />

      <div className="border-b border-amber-900/20">
        {/* Logo y reloj en auto → el 1fr central se ajusta al espacio real disponible */}
        <nav className="mx-auto flex h-[4.25rem] w-full max-w-[1800px] items-stretch gap-0 px-4 sm:h-[4.5rem] sm:px-8">

          {/* ── Logo ── */}
          <div className="flex shrink-0 items-center pr-6">
            <Link
              href={brandNav.href}
              className="group flex items-center gap-2.5 sm:gap-3"
              aria-label={brandNav.aria}
              title={brandNav.title}
            >
              {brandNav.href !== "/" && (
                <ArrowLeft
                  aria-hidden
                  className="h-4 w-4 shrink-0 text-zinc-400 transition-[color,text-shadow] duration-200 group-hover:text-amber-200 group-hover:[text-shadow:0_0_10px_rgba(251,191,36,0.9),0_0_20px_rgba(245,158,11,0.5)]"
                  strokeWidth={2.25}
                />
              )}
              <span className="relative flex h-10 w-9 shrink-0 items-center justify-center">
                <Image
                  src="/brand/avizor-mark.png?v=3"
                  alt=""
                  width={36}
                  height={40}
                  priority
                  className="h-10 w-auto object-contain opacity-90 transition duration-300 group-hover:opacity-100 group-hover:drop-shadow-[0_0_10px_rgba(208,212,248,0.7)]"
                />
              </span>
              <span className="leading-tight">
                <span className="block text-base font-semibold tracking-tight text-white/90 transition duration-200 group-hover:text-white xl:text-[17px]">
                  AvizorChart
                  <span className="text-[#C8CCF0]/70">.dev</span>
                </span>
                <span className="hidden text-[10px] uppercase tracking-[0.22em] text-amber-100/55 xl:block xl:text-[11px]">
                  Terminal cuantitativo
                </span>
              </span>
            </Link>
          </div>

          {/* ── Navegación central — flex-1 para llenar el espacio entre logo y reloj ── */}
          <ul className="hidden flex-1 items-stretch justify-center lg:flex">
            {PRIMARY_NAV.map((item) => {
              const active = isPrimaryNavActive(pathname, perfilTab, item);
              return (
                <li key={item.href} className="flex items-stretch">
                  <Link
                    href={item.href}
                    data-active={active ? "true" : "false"}
                    className={`${NAV_LINK} relative flex items-center px-3.5 text-sm font-semibold tracking-wide sm:px-4 xl:px-5 xl:text-[15px] 2xl:text-[15.5px] ${
                      active ? `text-white ${TEXT_GOLD_HOVER}` : `text-amber-50/85 ${TEXT_GOLD_HOVER}`
                    }`}
                  >
                    <span className="avizor-nav-link-label">{item.label}</span>

                    {active && (
                      <span
                        aria-hidden
                        className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.85),0_0_24px_rgba(245,158,11,0.4)]"
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* ── Reloj Madrid (referencia) ── */}
          <div className="flex shrink-0 items-center justify-end gap-3 pl-6">
            {/* Separador vertical decorativo */}
            <span className="hidden h-5 w-px bg-amber-200/25 lg:block" aria-hidden />
            <div className="hidden lg:flex items-center gap-2">
              <MarketClock />
              <span className="font-mono text-[10px] text-amber-200/45 select-none tracking-wider">v3.2</span>
            </div>

            {/* ── Auth: Welcome o Login ── */}
            <AuthNavSection />

            {/* Hamburguesa mobile */}
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-amber-200/25 bg-black/15 text-amber-100/80 transition hover:border-amber-200/45 hover:text-white lg:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </nav>
      </div>

      {/* ── Menú móvil ── */}
      {open && (
        <div className="border-b border-amber-900/30 bg-[#1a140c]/98 px-4 py-4 backdrop-blur-md lg:hidden">
          <ul className="grid gap-0.5">
            {PRIMARY_NAV.map((item) => {
              const active = isPrimaryNavActive(pathname, perfilTab, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    data-active={active ? "true" : "false"}
                    className={`${NAV_LINK} block rounded-lg px-4 py-2.5 text-[15px] font-semibold ${
                      active
                        ? "bg-amber-500/15 text-white"
                        : `text-amber-50/90 ${TEXT_GOLD_HOVER}`
                    }`}
                  >
                    <span className="avizor-nav-link-label">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 border-t border-amber-200/15 pt-3 pl-1">
            <MarketClock />
          </div>
        </div>
      )}
    </header>
  );
}
