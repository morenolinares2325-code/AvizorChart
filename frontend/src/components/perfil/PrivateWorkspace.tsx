"use client";

import {
  Bot,
  Download,
  Send,
  Shield,
  UserRound,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  defaultRenewalDate,
  formatEurMonth,
  formatRenewalDate,
  lookupDiscountCode,
  monthlyPlatformCharge,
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
type PrivateTab = "cuenta" | "conexion";

const TABS: { id: PrivateTab; label: string; hint: string; icon: typeof UserRound }[] = [
  { id: "cuenta", label: "Cuenta", hint: "Perfil y suscripción", icon: UserRound },
  { id: "conexion", label: "Conexión", hint: "Telegram, IBKR y MT5", icon: Bot },
];

const STORAGE_KEY = "avizor.private.v1";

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
  timezone: "Europe/Madrid",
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

export function PrivateWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<PrivateTab>("cuenta");
  const [state, setState] = useState<PrivateState>(DEFAULT_STATE);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const fromUrl = searchParams.get("tab");
    if (fromUrl === "cartera") {
      router.replace("/cartera");
      return;
    }
    if (fromUrl === "conexion" || fromUrl === "cuenta") {
      setTab(fromUrl);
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
  }, []);

  function patch(partial: Partial<PrivateState>) {
    setState((current) => ({ ...current, ...partial }));
    setSaved(false);
  }

  function persist() {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    setSaved(true);
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-transparent">
      <header className="pointer-events-none flex h-16 shrink-0 items-center gap-3 border-b border-[#1F1F2E] bg-[#0A0A0F]/80 backdrop-blur-md pl-12 pr-3">
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#00FF66]">Zona privada</p>
          <p className="hidden truncate text-[11px] text-zinc-500 sm:block">Cuenta · conexiones</p>
        </div>
        <nav className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          {TABS.map((item) => {
            const Icon = item.icon;
            const on = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex h-12 min-w-[9.5rem] items-center gap-2.5 rounded-lg border px-3 text-left transition ${
                  on
                    ? "border-[#00FF66]/40 bg-[#00FF66]/10"
                    : "border-[#1F1F2E] bg-[#050508] hover:border-zinc-600"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${on ? "text-[#00FF66]" : "text-zinc-400"}`} />
                <span>
                  <span className={`block text-[13px] font-semibold ${on ? "text-white" : "text-zinc-200"}`}>
                    {item.label}
                  </span>
                  <span className="block font-mono text-[9px] uppercase tracking-wide text-zinc-500">{item.hint}</span>
                </span>
              </button>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={persist}
          className="ml-auto h-10 shrink-0 rounded-md bg-[#00FF66] px-4 font-mono text-[11px] font-semibold uppercase tracking-wide text-black"
        >
          {saved ? "Guardado" : "Guardar"}
        </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {tab === "cuenta" ? <AccountPane state={state} patch={patch} /> : null}
        {tab === "conexion" ? <ConnectionPane state={state} patch={patch} /> : null}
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

  const charge = monthlyPlatformCharge(state.discountPct);

  function applyPromoCode() {
    const hit = lookupDiscountCode(promoDraft);
    if (!hit) {
      setPromoMsg("Código no válido o caducado.");
      return;
    }
    patch({
      appliedPromoCode: hit.code,
      discountPct: hit.def.pct,
      subscriptionStatus: "active",
      renewalAt: defaultRenewalDate(),
    });
    setPromoDraft("");
    setPromoMsg(`${hit.def.label} aplicado. Guarda para confirmar el alta.`);
  }

  function applyNewPassword() {
    if (newPassword.length < 8) {
      setPasswordMsg("Mínimo 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg("La confirmación no coincide.");
      return;
    }
    patch({ password: newPassword });
    setNewPassword("");
    setConfirmPassword("");
    setPasswordMsg("Contraseña actualizada. Pulsa Guardar en la barra superior.");
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <Panel icon={<UserRound className="h-5 w-5" />} title="Perfil de operador">
        <Field label="Nombre" value={state.name} onChange={(value) => patch({ name: value })} />
        <Field label="Email" value={state.email} onChange={(value) => patch({ email: value })} />
        <Field label="Zona horaria" value={state.timezone} onChange={(value) => patch({ timezone: value })} />
        <Field
          label="Contraseña (inicio de sesión)"
          value={state.password}
          onChange={(value) => patch({ password: value })}
          secret
          placeholder={state.password ? "••••••••" : "Definir contraseña"}
        />
        <div className="mt-4 rounded-lg border border-[#1F1F2E] bg-[#050508] p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">Nueva contraseña</p>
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
            className="mt-2 w-full rounded-md border border-[#00FF66]/35 py-2 font-mono text-[11px] uppercase tracking-wide text-[#00FF66] hover:bg-[#00FF66]/10"
          >
            Actualizar contraseña
          </button>
          {passwordMsg ? <p className="mt-2 text-xs text-amber-400/90">{passwordMsg}</p> : null}
        </div>
        <p className="mt-3 text-xs leading-5 text-zinc-500">
          Identidad local de este terminal. OAuth se conectará más adelante; hoy se guarda en el navegador (incluida la
          contraseña en este equipo).
        </p>
      </Panel>
      <Panel icon={<Shield className="h-5 w-5" />} title="Suscripción">
        <p className="mb-3 text-sm text-zinc-400">
          Un único plan de plataforma. Los descuentos se activan con <span className="text-zinc-200">código promocional</span>{" "}
          al abrir o renovar la cuenta.
        </p>
        <div className="rounded-lg border border-[#1F1F2E] bg-[#050508] p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Plan</p>
          <p className="mt-1 text-base font-semibold text-white">{PLATFORM_PLAN_NAME}</p>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Estado</p>
              <p className="mt-1 inline-flex items-center gap-2 text-lg font-semibold text-white">
                <span
                  className={`h-2 w-2 rounded-full ${
                    state.subscriptionStatus === "active" || state.subscriptionStatus === "trial"
                      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]"
                      : "bg-zinc-500"
                  }`}
                />
                {statusLabel(state.subscriptionStatus)}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Próxima renovación</p>
              <p className="mt-1 text-sm font-medium text-zinc-100">{formatRenewalDate(state.renewalAt)}</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Importe mensual</p>
              <p className="mt-1 font-mono text-2xl tabular-nums text-[#00FF66]">{formatEurMonth(charge.final)}</p>
              {charge.discountPct > 0 ? (
                <p className="mt-0.5 text-xs text-zinc-500">
                  <span className="line-through">{formatEurMonth(charge.base)}</span>
                  <span className="ml-2 text-emerald-400/90">−{charge.discountPct}%</span>
                  {state.appliedPromoCode ? (
                    <span className="ml-1 font-mono text-zinc-600">({state.appliedPromoCode})</span>
                  ) : null}
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-zinc-600">Tarifa base sin código aplicado.</p>
              )}
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Cobro a</p>
              <p className="mt-1 text-sm text-zinc-200">{state.name}</p>
              <p className="text-xs text-zinc-500">{state.email}</p>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-wide text-zinc-600">Plataforma de cobro</p>
              <p className="text-sm text-zinc-300">{state.billingPlatform}</p>
            </div>
          </div>
          <div className="mt-4 rounded-lg border border-[#00FF66]/20 bg-[#00FF66]/5 p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00FF66]">Código de descuento</p>
            <div className="mt-2 flex gap-2">
              <input
                value={promoDraft}
                onChange={(event) => {
                  setPromoDraft(event.target.value);
                  setPromoMsg(null);
                }}
                placeholder="Ej. WELCOME20"
                className="min-w-0 flex-1 rounded border border-[#1F1F2E] bg-[#0A0A0F] px-3 py-2 font-mono text-sm uppercase text-white outline-none placeholder:text-zinc-600 focus:border-[#00FF66]/40"
              />
              <button
                type="button"
                onClick={applyPromoCode}
                className="shrink-0 rounded-md bg-[#00FF66] px-4 font-mono text-[11px] font-semibold uppercase tracking-wide text-black"
              >
                Aplicar
              </button>
            </div>
            {promoMsg ? <p className="mt-2 text-xs text-zinc-400">{promoMsg}</p> : null}
            <p className="mt-2 text-[11px] leading-4 text-zinc-600">
              Válido al activar la cuenta. Códigos demo: WELCOME20, PARTNER50, FUNDADOR10, MESA30.
            </p>
          </div>
        </div>
      </Panel>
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
  const bridgeLive =
    state.mt5BridgeSynced &&
    Boolean(state.mt5Login.trim() && state.mt5Server.trim() && state.botName.trim());

  function setTradingEnv(env: TradingEnvironment) {
    patch({ tradingEnv: env, ibPort: defaultIbPort(env) });
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-3">
      <ConnectionBlock
        emoji="📱"
        title="Telegram"
        subtitle="Alertas y canal"
        accent="emerald"
      >
        <p className="text-sm leading-6 text-zinc-400">
          Alertas, interrogatorios del profesor y avisos de ejecución.
        </p>
        <ConnField
          label="Token del bot"
          value={state.telegramBot}
          onChange={(value) => patch({ telegramBot: value })}
          secret
          mono
        />
        <ConnField
          label="Chat ID"
          value={state.telegramChat}
          onChange={(value) => patch({ telegramChat: value })}
          mono
        />
        <p className="mt-3 text-xs leading-5 text-zinc-500">
          El bot no envía mensajes hasta que guardes token y chat. Úsalo como canal de disciplina, no de ruido.
        </p>
      </ConnectionBlock>

      <ConnectionBlock
        emoji="🏛️"
        title="Bróker API"
        subtitle="Interactive Brokers y partners"
        accent="sky"
      >
        <ConnSelect
          label="Bróker principal"
          value={state.brokerVendor}
          onChange={(value) => patch({ brokerVendor: value as BrokerVendorId })}
          options={BROKER_OPTIONS.map((item) => ({ value: item.id, label: item.label }))}
        />
        <ConnSelect
          label="Entorno de operativa"
          value={state.tradingEnv}
          onChange={(value) => setTradingEnv(value as TradingEnvironment)}
          options={[
            { value: "paper", label: "Paper Trading (Simulador)" },
            { value: "live", label: "Live Trading (Cuenta real)" },
          ]}
        />
        {state.brokerVendor === "ibkr" ? (
          <div className="mt-3 space-y-0 rounded-lg border border-slate-700/60 bg-[#0A0E17] p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-sky-400/90">
              Pasarela IB Gateway / TWS
            </p>
            <ConnField
              label="Host / IP de la pasarela"
              value={state.ibHost}
              onChange={(value) => patch({ ibHost: value })}
              mono
              placeholder="127.0.0.1"
            />
            <ConnField
              label="Puerto API (Port)"
              value={state.ibPort}
              onChange={(value) => patch({ ibPort: value })}
              mono
              placeholder={defaultIbPort(state.tradingEnv)}
            />
            <ConnField
              label="Client ID"
              value={state.ibClientId}
              onChange={(value) => patch({ ibClientId: value })}
              mono
              placeholder="0"
            />
          </div>
        ) : (
          <p className="mt-3 rounded-lg border border-slate-700/50 bg-[#0A0E17] px-3 py-2.5 text-xs leading-5 text-zinc-500">
            Conector específico para{" "}
            {BROKER_OPTIONS.find((item) => item.id === state.brokerVendor)?.label ?? "este bróker"} en preparación.
            Mientras tanto, usa MT5 o IBKR.
          </p>
        )}
        <p className="mt-3 text-xs leading-5 text-zinc-500">
          Requiere IB Gateway o TWS abierto en local con la API de Socket habilitada para automatizar operaciones.
        </p>
      </ConnectionBlock>

      <ConnectionBlock
        emoji="🤖"
        title="MetaTrader 5 / MQL5"
        subtitle="Bridge local"
        accent="violet"
      >
        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/60 bg-[#0A0E17] px-3 py-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">Estado del puente</p>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wide ${
              bridgeLive
                ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/35"
                : "bg-zinc-800/80 text-zinc-400 ring-1 ring-zinc-600/50"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${bridgeLive ? "bg-emerald-400" : "bg-zinc-500"}`} />
            {bridgeLive ? "Sincronizado" : "Desconectado"}
          </span>
        </div>
        <ConnField
          label="Nombre del bot"
          value={state.botName}
          onChange={(value) => patch({ botName: value, mt5BridgeSynced: false })}
          placeholder="Avizor Bot"
        />
        <ConnField
          label="Login MT5"
          value={state.mt5Login}
          onChange={(value) => patch({ mt5Login: value, mt5BridgeSynced: false })}
          mono
        />
        <ConnField
          label="Servidor"
          value={state.mt5Server}
          onChange={(value) => patch({ mt5Server: value, mt5BridgeSynced: false })}
          mono
          placeholder="ICMarketsSC-Demo"
        />
        <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-700/50 bg-[#0A0E17] px-3 py-2.5">
          <span className="text-sm text-zinc-200">Armar envío automático (paper primero)</span>
          <input
            type="checkbox"
            checked={state.autoEnabled}
            onChange={(event) => patch({ autoEnabled: event.target.checked })}
            className="h-4 w-4 accent-emerald-500"
          />
        </label>
        <a
          href={MQL5_BRIDGE_DOWNLOAD}
          download="AvizorBridge.ex5"
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#00FF66]/35 bg-[#00FF66]/10 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#00FF66] hover:bg-[#00FF66]/15"
        >
          <Download className="h-4 w-4" />
          Descargar Bot MQL5 (.ex5)
        </a>
        <button
          type="button"
          onClick={() =>
            patch({
              mt5BridgeSynced: Boolean(state.mt5Login.trim() && state.mt5Server.trim() && state.botName.trim()),
            })
          }
          className="mt-2 w-full rounded-md border border-slate-600 py-2 font-mono text-[10px] uppercase tracking-wide text-zinc-400 hover:border-sky-500/40 hover:text-sky-300"
        >
          Comprobar puente local
        </button>
        <p className="mt-3 text-xs leading-5 text-zinc-500">
          El bot de MQL5 se descarga e instala en MetaTrader para conectar de forma local con la web y automatizar las
          órdenes de los agentes de la IA.
        </p>
      </ConnectionBlock>
    </div>
  );
}

function ConnectionBlock({
  emoji,
  title,
  subtitle,
  accent,
  children,
}: {
  emoji: string;
  title: string;
  subtitle: string;
  accent: "emerald" | "sky" | "violet";
  children: ReactNode;
}) {
  const ring =
    accent === "emerald"
      ? "border-emerald-500/20"
      : accent === "sky"
        ? "border-sky-500/20"
        : "border-violet-500/25";
  return (
    <section
      className={`flex h-full flex-col rounded-xl border bg-[#0D1322] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] ${ring}`}
    >
      <div className="mb-4 border-b border-slate-800/80 pb-3">
        <p className="text-lg leading-none">{emoji}</p>
        <h2 className="mt-2 text-lg font-semibold text-white">{title}</h2>
        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">{subtitle}</p>
      </div>
      <div className="flex flex-1 flex-col gap-1">{children}</div>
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
    <label className="mt-2 block text-xs text-zinc-500">
      {label}
      <input
        type={secret ? "password" : "text"}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={`mt-1 w-full rounded-md border border-slate-700/70 bg-[#0A0E17] px-3 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-emerald-500/45 focus:ring-1 focus:ring-emerald-500/20 ${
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
        className="mt-1 w-full rounded-md border border-slate-700/70 bg-[#0A0E17] px-3 py-2 font-mono text-sm text-zinc-100 outline-none focus:border-sky-500/45"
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

function Panel({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#1F1F2E] bg-[#0A0A0F] p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
        <span className="text-[#00FF66]">{icon}</span>
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  secret,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  secret?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="mt-2 block text-xs text-zinc-500">
      {label}
      <input
        type={secret ? "password" : "text"}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded border border-[#1F1F2E] bg-[#050508] px-3 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-[#00FF66]/40"
      />
    </label>
  );
}
