"use client";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";
import { useEffect, useState, useCallback } from "react";
import { fetchEmailConfig, saveEmailConfig, testEmailSend } from "@/lib/emailApi";

// ─── Tipos ────────────────────────────────────────────────────────────────
type Proveedor = {
  proveedor: string; modelo: string; paid: boolean;
  calls_hoy: number; limite_diario: number; porcentaje: number;
  disponible: boolean; clave_ok: boolean;
};
type Totales = {
  total_llamadas: number; total_tokens: number;
  total_fallbacks: number; total_errores: number;
  gasto_pago_usd: number; limite_total_usd: number;
};
type Alerta = { nivel: "warning" | "critical"; msg: string };

type HealthProvider = {
  name: string; ok: boolean; score: number;
  latency_ms: number | null; last_check: string | null;
  consecutive_fails: number; uptime_pct: number | null;
};
type HealthData = {
  providers: HealthProvider[];
  last_full_check: string | null;
  seconds_since_check: number;
  check_interval_s: number;
};

type VisitorData = {
  total_visitas: number; sesiones_unicas: number;
  hoy_visitas: number; hoy_sesiones: number;
  activos_ahora: number;
  top_pages: { pagina: string; visitas: number }[];
  historico: { fecha: string; visitas: number; sesiones: number }[];
};

type SistemaData = {
  cpu_pct: number; ram_pct: number; ram_used_gb: number; ram_total_gb: number;
  disk_pct: number; disk_used_gb: number; disk_total_gb: number;
  uptime_h: number; python: string; platform: string;
};

type YFinanceSymbol = { symbol: string; calls: number; errors: number; cached: number };
type DatosData = {
  yfinance: {
    total_calls: number; total_cached: number; errors: number;
    cache_ratio_pct: number; tipos: Record<string, number>; top: YFinanceSymbol[];
  };
  screener: { calls: number; errors: number };
  rss: { calls: number; errors: number; items_parsed: number };
  cache: { hits: number; misses: number; saves: number; hit_rate: number };
};

interface EmbajadorAdmin {
  id: number; nombre: string; email: string;
  n_codigos: number; total_referidos: number; referidos_activos: number;
}
interface CodigoEmb {
  id: number; code: string; code_type: string;
  discount_pct: number; affiliate_pct: number;
  expires_at: string | null; max_uses: number; used_count: number; active: boolean;
}
interface ClientesData {
  usuarios: { total: number; admin: number; embajador: number; usuario: number; nuevos_7d: number };
  suscripciones: { activas: number; canceladas: number; con_codigo: number };
  finanzas: { ingresos_mes: number; ingresos_total: number; ingresos_netos_mes: number; comisiones_embajadores: number };
  embajadores: EmbajadorAdmin[];
  codigos_embajadores?: CodigoEmb[];
  suscripciones_recientes: { status: string; price_paid: number; discount_code_used: string | null; created_at: string; user_id: number; nombre: string; email: string; refunded_at: string | null }[];
  reembolsados: { user_id: number; nombre: string; email: string; refunded_at: string }[];
}

