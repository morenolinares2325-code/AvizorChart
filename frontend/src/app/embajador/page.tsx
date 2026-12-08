"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  Star,
  Copy,
  CheckCheck,
  Users,
  TrendingUp,
  Wallet,
  Sparkles,
  ArrowLeft,
  RefreshCw,
  Tag,
  Gift,
  Link2,
  Percent,
  Calendar,
  ChevronDown,
  ChevronUp,
  Shield,
} from "lucide-react";

// ─── Tipos ───────────────────────────────────────────────────────────────────
interface AmbCode {
  id: number;
  code: string;
  type: "descuento" | "embajador" | "afiliado" | "acceso_gratis";
  used_count: number;
  max_uses: number;
  discount_pct: number;
  affiliate_pct: number;
  expires_at: string | null;
  active: number;
  created_at: string;
}

interface Referral {
  nombre: string;
  email: string;
  code: string;
  status: string;
  joined: string | null;
  period_end: string | null;
}

interface Stats {
  codes: AmbCode[];
  referrals: Referral[];
  active_referrals: number;
  monthly_earnings: number;
  total_earnings: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const CODE_TYPES = {
  descuento: {
    label: "Descuento",
    color: "#3b82f6",
    bg: "bg-blue-500/10 border-blue-500/30 text-blue-300",
    desc: "El precio normal es 29,99 €/mes. Con este código el cliente paga menos según el % que configures.",
  },
  embajador: {
    label: "Crear embajador",
    color: "#f59e0b",
    bg: "bg-amber-500/10 border-amber-500/30 text-amber-300",
    desc: "Código de incorporación. Quien lo use al registrarse pasa a ser embajador.",
  },
  afiliado: {
    label: "Referido (afiliado)",
    color: "#8b5cf6",
    bg: "bg-violet-500/10 border-violet-500/30 text-violet-300",
    desc: "El cliente obtiene descuento y el embajador cobra su % mensual por cada referido activo.",
  },
  acceso_gratis: {
    label: "Acceso gratis",
    color: "#10b981",
    bg: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
    desc: "Acceso gratuito para una sola persona hasta la fecha que elijas. Uso único.",
  },
} as const;

type CodeType = keyof typeof CODE_TYPES;

function TypeBadge({ type }: { type: CodeType }) {
  const t = CODE_TYPES[type] ?? CODE_TYPES.descuento;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${t.bg}`}>
      {type === "descuento" && <Percent className="h-3 w-3" />}
      {type === "embajador" && <Star className="h-3 w-3" />}
      {type === "afiliado" && <Link2 className="h-3 w-3" />}
      {type === "acceso_gratis" && <Gift className="h-3 w-3" />}
      {t.label}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    active:   { label: "Activo",    color: "#10b981" },
    trialing: { label: "Trial",     color: "#f59e0b" },
    canceled: { label: "Cancelado", color: "#ef4444" },
    inactive: { label: "Inactivo",  color: "#6b7280" },
  };
  const s = map[status] ?? { label: status, color: "#6b7280" };
  return (
    <span
      className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
      style={{ background: s.color + "22", color: s.color, border: `1px solid ${s.color}44` }}
    >
      {s.label}
    </span>
  );
}

function fmt(n: number) {
  return n.toFixed(2).replace(".", ",") + " €";
}

// ─── KPI card ─────────────────────────────────────────────────────────────────
function KpiCard({ icon, label, value, sub, accent }: {
  icon: React.ReactNode; label: string; value: string; sub: string; accent: string;
}) {
  return (
    <div
      className="rounded-2xl border p-5"
      style={{ borderColor: accent + "33", background: `radial-gradient(ellipse 100% 80% at 0% 0%, ${accent}11, transparent 60%)` }}
    >
      <div className="mb-3 flex items-center gap-2">
        {icon}
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</span>
      </div>
      <div className="text-2xl font-bold text-slate-100">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{sub}</div>
    </div>
  );
}

// ─── Formulario creación de código (solo admin) ───────────────────────────────
function CreateCodeForm({ type, onCreated }: { type: CodeType; onCreated: () => void }) {
  const [code, setCode] = useState("");
  const maxUses = type === "acceso_gratis" ? 1 : 999999;
  const [discountPct, setDiscountPct] = useState(33);
  const [affiliatePct, setAffiliatePct] = useState(50);
  const [expiresAt, setExpiresAt] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    if (type === "acceso_gratis" && !expiresAt) {
      setMsg("❌ El acceso gratis requiere fecha de caducidad");
      return;
    }
    setCreating(true);
    setMsg(null);
    try {
      const res = await fetch("/api/suscripcion/ambassador/create-code", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          max_uses: maxUses,
          code_type: type,
          discount_pct: discountPct,
          expires_at: expiresAt || null,
          affiliate_pct: affiliatePct,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Error al crear código");
      setMsg(`✅ Código "${data.code?.code}" creado`);
      setCode("");
      setExpiresAt("");
      onCreated();
    } catch (e: unknown) {
      setMsg(`❌ ${e instanceof Error ? e.message : "Error"}`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <form onSubmit={handleCreate} className="space-y-3 pt-3">
      <div>
        <label className="mb-1 block text-xs text-slate-500">Código</label>
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ""))}
          placeholder={
            type === "embajador" ? "INVITA-JOSE"
            : type === "afiliado" ? "REFIERE-JOSE"
            : type === "acceso_gratis" ? "PRUEBA7DIAS"
            : "DESCUENTO20"
          }
          maxLength={20}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-sm uppercase tracking-widest text-slate-200 placeholder-slate-600 outline-none focus:border-violet-500/50"
        />
      </div>

      {type === "descuento" && (
        <div className="w-40">
          <label className="mb-1 block text-xs text-slate-500">% Descuento</label>
          <div className="flex items-center gap-1">
            <input type="number" value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value))} min={1} max={99}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500/50" />
            <span className="text-xs text-slate-500">%</span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-600">{(29.99 * (1 - discountPct / 100)).toFixed(2)} € resultante</p>
        </div>
      )}

      {type === "afiliado" && (
        <div className="flex gap-3">
          <div className="w-40">
            <label className="mb-1 block text-xs text-slate-500">% Descuento al cliente</label>
            <div className="flex items-center gap-1">
              <input type="number" value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value))} min={1} max={99}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 outline-none focus:border-violet-500/50" />
              <span className="text-xs text-slate-500">%</span>
            </div>
          </div>
          <div className="w-40">
            <label className="mb-1 block text-xs text-slate-500">% Comisión afiliado</label>
            <div className="flex items-center gap-1">
              <input type="number" value={affiliatePct} onChange={(e) => setAffiliatePct(Number(e.target.value))} min={1} max={99}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 outline-none focus:border-violet-500/50" />
              <span className="text-xs text-slate-500">%</span>
            </div>
          </div>
        </div>
      )}

      {type === "acceso_gratis" && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-400">
          <span>👤</span>
          <span>Este código es de <strong>uso único</strong> — solo lo podrá canjear una persona.</span>
        </div>
      )}

      {(type === "descuento" || type === "afiliado" || type === "acceso_gratis") && (
        <div className="w-56">
          <label className="mb-1 block text-xs text-slate-500">
            Fecha caducidad {type === "acceso_gratis" ? "(obligatoria)" : "(opcional)"}
          </label>
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)}
              min={new Date().toISOString().split("T")[0]} required={type === "acceso_gratis"}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-500/50" />
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 pt-1">
        <button type="submit" disabled={creating || !code.trim()}
          className="rounded-xl px-5 py-2 text-sm font-semibold transition disabled:opacity-40"
          style={{ background: CODE_TYPES[type].color + "33", border: `1px solid ${CODE_TYPES[type].color}55`, color: CODE_TYPES[type].color }}>
          {creating ? "Creando…" : "Crear código"}
        </button>
        {msg && <p className="text-xs text-slate-400">{msg}</p>}
      </div>
    </form>
  );
}

function CodeTypeCard({ type, onCreated }: { type: CodeType; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const t = CODE_TYPES[type];
  return (
    <div className="rounded-2xl border p-5 transition"
      style={{ borderColor: t.color + "33", background: `radial-gradient(ellipse 100% 80% at 0% 0%, ${t.color}0d, transparent 60%)` }}>
      <button type="button" onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start justify-between gap-4 text-left">
        <div>
          <p className="font-semibold text-slate-100">{t.label}</p>
          <p className="text-xs text-slate-500">{t.desc}</p>
        </div>
        {open ? <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" /> : <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />}
      </button>
      {open && <CreateCodeForm type={type} onCreated={() => { setOpen(false); onCreated(); }} />}
    </div>
  );
}

// ─── Vista EMBAJADOR (sin creación de códigos) ────────────────────────────────
function EmbajadorView({ stats, copiedCode, copyCode }: {
  stats: Stats | null; copiedCode: string | null; copyCode: (c: string) => void;
}) {
  const myCode = stats?.codes.find((c) => (c.type === "afiliado" || c.type === "embajador") && c.active);

  return (
    <div className="space-y-6">
      {/* Tu código destacado */}
      <div className="rounded-2xl border border-violet-500/30 bg-violet-500/5 p-6">
        <div className="mb-2 flex items-center gap-2">
          <Star className="h-5 w-5 text-violet-400" />
          <span className="font-semibold text-violet-200">Tu código de embajador</span>
        </div>
        {myCode ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <code className="rounded-xl bg-violet-500/20 px-5 py-3 font-mono text-2xl font-bold tracking-widest text-violet-100">
              {myCode.code}
            </code>
            <button onClick={() => copyCode(myCode.code)}
              className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-sm font-semibold text-violet-300 transition hover:bg-violet-500/20">
              {copiedCode === myCode.code
                ? <><CheckCheck className="h-4 w-4 text-emerald-400" /> Copiado</>
                : <><Copy className="h-4 w-4" /> Copiar</>}
            </button>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">
            Aún no tienes un código asignado. Contacta con el administrador.
          </p>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Comparte este código con tu audiencia. Cobras tu comisión mensual por cada referido activo.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard icon={<Users className="h-5 w-5 text-violet-400" />} label="Referidos activos" value={String(stats?.active_referrals ?? 0)} sub="suscripciones vigentes" accent="#7c3aed" />
        <KpiCard icon={<TrendingUp className="h-5 w-5 text-emerald-400" />} label="Ganancias este mes" value={fmt(stats?.monthly_earnings ?? 0)} sub="tu % por cada referido activo" accent="#10b981" />
        <KpiCard icon={<Wallet className="h-5 w-5 text-amber-400" />} label="Acumulado total" value={fmt(stats?.total_earnings ?? 0)} sub="desde el inicio" accent="#f59e0b" />
      </div>

      {/* Cómo funciona */}
      <div className="rounded-2xl border border-violet-500/20 bg-violet-500/5 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-violet-400" />
          <span className="text-sm font-semibold text-violet-200">Cómo funciona</span>
        </div>
        <ol className="space-y-1.5 text-sm text-slate-400">
          <li><span className="font-medium text-slate-300">1.</span> Comparte tu código con tu audiencia.</li>
          <li><span className="font-medium text-slate-300">2.</span> Cuando alguien se suscribe con tu código aparece en tu lista de referidos.</li>
          <li><span className="font-medium text-slate-300">3.</span> Cobras tu comisión mensual por cada referido activo.</li>
          <li><span className="font-medium text-slate-300">4.</span> Los pagos se solicitan mensualmente al administrador.</li>
        </ol>
      </div>

      {/* Mis códigos */}
      {stats && stats.codes.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Mis códigos ({stats.codes.length})
          </h2>
          <div className="max-h-[400px] overflow-y-auto space-y-3 pr-1">
            {stats.codes.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/3 px-5 py-4">
                <div className="flex items-center gap-3">
                  <code className="rounded-lg bg-violet-500/15 px-3 py-1.5 font-mono text-base font-bold tracking-widest text-violet-200">{c.code}</code>
                  <button onClick={() => copyCode(c.code)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-slate-200">
                    {copiedCode === c.code ? <CheckCheck className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <TypeBadge type={c.type as CodeType} />
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  {c.expires_at && (
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Calendar className="h-3 w-3" />{c.expires_at.substring(0, 10)}
                    </span>
                  )}
                  <span className="text-xs text-slate-400">{c.used_count} {c.used_count === 1 ? "uso" : "usos"}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    c.active ? "border border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : "border border-slate-600/40 bg-slate-600/10 text-slate-500"
                  }`}>{c.active ? "Activo" : "Inactivo"}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Referidos */}
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
          Referidos ({stats?.referrals.length ?? 0})
        </h2>
        {stats && stats.referrals.length > 0 ? (
          <div className="overflow-x-auto rounded-2xl border border-white/8">
            <table className="w-full min-w-[500px] text-sm">
              <thead>
                <tr className="border-b border-white/8 bg-white/3 text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Alta</th>
                </tr>
              </thead>
              <tbody>
                {stats.referrals.map((r, i) => (
                  <tr key={i} className="border-b border-white/5 transition hover:bg-white/3 last:border-0">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-200">{r.nombre}</div>
                      <div className="text-xs text-slate-500">{r.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-violet-500/15 px-1.5 py-0.5 text-xs font-mono text-violet-300">{r.code}</code>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3 text-right text-xs text-slate-500">{r.joined ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            Aún no hay referidos. ¡Comparte tu código!
          </p>
        )}
      </section>

      <p className="pb-6 text-center text-xs text-slate-600">
        Los pagos de comisiones se realizan mensualmente previa solicitud al administrador.
      </p>
    </div>
  );
}

// ─── Vista ADMIN (creación + gestión completa) ────────────────────────────────
function AdminView({ stats, fetchStats, copiedCode, copyCode }: {
  stats: Stats | null; fetchStats: () => void; copiedCode: string | null; copyCode: (c: string) => void;
}) {
  return (
    <div className="min-w-0 flex-1 space-y-6">
      {/* KPIs */}
      <div id="sec-kpis" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard icon={<Users className="h-5 w-5 text-violet-400" />} label="Referidos activos" value={String(stats?.active_referrals ?? 0)} sub="suscripciones vigentes" accent="#7c3aed" />
        <KpiCard icon={<TrendingUp className="h-5 w-5 text-emerald-400" />} label="Ingresos este mes" value={fmt(stats?.monthly_earnings ?? 0)} sub="generados por embajadores" accent="#10b981" />
        <KpiCard icon={<Wallet className="h-5 w-5 text-amber-400" />} label="Total acumulado" value={fmt(stats?.total_earnings ?? 0)} sub="histórico del programa" accent="#f59e0b" />
      </div>

      {/* Sistema */}
      <div id="sec-como" className="rounded-2xl border border-violet-500/20 bg-violet-500/5 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-violet-400" />
          <span className="text-sm font-semibold text-violet-200">Sistema de códigos</span>
        </div>
        <ul className="space-y-1.5 text-sm text-slate-400">
          <li><span className="font-medium text-slate-300">Descuento</span> — el cliente paga menos, sin comisión para nadie.</li>
          <li><span className="font-medium text-slate-300">Embajador</span> — código de incorporación para dar rol de embajador al registrarse.</li>
          <li><span className="font-medium text-slate-300">Afiliado</span> — el cliente obtiene descuento y el embajador cobra su % mensual.</li>
          <li><span className="font-medium text-slate-300">Acceso gratis</span> — uso único, sin pago, con fecha de caducidad obligatoria.</li>
        </ul>
      </div>

      {/* Crear códigos */}
      <section id="sec-crear">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-400">
          <Tag className="h-4 w-4" /> Crear nuevo código
        </h2>
        <div className="space-y-3">
          {(["descuento", "embajador", "afiliado", "acceso_gratis"] as CodeType[]).map((t) => (
            <CodeTypeCard key={t} type={t} onCreated={fetchStats} />
          ))}
        </div>
      </section>

      {/* Todos los códigos */}
      <section id="sec-codigos">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
          Códigos del sistema ({stats?.codes.length ?? 0})
        </h2>
        {stats && stats.codes.length > 0 ? (
          <div className="max-h-[480px] overflow-y-auto space-y-3 pr-1">
            {stats.codes.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/3 px-5 py-4">
                <div className="flex items-center gap-3">
                  <code className="rounded-lg bg-violet-500/15 px-3 py-1.5 font-mono text-base font-bold tracking-widest text-violet-200">{c.code}</code>
                  <button onClick={() => copyCode(c.code)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-slate-200">
                    {copiedCode === c.code ? <CheckCheck className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <TypeBadge type={c.type as CodeType} />
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  {c.type === "descuento" && <span className="text-xs text-blue-300">−{c.discount_pct}%</span>}
                  {c.type === "afiliado" && <span className="text-xs text-violet-300">{c.affiliate_pct}% comisión</span>}
                  {c.expires_at && (
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Calendar className="h-3 w-3" />{c.expires_at.substring(0, 10)}
                    </span>
                  )}
                  <span className="text-xs text-slate-400">{c.used_count} {c.used_count === 1 ? "uso" : "usos"}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    c.active ? "border border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : "border border-slate-600/40 bg-slate-600/10 text-slate-500"
                  }`}>{c.active ? "Activo" : "Inactivo"}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            No hay códigos aún. Crea uno arriba.
          </p>
        )}
      </section>

      {/* Referidos */}
      <section id="sec-referidos">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
          Referidos ({stats?.referrals.length ?? 0})
        </h2>
        {stats && stats.referrals.length > 0 ? (
          <div className="overflow-x-auto rounded-2xl border border-white/8">
            <table className="w-full min-w-[500px] text-sm">
              <thead>
                <tr className="border-b border-white/8 bg-white/3 text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Alta</th>
                </tr>
              </thead>
              <tbody>
                {stats.referrals.map((r, i) => (
                  <tr key={i} className="border-b border-white/5 transition hover:bg-white/3 last:border-0">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-200">{r.nombre}</div>
                      <div className="text-xs text-slate-500">{r.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-violet-500/15 px-1.5 py-0.5 text-xs font-mono text-violet-300">{r.code}</code>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3 text-right text-xs text-slate-500">{r.joined ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
            Aún no hay referidos.
          </p>
        )}
      </section>

      <p className="pb-6 text-center text-xs text-slate-600">
        Los pagos de comisiones se realizan mensualmente previa solicitud al administrador.
      </p>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────
export default function EmbajadorPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [stats, setStats] = useState<Stats | null>(null);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const isAdmin = user?.role === "admin";
  const isEmbajador = user?.role === "embajador";

  useEffect(() => {
    if (!authLoading && user && !isAdmin && !isEmbajador) router.push("/");
    if (!authLoading && !user) router.push("/");
  }, [authLoading, user, router, isAdmin, isEmbajador]);

  async function fetchStats() {
    setFetchLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/suscripcion/ambassador/stats", { credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      setStats(await res.json());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al cargar datos");
    } finally {
      setFetchLoading(false);
    }
  }

  useEffect(() => {
    if (!authLoading && user && (isAdmin || isEmbajador)) fetchStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, isAdmin, isEmbajador]);

  function copyCode(code: string) {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  }

  if (authLoading || (!stats && fetchLoading)) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--background)]">
        <div className="flex flex-col items-center gap-3">
          <Star className="h-8 w-8 animate-pulse text-violet-400" />
          <span className="text-sm text-slate-400">
            {isAdmin ? "Cargando panel de administrador…" : "Cargando tu panel de embajador…"}
          </span>
        </div>
      </div>
    );
  }

  return (
    /* overflow-y-auto → scroll en ventanas pequeñas */
    <div className="h-full overflow-y-auto bg-[var(--background)] text-[#2a2418]">
      {/* Header sticky */}
      <div
        className="sticky top-0 z-10 border-b border-violet-500/20 px-6 py-4 backdrop-blur-sm"
        style={{ background: "linear-gradient(135deg,rgba(109,40,217,0.22) 0%,rgba(6,11,20,0.95) 60%)" }}
      >
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <button onClick={() => router.push("/perfil")}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-slate-200">
            <ArrowLeft className="h-5 w-5" />
          </button>
          {isAdmin ? <Shield className="h-7 w-7 text-violet-400" /> : <Star className="h-7 w-7 text-violet-400" />}
          <div>
            <h1 className="text-lg font-bold text-violet-200">
              {isAdmin ? "Panel de Administrador — Códigos" : "Panel de Embajador"}
            </h1>
            <p className="text-xs text-slate-500">
              {isAdmin ? "Gestión de códigos y referidos de AvizorChart" : "Tu programa de referidos en AvizorChart"}
            </p>
          </div>
          <button onClick={fetchStats} disabled={fetchLoading}
            className="ml-auto rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-slate-200 disabled:opacity-40"
            title="Actualizar datos">
            <RefreshCw className={`h-4 w-4 ${fetchLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="mx-auto max-w-5xl px-6 pt-4">
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>
        </div>
      )}

      {isAdmin ? (
        /* Admin: sidebar nav + contenido completo */
        <div className="mx-auto flex max-w-6xl gap-6 p-6">
          <nav className="hidden lg:flex flex-col gap-1 w-44 shrink-0 sticky top-20 self-start">
            {([
              { id: "sec-kpis",      icon: "📊", label: "Resumen" },
              { id: "sec-como",      icon: "💡", label: "Sistema" },
              { id: "sec-crear",     icon: "➕", label: "Crear código" },
              { id: "sec-codigos",   icon: "🎟️",  label: "Todos los códigos" },
              { id: "sec-referidos", icon: "👥", label: "Referidos" },
            ] as { id: string; icon: string; label: string }[]).map((item) => (
              <button key={item.id}
                onClick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-400 transition hover:bg-violet-500/10 hover:text-violet-300">
                <span>{item.icon}</span><span>{item.label}</span>
              </button>
            ))}
            <div className="mt-3 border-t border-white/5 pt-3">
              <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-600 transition hover:bg-white/5 hover:text-slate-400">
                <span>↑</span><span>Subir arriba</span>
              </button>
            </div>
          </nav>
          <AdminView stats={stats} fetchStats={fetchStats} copiedCode={copiedCode} copyCode={copyCode} />
        </div>
      ) : (
        /* Embajador: vista personal, sin crear códigos */
        <div className="mx-auto max-w-3xl p-6">
          <EmbajadorView stats={stats} copiedCode={copiedCode} copyCode={copyCode} />
        </div>
      )}
    </div>
  );
}
