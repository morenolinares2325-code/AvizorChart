"use client";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      setMsg("Si ese correo existe, recibirás un enlace para restablecer tu contraseña.");
    } catch {
      setMsg("Error inesperado. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold text-white mb-2">Recuperar contraseña</h1>
        <p className="text-sm text-gray-400 mb-6">
          Introduce tu correo y te enviaremos un enlace de restablecimiento.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            placeholder="tu@email.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
          >
            {loading ? "Enviando..." : "Enviar enlace"}
          </button>
        </form>
        {msg && <p className="mt-4 text-sm text-center text-gray-300">{msg}</p>}
        <p className="mt-6 text-center text-sm text-gray-500">
          <a href="/" className="text-indigo-400 hover:underline">Volver al inicio</a>
        </p>
      </div>
    </main>
  );
}
