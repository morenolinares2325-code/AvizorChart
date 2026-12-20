"use client";

import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  Download,
  Globe,
  LayoutDashboard,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Star,
  UserRound,
  XCircle,
  Zap,
  Mail,
  Clock,
  Lock,
  CreditCard,
  BadgePercent,
  Wallet,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  defaultRenewalDate,
  formatRenewalDate,
  effectiveDiscountPctForCode,
  lookupDiscountCode,
  PLATFORM_MONTHLY_EUR,
  PLATFORM_PLAN_NAME,
  statusLabel,
  type SubscriptionStatus,
} from "@/lib/subscriptionBilling";
import {
  BROKER_OPTIONS,
  defaultIbPort,
  MQL5_BRIDGE_DOWNLOAD,
  type BrokerVendorId,
  type TradingEnvironment,
} from "@/lib/connectionBrokers";
import {
  DEFAULT_USER_TIMEZONE,
  notifyPrivateProfileChanged,
  PRIVATE_PROFILE_STORAGE_KEY,
} from "@/lib/userPrivateProfile";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";
import { listBots, getMt5Status, createSignal } from "@/lib/mt5Api";
import { fetchTelegramConfig } from "@/lib/telegramApi";
import { fetchEmailConfig, subscribeEmail, testEmailSend } from "@/lib/emailApi";
import { useAuth } from "@/context/AuthContext";
import type { AutoBot } from "@/lib/mt5Api";

type PrivateTab = "cuenta" | "trading" | "conexion" | "admin";

const TABS: { id: PrivateTab; label: string; hint: string; icon: typeof UserRound }[] = [
  { id: "cuenta", label: "Cuenta", hint: "Perfil y suscripción", icon: UserRound },
  { id: "trading", label: "Cuenta Trading", hint: "Riesgo, R:R y reglas de cuenta", icon: Activity },
  { id: "conexion", label: "Conexión", hint: "App móvil, Telegram, IBKR y MT5", icon: Bot },
];

const STORAGE_KEY = PRIVATE_PROFILE_STORAGE_KEY;

interface PrivateState {
  name: string;
  email: string;
  timezone: string;
  password: string;
  subscriptionStatus: SubscriptionStatus;
  renewalAt: string;
  discountPct: number;
  appliedPromoCode: string;
  billingPlatform: string;
  brokerVendor: BrokerVendorId;
  tradingEnv: TradingEnvironment;
  ibHost: string;
  ibPort: string;
  ibClientId: string;
  mt5Login: string;
  mt5Server: string;
  apiKey: string;
  riskPct: number;
  autoEnabled: boolean;
  mt5BridgeSynced: boolean;
  telegramBot: string;
  telegramChat: string;
  botName: string;
}

const DEFAULT_STATE: PrivateState = {
  name: "Operador Avizor",
  email: "operador@avizorchart.dev",
  timezone: DEFAULT_USER_TIMEZONE,
  password: "",
  subscriptionStatus: "pending",
  renewalAt: defaultRenewalDate(),
  discountPct: 0,
  appliedPromoCode: "",
  billingPlatform: "AvizorChart · Stripe",
  brokerVendor: "ibkr",
  tradingEnv: "paper",
  ibHost: "127.0.0.1",
  ibPort: "7497",
  ibClientId: "0",
  mt5Login: "",
  mt5Server: "ICMarketsSC-Demo",
  apiKey: "",
  riskPct: 0.75,
  autoEnabled: false,
  mt5BridgeSynced: false,
  telegramBot: "",
  telegramChat: "",
  botName: "Avizor Bot",
};


