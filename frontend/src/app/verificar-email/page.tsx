"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { CheckCircle2, XCircle, Loader2, Mail } from "lucide-react";
import { Suspense } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

type Status = "loading" | "ok" | "error" | "already";

function VerificarEmailContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { refresh } = useAuth();
  const [status, setStatus] = useState<Status>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    const token = params.get("token");
    if (!token) { setStatus("error"); setErrorMsg("No se encontró el token de verificación."); return; }

    fetch(`${API}/api/auth/verify-email?token=${encodeURIComponent(token)}`, {
      credentials: "include",
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.detail ?? "Token inválido");
        await refresh();
        setStatus("ok");
      })
      .catch((e) => {
        setStatus("error");
        setErrorMsg(e.message ?? "El enlace no es válido o ha caducado.");
      });
  }, [params, refresh]);

  // Cuenta atrás para redirigir tras éxito
  useEffect(() => {
    if (status !== "ok") return;
    if (countdown <= 0) { router.push("/suscripcion"); return; }
    const t = setTimeout(() => setCountdown((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [status, countdown, router]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "radial-gradient(ellipse at 50% 0%, rgba(184,134,11,0.08) 0%, transparent 70%), var(--background)" }}
    >
      <div className="w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
        style={{
          background: "linear-gradient(145deg, #2a2a4a, #1e1e38)",
          border: "1px solid rgba(212,175,90,0.3)",
        }}
      >
        {/* Franja dorada superior */}
        <div style={{ height: "3px", background: "linear-gradient(90deg,transparent,#d4af5a,transparent)" }} />

        <div className="p-10 text-center">
          {/* Logo */}
          <div className="mb-8">
            <div className="text-2xl font-black tracking-tight mb-1"
              style={{ background: "linear-gradient(135deg,#c8972a,#e8b84b,#f5cc6a)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}
            >
              AvizorChart.dev
            </div>
            <div className="text-xs" style={{ color: "#6060a0" }}>Terminal cuantitativo de trading</div>
          </div>

          {/* Estado: cargando */}
          {status === "loading" && (
            <>
              <div className="flex justify-center mb-5">
                <div className="w-20 h-20 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(212,175,90,0.1)", border: "2px solid rgba(212,175,90,0.3)" }}
                >
                  <Loader2 size={36} className="animate-spin" style={{ color: "#d4af5a" }} />
                </div>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Verificando tu email…</h2>
              <p style={{ color: "#8080b0" }} className="text-sm">Un momento, estamos confirmando tu cuenta.</p>
            </>
          )}

          {/* Estado: éxito */}
          {status === "ok" && (
            <>
              <div className="flex justify-center mb-5">
                <div className="w-20 h-20 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(16,185,129,0.1)", border: "2px solid rgba(16,185,129,0.4)" }}
                >
                  <CheckCircle2 size={40} style={{ color: "#10b981" }} />
                </div>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">¡Email verificado! ✅</h2>
              <p style={{ color: "#8080b0" }} className="text-sm mb-6">
                Tu cuenta está confirmada. Ahora elige tu plan para acceder a la plataforma.
              </p>
              <div className="rounded-xl px-5 py-3 mb-6"
                style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.3)" }}
              >
                <p className="text-sm font-medium" style={{ color: "#34d399" }}>
                  Redirigiendo a suscripción en <strong>{countdown}</strong> segundo{countdown !== 1 ? "s" : ""}…
                </p>
              </div>
              <button
                onClick={() => router.push("/suscripcion")}
                className="w-full py-3 rounded-xl font-bold text-sm transition-all"
                style={{
                  background: "linear-gradient(135deg,#c8972a,#e8b84b,#f5cc6a,#d4a030)",
                  color: "#1a0e00",
                  boxShadow: "0 0 20px rgba(212,160,48,0.4)",
                }}
              >
                🔐 Ir a suscripción ahora →
              </button>
            </>
          )}

          {/* Estado: error */}
          {status === "error" && (
            <>
              <div className="flex justify-center mb-5">
                <div className="w-20 h-20 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(239,68,68,0.1)", border: "2px solid rgba(239,68,68,0.3)" }}
                >
                  <XCircle size={40} style={{ color: "#ef4444" }} />
                </div>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Enlace no válido</h2>
              <p style={{ color: "#8080b0" }} className="text-sm mb-2">{errorMsg}</p>
              <p style={{ color: "#6060a0" }} className="text-xs mb-6">
                El enlace puede haber caducado (24h) o ya fue utilizado. Inicia sesión para solicitar uno nuevo.
              </p>
              <button
                onClick={() => router.push("/")}
                className="w-full py-3 rounded-xl font-semibold text-sm transition-all"
                style={{
                  background: "rgba(110,110,168,0.15)",
                  border: "1px solid rgba(110,110,168,0.4)",
                  color: "#a0a0d8",
                }}
              >
                <Mail size={14} className="inline mr-2" />
                Volver al inicio
              </button>
            </>
          )}
        </div>

        {/* Franja esmeralda inferior */}
        <div style={{ height: "2px", background: "linear-gradient(90deg,transparent,rgba(16,185,129,0.5),transparent)" }} />
      </div>
    </div>
  );
}

export default function VerificarEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--background)" }}>
        <Loader2 size={32} className="animate-spin" style={{ color: "#d4af5a" }} />
      </div>
    }>
      <VerificarEmailContent />
    </Suspense>
  );
}
