"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

function SuccessContent() {
  const params   = useSearchParams();
  const router   = useRouter();
  const { refresh } = useAuth();
  const [status, setStatus] = useState<"loading"|"ok"|"error">("loading");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    // Acceso gratis: ya fue activado antes de redirigir aquí
    const isFree = params.get("free") === "1";
    if (isFree) { setStatus("ok"); refresh(); return; }

    const sessionId = params.get("session_id");
    if (!sessionId) { setErrorMsg("No se recibió session_id de Stripe."); setStatus("error"); return; }

    fetch(`/api/suscripcion/success?session_id=${sessionId}`, { credentials: "include" })
      .then(async r => {
        const d = await r.json();
        if (d.ok) { setStatus("ok"); refresh(); }
        else {
          setErrorMsg(d.detail ?? JSON.stringify(d));
          setStatus("error");
        }
      })
      .catch(e => { setErrorMsg(String(e)); setStatus("error"); });
  }, [params]);

  if (status === "loading") {
    return (
      <div className="text-center">
        <div className="text-4xl mb-4 animate-pulse">⏳</div>
        <p className="text-zinc-400">Verificando pago…</p>
      </div>
    );
  }

  if (status === "ok") {
    return (
      <div className="text-center">
        <div className="text-6xl mb-6">🎉</div>
        <h1 className="text-2xl font-bold text-white mb-3">¡Bienvenido a AvizorChart Pro!</h1>
        <p className="text-zinc-400 mb-8">Tu suscripción está activa. Ya tienes acceso completo.</p>
        <button
          onClick={() => router.push("/")}
          className="bg-violet-600 hover:bg-violet-500 text-white font-semibold px-8 py-3 rounded-xl transition-all"
        >
          Ir al inicio →
        </button>
      </div>
    );
  }

  return (
    <div className="text-center max-w-sm mx-auto">
      <div className="text-4xl mb-4">❌</div>
      <p className="text-zinc-400 mb-2">No pudimos verificar el pago.</p>
      {errorMsg && (
        <p className="mb-4 rounded-lg bg-red-900/30 border border-red-500/30 px-3 py-2 text-xs text-red-300 font-mono text-left break-all">
          {errorMsg}
        </p>
      )}
      <button onClick={() => router.push("/suscripcion")} className="text-violet-400 hover:underline text-sm">
        Volver a suscripción
      </button>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <Suspense fallback={<div className="text-zinc-400">Cargando…</div>}>
        <SuccessContent />
      </Suspense>
    </div>
  );
}
