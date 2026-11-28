"use client";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

interface Props {
  children: React.ReactNode;
}

/**
 * ProGuard — bloquea el acceso a la sección si el usuario no tiene
 * suscripción activa. Muestra un paywall con botón para suscribirse.
 */
export function ProGuard({ children }: Props) {
  const { user, subscribed, loading } = useAuth();
  const router = useRouter();

  // Mientras carga no bloqueamos
  if (loading) return null;

  // No logado → modal de login
  if (!user) {
    return (
      <Paywall
        title="Acceso exclusivo Pro"
        message="Inicia sesión para acceder a esta sección."
        cta="Iniciar sesión"
        onCta={() => router.push("/?login=1")}
      />
    );
  }

  // Logado pero sin suscripción activa → paywall
  if (!subscribed) {
    return (
      <Paywall
        title="Sección exclusiva para suscriptores"
        message="Activa tu suscripción Pro para acceder a todas las herramientas de AvizorChart."
        cta="Suscribirme ahora"
        onCta={() => router.push("/suscripcion")}
      />
    );
  }

  return <>{children}</>;
}

function Paywall({
  title,
  message,
  cta,
  onCta,
}: {
  title: string;
  message: string;
  cta: string;
  onCta: () => void;
}) {
  return (
    <div
      className="flex h-full min-h-[60vh] w-full flex-col items-center justify-center gap-6 px-6 text-center"
      style={{ background: "linear-gradient(160deg, #0d0d1a 0%, #111128 100%)" }}
    >
      {/* Icono */}
      <div
        className="flex h-16 w-16 items-center justify-center rounded-2xl text-3xl"
        style={{
          background: "rgba(212,175,90,0.08)",
          border: "1px solid rgba(212,175,90,0.3)",
        }}
      >
        🔐
      </div>

      {/* Texto */}
      <div className="max-w-sm">
        <h2
          className="mb-2 font-mono text-xl font-black uppercase tracking-widest"
          style={{ color: "#d4af5a" }}
        >
          {title}
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.5)" }}>
          {message}
        </p>
      </div>

      {/* CTA */}
      <button
        onClick={onCta}
        className="rounded-xl px-8 py-3.5 font-mono font-black uppercase tracking-widest text-sm transition-all"
        style={{
          background: "linear-gradient(135deg, #d4af5a 0%, #f0d070 50%, #d4af5a 100%)",
          color: "#0a0a18",
          boxShadow: "0 4px 24px rgba(212,175,90,0.4)",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.boxShadow = "0 4px 40px rgba(212,175,90,0.65)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.boxShadow = "0 4px 24px rgba(212,175,90,0.4)";
        }}
      >
        {cta} →
      </button>

      {/* Perks rápidos */}
      <div className="flex flex-wrap justify-center gap-2 max-w-md">
        {["Screener cuantitativo","Miles de indicadores","Mesa de analistas","Torneos","Señales AvizorBot"].map((p) => (
          <span
            key={p}
            className="rounded-full px-3 py-1 text-xs"
            style={{
              background: "rgba(16,185,129,0.07)",
              border: "1px solid rgba(16,185,129,0.2)",
              color: "#6ee7b7",
            }}
          >
            ✓ {p}
          </span>
        ))}
      </div>
    </div>
  );
}
