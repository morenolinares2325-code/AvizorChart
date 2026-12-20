"use client";
import { useEffect, useState, useCallback } from "react";

type P = {
  proveedor: string; modelo: string; paid: boolean;
  calls_hoy: number; limite_diario: number; porcentaje: number;
  disponible: boolean; clave_ok: boolean;
};
type Totales = {
  total_llamadas: number; total_tokens: number;
  total_fallbacks: number; total_errores: number;
  gasto_pago_usd: number; limite_total_usd: number;
};
type U = {
  usuario: string; llamadas: number; tokens_totales: number;
  coste_usd: number; dias_activo: number; ultima_actividad: string;
};
type Alerta = { nivel: "warning" | "critical"; msg: string };

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

export default function AdminIA() {
  const [estado,   setEstado]   = useState<P[]>([]);
  const [totales,  setTotales]  = useState<Totales | null>(null);
  const [usuarios, setUsuarios] = useState<U[]>([]);
  const [alertas,  setAlertas]  = useState<Alerta[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [lastUpdate, setLastUpdate] = useState<string>("");

  const fetchAll = useCallback(async () => {
    try {
      const [e, r, u, a] = await Promise.all([
        fetch(`${API}/api/admin/ai/estado`, { credentials: "include" }).then((x) => x.json()),
        fetch(`${API}/api/admin/ai/resumen-hoy`, { credentials: "include" }).then((x) => x.json()),
        fetch(`${API}/api/admin/ai/usuarios`, { credentials: "include" }).then((x) => x.json()),
        fetch(`${API}/api/admin/ai/alertas`, { credentials: "include" }).then((x) => x.json()),
      ]);
      setEstado(e);
      setTotales(r.totales ?? null);
      setUsuarios(u);
      setAlertas(a);
      setLastUpdate(new Date().toLocaleTimeString("es-ES"));
    } catch (err) {
      console.error("Error fetching admin AI data", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const iv = setInterval(fetchAll, 30_000);
    return () => clearInterval(iv);
  }, [fetchAll]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-zinc-500">
        <span className="animate-pulse">Cargando monitor de IA…</span>
      </div>
    );
  }

  // Agrupar por proveedor
  const porProveedor = estado.reduce<Record<string, P[]>>((acc, p) => {
    (acc[p.proveedor] ??= []).push(p);
    return acc;
  }, {});

  const PROVIDER_COLORS: Record<string, string> = {
    groq:        "text-accent-400 border-accent-500/30",
    gemini:      "text-blue-400 border-blue-500/30",
    openrouter:  "text-purple-400 border-purple-500/30",
    cohere:      "text-orange-400 border-orange-500/30",
    openai_payg: "text-yellow-400 border-yellow-500/30",
  };

  return (
    <div className="min-h-screen bg-[var(--background)] p-6 text-[var(--foreground)]">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">🤖 Motor IA — Mesa de Agentes</h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Fallback automático entre 5 proveedores gratuitos + pago
              {lastUpdate && <> · Actualizado {lastUpdate}</>}
            </p>
          </div>
          <button
            onClick={fetchAll}
            className="rounded border border-[#ddd8c4] bg-[var(--border)] px-3 py-1.5 text-xs text-[#8a7a60] hover:border-zinc-500 hover:text-[#2a2418] transition-colors"
          >
            ↻ Actualizar
          </button>
        </div>

        {/* Alertas */}
        {alertas.length > 0 && (
          <div className="space-y-2">
            {alertas.map((a, i) => (
              <div
                key={i}
                className={`rounded-lg border px-4 py-2 text-sm font-medium ${
                  a.nivel === "critical"
                    ? "border-red-500/50 bg-red-900/20 text-red-300"
                    : "border-yellow-500/50 bg-yellow-900/20 text-yellow-300"
                }`}
              >
                {a.nivel === "critical" ? "🚨" : "⚠️"} {a.msg}
              </div>
            ))}
          </div>
        )}

        {/* KPIs */}
        {totales && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {(
              [
                ["📞 Llamadas hoy",  totales.total_llamadas,                   ""],
                ["🔤 Tokens usados", (totales.total_tokens ?? 0).toLocaleString("es-ES"), ""],
                ["🔄 Fallbacks",     totales.total_fallbacks,                  ""],
                [
                  "💸 Gasto pago",
                  `$${(totales.gasto_pago_usd ?? 0).toFixed(3)}`,
                  `/ $${totales.limite_total_usd}`,
                ],
              ] as [string, string | number, string][]
            ).map(([label, val, sub]) => (
              <div key={String(label)} className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-4">
                <div className="text-xs text-zinc-500">{label}</div>
                <div className="mt-1 text-2xl font-bold">{val ?? 0}</div>
                {sub && <div className="text-xs text-zinc-600">{sub}</div>}
              </div>
            ))}
          </div>
        )}

        {/* Estado de proveedores */}
        <div>
          <h2 className="mb-3 text-sm font-semibold text-[#8a7a60] uppercase tracking-widest">
            Estado de proveedores
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {Object.entries(porProveedor).map(([nombre, modelos]) => {
              const colorClass = PROVIDER_COLORS[nombre] ?? "text-[#8a7a60] border-[#ddd8c4]/60";
              return (
                <div
                  key={nombre}
                  className={`rounded-xl border bg-[var(--panel)]/80 p-4 ${colorClass.split(" ")[1]}`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className={`font-bold capitalize ${colorClass.split(" ")[0]}`}>
                      {nombre}
                    </span>
                    <div className="flex gap-1.5">
                      {modelos[0].paid && (
                        <span className="rounded bg-yellow-900/60 px-2 py-0.5 text-[10px] font-semibold text-yellow-300">
                          💳 pago
                        </span>
                      )}
                      {!modelos[0].clave_ok && (
                        <span className="rounded bg-[var(--border)] px-2 py-0.5 text-[10px] text-zinc-500">
                          sin clave
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    {modelos.map((m) => (
                      <div key={m.modelo}>
                        <div className="mb-1 flex items-center justify-between text-[11px]">
                          <span className="max-w-[180px] truncate text-[#8a7a60]">{m.modelo}</span>
                          <span className="text-zinc-600">
                            {m.calls_hoy} / {m.limite_diario === 99999 ? "∞" : m.limite_diario}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                          <div
                            className={`h-1.5 rounded-full transition-all duration-500 ${
                              !m.disponible
                                ? "bg-zinc-600"
                                : m.porcentaje > 80
                                ? "bg-red-500"
                                : m.porcentaje > 50
                                ? "bg-yellow-500"
                                : "bg-accent-500"
                            }`}
                            style={{ width: `${Math.min(m.porcentaje, 100)}%` }}
                          />
                        </div>
                        <div className="mt-0.5 flex justify-between text-[10px]">
                          <span className={m.disponible ? "text-accent-400" : "text-red-400"}>
                            {m.disponible ? "✅ activo" : "❌ agotado"}
                          </span>
                          <span className="text-zinc-600">{m.porcentaje}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actividad por usuario */}
        <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/80 p-4">
          <h2 className="mb-3 text-sm font-semibold text-[#8a7a60] uppercase tracking-widest">
            👤 Actividad por usuario (7 días)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#ddd8c4]/60 text-left text-xs text-zinc-500">
                  <th className="py-2 pr-4">Usuario</th>
                  <th className="pr-4">Llamadas</th>
                  <th className="pr-4">Tokens</th>
                  <th className="pr-4">Coste $</th>
                  <th className="pr-4">Días activo</th>
                  <th>Última actividad</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.usuario} className="border-b border-[#ddd8c4]/60/50 hover:bg-[#ddd8c4]/30">
                    <td className="py-2 pr-4 font-mono text-xs text-[#8a7a60]">{u.usuario}</td>
                    <td className="pr-4 text-[#8a7a60]">{u.llamadas}</td>
                    <td className="pr-4 text-[#8a7a60]">{(u.tokens_totales ?? 0).toLocaleString("es-ES")}</td>
                    <td className={`pr-4 ${u.coste_usd > 0.05 ? "text-yellow-400" : "text-zinc-500"}`}>
                      ${(u.coste_usd ?? 0).toFixed(4)}
                    </td>
                    <td className="pr-4 text-center text-[#8a7a60]">{u.dias_activo}</td>
                    <td className="text-xs text-zinc-600">
                      {new Date(u.ultima_actividad).toLocaleString("es-ES")}
                    </td>
                  </tr>
                ))}
                {usuarios.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-zinc-600">
                      Sin actividad registrada aún
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