// ── Componente unificado de perfil + foto ────────────────────────────────
function AvatarUpload() {
  const { user, refresh } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");

  if (!user) return null;

  const initials = user.nombre
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const roleLabel: Record<string, string> = { admin: "Administrador", embajador: "Embajador", usuario: "Pro" };
  const roleColor: Record<string, string> = { admin: "#ef4444", embajador: "#f59e0b", usuario: "#10b981" };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setMsg("");
    const form = new FormData();
    form.append("file", file);
    try {
      const r = await fetch("/api/auth/upload-avatar", { method: "POST", credentials: "include", body: form });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail ?? "Error");
      setMsg("✅ Foto actualizada");
      refresh();
    } catch (err: any) {
      setMsg("❌ " + (err.message ?? "Error al subir foto"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-4 p-4 rounded-xl border border-emerald-500/30 bg-emerald-50/60">
      {/* Avatar con botón de cámara */}
      <div className="relative shrink-0">
        <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-500/20 to-[#ddd8c4]/20 border border-emerald-400/45 flex items-center justify-center text-xl font-bold text-white shadow-[0_0_24px_rgba(16,185,129,0.2)]">
          {user.foto_url ? (
            <img src={user.foto_url} alt={user.nombre} className="w-full h-full object-cover" />
          ) : initials}
        </div>
        <label className="absolute -bottom-1 -right-1 w-6 h-6 bg-emerald-600 hover:bg-emerald-500 rounded-full flex items-center justify-center cursor-pointer transition-colors border-2 border-[var(--background)]" title="Cambiar foto">
          <span className="text-[10px]">📷</span>
          <input type="file" accept="image/*" className="hidden" onChange={handleFile} disabled={uploading} />
        </label>
      </div>
      {/* Info */}
      <div className="min-w-0">
        <p className="truncate text-base font-semibold text-[#2a2418]">{user.nombre}</p>
        <p className="truncate text-sm text-[#8a7a60]">{user.email}</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: roleColor[user.role] ?? "#10b981" }}>
            {roleLabel[user.role] ?? user.role}
          </span>
          {msg && <span className="text-[10px] text-[#8a7a60]">{uploading ? "Subiendo…" : msg}</span>}
          {!msg && <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">· clic en 📷 para cambiar foto</span>}
        </div>
      </div>
    </div>
  );
}

export function PrivateWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [tab, setTab] = useState<PrivateTab>("cuenta");
  const [state, setState] = useState<PrivateState>(DEFAULT_STATE);
  const [saved, setSaved] = useState(false);
  const [userRole, setUserRole] = useState<"admin" | "embajador" | "usuario">("usuario");

  useEffect(() => {
    const fromUrl = searchParams.get("tab");
    if (fromUrl === "cartera") {
      router.replace("/cartera");
      return;
    }
    if (fromUrl === "conexion" || fromUrl === "cuenta" || fromUrl === "admin") {
      setTab(fromUrl as PrivateTab);
    }
  }, [searchParams, router]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PrivateState> & { plan?: string; broker?: string };
        const discountPct = Number(parsed.discountPct);
        const tradingEnv = parsed.tradingEnv === "live" ? "live" : "paper";
        setState({
          ...DEFAULT_STATE,
          ...parsed,
          discountPct: Number.isFinite(discountPct) ? discountPct : 0,
          appliedPromoCode: parsed.appliedPromoCode ?? "",
          renewalAt: parsed.renewalAt || defaultRenewalDate(),
          subscriptionStatus: parsed.subscriptionStatus ?? DEFAULT_STATE.subscriptionStatus,
          brokerVendor: parsed.brokerVendor ?? DEFAULT_STATE.brokerVendor,
          tradingEnv,
          ibHost: parsed.ibHost ?? DEFAULT_STATE.ibHost,
          ibPort: parsed.ibPort ?? defaultIbPort(tradingEnv),
          ibClientId: parsed.ibClientId ?? DEFAULT_STATE.ibClientId,
          mt5BridgeSynced: Boolean(parsed.mt5BridgeSynced),
        });
      }
    } catch {
      setState(DEFAULT_STATE);
    }
    // Detect role from localStorage key or admin email
    const storedRole = window.localStorage.getItem("user_role");
    if (storedRole === "admin" || storedRole === "embajador") {
      setUserRole(storedRole);
    }
  }, []);

  // Sync real user data from AuthContext into state
  useEffect(() => {
    if (!user) return;
    setState((prev) => ({
      ...prev,
      name: user.nombre || prev.name,
      email: user.email || prev.email,
    }));
    // Sync role from token
    if (user.role === "admin" || user.role === "embajador") {
      setUserRole(user.role);
      window.localStorage.setItem("user_role", user.role);
    }
  }, [user]);

  // Sync role once state email is known (fallback for non-auth users)
  useEffect(() => {
    if (user) return; // already handled above
    const storedRole = window.localStorage.getItem("user_role");
    if (!storedRole) {
      const isLocalhost =
        typeof window !== "undefined" &&
        (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
      if (state.email === "morenolinares2325@gmail.com" || isLocalhost) {
        setUserRole("admin");
        window.localStorage.setItem("user_role", "admin");
      }
    }
  }, [state.email, user]);

  function patch(partial: Partial<PrivateState>) {
    setState((current) => ({ ...current, ...partial }));
    setSaved(false);
  }

  function persist() {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    // Sync display name so Trading League arena can pick it up
    if (state.name && state.name !== "Operador Avizor") {
      window.localStorage.setItem("avizor_profile_name", state.name);
    }
    notifyPrivateProfileChanged();
    setSaved(true);
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-transparent">
      <header
        className={`pointer-events-none flex min-h-[5.25rem] shrink-0 flex-wrap items-center gap-4 border-b border-[#ddd8c4]/35 bg-gradient-to-r from-[var(--panel)] via-[var(--panel)] to-[var(--panel)] border-b border-[#ddd8c4] shadow-[0_2px_8px_rgba(0,0,0,0.08)] backdrop-blur-md ${PL_IMMERSIVE} pr-4 py-3`}
      >
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#2a2418]">Zona privada</p>
          <p className="hidden truncate text-[11px] text-zinc-500 sm:block">Cuenta · conexiones</p>
        </div>
        <nav className="flex min-w-0 flex-1 items-center gap-2.5 overflow-x-auto">
          {TABS.map((item) => {
            const Icon = item.icon;
            const on = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                data-profile-tab={item.id}
                data-active={on ? "true" : "false"}
                className="avizor-profile-nav-tab inline-flex items-center gap-3 text-left"
              >
                <Icon className="avizor-profile-nav-tab__icon shrink-0 transition" aria-hidden />
                <span className="min-w-0">
                  <span className="avizor-profile-nav-tab__title block font-semibold tracking-wide">
                    {item.label}
                  </span>
                  <span className="avizor-profile-nav-tab__hint block font-mono uppercase">
                    {item.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* ── Tab Administrador (solo admins) ── */}
        {userRole === "admin" && (
          <button
            type="button"
            onClick={() => setTab("admin")}
            title="Panel de Administrador"
            data-profile-tab="admin"
            data-active={tab === "admin" ? "true" : "false"}
            className="avizor-profile-nav-tab inline-flex items-center gap-3 text-left"
          >
            <LayoutDashboard className="avizor-profile-nav-tab__icon shrink-0 transition" aria-hidden />
            <span className="min-w-0">
              <span className="avizor-profile-nav-tab__title block font-semibold tracking-wide">Administrador</span>
              <span className="avizor-profile-nav-tab__hint block font-mono uppercase">Motor IA · Web</span>
            </span>
          </button>
        )}

        {/* ── Botón Embajador (solo embajadores) ── */}
        {userRole === "embajador" && (
          <button
            type="button"
            onClick={() => router.push("/embajador")}
            title="Panel de Embajador"
            className="avizor-profile-header-extra inline-flex items-center gap-3 border border-violet-500/30 bg-violet-500/8 text-left transition hover:border-violet-400/60 hover:bg-violet-500/14"
          >
            <Star className="h-[1.35rem] w-[1.35rem] shrink-0 text-violet-400" aria-hidden />
            <span className="min-w-0">
              <span className="avizor-profile-header-extra__title text-violet-200">Embajador</span>
              <span className="avizor-profile-header-extra__hint text-violet-500/70">Tu programa</span>
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={persist}
          className="avizor-profile-save-btn ml-auto shrink-0 rounded-xl border border-amber-300/45 bg-gradient-to-r from-[#ffd66b] via-[#b8860b] to-amber-300 font-mono font-bold uppercase text-black shadow-[0_0_22px_rgba(255,214,107,0.4)] transition hover:scale-[1.02] hover:brightness-110"
        >
          {saved ? "Guardado" : "Guardar"}
        </button>
        </div>
      </header>

      <div
        className={`min-h-0 flex-1 overflow-y-auto p-4 md:p-6 ${
          tab === "cuenta"
            ? "bg-[radial-gradient(ellipse_120%_80%_at_50%_-20%,rgba(200,204,240,0.14),transparent_55%),radial-gradient(ellipse_60%_50%_at_100%_100%,rgba(0,255,135,0.06),transparent_50%)]"
            : ""
        }`}
      >
        {tab === "cuenta" ? <AccountPane state={state} patch={patch} /> : null}
        {tab === "trading" ? <TradingProfilePane /> : null}
        {tab === "conexion" ? <ConnectionPane state={state} patch={patch} /> : null}
        {tab === "admin" ? <AdminPane /> : null}
      </div>
    </div>
  );
}

function AccountPane({
  state,
  patch,
}: {
  state: PrivateState;
  patch: (partial: Partial<PrivateState>) => void;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [promoDraft, setPromoDraft] = useState("");
  const [promoMsg, setPromoMsg] = useState<string | null>(null);

  const profileInitial = (state.name.trim()[0] ?? "A").toUpperCase();

  function applyPromoCode() {
    const hit = lookupDiscountCode(promoDraft);
    if (!hit) {
      setPromoMsg("❌ Código no válido o caducado.");
      return;
    }
    const isFreeForever = hit.def.freeForever === true;
    const trialDays = hit.def.trialDays;
    let renewalAt = defaultRenewalDate();
    if (trialDays) {
      const end = new Date();
      end.setDate(end.getDate() + trialDays);
      renewalAt = end.toISOString().slice(0, 10);
    }
    patch({
      appliedPromoCode: hit.code,
      discountPct: effectiveDiscountPctForCode(hit.def),
      subscriptionStatus: isFreeForever ? "active" : trialDays ? "trial" : "active",
      renewalAt,
    });
    setPromoDraft("");
    const benefit = hit.def.benefit ?? hit.def.label;
    setPromoMsg(`✅ ${benefit}. Guarda para confirmar.`);
  }

  async function applyNewPassword() {
    if (newPassword.length < 8) {
      setPasswordMsg("Mínimo 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg("La confirmación no coincide.");
      return;
    }
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ new_password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail ?? "Error");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMsg("✅ Contraseña actualizada correctamente.");
    } catch (err: any) {
      setPasswordMsg("❌ " + (err.message ?? "Error inesperado"));
    }
  }

  const PLAN_PERKS = [
    "Mega Gráfico y indicadores",
    "Trading League y arenas",
    "Screener y Mesa de Agentes",
    "Alertas y puente MT5",
  ] as const;

  return (
    <div className="mx-auto max-w-6xl space-y-5">

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <Panel
          variant="profile"
          icon={<UserRound className="h-5 w-5" />}
          title="Perfil de operador"
          subtitle="Identidad de sesión y preferencias de mercado"
        >
          <AvatarUpload />

          <div className="mt-4 space-y-1 rounded-xl border border-emerald-500/25 bg-emerald-50/40 p-4">
            <Field label="Nombre" value={state.name} onChange={(value) => patch({ name: value })} />
            <Field
              label="Email"
              value={state.email}
              onChange={(value) => patch({ email: value })}
              adornment={<Mail className="h-3.5 w-3.5 text-zinc-500" aria-hidden />}
            />
            <TimezoneField value={state.timezone} onChange={(value) => patch({ timezone: value })} />
            <Field
              label="Contraseña (inicio de sesión)"
              value={state.password}
              onChange={(value) => patch({ password: value })}
              secret
              placeholder={state.password ? "••••••••" : "Definir contraseña"}
              adornment={<Lock className="h-3.5 w-3.5 text-zinc-500" aria-hidden />}
            />
          </div>

          <div className="mt-4 rounded-xl border border-amber-500/15 bg-gradient-to-br from-amber-500/[0.07] to-transparent p-4">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-amber-200/80">
              <Lock className="h-3.5 w-3.5" aria-hidden />
              Cambiar contraseña
            </p>
            <Field
              label="Nueva contraseña"
              value={newPassword}
              onChange={(value) => {
                setNewPassword(value);
                setPasswordMsg(null);
              }}
              secret
            />
            <Field
              label="Confirmar contraseña"
              value={confirmPassword}
              onChange={(value) => {
                setConfirmPassword(value);
                setPasswordMsg(null);
              }}
              secret
            />
            <button
              type="button"
              onClick={applyNewPassword}
              className="mt-3 w-full rounded-lg border border-[#1a56a0]/35 bg-[#1a56a0]/10 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#2a2418] transition hover:bg-[#1a56a0]/12"
            >
              Actualizar contraseña
            </button>
            {passwordMsg ? <p className="mt-2 text-xs text-amber-400/90">{passwordMsg}</p> : null}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-zinc-500">
            Identidad local en este navegador. OAuth llegará después; guarda con el botón superior para persistir
            nombre, zona horaria y suscripción.
          </p>
        </Panel>

        <Panel
          variant="billing"
          icon={<Shield className="h-5 w-5" />}
          title="Suscripción"
          subtitle="Un plan · toda la plataforma"
        >
          <div className="avizor-card-gold-metal overflow-hidden rounded-xl border border-amber-500/25">
            <div className="relative bg-gradient-to-br from-[#faf8f2] via-[#f3f0e6] to-[#f0ead6] p-5">
              <div
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,rgba(255,214,107,0.12),transparent_45%)]"
                aria-hidden
              />
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8a7a60]">Tarifa estándar</p>
              <p className="mt-1 text-lg font-semibold text-[#2a2418]">{PLATFORM_PLAN_NAME}</p>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <p className="font-mono text-4xl font-black tabular-nums tracking-tight text-[#b8860b]">
                  {PLATFORM_MONTHLY_EUR.toLocaleString("es-ES")}
                  <span className="ml-1 text-lg font-semibold text-[#8a7a60]">€/mes</span>
                </p>
                <p className="text-xs text-[#8a7a60]">IVA incluido según mercado · cobro mensual</p>
              </div>
              <ul className="mt-4 flex flex-wrap gap-2">
                {PLAN_PERKS.map((perk) => (
                  <li
                    key={perk}
                    className="rounded-full border border-emerald-600/25 bg-emerald-50 px-2.5 py-1 text-[10px] font-medium text-emerald-700"
                  >
                    {perk}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-emerald-500/35 bg-[var(--panel)]/90 p-4 shadow-[inset_0_0_24px_rgba(16,185,129,0.06)]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8a7a60]">Estado</p>
                <p className="mt-1 inline-flex items-center gap-2 text-lg font-semibold text-[#2a2418]">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      state.subscriptionStatus === "active" || state.subscriptionStatus === "trial"
                        ? "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.65)]"
                        : "bg-zinc-500"
                    }`}
                  />
                  {statusLabel(state.subscriptionStatus)}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8a7a60]">Próxima renovación</p>
                <p className="mt-1 text-sm font-medium text-[#2a2418]">{formatRenewalDate(state.renewalAt)}</p>
              </div>
            </div>

            {/* ── Botón de suscripción para usuarios sin plan activo ─────────────── */}
            {(state.subscriptionStatus === "pending" || state.subscriptionStatus === "cancelled") && !state.appliedPromoCode && (
              <SubscribeButton />
            )}

            {/* ── Cancelar suscripción (solo cuando está activa) ─────────────────── */}
            {(state.subscriptionStatus === "active" || state.subscriptionStatus === "trial") && (
              <CancelSubscriptionButton />
            )}

            {/* Código aplicado actualmente */}
            {state.appliedPromoCode && (() => {
              const hit = lookupDiscountCode(state.appliedPromoCode);
              const benefit = hit?.def.benefit ?? hit?.def.label ?? state.appliedPromoCode;
              const isFree = (hit?.def.freeForever || (hit?.def.pct ?? 0) >= 100);
              const isTrial = !!hit?.def.trialDays;
              return (
                <div className="mt-5 flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/[0.07] p-3">
                  <span className="mt-0.5 text-lg">{isFree ? "🎁" : isTrial ? "⏱️" : "🏷️"}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-700">Código activo</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#2a2418]">{state.appliedPromoCode}</p>
                    <p className="mt-0.5 text-xs text-emerald-700/80">{benefit}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { patch({ appliedPromoCode: "", discountPct: 0 }); setPromoMsg(null); }}
                    className="shrink-0 rounded-md px-2 py-1 text-[10px] font-mono uppercase tracking-wide text-zinc-500 hover:text-red-400 transition-colors"
                  >
                    Quitar
                  </button>
                </div>
              );
            })()}

            <div className="mt-4 rounded-lg border border-cyan-400/25 bg-gradient-to-r from-cyan-500/[0.08] to-[#1a56a0]/5 p-3">
              <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#1a56a0]">
                <BadgePercent className="h-3.5 w-3.5" aria-hidden />
                {state.appliedPromoCode ? "Cambiar código promocional" : "Código promocional"}
              </p>
              <p className="mt-1 text-[11px] text-[#8a7a60]">
                Introduce tu código para activar el beneficio correspondiente — descuento, prueba gratuita o acceso gratuito indefinido.
              </p>
              <div className="mt-2 flex gap-2">
                <input
                  value={promoDraft}
                  onChange={(event) => {
                    setPromoDraft(event.target.value.toUpperCase());
                    setPromoMsg(null);
                  }}
                  onKeyDown={(e) => { if (e.key === "Enter") applyPromoCode(); }}
                  placeholder="TU-CÓDIGO"
                  className="min-w-0 flex-1 rounded-lg border border-[#ddd8c4] bg-[var(--panel)] px-3 py-2.5 font-mono text-sm uppercase text-[#2a2418] outline-none ring-0 placeholder:text-[#8a7a60]/60 focus:border-cyan-400/45 focus:shadow-[0_0_0_3px_rgba(34,211,238,0.12)]"
                />
                <button
                  type="button"
                  onClick={applyPromoCode}
                  disabled={!promoDraft.trim()}
                  className="shrink-0 rounded-lg bg-gradient-to-r from-[#1a56a0] to-blue-300 px-4 font-mono text-[11px] font-bold uppercase tracking-wide text-black shadow-[0_0_16px_rgba(200,204,240,0.25)] disabled:opacity-40"
                >
                  Aplicar
                </button>
              </div>
              {promoMsg ? (
                <p className={`mt-2 text-xs ${promoMsg.startsWith("✅") ? "text-emerald-300" : "text-red-400"}`}>
                  {promoMsg}
                </p>
              ) : null}
            </div>

            <div className="mt-3 rounded-lg border border-[#ddd8c4] bg-[var(--panel)] p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Cuenta de facturación</p>
              <p className="mt-1 text-sm font-medium text-[#2a2418]">{state.name}</p>
              <p className="text-xs text-zinc-500">{state.email}</p>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-wide text-zinc-600">Pasarela</p>
              <p className="text-sm text-[#8a7a60]">{state.billingPlatform}</p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function AccountHero({
  name,
  email,
  status,
}: {
  name: string;
  email: string;
  status: SubscriptionStatus;
}) {
  return (
    <header className="avizor-account-emerald-frame relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#3d3d5e] via-[#363658] to-[var(--panel)] px-5 py-5 md:px-7 md:py-6">
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-[#1a56a0]/10 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute bottom-0 left-1/3 h-24 w-48 rounded-full bg-emerald-400/10 blur-3xl"
        aria-hidden
      />
      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#2a2418]">Centro de cuenta</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-white md:text-2xl">Hola, {name.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-[#8a7a60]">{email}</p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-100">
          <Sparkles className="h-3.5 w-3.5 text-emerald-300" aria-hidden />
          {statusLabel(status)}
        </span>
      </div>
    </header>
  );
}

const MQL5_SOURCE_DOWNLOAD = "/downloads/AvizorBridge.mq5";
const AVIZORBOT_DOWNLOAD    = "/downloads/AvizorBot.mq5";

function TelegramBrandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.018.243-.272 1.595-.786 3.182-.418 1.309-.872 2.428-1.177 3.267-.309.845-.616.712-.925.424-.241-.194-1.273-.831-1.79-1.149-.248-.163-.495-.326-.715-.485-.308-.224-.155-.347.068-.543.213-.186 3.77-3.482 3.843-3.777.009-.036.018-.169-.063-.237-.08-.068-.198-.045-.284-.027-.106.023-1.793 1.139-5.062 3.345-.479.329-.913.489-1.302.481-.428-.009-1.252-.242-1.865-.442-.752-.244-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.831-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"
      />
    </svg>
  );
}

// ── Perfil de Trading ──────────────────────────────────────────────────────
function TradingProfilePane() {
  const [form, setForm] = useState({
    risk_pct: "",
    rr_min: "",
    max_positions: "",
    trade_sesgo: "both",
    max_leverage: "",
    max_trades_day: "",
    daily_profit_target: "",
    max_daily_loss: "",
    trailing_drawdown: "",
    account_type: "personal",
    funded_rules: "",
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/trader-profile", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (d && typeof d === "object") {
          setForm((prev) => ({
            ...prev,
            risk_pct: d.risk_pct != null ? String(d.risk_pct) : "",
            rr_min: d.rr_min != null ? String(d.rr_min) : "",
            max_positions: d.max_positions != null ? String(d.max_positions) : "",
            trade_sesgo: d.trade_sesgo ?? "both",
            max_leverage: d.max_leverage != null ? String(d.max_leverage) : "",
            max_trades_day: d.max_trades_day != null ? String(d.max_trades_day) : "",
            daily_profit_target: d.daily_profit_target != null ? String(d.daily_profit_target) : "",
            max_daily_loss: d.max_daily_loss != null ? String(d.max_daily_loss) : "",
            trailing_drawdown: d.trailing_drawdown != null ? String(d.trailing_drawdown) : "",
            account_type: d.account_type ?? "personal",
            funded_rules: d.funded_rules ?? "",
          }));
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function save() {
    setMsg(null);
    const payload: Record<string, unknown> = {};
    if (form.risk_pct)           payload.risk_pct           = parseFloat(form.risk_pct);
    if (form.rr_min)             payload.rr_min             = parseFloat(form.rr_min);
    if (form.max_positions)      payload.max_positions      = parseInt(form.max_positions);
    if (form.trade_sesgo)        payload.trade_sesgo        = form.trade_sesgo;
    if (form.max_leverage)       payload.max_leverage       = parseFloat(form.max_leverage);
    if (form.max_trades_day)     payload.max_trades_day     = parseInt(form.max_trades_day);
    if (form.daily_profit_target)payload.daily_profit_target= parseFloat(form.daily_profit_target);
    if (form.max_daily_loss)     payload.max_daily_loss     = parseFloat(form.max_daily_loss);
    if (form.trailing_drawdown)  payload.trailing_drawdown  = parseFloat(form.trailing_drawdown);
    payload.account_type  = form.account_type;
    if (form.funded_rules) payload.funded_rules = form.funded_rules;

    try {
      const res = await fetch("/api/auth/trader-profile", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail ?? "Error");
      setMsg("✅ Perfil guardado correctamente.");
    } catch (err: unknown) {
      setMsg("❌ " + (err instanceof Error ? err.message : "Error inesperado"));
    }
  }

  const field = (
    label: string,
    key: keyof typeof form,
    type: "text" | "number" = "number",
    placeholder = ""
  ) => (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
        {label}
      </span>
      <input
        type={type}
        value={form[key]}
        onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
        placeholder={placeholder}
        className="w-full rounded-lg border border-[#ddd8c4]/60 bg-[var(--background)] px-3 py-2 text-sm text-[#2a2418] placeholder-[#8a7a60] focus:border-[#1a56a0]/50 focus:outline-none focus:ring-1 focus:ring-[#1a56a0]/20"
      />
    </label>
  );

  if (loading) return <div className="p-8 text-zinc-500 text-sm">Cargando…</div>;

  return (
    <div className="mx-auto max-w-2xl space-y-8 rounded-2xl border border-[#ddd8c4]/60 bg-[var(--panel)] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.08)] md:p-10">
      <div>
        <h2 className="text-lg font-bold text-[#2a2418]">Perfil de Trading</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Estos datos se inyectan automáticamente en la Mesa de Analistas para que Viktor y Arthur
          calculen el riesgo y el R:R con tus parámetros reales.
        </p>
      </div>

      {/* Tipo de cuenta */}
      <section className="space-y-3">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">Tipo de cuenta</h3>
        <div className="flex gap-2 flex-wrap">
          {(["personal", "fondeada"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setForm((p) => ({ ...p, account_type: v }))}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                form.account_type === v
                  ? "border-[#1a56a0]/50 bg-[#1a56a0]/10 text-[#1a56a0]"
                  : "border-[#ddd8c4] bg-[var(--background)] text-[#8a7a60] hover:border-[#1a56a0]/40 hover:bg-[var(--panel)]"
              }`}
            >
              {v === "personal" ? "Cuenta propia" : "Cuenta fondeada / Prop firm"}
            </button>
          ))}
        </div>
        {form.account_type === "fondeada" && (
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
              Reglas del fondo (opcional)
            </span>
            <textarea
              value={form.funded_rules}
              onChange={(e) => setForm((p) => ({ ...p, funded_rules: e.target.value }))}
              rows={3}
              placeholder="Ej: FTMO 10K — máx 5% pérdida diaria, 10% pérdida total, objetivo 10%"
              className="w-full rounded-lg border border-[#ddd8c4]/60 bg-[var(--background)] px-3 py-2 text-sm text-[#2a2418] placeholder-[#8a7a60] focus:border-[#1a56a0]/50 focus:outline-none resize-none"
            />
          </label>
        )}
      </section>

      {/* Gestión del riesgo */}
      <section className="space-y-4">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">Gestión del riesgo</h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {field("Riesgo por trade (%)", "risk_pct", "number", "2")}
          {field("R:R mínimo (ej. 1.5)", "rr_min", "number", "1.5")}
          {field("Máx. posiciones abiertas", "max_positions", "number", "5")}
          {field("Apalancamiento máx.", "max_leverage", "number", "1")}
          {field("Máx. trades / día", "max_trades_day", "number", "3")}
        </div>
      </section>

      {/* Límites diarios */}
      <section className="space-y-4">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">Límites diarios</h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {field("Objetivo profit diario (%)", "daily_profit_target", "number", "3")}
          {field("Pérdida máx. diaria (%)", "max_daily_loss", "number", "5")}
          {field("Trailing drawdown (%)", "trailing_drawdown", "number", "10")}
        </div>
      </section>

      {/* Sesgo */}
      <section className="space-y-3">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">Sesgo operativo</h3>
        <div className="flex gap-2 flex-wrap">
          {(["long", "short", "both"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setForm((p) => ({ ...p, trade_sesgo: v }))}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                form.trade_sesgo === v
                  ? "border-[#1a56a0]/50 bg-[#1a56a0]/10 text-[#1a56a0]"
                  : "border-[#ddd8c4] bg-[var(--background)] text-[#8a7a60] hover:border-[#1a56a0]/40 hover:bg-[var(--panel)]"
              }`}
            >
              {v === "long" ? "Solo largos" : v === "short" ? "Solo cortos" : "Ambos lados"}
            </button>
          ))}
        </div>
      </section>

      {msg && (
        <p className={`rounded-lg px-4 py-3 text-sm font-medium ${
          msg.startsWith("✅") ? "bg-emerald-100 text-emerald-700" : "bg-red-500/10 text-red-300"
        }`}>
          {msg}
        </p>
      )}

      <button
        type="button"
        onClick={save}
        className="rounded-xl bg-[#1a56a0] px-8 py-3 text-sm font-bold text-white transition hover:bg-[#1a56a0]/90 active:scale-95"
      >
        Guardar perfil de trading
      </button>
    </div>
  );
}

function ConnectionPane({
  state,
  patch,
}: {
  state: PrivateState;
  patch: (partial: Partial<PrivateState>) => void;
}) {
  const [bridgeLive, setBridgeLive] = useState(false);
  const [activeBotCount, setActiveBotCount] = useState(0);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [telegramLive, setTelegramLive] = useState(false);
  const [emailLive, setEmailLive] = useState(false);
  const [emailSubCount, setEmailSubCount] = useState(0);
  const [emailInput, setEmailInput] = useState("");
  const [emailSubMsg, setEmailSubMsg] = useState<string | null>(null);
  const [emailTestMsg, setEmailTestMsg] = useState<string | null>(null);
  useEffect(() => {
    const pollAll = () => {
      getMt5Status().then(s => setBridgeLive(s.connected)).catch(() => setBridgeLive(false));
      listBots().then(({ bots }) => setActiveBotCount(bots.filter(b => b.status === "active").length)).catch(() => {});
      fetchTelegramConfig().then(c => setTelegramLive(c.configured)).catch(() => setTelegramLive(false));
      fetchEmailConfig().then(c => { setEmailLive(c.configured); setEmailSubCount(c.subscribers_count); }).catch(() => setEmailLive(false));
    };
    pollAll();
    const t = setInterval(pollAll, 15_000);
    return () => clearInterval(t);
  }, []);

  function setTradingEnv(env: TradingEnvironment) {
    patch({ tradingEnv: env, ibPort: defaultIbPort(env) });
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {/* ── App Móvil ── */}
      <ConnectionBlock title="App Móvil" subtitle="Companion en el móvil" icon="📲">
        <p className="mt-2 text-xs leading-5 text-[#8a7a60]">
          Estamos preparando una app móvil complementaria para seguir tus señales y gráficos desde el
          teléfono. Todavía no está disponible.
        </p>
        <div className="mt-auto flex flex-col items-center gap-1 rounded-xl border border-dashed border-[#ddd8c4] bg-[var(--background)]/40 py-5 text-center">
          <span className="text-2xl">🚧</span>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8a7a60]">
            Próximamente
          </span>
          <span className="text-[10px] text-zinc-500">Aún sin fecha de lanzamiento</span>
        </div>
      </ConnectionBlock>

      {/* ── Telegram ── */}
      <ConnectionBlock
        title="Telegram"
        subtitle="Canal oficial de señales"
        live={telegramLive}
        liveLabel="Canal activo"
        icon={<TelegramBrandIcon className="h-8 w-8 text-[#26A5E4]" />}
      >
        <StatusBadge live={telegramLive} onLabel="Canal activo" offLabel="Canal offline" />
        <p className="mt-2 text-xs leading-5 text-[#8a7a60]">
          Recibe señales, alertas de mercado y avisos de ejecución en tiempo real.
        </p>
        {/* Botón unirse al canal, anclado abajo para alinear con las demás tarjetas */}
        <div className="mt-auto">
          <a
            href="https://t.me/+2ZJ_VIkLgjAzN2Vk"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-50 py-3 font-semibold text-sky-700 transition hover:bg-sky-100 hover:border-sky-400/60"
          >
            <TelegramBrandIcon className="h-5 w-5 shrink-0 text-[#26A5E4]" />
            <span className="text-sm">Unirse al canal de señales</span>
            <span className="ml-auto font-mono text-[10px] text-sky-500/70">t.me/AvizorChart →</span>
          </a>
          <p className="mt-2 text-[11px] leading-5 text-zinc-600 text-center">
            Canal privado · Solo miembros verificados
          </p>
        </div>
      </ConnectionBlock>

      {/* ── MT5 / MQL5 ── */}
      <ConnectionBlock
        title="MetaTrader 5"
        subtitle="AvizorBot · Expert Advisor MQL5"
        live={bridgeLive}
        liveLabel="EA conectado"
        hideHeader
      >
        <div className="overflow-hidden rounded-xl border border-[#ddd8c4] bg-[var(--panel)] shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
          <Image
            src="/brand/avizorbot-perfil.jpg"
            alt="AvizorBot — halcón mecatrónico con lectura de mercado"
            width={640}
            height={640}
            className="h-auto w-full object-cover"
            priority
          />
        </div>

        <p className="text-center text-xs leading-5 text-[#8a7a60]">
          EA autónomo para MT5: compila en MetaEditor, arrastra al gráfico y opera con las reglas del
          panel AvizorBOT.
        </p>

        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
            bridgeLive ? "border-emerald-500/40 bg-emerald-50" : "border-[#ddd8c4]/50 bg-[var(--background)]"
          }`}
        >
          <span
            className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
              bridgeLive ? "text-emerald-300" : "text-zinc-500"
            }`}
          >
            {bridgeLive ? "● Terminal enlace" : "○ Sin enlace"}
          </span>
          <span
            className={`font-mono text-[10px] font-semibold ${activeBotCount > 0 ? "text-emerald-300" : "text-zinc-600"}`}
          >
            {activeBotCount} activo{activeBotCount !== 1 ? "s" : ""}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              getMt5Status().then((s) => setBridgeLive(s.connected)).catch(() => setBridgeLive(false));
            }}
            className="rounded-md border border-[#ddd8c4] py-2 font-mono text-[10px] uppercase tracking-wide text-[#8a7a60] transition hover:border-[#1a56a0]/40 hover:text-[#1a56a0]"
          >
            Actualizar
          </button>
          <button
            type="button"
            disabled={!bridgeLive}
            onClick={async () => {
              setTestMsg("Enviando...");
              try {
                await createSignal({
                  tipo: "market",
                  ticker: "EURUSD",
                  direction: "buy",
                  lot_size: 0.01,
                  rationale: "Test manual",
                });
                setTestMsg("✅ Orden enviada — revisa MT5");
              } catch (e: unknown) {
                setTestMsg("❌ Error: " + (e instanceof Error ? e.message : String(e)));
              }
              setTimeout(() => setTestMsg(null), 5000);
            }}
            className="rounded-md border border-emerald-600/50 bg-emerald-50 py-2 font-mono text-[10px] uppercase tracking-wide text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Prueba
          </button>
        </div>
        {testMsg ? <p className="text-center font-mono text-[10px] text-[#8a7a60]">{testMsg}</p> : null}

        <Link
          href="/avizorbot"
          className="text-center text-[11px] font-medium text-[#1a56a0]/80 underline-offset-2 hover:underline"
        >
          Abrir panel AvizorBOT →
        </Link>

        <details className="group rounded-lg border border-[#ddd8c4]/80 bg-[var(--background)]/30 px-3 py-2">
          <summary className="cursor-pointer list-none text-[11px] font-medium text-zinc-500 marker:hidden group-open:text-[#8a7a60]">
            Puente web opcional (AvizorBridge)
          </summary>
          <a
            href={MQL5_SOURCE_DOWNLOAD}
            download="AvizorBridge.mq5"
            className="mt-2 flex items-center gap-2 text-[11px] text-zinc-500 hover:text-[#8a7a60]"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            Descargar AvizorBridge.mq5
          </a>
        </details>

        {/* Descarga principal, anclada abajo para alinear con las demás tarjetas */}
        <div className="mt-auto">
          <a
            href={AVIZORBOT_DOWNLOAD}
            download="AvizorBot.mq5"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1a56a0]/50 bg-gradient-to-b from-[#1a56a0] to-[#1a56a0]/80 py-3 text-sm font-bold text-white shadow-[0_0_12px_rgba(26,86,160,0.2)] transition hover:from-[#1a56a0]/90 hover:border-[#1a56a0]"
          >
            <Download className="h-4 w-4 text-[#7EB2FF]" strokeWidth={2.25} />
            Descargar AvizorBot.mq5
          </a>
          <p className="mt-2 text-center font-mono text-[9px] text-[#4a7aaa]">v1.10 · SuperTrend + RSI + ATR</p>
        </div>
      </ConnectionBlock>

      {/* ── Email ── */}
      <ConnectionBlock
        title="Email"
        subtitle="Señales y notificaciones"
        live={emailLive}
        liveLabel="SMTP activo"
        icon="✉️"
      >
        <StatusBadge live={emailLive} onLabel="SMTP configurado" offLabel="Sin configurar" />
        <p className="mt-2 text-xs leading-5 text-[#8a7a60]">
          Recibe señales de trading y alertas de mercado directamente en tu bandeja de entrada.
        </p>

        {/* Config SMTP (colapsable) */}
        <details className="group mt-3 rounded-lg border border-[#ddd8c4]/80 bg-[var(--background)]/30 px-3 py-2">
          <summary className="cursor-pointer list-none text-[11px] font-medium text-zinc-500 marker:hidden group-open:text-[#8a7a60]">
            ⚙️ Configuración SMTP {emailLive ? "(activo)" : "(sin configurar)"}
          </summary>
          <div className="mt-3 space-y-2 text-[11px] text-zinc-500">
            <p className="leading-5">Usa Gmail con App Password, Hostinger, o cualquier SMTP.</p>
            <div className="rounded-lg bg-[var(--panel)]/60 p-2 font-mono text-[10px] leading-6 text-[#8a7a60]">
              <div><span className="text-zinc-600">Host:</span> smtp.gmail.com</div>
              <div><span className="text-zinc-600">Port:</span> 587 (TLS) · 465 (SSL)</div>
              <div><span className="text-zinc-600">User:</span> tu@gmail.com</div>
              <div><span className="text-zinc-600">Pass:</span> App Password (16 chars)</div>
            </div>
            <p className="text-[10px] text-zinc-600">
              Configura desde{" "}
              <a href="/api/email/health" target="_blank" rel="noopener noreferrer"
                 className="text-blue-500/70 hover:text-blue-400">
                backend/docs → POST /api/email/config
              </a>
            </p>
            {emailLive && (
              <div className="pt-1">
                <button
                  type="button"
                  disabled={!emailInput.includes("@")}
                  onClick={async () => {
                    if (!emailInput.includes("@")) {
                      setEmailTestMsg("✏️ Escribe tu email arriba primero");
                      setTimeout(() => setEmailTestMsg(null), 3000);
                      return;
                    }
                    try {
                      await testEmailSend(emailInput.trim());
                      setEmailTestMsg("✅ Email de prueba enviado");
                    } catch (e: unknown) {
                      setEmailTestMsg("❌ " + (e instanceof Error ? e.message : String(e)));
                    }
                    setTimeout(() => setEmailTestMsg(null), 5000);
                  }}
                  className="w-full rounded-md border border-[#ddd8c4] py-1.5 font-mono text-[10px] uppercase tracking-wide text-[#8a7a60] transition hover:border-blue-500/40 hover:text-blue-300"
                >
                  Enviar email de prueba
                </button>
                {emailTestMsg && (
                  <p className="mt-1 font-mono text-[10px] text-[#8a7a60]">{emailTestMsg}</p>
                )}
              </div>
            )}
          </div>
        </details>
        {/* Suscripción al canal de señales, anclada abajo para alinear con las demás tarjetas */}
        <div className="mt-auto rounded-xl border border-[#ddd8c4]/50 bg-[var(--panel)]/40 p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#8a7a60]">
            Suscribirse a señales
          </p>
          <div className="flex gap-2">
            <input
              type="email"
              placeholder="tu@email.com"
              value={emailInput}
              onChange={e => setEmailInput(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-[#ddd8c4]/60 bg-[#ddd8c4]/60 px-3 py-2 font-mono text-[11px] text-[#2a2418] placeholder-zinc-600 outline-none focus:border-[#1a56a0]/50 focus:ring-1 focus:ring-[#1a56a0]/20"
            />
            <button
              type="button"
              disabled={!emailInput.includes("@")}
              onClick={async () => {
                try {
                  const r = await subscribeEmail(emailInput.trim().toLowerCase());
                  setEmailSubMsg(r.already_subscribed ? "✓ Ya estás suscrito" : `✅ Suscrito · ${r.total} en lista`);
                  setEmailInput("");
                  setEmailSubCount(r.total);
                } catch (e: unknown) {
                  setEmailSubMsg("❌ " + (e instanceof Error ? e.message : String(e)));
                }
                setTimeout(() => setEmailSubMsg(null), 4000);
              }}
              className="rounded-lg border border-blue-500/50 bg-blue-50 px-3 py-2 font-mono text-[11px] font-bold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Suscribir
            </button>
          </div>
          {emailSubMsg && (
            <p className="mt-1.5 font-mono text-[10px] text-[#8a7a60]">{emailSubMsg}</p>
          )}
          {emailSubCount > 0 && (
            <p className="mt-1.5 font-mono text-[10px] text-zinc-500">
              {emailSubCount} suscriptor{emailSubCount !== 1 ? "es" : ""} activo{emailSubCount !== 1 ? "s" : ""}
            </p>
          )}
        </div>

      </ConnectionBlock>
    </div>
  );
}

function StatusBadge({ live, onLabel, offLabel }: { live: boolean; onLabel: string; offLabel: string }) {
  return (
    <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${live ? "border-emerald-500/30 bg-emerald-50/40" : "border-[#ddd8c4]/60 bg-[var(--background)]"}`}>
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />}
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${live ? "bg-emerald-400 shadow-[0_0_6px_2px_rgba(52,211,153,0.5)]" : "bg-zinc-600"}`} />
      </span>
      <span className={`font-mono text-[11px] font-semibold ${live ? "text-emerald-300" : "text-zinc-500"}`}>
        {live ? onLabel : offLabel}
      </span>
    </div>
  );
}

function ConnectionBlock({
  icon,
  title,
  subtitle,
  live,
  hideHeader,
  children,
}: {
  icon?: ReactNode;
  title: string;
  subtitle: string;
  live?: boolean;
  liveLabel?: string;
  hideHeader?: boolean;
  children: ReactNode;
}) {
  const border = live
    ? "border-emerald-400/60 shadow-[0_0_20px_rgba(16,185,129,0.12),inset_0_0_0_1px_rgba(52,211,153,0.1)]"
    : "border-[#ddd8c4]";
  return (
    <section
      aria-label={title}
      className={`flex h-full flex-col rounded-2xl border-2 bg-[var(--panel)] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)] ${border} transition-colors duration-500`}
    >
      {hideHeader ? null : (
        <div className="mb-4 border-b border-[#ddd8c4] pb-3">
          {icon ? (
            typeof icon === "string" ? (
              <span className="text-2xl leading-none">{icon}</span>
            ) : (
              <span className="inline-flex">{icon}</span>
            )
          ) : null}
          <h2 className="mt-2 text-base font-semibold tracking-tight text-[#2a2418]">{title}</h2>
          <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-zinc-500">{subtitle}</p>
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2">{children}</div>
    </section>
  );
}

function ConnField({
  label,
  value,
  onChange,
  secret,
  mono,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  secret?: boolean;
  mono?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="mt-2 block text-xs text-[#8a7a60]">
      {label}
      <input
        type={secret ? "password" : "text"}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={`mt-1 w-full rounded-md border border-[#ddd8c4]/70 bg-[var(--background)] px-3 py-2 text-sm text-[#2a2418] outline-none placeholder:text-[#8a7a60]/60 focus:border-[#1a56a0]/45 focus:ring-1 focus:ring-[#1a56a0]/20 ${
          mono ? "font-mono" : ""
        }`}
      />
    </label>
  );
}

function ConnSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="mt-2 block text-xs text-zinc-500">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-md border border-slate-700/70 bg-[var(--background)] px-3 py-2 font-mono text-sm text-[#2a2418] outline-none focus:border-sky-500/45"
      >
        {options.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// ── Botón de suscripción a Stripe Checkout ───────────────────────────────
function SubscribeButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubscribe() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/suscripcion/checkout", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail ?? "Error al crear sesión de pago");
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      }
    } catch (err: any) {
      setError(err.message ?? "Error inesperado");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-5 rounded-xl border border-amber-400/40 bg-gradient-to-br from-amber-500/10 to-yellow-500/5 p-4 shadow-[0_0_32px_rgba(251,191,36,0.1)]">
      <p className="text-center font-mono text-[10px] uppercase tracking-[0.2em] text-amber-300/80">
        Acceso completo a la plataforma
      </p>
      <button
        type="button"
        onClick={handleSubscribe}
        disabled={loading}
        className="mt-3 w-full rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 py-3.5 font-mono text-sm font-black uppercase tracking-widest text-black shadow-[0_4px_24px_rgba(251,191,36,0.4)] transition-all hover:shadow-[0_4px_32px_rgba(251,191,36,0.6)] hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
      >
        {loading ? "Redirigiendo…" : "🔐 Suscribirme ahora"}
      </button>
      <p className="mt-2 text-center text-[10px] text-zinc-500">
        Pago seguro con Stripe · Cancela cuando quieras
      </p>
      {error && <p className="mt-2 text-center text-xs text-red-400">{error}</p>}
    </div>
  );
}

function CancelSubscriptionButton() {
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleCancel() {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/suscripcion/cancel", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail ?? "Error al cancelar");
      setMsg("✅ Suscripción cancelada. Seguirás teniendo acceso hasta fin del periodo actual.");
      setConfirm(false);
    } catch (err: any) {
      setMsg("❌ " + (err.message ?? "Error inesperado"));
    } finally {
      setLoading(false);
    }
  }

  if (msg) {
    return (
      <p className="mt-4 rounded-lg border border-[#ddd8c4] bg-[#ddd8c4]/60 px-3 py-2.5 text-xs text-[#8a7a60]">
        {msg}
      </p>
    );
  }

  if (confirm) {
    return (
      <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/[0.06] p-3">
        <p className="mb-3 text-center text-xs text-red-300">
          ¿Confirmas que quieres cancelar? Seguirás teniendo acceso hasta fin del periodo.
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => setConfirm(false)}
            className="flex-1 rounded-lg border border-[#ddd8c4] py-2 text-xs text-[#8a7a60] transition-colors hover:border-zinc-500 hover:text-[#2a2418]"
          >
            No, mantener
          </button>
          <button
            onClick={handleCancel}
            disabled={loading}
            className="flex-1 rounded-lg border border-red-500/50 bg-red-500/10 py-2 text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/20 disabled:opacity-50"
          >
            {loading ? "Cancelando…" : "Sí, cancelar"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirm(true)}
      className="mt-4 w-full rounded-lg border border-[#ddd8c4]/60 py-2 text-xs text-zinc-500 transition-colors hover:border-red-500/40 hover:text-red-400"
    >
      Cancelar suscripción
    </button>
  );
}

function Panel({
  icon,
  title,
  subtitle,
  variant = "default",
  children,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  variant?: "default" | "profile" | "billing";
  children: ReactNode;
}) {
  const shell =
    variant === "profile"
      ? "avizor-account-emerald-frame bg-gradient-to-br from-[#b8860b]/20 via-[var(--panel)] to-[var(--background)]"
      : variant === "billing"
        ? "avizor-account-emerald-frame bg-gradient-to-br from-[#b8860b]/20 via-[var(--panel)] to-[var(--background)]"
        : "border border-[#ddd8c4] bg-[var(--panel)]";

  return (
    <section className={`rounded-2xl p-5 md:p-6 ${shell}`}>
      <div className="border-b border-emerald-500/25 pb-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-[#2a2418]">
          <span className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-1.5 text-emerald-200">{icon}</span>
          {title}
        </h2>
        {subtitle ? <p className="mt-1.5 text-xs text-[#8a7a60]">{subtitle}</p> : null}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const TIMEZONE_OPTIONS: { value: string; label: string }[] = [
  { value: "Europe/Madrid", label: "Madrid (CET/CEST) — predeterminada" },
  { value: "Europe/London", label: "Londres" },
  { value: "Europe/Paris", label: "París" },
  { value: "Europe/Berlin", label: "Berlín" },
  { value: "America/New_York", label: "Nueva York" },
  { value: "America/Chicago", label: "Chicago" },
  { value: "America/Los_Angeles", label: "Los Ángeles" },
  { value: "America/Mexico_City", label: "Ciudad de México" },
  { value: "America/Sao_Paulo", label: "São Paulo" },
  { value: "Asia/Tokyo", label: "Tokio" },
  { value: "Asia/Hong_Kong", label: "Hong Kong" },
  { value: "Asia/Dubai", label: "Dubai" },
  { value: "Australia/Sydney", label: "Sydney" },
  { value: "UTC", label: "UTC" },
];

function TimezoneField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const inList = TIMEZONE_OPTIONS.some((opt) => opt.value === value);
  return (
    <label className="mt-3 block">
      <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8a7a60]">
        <Clock className="h-3 w-3" aria-hidden />
        Zona horaria (reloj y mapa global)
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 w-full rounded-lg border border-white/[0.08] bg-[var(--panel)] px-3 py-2.5 text-sm text-[#2a2418] outline-none transition focus:border-[#1a56a0]/45 focus:shadow-[0_0_0_3px_rgba(26,86,160,0.12)]"
      >
        {!inList && value ? (
          <option value={value}>{value}</option>
        ) : null}
        {TIMEZONE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <span className="mt-2 block text-[10px] leading-relaxed text-zinc-500">
        Afecta al reloj del navbar y al mapa del inicio. Bolsa de Madrid (BME) 09:00 local; Wall Street 09:30 ET.
        Guarda con el botón superior.
      </span>
    </label>
  );
}

function Field({
  label,
  value,
  onChange,
  secret,
  placeholder,
  adornment,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  secret?: boolean;
  placeholder?: string;
  adornment?: ReactNode;
}) {
  return (
    <label className="mt-3 block">
      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8a7a60]">{label}</span>
      <FieldInputWrap>
        {adornment ? <span className="absolute left-3 top-1/2 z-[1] -translate-y-1/2">{adornment}</span> : null}
        <input
          type={secret ? "password" : "text"}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className={`mt-1.5 w-full rounded-lg border border-white/[0.08] bg-[var(--panel)] py-2.5 text-sm text-[#2a2418] outline-none transition placeholder:text-[#8a7a60]/60 focus:border-[#1a56a0]/45 focus:shadow-[0_0_0_3px_rgba(26,86,160,0.12)] ${
            adornment ? "pl-9 pr-3" : "px-3"
          }`}
        />
      </FieldInputWrap>
    </label>
  );
}

function FieldInputWrap({ children }: { children: ReactNode }) {
  return <div className="relative">{children}</div>;
}

// ─────────────────────────────────────────────────────────────
// AdminPane — Acceso al panel de administración completo
// ─────────────────────────────────────────────────────────────
function AdminPane() {
  return (
    <section className="avizor-account-emerald-frame mx-auto flex max-w-2xl flex-col items-center justify-center gap-6 rounded-2xl border border-[#ddd8c4] bg-gradient-to-br from-[#b8860b]/20 via-[var(--panel)] to-[var(--background)] p-8 text-center shadow-[0_2px_16px_rgba(0,0,0,0.06)] md:p-10">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/10">
        <LayoutDashboard className="h-8 w-8 text-amber-600" />
      </div>
      <div>
        <h2 className="mb-1 text-lg font-bold text-[#2a2418]">Panel de Administración</h2>
        <p className="text-sm text-[#8a7a60]">
          El panel completo incluye Motor IA, Cascada, Clientes, Finanzas, Embajadores, Datos externos, Visitantes, Sistema y más.
        </p>
      </div>
      <a
        href="/admin"
        className="inline-flex items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 px-6 py-3 text-sm font-semibold text-amber-700 transition hover:bg-amber-500/20"
      >
        <LayoutDashboard className="h-4 w-4" />
        Abrir panel completo
      </a>
      <p className="text-[11px] text-zinc-500">También accesible desde <code className="text-[#8a7a60]">/admin</code></p>
    </section>
  );
}
