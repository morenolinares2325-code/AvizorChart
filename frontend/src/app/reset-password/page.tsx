"use client";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setMsg("Mínimo 8 caracteres."); return; }
    if (password !== confirm) { setMsg("Las contraseñas no coinciden."); return; }
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail ?? "Error");
      setDone(true);
      setTimeout(() => router.push("/"), 3000);
    } catch (err: any) {
      setMsg("❌ " + (err.message ?? "Error inesperado"));
    } finally {
      setLoading(false);
    }
  }

  if (!token) return (
    <p className="text-red-400 text-sm text-center">
      Token no válido. Solicita un nuevo enlace.
    </p>
  );

  if (done) return (
    <div className="text-center">
      <p className="text-green-400 font-semibold">✅ Contraseña restablecida</p>
      <p className="text-sm text-gray-400 mt-2">Redirigiendo al inicio...</p>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <input
        type="password"
        required
        placeholder="Nueva contraseña (mín. 8 caracteres)"
        value={password}
        onChange={e => setPassword(e.target.value)}
        className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <input
        type="password"
        required
        placeholder="Confirmar contraseña"
        value={confirm}
        onChange={e => setConfirm(e.target.value)}
        className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
      >
        {loading ? "Guardando..." : "Restablecer contraseña"}
      </button>
      {msg && <p className="text-sm text-center text-red-400">{msg}</p>}
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold text-white mb-6">Nueva contraseña</h1>
        <Suspense fallback={null}>
          <ResetForm />
        </Suspense>
      </div>
    </main>
  );
}
