"use client";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Image from "next/image";

const PERKS = [
  { icon: "🔍", text: "Buscador de activos en tiempo real" },
  { icon: "📊", text: "Screener cuantitativo completo" },
  { icon: "🤖", text: "Señales automáticas AvizorBot" },
  { icon: "📈", text: "Gráficos con miles de indicadores" },
  { icon: "🧠", text: "Mesa de analistas profesionales" },
  { icon: "🏆", text: "Torneos y competiciones de trading" },
  { icon: "🔔", text: "Alertas de precio a Telegram" },
  { icon: "📱", text: "App móvil PWA incluida" },
  { icon: "🎓", text: "Academia y comunidad exclusiva" },
];

export default function SuscripcionPage() {
  const { user, subscribed } = useAuth();
  const router = useRouter();
  const [code, setCode]           = useState("");
  const [codeValid, setCodeValid] = useState<boolean | null>(null);
  const [codeMsg, setCodeMsg]     = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [codeType, setCodeType]   = useState<string | null>(null);
  const [error, setError]         = useState("");

  const isFree  = codeValid && codeType === "acceso_gratis";
  const price   = isFree ? 0 : codeValid ? 19.99 : 29.99;

  const validateCode = async () => {
    if (!code.trim()) return;
    try {
      const r = await fetch("/api/suscripcion/validate-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const d = await r.json();
      if (r.ok && d.valid) {
        setCodeValid(true);
        setCodeType(d.code_type ?? "descuento");
        const msg = d.code_type === "acceso_gratis"
          ? `✅ Código de acceso gratis — válido hasta ${d.expires_at?.substring(0,10) ?? "fecha indicada"}`
          : `✅ Código válido — precio reducido a ${d.precio_con_descuento}€/mes`;
        setCodeMsg(msg);
      } else {
        setCodeValid(false);
        setCodeType(null);
        setCodeMsg("❌ Código inválido o expirado");
      }
    } catch { setCodeValid(false); setCodeMsg("Error al validar"); }
  };

  const handleCheckout = async () => {
    if (!user) { router.push("/?login=1&from=/suscripcion"); return; }
    setCheckingOut(true); setError("");
    try {
      // Código de acceso gratis: no pasa por Stripe
      if (isFree) {
        const r = await fetch("/api/suscripcion/redeem-free-access", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ code }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.detail ?? "Error al activar acceso");
        router.push("/suscripcion/success?free=1");
        return;
      }
      // Resto de códigos o sin código → Stripe
      const r = await fetch("/api/suscripcion/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ discount_code: codeValid ? code : null }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail ?? "Error en checkout");
      window.location.href = d.checkout_url;
    } catch (err: any) {
      setError(err.message);
      setCheckingOut(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-8"
      style={{ background: "linear-gradient(160deg, #0d0d1a 0%, #111128 60%, #0a0a18 100%)" }}
    >
      <div className="w-full max-w-md">

        {/* Logo + nombre */}
        <div className="flex flex-col items-center mb-6 gap-2">
          <div className="relative h-11 w-11">
            <Image
              src="/brand/avizor-logo.png"
              alt="AvizorChart"
              fill
              className="object-contain"
              style={{ filter: "drop-shadow(0 0 14px rgba(16,185,129,0.5))" }}
            />
          </div>
          <p
            className="font-mono text-xs uppercase tracking-[0.3em]"
            style={{ color: "#d4af5a" }}
          >
            AvizorChart.dev
          </p>
          <div
            className="rounded-full border px-4 py-1 text-xs font-semibold"
            style={{
              borderColor: "rgba(16,185,129,0.4)",
              background: "rgba(16,185,129,0.08)",
              color: "#6ee7b7",
            }}
          >
            ✦ Acceso completo Pro
          </div>
        </div>

        {/* Card principal */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            border: "1px solid rgba(212,175,90,0.3)",
            background: "linear-gradient(145deg, #161628 0%, #1a1a30 100%)",
            boxShadow: "0 0 60px rgba(212,175,90,0.08), 0 0 0 1px rgba(255,255,255,0.03)",
          }}
        >
          {/* Barra superior dorada */}
          <div
            className="h-0.5 w-full"
            style={{ background: "linear-gradient(90deg, transparent, #d4af5a 40%, #10b981 70%, transparent)" }}
          />

          <div className="p-6">
            {/* Precio */}
            <div className="text-center mb-5">
              <div className="font-mono text-5xl font-black tabular-nums" style={{ color: isFree ? "#6ee7b7" : "#d4af5a" }}>
                {isFree ? "GRATIS" : `${price.toFixed(2)}€`}
              </div>
              {codeValid && !isFree && (
                <p className="mt-0.5 text-xs line-through" style={{ color: "rgba(255,255,255,0.3)" }}>
                  29.99 €/mes
                </p>
              )}
              <p className="mt-0.5 text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>
                {isFree ? "acceso gratuito hasta la fecha del código" : "por mes · sin permanencia · cancela cuando quieras"}
              </p>
            </div>

            {/* Separador */}
            <div className="mb-4 h-px w-full" style={{ background: "rgba(255,255,255,0.06)" }} />

            {/* Lista de perks — 2 columnas */}
            <ul className="grid grid-cols-2 gap-1.5 mb-5">
              {PERKS.map((p) => (
                <li
                  key={p.text}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.05)",
                    color: "rgba(255,255,255,0.72)",
                  }}
                >
                  <span className="text-sm shrink-0">{p.icon}</span>
                  {p.text}
                </li>
              ))}
            </ul>

            {/* Código de descuento */}
            <div className="mb-4">
              <label
                className="block font-mono text-[9px] uppercase tracking-widest mb-1.5"
                style={{ color: "rgba(212,175,90,0.7)" }}
              >
                Código promocional
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    setCodeValid(null);
                    setCodeMsg("");
                  }}
                  onKeyDown={(e) => { if (e.key === "Enter") validateCode(); }}
                  placeholder="TU-CÓDIGO"
                  className="flex-1 rounded-xl px-3 py-2 font-mono text-xs uppercase text-white outline-none"
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(212,175,90,0.25)",
                  }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = "rgba(212,175,90,0.6)"; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = "rgba(212,175,90,0.25)"; }}
                />
                <button
                  onClick={validateCode}
                  disabled={!code.trim()}
                  className="rounded-xl px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-30"
                  style={{
                    background: "rgba(212,175,90,0.15)",
                    border: "1px solid rgba(212,175,90,0.4)",
                    color: "#d4af5a",
                  }}
                >
                  Aplicar
                </button>
              </div>
              {codeMsg && (
                <p
                  className="mt-1.5 text-xs font-mono"
                  style={{ color: codeValid ? "#6ee7b7" : "#f87171" }}
                >
                  {codeMsg}
                </p>
              )}
            </div>

            {/* Error */}
            {error && (
              <div
                className="mb-3 rounded-xl px-3 py-2.5 text-xs font-mono"
                style={{
                  background: "rgba(239,68,68,0.08)",
                  border: "1px solid rgba(239,68,68,0.3)",
                  color: "#fca5a5",
                }}
              >
                {error}
              </div>
            )}

            {/* Botón principal */}
            {subscribed ? (
              <div
                className="text-center rounded-xl py-3 text-sm font-semibold"
                style={{
                  background: "rgba(16,185,129,0.1)",
                  border: "1px solid rgba(16,185,129,0.35)",
                  color: "#6ee7b7",
                }}
              >
                ✅ Ya tienes suscripción activa
              </div>
            ) : (
              <button
                onClick={handleCheckout}
                disabled={checkingOut}
                className="w-full rounded-xl py-3.5 font-mono font-black uppercase tracking-widest text-sm transition-all disabled:opacity-50"
                style={{
                  background: "linear-gradient(135deg, #d4af5a 0%, #f0d070 50%, #d4af5a 100%)",
                  color: "#0a0a18",
                  boxShadow: "0 4px 32px rgba(212,175,90,0.35)",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "0 4px 48px rgba(212,175,90,0.6)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "0 4px 32px rgba(212,175,90,0.35)"; }}
              >
                {checkingOut
                  ? "Redirigiendo a Stripe…"
                  : user
                  ? (isFree ? "🎁 Activar acceso gratuito" : `🔐 Suscribirme — ${price.toFixed(2)} €/mes`)
                  : "Iniciar sesión para suscribirse"}
              </button>
            )}

            <p
              className="mt-2 text-center font-mono text-[9px] uppercase tracking-wider"
              style={{ color: "rgba(255,255,255,0.2)" }}
            >
              Pago seguro · Stripe · Sin permanencia
            </p>
            <p
              className="mt-1.5 text-center text-[11px]"
              style={{ color: "rgba(255,255,255,0.35)" }}
            >
              Al suscribirte aceptas los{" "}
              <a href="/#terminos" style={{ color: "#d4af5a" }} className="hover:underline">
                Términos
              </a>{" "}
              y la{" "}
              <a href="/#reembolsos" style={{ color: "#d4af5a" }} className="hover:underline">
                Política de reembolsos
              </a>.
            </p>
          </div>

          {/* Barra inferior esmeralda */}
          <div
            className="h-0.5 w-full"
            style={{ background: "linear-gradient(90deg, transparent, #10b981 40%, #d4af5a 70%, transparent)" }}
          />
        </div>

        <p className="mt-4 text-center text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>
          ¿Eres embajador o tienes un código de acceso especial?{" "}
          <a href="mailto:info@avizorchart.dev" style={{ color: "#d4af5a" }} className="hover:underline">
            Contáctanos
          </a>
        </p>
      </div>
    </div>
  );
}
