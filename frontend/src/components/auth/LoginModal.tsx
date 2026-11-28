"use client";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { Mail, RefreshCw, CheckCircle2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

type Tab = "login" | "register";

interface Props {
  open: boolean;
  onClose: () => void;
  defaultTab?: Tab;
}

export function LoginModal({ open, onClose, defaultTab = "login" }: Props) {
  const { login, register } = useAuth();
  const router  = useRouter();
  const params  = useSearchParams();
  const { resendVerification } = useAuth();
  const [tab, setTab]              = useState<Tab>(defaultTab);
  const [email, setEmail]          = useState("");
  const [password, setPassword]    = useState("");
  const [nombre, setNombre]        = useState("");
  const [error, setError]          = useState("");
  const [loading, setLoading]      = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null); // email esperando verificación
  const [resendDone, setResendDone] = useState(false);
  const [notVerified, setNotVerified] = useState<string | null>(null); // email con verificación pendiente en login
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setError("");
      setTab(defaultTab);
      setPendingEmail(null);
      setResendDone(false);
      setNotVerified(null);
    }
  }, [open, defaultTab]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotVerified(null);
    setLoading(true);
    try {
      if (tab === "login") {
        await login(email, password);
        onClose();
        const from = params.get("from");
        if (from && from !== "/") router.push(from);
      } else {
        await register(email, password, nombre);
        // register() lanza emailSent — llegamos aquí si no lanza (no debería pasar)
        onClose();
      }
    } catch (err: any) {
      if ((err as any).emailSent) {
        setPendingEmail((err as any).email ?? email);
      } else if (err.message === "EMAIL_NOT_VERIFIED") {
        setNotVerified(email);
      } else {
        setError(err.message ?? "Error desconocido");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    const target = pendingEmail ?? notVerified;
    if (!target) return;
    setLoading(true);
    try {
      await resendVerification(target);
      setResendDone(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm"
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
    >
      {/* Panel */}
      <div className="relative w-full max-w-sm mx-4 rounded-2xl shadow-2xl overflow-hidden"
        style={{
          background: "linear-gradient(145deg, #f8f6f0 0%, #f2ede4 50%, #ede8dd 100%)",
          border: "1px solid rgba(212,175,90,0.45)",
          boxShadow: "0 0 40px rgba(212,175,90,0.18), 0 0 80px rgba(212,175,90,0.08), inset 0 0 40px rgba(212,175,90,0.03)",
        }}
      >
        {/* Línea dorada superior */}
        <div style={{ height: "2px", background: "linear-gradient(90deg, transparent, #b4913c, #d4af5a, #b4913c, transparent)" }} />

        <div className="p-8">
          {/* Cerrar */}
          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center rounded-full text-xl font-black" style={{ color: "#fff", background: "#111", boxShadow: "0 2px 8px rgba(0,0,0,0.4)", border: "2px solid #fff" }}
          >
            ✕
          </button>

          {/* Logo */}
          <div className="text-center mb-7">
            <div className="flex items-center justify-center gap-2 mb-1">
              <img src="/brand/avizor-logo.png" alt="AvizorChart" className="h-8 w-auto object-contain" style={{ filter: "invert(1)" }} />
            </div>
            <div className="text-base font-bold mt-1" style={{ background: "linear-gradient(135deg, #c8972a, #e8b84b, #d4a030)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              AvizorChart.dev
            </div>
            <p className="text-xs" style={{ color: "#9a8c7a" }}>Terminal cuantitativo de trading</p>
          </div>

          {/* Tabs */}
          <div className="flex rounded-xl p-1 mb-6"
            style={{ background: "rgba(220,210,195,0.5)", border: "1px solid rgba(180,145,60,0.2)" }}
          >
            {(["login", "register"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => { setTab(t); setError(""); }}
                className="flex-1 py-2 text-sm rounded-lg font-medium transition-all"
                style={tab === t ? {
                  background: "linear-gradient(135deg, rgba(16,185,129,0.2), rgba(180,145,60,0.15))",
                  color: "#d4af5a",
                  border: "1px solid rgba(180,145,60,0.3)",
                  boxShadow: "0 0 12px rgba(16,185,129,0.1)",
                } : { color: "#6b7280" }}
              >
                {t === "login" ? "Iniciar sesión" : "Registrarse"}
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "register" && (
              <div>
                <label className="block text-xs mb-1" style={{ color: "#6b5e4e" }}>Nombre</label>
                <input
                  type="text" required value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Tu nombre"
                  className="w-full rounded-lg px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none transition-all"
                  style={{ background: "rgba(255,255,255,0.7)", border: "1px solid rgba(212,175,90,0.4)", color: "#2a1f0e" }}
                  onFocus={e => (e.target.style.borderColor = "rgba(212,175,90,0.75)")}
                  onBlur={e => (e.target.style.borderColor = "rgba(212,175,90,0.35)")}
                />
              </div>
            )}

            <div>
              <label className="block text-xs mb-1" style={{ color: "#6b5e4e" }}>Email</label>
              <input
                type="email" required value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                className="w-full rounded-lg px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none transition-all"
                style={{ background: "rgba(255,255,255,0.7)", border: "1px solid rgba(212,175,90,0.4)", color: "#2a1f0e" }}
                onFocus={e => (e.target.style.borderColor = "rgba(212,175,90,0.75)")}
                onBlur={e => (e.target.style.borderColor = "rgba(212,175,90,0.35)")}
              />
            </div>

            <div>
              <label className="block text-xs mb-1" style={{ color: "#6b5e4e" }}>Contraseña</label>
              <input
                type="password" required minLength={8} value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="w-full rounded-lg px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none transition-all"
                style={{ background: "rgba(255,255,255,0.7)", border: "1px solid rgba(212,175,90,0.4)", color: "#2a1f0e" }}
                onFocus={e => (e.target.style.borderColor = "rgba(212,175,90,0.75)")}
                onBlur={e => (e.target.style.borderColor = "rgba(212,175,90,0.35)")}
              />
            </div>

            {error && (
              <div className="rounded-lg px-4 py-2.5 text-sm"
                style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171" }}
              >
                {error}
              </div>
            )}

            {notVerified && !resendDone && (
              <div className="rounded-lg px-4 py-3 text-sm space-y-2"
                style={{ background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.35)", color: "#ca8a04" }}
              >
                <p className="font-medium">⚠️ Debes verificar tu email antes de acceder.</p>
                <button onClick={handleResend} disabled={loading} className="flex items-center gap-1.5 text-xs font-semibold underline disabled:opacity-50">
                  <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
                  {loading ? "Enviando…" : "Reenviar enlace de verificación"}
                </button>
              </div>
            )}

            {notVerified && resendDone && (
              <div className="rounded-lg px-4 py-2.5 text-sm flex items-center gap-2"
                style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.35)", color: "#059669" }}
              >
                <CheckCircle2 size={14} /> Enlace reenviado. Revisa tu correo.
              </div>
            )}

            <button
              type="submit" disabled={loading}
              className="w-full font-semibold py-3 rounded-xl transition-all disabled:opacity-50"
              style={{
                background: "linear-gradient(135deg, #c8972a, #e8b84b, #f5cc6a, #d4a030, #b8821e)",
                color: "#1a0e00",
                fontWeight: "700",
                letterSpacing: "0.03em",
                boxShadow: "0 0 20px rgba(212,160,48,0.4), 0 2px 8px rgba(0,0,0,0.5)",
                textShadow: "0 1px 2px rgba(255,220,100,0.3)",
              }}
              onMouseEnter={e => (e.currentTarget.style.boxShadow = "0 0 36px rgba(212,160,48,0.65), 0 2px 8px rgba(0,0,0,0.5)")}
              onMouseLeave={e => (e.currentTarget.style.boxShadow = "0 0 20px rgba(212,160,48,0.4), 0 2px 8px rgba(0,0,0,0.5)")}
            >
              {loading ? "Cargando…" : tab === "login" ? "Entrar" : "Crear cuenta"}
            </button>
          </form>

          {/* CTA suscripción */}
          {tab === "login" && (
            <div className="mt-5">
              <button
                onClick={() => { onClose(); router.push("/suscripcion"); }}
                className="w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all"
                style={{
                  background: "rgba(16,185,129,0.08)",
                  border: "1px solid rgba(16,185,129,0.6)",
                  color: "#10b981",
                  boxShadow: "0 0 14px rgba(16,185,129,0.25), inset 0 0 14px rgba(16,185,129,0.05)",
                  textShadow: "0 0 8px rgba(16,185,129,0.6)",
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.boxShadow = "0 0 28px rgba(16,185,129,0.5), inset 0 0 20px rgba(16,185,129,0.1)";
                  e.currentTarget.style.borderColor = "rgba(16,185,129,0.9)";
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.boxShadow = "0 0 14px rgba(16,185,129,0.25), inset 0 0 14px rgba(16,185,129,0.05)";
                  e.currentTarget.style.borderColor = "rgba(16,185,129,0.6)";
                }}
              >
                ¿Sin cuenta? Suscríbete por 29.99€/mes →
              </button>
            </div>
          )}

          {tab === "register" && (
            <p className="mt-4 text-center text-xs" style={{ color: "#9a8c7a" }}>
              Al registrarte aceptas los términos de uso.<br />
              Necesitarás suscripción activa para acceder a todas las secciones.
            </p>
          )}
        </div>

        {/* Línea esmeralda inferior */}
        <div style={{ height: "1px", background: "linear-gradient(90deg, transparent, rgba(16,185,129,0.4), transparent)" }} />
      </div>
    </div>
  );
}