type ErrorLogEntry = {
  id: number; timestamp: string; method: string; path: string;
  error_type: string; error_msg: string; traceback: string;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

// ─── Meta por proveedor ───────────────────────────────────────────────────
const PROVIDER_META: Record<string, { color: string; bg: string; emoji: string }> = {
  groq:        { color: "text-accent-400", bg: "bg-accent-500",  emoji: "⚡" },
  gemini:      { color: "text-blue-400",   bg: "bg-blue-500",    emoji: "♊" },
  openrouter:  { color: "text-purple-400", bg: "bg-purple-500",  emoji: "🔀" },
  cohere:      { color: "text-orange-400", bg: "bg-orange-500",  emoji: "🪸" },
  openai_payg: { color: "text-yellow-400", bg: "bg-yellow-500",  emoji: "💳" },
};
function getMeta(name: string) {
  return PROVIDER_META[name] ?? { color: "text-[#8a7a60]", bg: "bg-zinc-500", emoji: "🤖" };
}

// ─── ProviderCard ─────────────────────────────────────────────────────────
function ProviderCard({ nombre, modelos }: { nombre: string; modelos: Proveedor[] }) {
  const meta = getMeta(nombre);
  const anyActive = modelos.some((m) => m.disponible && m.clave_ok);
  const allOk = modelos.every((m) => m.clave_ok);
  const allExhausted = modelos.every((m) => !m.disponible);
  let statusDot = "bg-accent-500"; let statusLabel = "Activo";
  if (!allOk)            { statusDot = "bg-zinc-600";   statusLabel = "Sin clave"; }
  else if (allExhausted) { statusDot = "bg-red-500";    statusLabel = "Agotado"; }
  else if (!anyActive)   { statusDot = "bg-yellow-500"; statusLabel = "Limitado"; }
  return (
    <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-lg">{meta.emoji}</span>
        <span className={`font-bold capitalize ${meta.color}`}>{nombre}</span>
        {modelos[0].paid && <span className="ml-auto rounded border border-yellow-500/30 bg-yellow-500/10 px-2 py-0.5 text-[10px] font-semibold text-yellow-400">de pago</span>}
        <span className="ml-auto flex items-center gap-1.5 text-[11px]">
          <span className={`h-2 w-2 rounded-full ${statusDot} ${anyActive && allOk ? "animate-pulse" : ""}`} />
          <span className={!allOk ? "text-zinc-500" : anyActive ? "text-[#8a7a60]" : "text-red-400"}>{statusLabel}</span>
        </span>
      </div>
      <div className="space-y-2.5">
        {modelos.map((m) => {
          const pct = Math.min(m.porcentaje, 100);
          const barColor = !m.clave_ok || !m.disponible ? "bg-zinc-700" : pct > 80 ? "bg-red-500" : pct > 50 ? "bg-yellow-500" : meta.bg;
          return (
            <div key={m.modelo}>
              <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                <span className="min-w-0 flex-1 truncate text-[#8a7a60]">{m.modelo}</span>
                <span className="shrink-0 tabular-nums text-zinc-600">{m.clave_ok ? `${m.calls_hoy}/${m.limite_diario}` : "sin clave"}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
                <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: m.clave_ok ? `${pct}%` : "100%" }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── HealthCard ───────────────────────────────────────────────────────────
function HealthCard({ p }: { p: HealthProvider }) {
  const meta = getMeta(p.name);
  const sc = p.score >= 70 ? "text-green-400" : p.score >= 40 ? "text-yellow-400" : "text-red-400";
  const sb = p.score >= 70 ? "bg-green-500"   : p.score >= 40 ? "bg-yellow-500"   : "bg-red-500";
  return (
    <div className={`rounded-xl border p-4 ${p.ok ? "border-[#ddd8c4]/60 bg-[var(--panel)]" : "border-red-500/30 bg-red-900/10"}`}>
      <div className="mb-3 flex items-center gap-2">
        <span className="text-lg">{meta.emoji}</span>
        <span className={`font-bold capitalize ${meta.color}`}>{p.name}</span>
        <span className="ml-auto flex items-center gap-1.5 text-[11px]">
          <span className={`h-2 w-2 rounded-full ${p.ok ? "bg-green-400 animate-pulse" : "bg-red-500"}`} />
          <span className={p.ok ? "text-green-300" : "text-red-400"}>{p.ok ? "Online" : "Offline"}</span>
        </span>
      </div>
      <div className="mb-2">
        <div className="mb-1 flex justify-between text-[11px]">
          <span className="text-zinc-500">Health score</span>
          <span className={`font-bold tabular-nums ${sc}`}>{p.score}/100</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]">
          <div className={`h-full rounded-full transition-all ${sb}`} style={{ width: `${p.score}%` }} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1 text-[10px] text-zinc-500">
        <span>Latencia: <span className="text-[#8a7a60]">{p.latency_ms != null ? `${p.latency_ms}ms` : "—"}</span></span>
        <span>Uptime: <span className="text-[#8a7a60]">{p.uptime_pct != null ? `${p.uptime_pct}%` : "—"}</span></span>
        <span>Fallos: <span className={p.consecutive_fails > 0 ? "text-red-400" : "text-[#8a7a60]"}>{p.consecutive_fails}</span></span>
        <span>Check: <span className="text-[#8a7a60]">{p.last_check ? p.last_check.substring(11, 19) : "pendiente"}</span></span>
      </div>
    </div>
  );
}

function MetricBar({ label, pct, used, total, unit }: { label: string; pct: number; used: number; total: number; unit: string }) {
  const color = pct > 85 ? "bg-red-500" : pct > 65 ? "bg-yellow-500" : "bg-accent-500";
  return (
    <div className="rounded-lg border border-[#ddd8c4]/40 bg-[var(--panel)]/80 p-4">
      <div className="mb-1 flex justify-between text-[12px]">
        <span className="font-semibold text-[#8a7a60]">{label}</span>
        <span className="tabular-nums text-[#8a7a60]">{pct.toFixed(1)}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1 text-[10px] text-zinc-600">{used} / {total} {unit}</div>
    </div>
  );
}

function KpiCard({ icon, label, value, sub, accent }: { icon: string; label: string; value: string | number; sub?: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${accent ? "border-accent-500/40 bg-accent-900/10" : "border-[#ddd8c4]/60 bg-[var(--panel)]"}`}>
      <div className="text-xs text-zinc-500">{icon} {label}</div>
      <div className={`mt-1 text-2xl font-bold tabular-nums ${accent ? "text-accent-300" : ""}`}>{value}</div>
      {sub && <div className="text-[10px] text-zinc-600 mt-0.5">{sub}</div>}
    </div>
  );
}

const CODE_TYPE_LABEL: Record<string, string> = {
  descuento: "Descuento", embajador: "Embajador", afiliado: "Afiliado", acceso_gratis: "Acceso gratis",
};
const CODE_TYPE_COLOR: Record<string, string> = {
  descuento: "text-sky-300 bg-sky-500/10 border-sky-500/30",
  embajador: "text-amber-300 bg-amber-500/10 border-amber-500/30",
  afiliado:  "text-violet-300 bg-violet-500/10 border-violet-500/30",
  acceso_gratis: "text-emerald-300 bg-emerald-500/10 border-emerald-500/30",
};

// ─── Tabs ─────────────────────────────────────────────────────────────────
type Tab = "ia" | "datos" | "visitantes" | "sistema" | "clientes" | "embajadores" | "errores" | "email";
const TABS: { id: Tab; label: string; emoji: string }[] = [
  { id: "ia",          label: "Motor IA",       emoji: "🤖" },
  { id: "clientes",    label: "Clientes",        emoji: "👥" },
  { id: "datos",       label: "Datos externos",  emoji: "📊" },
  { id: "visitantes",  label: "Visitantes",      emoji: "🌐" },
  { id: "sistema",     label: "Sistema",         emoji: "⚙️" },
  { id: "embajadores", label: "Embajadores",     emoji: "⭐" },
  { id: "errores",     label: "Errores",         emoji: "🐞" },
  { id: "email",       label: "Email",           emoji: "✉️" },
];

// ═════════════════════════════════════════════════════════════════════════════
export default function AdminPanel() {
  const [tab, setTab] = useState<Tab>("ia");

  // Motor IA + Cascada (unificado)
  const [estado,   setEstado]   = useState<Proveedor[]>([]);
  const [totales,  setTotales]  = useState<Totales | null>(null);
  const [alertas,  setAlertas]  = useState<Alerta[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [lastTime, setLastTime] = useState("");
  const [error,    setError]    = useState<string | null>(null);
  const [health,   setHealth]   = useState<HealthData | null>(null);

  // Test IA
  const [testingAi,  setTestingAi]  = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  type ProvTest = { state: "idle" | "testing" | "ok" | "error"; detail: string };
  const [provTests, setProvTests]   = useState<Record<string, ProvTest>>({});

  // Datos externos
  const [datos,       setDatos]       = useState<DatosData | null>(null);
  const [datosLoad,   setDatosLoad]   = useState(false);

  // Visitantes
  const [visitors, setVisitors]       = useState<VisitorData | null>(null);
  const [visLoad,  setVisLoad]        = useState(false);

  // Sistema
  const [sistema,  setSistema]        = useState<SistemaData | null>(null);
  const [sysLoad,  setSysLoad]        = useState(false);

  // Clientes + Embajadores
  const [clientes, setClientes]       = useState<ClientesData | null>(null);
  const [cliLoad,  setCliLoad]        = useState(false);

  // Errores
  const [errores,   setErrores]   = useState<ErrorLogEntry[] | null>(null);
  const [errLoad,   setErrLoad]   = useState(false);
  const [errAbierto, setErrAbierto] = useState<number | null>(null);

  // Email (SMTP)
  const [emailCfg, setEmailCfg]     = useState<{ host: string; port: number; user: string; from_name: string; from_addr: string; configured: boolean; subscribers_count: number } | null>(null);
  const [emailForm, setEmailForm]   = useState({ host: "", port: 587, user: "", password: "", from_name: "AvizorChart", from_addr: "" });
  const [emailLoad, setEmailLoad]   = useState(false);
  const [emailSaveMsg, setEmailSaveMsg] = useState<string | null>(null);
  const [emailTestTo, setEmailTestTo]   = useState("");
  const [emailTestMsg, setEmailTestMsg] = useState<string | null>(null);

  // ── Fetchers ──
  const fetchIA = useCallback(async () => {
    try {
      setError(null);
      const [e, r, a, h] = await Promise.all([
        fetch(`${API}/api/admin/ai/estado`, { credentials: "include" }).then(x => x.json()),
        fetch(`${API}/api/admin/ai/resumen-hoy`, { credentials: "include" }).then(x => x.json()),
        fetch(`${API}/api/admin/ai/alertas`, { credentials: "include" }).then(x => x.json()),
        fetch(`${API}/api/admin/ia/health`, { credentials: "include" }).then(x => x.json()),
      ]);
      if (!Array.isArray(e)) {
        setError((e && (e.detail || e.error)) || "No tienes acceso de administrador en esta sesión.");
        setEstado([]);
      } else {
        setEstado(e); setTotales(r?.totales ?? null); setAlertas(Array.isArray(a) ? a : []); setHealth(h ?? null);
        setLastTime(new Date().toLocaleTimeString("es-ES"));
      }
    } catch { setError("No se puede conectar con el backend. ¿Está corriendo en localhost:8000?"); }
    finally { setLoading(false); }
  }, []);

  const fetchDatos     = useCallback(async () => { setDatosLoad(true); try { setDatos(await fetch(`${API}/api/admin/datos`, { credentials: "include" }).then(x => x.json())); } catch {} finally { setDatosLoad(false); } }, []);
  const fetchVisitors  = useCallback(async () => { setVisLoad(true);   try { setVisitors(await fetch(`${API}/api/admin/visitantes?dias=7`, { credentials: "include" }).then(x => x.json())); } catch {} finally { setVisLoad(false); } }, []);
  const fetchSistema   = useCallback(async () => { setSysLoad(true);   try { setSistema(await fetch(`${API}/api/admin/sistema`, { credentials: "include" }).then(x => x.json())); } catch {} finally { setSysLoad(false); } }, []);
  const fetchClientes  = useCallback(async () => { setCliLoad(true);   try { setClientes(await fetch(`${API}/api/admin/clientes`, { credentials: "include" }).then(x => x.json())); } catch {} finally { setCliLoad(false); } }, []);
  const fetchErrores   = useCallback(async () => { setErrLoad(true);   try { const d = await fetch(`${API}/api/admin/errores?limite=50`, { credentials: "include" }).then(x => x.json()); setErrores(Array.isArray(d.errores) ? d.errores : []); } catch {} finally { setErrLoad(false); } }, []);

  const fetchEmailAdmin = useCallback(async () => {
    setEmailLoad(true);
    try {
      const c = await fetchEmailConfig();
      setEmailCfg(c);
      setEmailForm(f => ({ ...f, host: c.host, port: c.port, user: c.user, from_name: c.from_name, from_addr: c.from_addr }));
    } catch {} finally { setEmailLoad(false); }
  }, []);

  async function handleSaveEmailConfig() {
    setEmailSaveMsg(null);
    try {
      await saveEmailConfig(emailForm);
      setEmailSaveMsg("✅ Guardado");
      setEmailForm(f => ({ ...f, password: "" }));
      fetchEmailAdmin();
    } catch (e: unknown) {
      setEmailSaveMsg("❌ " + (e instanceof Error ? e.message : String(e)));
    }
    setTimeout(() => setEmailSaveMsg(null), 5000);
  }

  async function handleTestEmail() {
    if (!emailTestTo.includes("@")) { setEmailTestMsg("✏️ Escribe un email de destino"); return; }
    setEmailTestMsg(null);
    try {
      await testEmailSend(emailTestTo.trim());
      setEmailTestMsg("✅ Email de prueba enviado");
    } catch (e: unknown) {
      setEmailTestMsg("❌ " + (e instanceof Error ? e.message : String(e)));
    }
    setTimeout(() => setEmailTestMsg(null), 5000);
  }

  // Reembolsos: solo deja constancia (el dinero se mueve a mano en Stripe).
  async function toggleReembolso(userId: number, yaReembolsado: boolean) {
    try {
      await fetch(`${API}/api/admin/clientes/${userId}/reembolso`, {
        method: yaReembolsado ? "DELETE" : "POST",
        credentials: "include",
      });
      fetchClientes();
    } catch {}
  }

  // Test IA rápido
  async function testIA() {
    setTestingAi(true); setTestResult(null);
    try {
      const d = await fetch(`${API}/api/admin/health/ia-test`, { credentials: "include" }).then(x => x.json()) as { ok?: boolean; provider?: string; response?: string; error?: string };
      setTestResult(d.ok ? `✅ ${d.provider ?? "IA"}: "${String(d.response ?? "").slice(0, 80)}"` : `❌ ${d.error ?? "Sin respuesta"}`);
    } catch (e) { setTestResult(`❌ ${String(e).slice(0, 80)}`); }
    finally { setTestingAi(false); }
  }

  // Test por proveedor individual
  async function testProv(nombre: string) {
    setProvTests(p => ({ ...p, [nombre]: { state: "testing", detail: "Probando…" } }));
    try {
      const d = await fetch(`${API}/api/admin/health/ia-test/${nombre}`, { credentials: "include" }).then(x => x.json()) as { ok?: boolean; model?: string; response?: string; error?: string; ms?: number };
      setProvTests(p => ({ ...p, [nombre]: d.ok
        ? { state: "ok",    detail: `[${d.model ?? "?"}] "${String(d.response ?? "").slice(0, 50)}" · ${d.ms ?? "?"}ms` }
        : { state: "error", detail: d.error ?? "Sin respuesta" } }));
    } catch (e) { setProvTests(p => ({ ...p, [nombre]: { state: "error", detail: String(e).slice(0, 60) } })); }
  }

  // Forzar health check
  async function forceHealthCheck() {
    await fetch(`${API}/api/admin/ia/health/check-now`, { method: "POST", credentials: "include" });
    fetchIA();
  }

  useEffect(() => { fetchIA(); const iv = setInterval(fetchIA, 30_000); return () => clearInterval(iv); }, [fetchIA]);

  useEffect(() => {
    if (tab === "datos")       { fetchDatos();    const iv = setInterval(fetchDatos,    30_000); return () => clearInterval(iv); }
    if (tab === "visitantes")  { fetchVisitors(); }
    if (tab === "sistema")     { fetchSistema();  const iv = setInterval(fetchSistema,  10_000); return () => clearInterval(iv); }
    if (tab === "clientes" || tab === "embajadores") { fetchClientes(); }
    if (tab === "errores")    { fetchErrores();   const iv = setInterval(fetchErrores,   30_000); return () => clearInterval(iv); }
    if (tab === "email")      { fetchEmailAdmin(); }
  }, [tab, fetchDatos, fetchVisitors, fetchSistema, fetchClientes, fetchErrores, fetchEmailAdmin]);

  const porProveedor = estado.reduce<Record<string, Proveedor[]>>((acc, p) => { (acc[p.proveedor] ??= []).push(p); return acc; }, {});
  const provActivos  = Object.entries(porProveedor).filter(([, ms]) => ms.some(m => m.clave_ok && m.disponible)).length;
  const provTotal    = Object.keys(porProveedor).length;
  const cascade_ok   = !error && provActivos > 0;

  // Comisión estimada: referidos activos × 19.99€ (precio con código) × 50%
  function comision(emb: EmbajadorAdmin) { return (emb.referidos_activos * 19.99 * 0.5).toFixed(2); }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">

      {/* ── Header ── */}
      <div className={`border-b border-[#ddd8c4]/60 bg-[var(--panel)] py-4 pr-6 ${PL_IMMERSIVE}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div>
            <h1 className="text-base font-bold">Panel de Administración</h1>
            <p className="text-xs text-zinc-500">AvizorChart · Control interno{lastTime && ` · ${lastTime}`}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { fetchIA(); if(tab==="datos") fetchDatos(); if(tab==="visitantes") fetchVisitors(); if(tab==="sistema") fetchSistema(); if(tab==="clientes"||tab==="embajadores") fetchClientes(); }}
              className="rounded border border-[#ddd8c4] bg-[var(--border)] px-3 py-1.5 text-xs text-[#8a7a60] transition hover:border-zinc-500 hover:text-[#2a2418]">
              ↻ Actualizar
            </button>
            <a href="/perfil" className="rounded border border-[#ddd8c4]/60 bg-[var(--panel)]/80 px-3 py-1.5 text-xs text-[var(--muted)] transition hover:text-[var(--foreground)]">
              ← Volver
            </a>
          </div>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className={`border-b border-[#ddd8c4]/60 bg-[var(--panel)] pr-6 ${PL_IMMERSIVE}`}>
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`relative flex shrink-0 items-center gap-1.5 px-4 py-3 text-[12px] font-medium transition-colors ${
                tab === t.id
                  ? "text-white after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-accent-500 after:content-['']"
                  : "text-zinc-500 hover:text-[#8a7a60]"
              }`}>
              {t.emoji} {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Contenido ── */}
      <div className={`mx-auto max-w-7xl space-y-6 py-6 pr-6 ${PL_IMMERSIVE}`}>

        {/* ══════════════ TAB: MOTOR IA (incluye Cascada) ══════════════ */}
        {tab === "ia" && (
          <>
            {/* ── BOTÓN TEST IA ── */}
            <div className="rounded-xl border border-violet-500/40 bg-violet-500/10 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-violet-200">⚡ Verificar funcionamiento de la IA</p>
                  <p className="text-xs text-[#8a7a60] mt-0.5">Envía una petición de prueba al motor y comprueba que responde correctamente.</p>
                </div>
                <button onClick={testIA} disabled={testingAi}
                  className="rounded-xl border border-violet-500/60 bg-violet-900/40 px-6 py-2.5 text-sm font-bold text-violet-200 transition hover:bg-violet-800/60 disabled:opacity-40">
                  {testingAi ? "⚡ Probando…" : "⚡ Ejecutar test IA"}
                </button>
              </div>
              {testResult && (
                <p className={`mt-3 rounded-lg border px-4 py-2.5 font-mono text-xs ${testResult.startsWith("✅") ? "border-emerald-500/30 bg-emerald-900/20 text-emerald-300" : "border-rose-500/30 bg-rose-900/20 text-rose-300"}`}>
                  {testResult}
                </p>
              )}
            </div>

            {error && <div className="rounded-lg border border-red-500/40 bg-red-900/20 px-4 py-3 text-sm text-red-300">🔴 {error}</div>}
            {alertas.map((a, i) => (
              <div key={i} className={`rounded-lg border px-4 py-2 text-sm font-medium ${a.nivel === "critical" ? "border-red-500/40 bg-red-900/20 text-red-300" : "border-yellow-500/40 bg-yellow-900/20 text-yellow-300"}`}>
                {a.nivel === "critical" ? "🚨" : "⚠️"} {a.msg}
              </div>
            ))}

            {/* Estado cascada */}
            <div className="flex items-center gap-3 rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/60 px-5 py-4">
              <div className={`h-3 w-3 rounded-full ${cascade_ok ? "bg-accent-500 animate-pulse" : "bg-red-500"}`} />
              <div className="flex-1">
                <p className="text-sm font-semibold">
                  {loading ? "Comprobando…" : cascade_ok
                    ? `Motor IA operativo — ${provActivos} de ${provTotal} proveedores activos`
                    : "⚠️ Sin proveedores activos"}
                </p>
                {lastTime && <p className="text-xs text-zinc-500">Última comprobación: {lastTime} · Refresca cada 30s</p>}
              </div>
              <button onClick={forceHealthCheck} className="rounded border border-[#ddd8c4] bg-[var(--border)] px-3 py-1 text-xs text-[#8a7a60] hover:text-[#2a2418]">
                Forzar check
              </button>
            </div>

            {/* Contadores hoy */}
            {totales && (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {([
                  ["📞 Llamadas hoy",  totales.total_llamadas ?? 0,   ""],
                  ["🔤 Tokens usados", (totales.total_tokens ?? 0).toLocaleString("es-ES"), ""],
                  ["🔄 Fallbacks",     totales.total_fallbacks ?? 0,  ""],
                  ["💸 Gasto pago",    `$${(totales.gasto_pago_usd ?? 0).toFixed(3)}`, `límite $${totales.limite_total_usd ?? 2}`],
                ] as [string, string | number, string][]).map(([label, val, sub]) => (
                  <div key={String(label)} className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-4">
                    <div className="text-xs text-zinc-500">{label}</div>
                    <div className="mt-1 text-2xl font-bold tabular-nums">{val}</div>
                    {sub && <div className="text-xs text-zinc-600">{sub}</div>}
                  </div>
                ))}
              </div>
            )}

            {/* Test por proveedor individual */}
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Test individual por proveedor</p>
              <div className="space-y-2">
                {Object.keys(porProveedor).map(nombre => {
                  const pt = provTests[nombre];
                  const dot = pt?.state === "ok" ? "bg-emerald-400" : pt?.state === "error" ? "bg-red-400" : pt?.state === "testing" ? "bg-yellow-400 animate-pulse" : "bg-zinc-600";
                  return (
                    <div key={nombre} className="rounded-lg border border-[#38384a]/60 bg-[var(--background)]/60 px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <span className="text-lg">{getMeta(nombre).emoji}</span>
                        <span className={`h-2 w-2 rounded-full ${dot}`} />
                        <span className={`flex-1 text-xs font-semibold capitalize ${getMeta(nombre).color}`}>{nombre}</span>
                        <button onClick={() => testProv(nombre)} disabled={pt?.state === "testing"}
                          className="rounded-md border border-[#ddd8c4] bg-[var(--border)] px-3 py-1 text-xs text-[#8a7a60] transition hover:bg-[var(--panel)] disabled:opacity-40">
                          {pt?.state === "testing" ? "Probando…" : "Probar"}
                        </button>
                      </div>
                      {pt?.detail && pt.state !== "idle" && (
                        <p className={`mt-1.5 ml-14 font-mono text-[10px] ${pt.state === "ok" ? "text-emerald-400" : pt.state === "error" ? "text-rose-400" : "text-zinc-500"}`}>
                          {pt.detail}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              <button onClick={() => Object.keys(porProveedor).forEach(n => testProv(n))}
                className="mt-3 rounded-lg border border-[#ddd8c4]/60 bg-[var(--panel)] px-4 py-2 text-xs text-[#8a7a60] transition hover:bg-[#4a4a7c]/70">
                ⚡ Probar todos en paralelo
              </button>
            </div>

            {/* Cards uso diario */}
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Uso diario por proveedor</p>
              {loading ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {[...Array(5)].map((_, i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-[var(--panel)]" />)}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {Object.entries(porProveedor).map(([nombre, modelos]) => <ProviderCard key={nombre} nombre={nombre} modelos={modelos} />)}
                </div>
              )}
            </div>

            {/* Health checks */}
            {health && (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">🔗 Cascada — Health por proveedor</p>
                  <p className="text-[10px] text-zinc-600">
                    Próximo check en ~{Math.max(0, (health.check_interval_s ?? 300) - (health.seconds_since_check ?? 0))}s
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {health.providers.map(p => <HealthCard key={p.name} p={p} />)}
                </div>
              </div>
            )}

            {!loading && estado.some(p => !p.clave_ok) && (
              <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/30 p-4">
                <p className="mb-2 text-xs font-semibold text-[#8a7a60]">📋 Dónde conseguir las API keys</p>
                <div className="grid grid-cols-1 gap-1.5 text-[11px] text-zinc-500 sm:grid-cols-2">
                  <span>⚡ <span className="text-[#8a7a60]">Groq</span> — console.groq.com</span>
                  <span>♊ <span className="text-[#8a7a60]">Gemini</span> — aistudio.google.com/apikey</span>
                  <span>🔀 <span className="text-[#8a7a60]">OpenRouter</span> — openrouter.ai/keys</span>
                  <span>🪸 <span className="text-[#8a7a60]">Cohere</span> — dashboard.cohere.com</span>
                  <span>💳 <span className="text-[#8a7a60]">OpenAI</span> — platform.openai.com (pago)</span>
                </div>
                <p className="mt-2 text-[10px] text-zinc-600">Añade las claves en <code className="text-[#8a7a60]">backend/.env</code> y reinicia el backend.</p>
              </div>
            )}
          </>
        )}

        {/* ══════════════ TAB: CLIENTES ══════════════ */}
        {tab === "clientes" && (
          <>
            {cliLoad && !clientes && (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[...Array(4)].map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-[var(--panel)]" />)}
              </div>
            )}
            {clientes && (
              <>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <KpiCard icon="👤" label="Usuarios totales"  value={clientes.usuarios.total} sub={`+${clientes.usuarios.nuevos_7d} esta semana`} />
                  <KpiCard icon="✅" label="Suscs. activas"    value={clientes.suscripciones.activas} accent />
                  <KpiCard icon="💶" label="Ingresos / mes"    value={`${clientes.finanzas.ingresos_mes.toFixed(2)} €`} accent />
                  <KpiCard icon="💰" label="Netos / mes"       value={`${clientes.finanzas.ingresos_netos_mes.toFixed(2)} €`} />
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <KpiCard icon="🔴" label="Canceladas"        value={clientes.suscripciones.canceladas} />
                  <KpiCard icon="🎟️" label="Con código emb."   value={clientes.suscripciones.con_codigo} />
                  <KpiCard icon="🤝" label="Comis. embaj."     value={`${clientes.finanzas.comisiones_embajadores.toFixed(2)} €`} />
                  <KpiCard icon="📊" label="Total facturado"   value={`${clientes.finanzas.ingresos_total.toFixed(2)} €`} />
                </div>
                {clientes.suscripciones_recientes?.length > 0 && (
                  <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/60 p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Suscripciones recientes</p>
                    <p className="mb-3 text-[10px] text-zinc-500">
                      Política: 1 reembolso de por vida por cuenta. El reembolso en sí se hace a mano en Stripe; aquí solo se marca para no concederlo dos veces a la misma cuenta.
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead><tr className="border-b border-white/[0.06]">
                          {["Usuario","Estado","Pagado","Código","Fecha","Reembolso"].map(h => <th key={h} className="pb-2 pr-4 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{h}</th>)}
                        </tr></thead>
                        <tbody className="divide-y divide-white/[0.04]">
                          {clientes.suscripciones_recientes.slice(0,10).map((s, i) => (
                            <tr key={i}>
                              <td className="py-2 pr-4"><p className="font-medium text-[#2a2418]">{s.nombre}</p><p className="text-zinc-500">{s.email}</p></td>
                              <td className={`py-2 pr-4 font-semibold ${s.status === "active" ? "text-emerald-300" : s.status === "canceled" ? "text-rose-300" : "text-[#8a7a60]"}`}>{s.status}</td>
                              <td className="py-2 pr-4 tabular-nums text-[#8a7a60]">{s.price_paid.toFixed(2)} €</td>
                              <td className="py-2 pr-4 font-mono text-[#8a7a60]">{s.discount_code_used ?? "—"}</td>
                              <td className="py-2 pr-4 text-zinc-500">{new Date(s.created_at).toLocaleDateString("es-ES")}</td>
                              <td className="py-2">
                                <button
                                  type="button"
                                  onClick={() => toggleReembolso(s.user_id, !!s.refunded_at)}
                                  title={s.refunded_at ? `Reembolsado el ${new Date(s.refunded_at).toLocaleDateString("es-ES")}. Pulsa para desmarcar.` : "Marcar esta cuenta como ya reembolsada (hazlo después de reembolsar en Stripe)"}
                                  className={`rounded border px-2 py-1 text-[10px] font-semibold ${s.refunded_at ? "border-red-500/40 bg-red-500/10 text-red-300" : "border-[#ddd8c4]/60 text-zinc-500 hover:border-zinc-400"}`}
                                >
                                  {s.refunded_at ? "Ya reembolsado ✕" : "Marcar reembolso"}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                {clientes.reembolsados?.length > 0 && (
                  <div className="rounded-xl border border-red-500/20 bg-red-900/5 p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-red-300/80">Cuentas ya reembolsadas (no deberían volver a reembolsarse)</p>
                    <ul className="space-y-1 text-xs">
                      {clientes.reembolsados.map((r) => (
                        <li key={r.user_id} className="flex items-center justify-between gap-2 text-zinc-500">
                          <span><span className="font-medium text-[#2a2418]">{r.nombre}</span> · {r.email}</span>
                          <span className="tabular-nums">{new Date(r.refunded_at).toLocaleDateString("es-ES")}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ══════════════ TAB: ERRORES ══════════════ */}
        {tab === "errores" && (
          <>
            {errLoad && !errores && (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--panel)]" />)}
              </div>
            )}
            {errores && errores.length === 0 && (
              <p className="rounded-xl border border-emerald-500/20 bg-emerald-900/5 p-4 text-sm text-emerald-300/80">
                ✅ Sin errores registrados. Esto se rellena cuando el backend lanza una excepción no controlada (un 500).
              </p>
            )}
            {errores && errores.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] text-zinc-500">Últimos {errores.length} errores no controlados del backend (se guardan hasta 500, los más antiguos se van borrando).</p>
                {errores.map((e) => (
                  <div key={e.id} className="rounded-xl border border-red-500/20 bg-red-900/5 p-3">
                    <button
                      type="button"
                      onClick={() => setErrAbierto(v => v === e.id ? null : e.id)}
                      className="flex w-full items-center justify-between gap-3 text-left text-xs"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-mono text-[10px] text-zinc-500">{new Date(e.timestamp).toLocaleString("es-ES")}</span>{" "}
                        <span className="font-semibold text-red-300">{e.error_type}</span>{" "}
                        <span className="text-zinc-500">{e.method} {e.path}</span>
                      </span>
                      <span className="shrink-0 text-zinc-500">{errAbierto === e.id ? "▲" : "▼"}</span>
                    </button>
                    <p className="mt-1 truncate text-[11px] text-[#8a7a60]">{e.error_msg}</p>
                    {errAbierto === e.id && (
                      <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-black/30 p-2 text-[10px] leading-snug text-zinc-400">
                        {e.traceback}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ══════════════ TAB: EMAIL (SMTP) ══════════════ */}
        {tab === "email" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/40 p-3 text-xs">
              <span>
                Estado: {emailCfg?.configured
                  ? <span className="font-semibold text-emerald-500">✅ Configurado</span>
                  : <span className="font-semibold text-amber-500">⚠️ Sin configurar</span>}
              </span>
              <span className="text-zinc-500">{emailCfg?.subscribers_count ?? 0} suscriptores al boletín</span>
            </div>

            <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/30 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">Configuración SMTP</p>
              <p className="mb-3 text-[11px] leading-5 text-zinc-500">
                Con Gmail: host <code>smtp.gmail.com</code>, puerto <code>587</code>, usuario tu dirección de Gmail,
                y en contraseña pega una <strong>contraseña de aplicación</strong> de 16 caracteres (no tu contraseña normal de Google).
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="col-span-2 flex flex-col gap-1">
                  <span className="text-[10px] text-zinc-500">Host SMTP</span>
                  <input value={emailForm.host} onChange={e => setEmailForm(f => ({ ...f, host: e.target.value }))}
                    placeholder="smtp.gmail.com"
                    className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono text-[11px]" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-zinc-500">Puerto</span>
                  <input type="number" value={emailForm.port} onChange={e => setEmailForm(f => ({ ...f, port: Number(e.target.value) || 587 }))}
                    className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono text-[11px]" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-zinc-500">Nombre remitente</span>
                  <input value={emailForm.from_name} onChange={e => setEmailForm(f => ({ ...f, from_name: e.target.value }))}
                    className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono text-[11px]" />
                </label>
                <label className="col-span-2 flex flex-col gap-1">
                  <span className="text-[10px] text-zinc-500">Usuario (email de la cuenta)</span>
                  <input value={emailForm.user} onChange={e => setEmailForm(f => ({ ...f, user: e.target.value }))}
                    placeholder="tu@gmail.com"
                    className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono text-[11px]" />
                </label>
                <label className="col-span-2 flex flex-col gap-1">
                  <span className="text-[10px] text-zinc-500">Contraseña (de aplicación)</span>
                  <input type="password" value={emailForm.password} onChange={e => setEmailForm(f => ({ ...f, password: e.target.value }))}
                    placeholder={emailCfg?.configured ? "●●●●●●●● (déjalo vacío para no cambiarla)" : ""}
                    className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono text-[11px]" />
                </label>
                <label className="col-span-2 flex flex-col gap-1">
                  <span className="text-[10px] text-zinc-500">Email remitente (si es distinto al usuario)</span>
                  <input value={emailForm.from_addr} onChange={e => setEmailForm(f => ({ ...f, from_addr: e.target.value }))}
                    placeholder={emailForm.user}
                    className="rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono text-[11px]" />
                </label>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button type="button" onClick={handleSaveEmailConfig}
                  className="rounded-md border border-blue-500/50 bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100">
                  Guardar
                </button>
                {emailSaveMsg && <span className="text-[11px] text-zinc-500">{emailSaveMsg}</span>}
              </div>
            </div>

            <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/30 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Enviar email de prueba</p>
              <div className="flex gap-2">
                <input value={emailTestTo} onChange={e => setEmailTestTo(e.target.value)} placeholder="tu@email.com"
                  className="min-w-0 flex-1 rounded-md border border-[#ddd8c4] bg-[var(--background)] px-2 py-1.5 font-mono text-[11px]" />
                <button type="button" onClick={handleTestEmail}
                  className="shrink-0 rounded-md border border-[#ddd8c4] px-3 py-1.5 text-[11px] font-bold text-[#8a7a60] hover:border-blue-500/40">
                  Enviar
                </button>
              </div>
              {emailTestMsg && <p className="mt-2 text-[11px] text-zinc-500">{emailTestMsg}</p>}
            </div>

            {emailLoad && <p className="text-[10px] text-zinc-500">Cargando…</p>}
          </div>
        )}

        {/* ══════════════ TAB: DATOS EXTERNOS ══════════════ */}
        {tab === "datos" && (
          <>
            {datosLoad && !datos && (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[...Array(4)].map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-[var(--panel)]" />)}
              </div>
            )}
            {datos && (
              <>
                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">📈 yFinance</p>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <KpiCard icon="📞" label="Llamadas totales" value={datos.yfinance.total_calls} />
                    <KpiCard icon="💾" label="Desde caché"      value={datos.yfinance.total_cached} accent />
                    <KpiCard icon="❌" label="Errores"          value={datos.yfinance.errors} />
                    <KpiCard icon="🌐" label="Llamadas reales"  value={datos.yfinance.total_calls - datos.yfinance.total_cached} />
                  </div>
                </div>
                {datos.yfinance.tipos && Object.keys(datos.yfinance.tipos).length > 0 && (
                  <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/60 p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Desglose por tipo</p>
                    <div className="space-y-2">
                      {Object.entries(datos.yfinance.tipos).map(([tipo, calls]) => {
                        const max = Math.max(...Object.values(datos.yfinance.tipos).map(n => Number(n)), 1);
                        return (
                          <div key={tipo} className="flex items-center gap-3">
                            <span className="w-28 font-mono text-[11px] text-[#8a7a60] shrink-0">{tipo}</span>
                            <div className="flex-1 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
                              <div className="h-full rounded-full bg-accent-500" style={{ width: `${(Number(calls)/max)*100}%` }} />
                            </div>
                            <span className="text-[11px] tabular-nums text-[#8a7a60] w-8 text-right">{Number(calls)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {(datos.yfinance.top?.length ?? 0) > 0 && (
                  <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/60 p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Top símbolos</p>
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                      {datos.yfinance.top.slice(0,8).map(s => (
                        <div key={s.symbol} className="rounded-lg border border-[#ddd8c4]/30 bg-[var(--panel)] p-3">
                          <div className="font-mono text-sm font-bold">{s.symbol}</div>
                          <div className="text-[10px] text-zinc-500 mt-0.5">{s.calls} llamadas · {s.cached} caché</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/60 p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">🔍 Screener</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-[#ddd8c4]/30 bg-[var(--panel)] p-3"><div className="text-[11px] text-zinc-500">Consultas</div><div className="text-xl font-bold">{datos.screener.calls}</div></div>
                      <div className={`rounded-lg border p-3 ${datos.screener.errors > 0 ? "border-red-500/30 bg-red-900/10" : "border-[#ddd8c4]/30 bg-[var(--panel)]"}`}><div className="text-[11px] text-zinc-500">Errores</div><div className={`text-xl font-bold ${datos.screener.errors > 0 ? "text-red-400" : ""}`}>{datos.screener.errors}</div></div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/60 p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">📰 RSS</p>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-lg border border-[#ddd8c4]/30 bg-[var(--panel)] p-3"><div className="text-[10px] text-zinc-500">Fetches</div><div className="text-xl font-bold">{datos.rss.calls}</div></div>
                      <div className="rounded-lg border border-[#ddd8c4]/30 bg-[var(--panel)] p-3"><div className="text-[10px] text-zinc-500">Artículos</div><div className="text-xl font-bold">{datos.rss.items_parsed}</div></div>
                      <div className={`rounded-lg border p-3 ${datos.rss.errors>0?"border-red-500/30 bg-red-900/10":"border-[#ddd8c4]/30 bg-[var(--panel)]"}`}><div className="text-[10px] text-zinc-500">Errores</div><div className={`text-xl font-bold ${datos.rss.errors>0?"text-red-400":""}`}>{datos.rss.errors}</div></div>
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/60 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">💾 Caché del servidor</p>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <KpiCard icon="✅" label="Hits"    value={datos.cache.hits} accent />
                    <KpiCard icon="❌" label="Misses"  value={datos.cache.misses} />
                    <KpiCard icon="💾" label="Guardados" value={datos.cache.saves} />
                    <KpiCard icon="📊" label="Tasa"    value={`${(datos.cache.hit_rate*100).toFixed(0)}%`} accent />
                  </div>
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-[11px]"><span className="text-zinc-500">Efectividad</span><span className="text-[#8a7a60]">{(datos.cache.hit_rate*100).toFixed(1)}%</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]">
                      <div className={`h-full rounded-full transition-all ${datos.cache.hit_rate>0.7?"bg-green-500":datos.cache.hit_rate>0.4?"bg-yellow-500":"bg-red-500"}`} style={{width:`${datos.cache.hit_rate*100}%`}} />
                    </div>
                  </div>
                </div>
              </>
            )}
            {!datosLoad && !datos && (
              <div className="rounded-xl border border-[#ddd8c4] bg-[var(--panel)]/50 p-6 text-center text-zinc-500 text-sm">
                Sin datos de llamadas externas. El backend necesita estar corriendo.
              </div>
            )}
          </>
        )}

        {/* ══════════════ TAB: VISITANTES ══════════════ */}
        {tab === "visitantes" && (
          <>
            {visLoad && !visitors && <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[...Array(4)].map((_,i)=><div key={i} className="h-24 animate-pulse rounded-xl bg-[var(--panel)]"/>)}</div>}
            {visitors && (
              <>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  {([["👥 Visitas (7d)", visitors.total_visitas],["🔑 Sesiones (7d)", visitors.sesiones_unicas],["📅 Visitas hoy", visitors.hoy_visitas],["🔑 Sesiones hoy", visitors.hoy_sesiones],["🟢 Activos ahora", visitors.activos_ahora]] as [string,number][]).map(([l,v])=>(
                    <div key={l} className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-4"><div className="text-xs text-zinc-500">{l}</div><div className="mt-1 text-2xl font-bold tabular-nums">{v}</div></div>
                  ))}
                </div>
                <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/60 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Páginas más visitadas</p>
                  <div className="space-y-2">
                    {visitors.top_pages.slice(0,10).map(p=>{
                      const pct=(p.visitas/(visitors.top_pages[0]?.visitas||1))*100;
                      return <div key={p.pagina} className="flex items-center gap-3"><span className="min-w-[140px] font-mono text-[11px] text-[#8a7a60] truncate">{p.pagina}</span><div className="flex-1 h-1.5 overflow-hidden rounded-full bg-[var(--border)]"><div className="h-full rounded-full bg-accent-500" style={{width:`${pct}%`}}/></div><span className="text-[11px] tabular-nums text-zinc-500 w-10 text-right">{p.visitas}</span></div>;
                    })}
                  </div>
                </div>
                <div className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)]/60 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Histórico 7 días</p>
                  <table className="w-full text-[11px]">
                    <thead><tr className="text-left text-zinc-600"><th className="pb-2 font-mono">Fecha</th><th className="pb-2 text-right">Visitas</th><th className="pb-2 text-right">Sesiones</th></tr></thead>
                    <tbody>{visitors.historico.map(d=><tr key={d.fecha} className="border-t border-[#ddd8c4]/50"><td className="py-1.5 font-mono text-[#8a7a60]">{d.fecha}</td><td className="py-1.5 text-right tabular-nums text-[#8a7a60]">{d.visitas}</td><td className="py-1.5 text-right tabular-nums text-zinc-500">{d.sesiones}</td></tr>)}</tbody>
                  </table>
                </div>
              </>
            )}
            {!visLoad && !visitors && <div className="rounded-xl border border-[#ddd8c4] bg-[var(--panel)]/50 p-6 text-center text-zinc-500 text-sm">Sin datos de visitantes todavía.</div>}
          </>
        )}

        {/* ══════════════ TAB: SISTEMA ══════════════ */}
        {tab === "sistema" && (
          <>
            {sysLoad && !sistema && <div className="grid grid-cols-1 gap-3 md:grid-cols-3">{[...Array(3)].map((_,i)=><div key={i} className="h-24 animate-pulse rounded-xl bg-[var(--panel)]"/>)}</div>}
            {sistema && (
              <>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <MetricBar label="CPU"   pct={sistema.cpu_pct}  used={sistema.cpu_pct}      total={100}               unit="%" />
                  <MetricBar label="RAM"   pct={sistema.ram_pct}  used={sistema.ram_used_gb}  total={sistema.ram_total_gb}  unit="GB" />
                  <MetricBar label="Disco" pct={sistema.disk_pct} used={sistema.disk_used_gb} total={sistema.disk_total_gb} unit="GB" />
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {([["⏱ Uptime",`${sistema.uptime_h}h`],["🐍 Python",sistema.python],["💻 SO",sistema.platform.split("-")[0]]] as [string,string][]).map(([l,v])=>(
                    <div key={l} className="rounded-xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-4"><div className="text-xs text-zinc-500">{l}</div><div className="mt-1 text-sm font-bold">{v}</div></div>
                  ))}
                  <div className="rounded-xl border border-green-500/30 bg-green-900/10 p-4"><div className="text-xs text-zinc-500">🟢 Estado</div><div className="mt-1 text-sm font-bold text-green-400">Online</div></div>
                </div>
              </>
            )}
            {!sysLoad && !sistema && <div className="rounded-xl border border-[#ddd8c4] bg-[var(--panel)]/50 p-6 text-center text-zinc-500 text-sm">No se puede conectar con el backend.</div>}
          </>
        )}

        {/* ══════════════ TAB: EMBAJADORES ══════════════ */}
        {tab === "embajadores" && (
          <>
            {cliLoad && !clientes && <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{[...Array(4)].map((_,i)=><div key={i} className="h-32 animate-pulse rounded-xl bg-[var(--panel)]"/>)}</div>}
            {clientes && (
              <>
                {/* Acceso rápido a Mis Códigos */}
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-amber-200">🎟️ Mis Códigos de embajador</p>
                    <p className="text-xs text-[#8a7a60] mt-0.5">Crea y gestiona tus códigos de descuento, afiliado, acceso gratis y más.</p>
                  </div>
                  <a href="/embajador" className="shrink-0 rounded-xl border border-amber-500/50 bg-amber-500/10 px-5 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20">
                    Ir a Mis Códigos →
                  </a>
                </div>
                {/* KPIs globales embajadores */}
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <KpiCard icon="⭐" label="Embajadores"       value={clientes.embajadores.length} />
                  <KpiCard icon="🎟️" label="Suscs. con código" value={clientes.suscripciones.con_codigo} accent />
                  <KpiCard icon="💶" label="Comisiones mes"    value={`${clientes.finanzas.comisiones_embajadores.toFixed(2)} €`} accent />
                  <KpiCard icon="🤝" label="Total pagado"      value={`${(clientes.finanzas.comisiones_embajadores).toFixed(2)} €`} />
                </div>

                {/* Tarjetas de cada embajador */}
                {clientes.embajadores.length === 0 ? (
                  <div className="rounded-xl border border-[#ddd8c4] bg-[var(--panel)]/50 p-8 text-center text-zinc-500 text-sm">No hay embajadores registrados aún.</div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {clientes.embajadores.map(emb => (
                      <div key={emb.id} className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
                        <div className="flex items-start justify-between mb-4">
                          <div>
                            <p className="font-bold text-amber-200">{emb.nombre}</p>
                            <p className="text-xs text-zinc-500">{emb.email}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-emerald-300">{comision(emb)} €</p>
                            <p className="text-[10px] text-zinc-500">comisión estimada / mes</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 mb-4">
                          <div className="rounded-lg bg-[var(--panel)] border border-[#ddd8c4]/30 p-3 text-center">
                            <p className="text-xl font-bold text-amber-300">{emb.n_codigos}</p>
                            <p className="text-[10px] text-zinc-500 mt-0.5">Códigos</p>
                          </div>
                          <div className="rounded-lg bg-[var(--panel)] border border-[#ddd8c4]/30 p-3 text-center">
                            <p className="text-xl font-bold text-sky-300">{emb.total_referidos}</p>
                            <p className="text-[10px] text-zinc-500 mt-0.5">Referidos total</p>
                          </div>
                          <div className="rounded-lg bg-[var(--panel)] border border-emerald-500/20 p-3 text-center">
                            <p className="text-xl font-bold text-emerald-300">{emb.referidos_activos}</p>
                            <p className="text-[10px] text-zinc-500 mt-0.5">Activos</p>
                          </div>
                        </div>
                        {/* Códigos del embajador */}
                        {clientes.codigos_embajadores && clientes.codigos_embajadores.filter(c => {
                          // No tenemos ambassador_id en el objeto, mostramos todos si solo hay uno
                          return true;
                        }).length > 0 && (
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">Sus códigos</p>
                            <div className="space-y-1.5">
                              {(clientes.codigos_embajadores ?? []).slice(0,5).map(c => (
                                <div key={c.id} className="flex items-center gap-2 rounded-lg border border-white/[0.05] bg-[#252538]/80 px-3 py-2">
                                  <span className="font-mono text-xs font-bold text-[#2a2418] flex-1">{c.code}</span>
                                  <span className={`text-[10px] rounded-full border px-2 py-0.5 font-semibold ${CODE_TYPE_COLOR[c.code_type] ?? "text-[#8a7a60] bg-[var(--border)] border-[#ddd8c4]"}`}>
                                    {CODE_TYPE_LABEL[c.code_type] ?? c.code_type}
                                  </span>
                                  <span className="text-[10px] tabular-nums text-zinc-500">{c.used_count}/{c.max_uses}</span>
                                  <span className={`h-1.5 w-1.5 rounded-full ${c.active ? "bg-emerald-400" : "bg-zinc-600"}`} />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            {!cliLoad && !clientes && <div className="rounded-xl border border-[#ddd8c4] bg-[var(--panel)]/50 p-6 text-center text-zinc-500 text-sm">No se puede cargar la información de embajadores.</div>}
          </>
        )}

      </div>
    </div>
  );
}
