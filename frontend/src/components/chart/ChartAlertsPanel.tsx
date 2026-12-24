"use client";

import { Bell, ChevronDown, Mail, Send, Trash2, Volume2 } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  activeIndicatorOptions,
  buildCustomCondition,
  compareLabel,
  conditionsForIndicator,
  customConditionLabel,
  plotsForIndicator,
} from "@/components/chart/chartAlertConditions";
import { testChartAlert } from "@/components/chart/chartAlertEngine";
import { loadChartAlerts, loadNotifyDefaults, saveChartAlerts } from "@/components/chart/chartAlertStore";
import { puedeVigilarseEnServidor, trasladarAlServidor } from "@/lib/chartAlertBridge";
import {
  ALERTS_CHANGED_EVENT,
  type AlertChannel,
  type AlertCompare,
  type AlertSide,
  type ChartAlert,
} from "@/components/chart/chartAlertTypes";
import type { IndicatorSettingsMap } from "@/components/chart/chartIndicatorSettings";
import type { IndicatorId } from "@/components/chart/chartTypes";
import type { CandlePayload, ChartInterval } from "@/lib/marketApi";

interface ChartAlertsPanelProps {
  ticker: string;
  interval: ChartInterval;
  indicators: Set<IndicatorId>;
  settings: IndicatorSettingsMap;
  quote: CandlePayload | null;
}

function groupKey(ticker: string, interval: string) {
  return `${ticker}|${interval}`;
}

function groupAlerts(alerts: ChartAlert[], ticker: string, interval: ChartInterval) {
  const map = new Map<string, { ticker: string; interval: string; alerts: ChartAlert[] }>();
  for (const alert of alerts) {
    const key = groupKey(alert.ticker, alert.interval);
    const existing = map.get(key);
    if (existing) existing.alerts.push(alert);
    else map.set(key, { ticker: alert.ticker, interval: alert.interval, alerts: [alert] });
  }
  const current = groupKey(ticker.toUpperCase(), interval);
  return Array.from(map.values()).sort((a, b) => {
    const aKey = groupKey(a.ticker, a.interval);
    const bKey = groupKey(b.ticker, b.interval);
    if (aKey === current) return -1;
    if (bKey === current) return 1;
    return a.ticker.localeCompare(b.ticker) || a.interval.localeCompare(b.interval);
  });
}

export function ChartAlertsPanel({ ticker, interval, indicators, settings, quote }: ChartAlertsPanelProps) {
  const [alerts, setAlerts] = useState<ChartAlert[]>(() => loadChartAlerts());
  const defaults = useMemo(() => loadNotifyDefaults(), []);
  const activeIds = useMemo(() => Array.from(indicators), [indicators]);
  const options = useMemo(() => activeIndicatorOptions(activeIds), [activeIds]);
  const [indicatorId, setIndicatorId] = useState(options[0]?.id ?? "");
  const [side, setSide] = useState<AlertSide>("buy");
  const [mode, setMode] = useState<"preset" | "custom">("preset");
  const conditions = useMemo(() => conditionsForIndicator(indicatorId).filter((item) => item.side === side), [indicatorId, side]);
  const plots = useMemo(() => plotsForIndicator(indicatorId), [indicatorId]);
  const [conditionId, setConditionId] = useState(conditions[0]?.id ?? "");
  const [customPlot, setCustomPlot] = useState(plots[0]?.id ?? "");
  const [customCompare, setCustomCompare] = useState<AlertCompare>("below");
  const [customLevel, setCustomLevel] = useState(30);
  const [channels, setChannels] = useState<AlertChannel[]>(["screen"]);
  const [emailTo, setEmailTo] = useState(defaults.email);
  const [hint, setHint] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(true);
  const currentKey = `${ticker.toUpperCase()}|${interval}`;
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set([currentKey]));

  useEffect(() => {
    function refresh() {
      setAlerts(loadChartAlerts());
    }
    window.addEventListener(ALERTS_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(ALERTS_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    if (!options.some((item) => item.id === indicatorId)) {
      setIndicatorId(options[0]?.id ?? "");
    }
  }, [indicatorId, options]);

  useEffect(() => {
    if (!conditions.some((item) => item.id === conditionId)) {
      setConditionId(conditions[0]?.id ?? "");
    }
  }, [conditionId, conditions]);

  useEffect(() => {
    if (!plots.some((item) => item.id === customPlot)) {
      setCustomPlot(plots[0]?.id ?? "");
    }
  }, [customPlot, plots]);

  const groups = useMemo(() => groupAlerts(alerts, ticker, interval), [alerts, ticker, interval]);
  const selected = conditions.find((item) => item.id === conditionId);

  useEffect(() => {
    setOpenGroups((prev) => {
      if (prev.has(currentKey)) return prev;
      const next = new Set(prev);
      next.add(currentKey);
      return next;
    });
  }, [currentKey]);
  const customRule = {
    plot: customPlot,
    plotLabel: plots.find((item) => item.id === customPlot)?.label ?? customPlot,
    compare: customCompare,
    level: customLevel,
  };
  const customPreview = customPlot ? customConditionLabel(customRule, side) : "";

  function persist(next: ChartAlert[]) {
    setAlerts(next);
    saveChartAlerts(next);
  }

  function toggleChannel(channel: AlertChannel) {
    setChannels((current) =>
      current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel],
    );
  }

  async function createAlert() {
    if (!indicatorId) {
      setHint("Selecciona un indicador.");
      return;
    }
    if (channels.length === 0) {
      setHint("Elige al menos un canal.");
      return;
    }
    const custom = mode === "custom";
    if (custom && (!customPlot || !Number.isFinite(customLevel))) {
      setHint("Completa la regla personalizada (serie y nivel).");
      return;
    }
    if (!custom && !selected) {
      setHint("Selecciona una condición.");
      return;
    }
    const built = custom ? buildCustomCondition(side, customRule) : selected;
    if (!built) {
      return;
    }
    const alert: ChartAlert = {
      id: `al-${Date.now().toString(36)}`,
      ticker: ticker.toUpperCase(),
      interval,
      indicatorId,
      indicatorLabel: options.find((item) => item.id === indicatorId)?.label ?? indicatorId,
      conditionId: built.id,
      conditionLabel: built.label,
      side,
      custom: custom ? customRule : undefined,
      channels,
      telegramToken: "",
      telegramChat: "",
      emailTo,
      enabled: true,
      createdAt: Date.now(),
      lastFiredBar: null,
    };
    persist([alert, ...alerts]);

    // El gráfico sigue avisando al instante mientras lo estés mirando, pero
    // para que la alerta vigile con la página cerrada tiene que vivir en el
    // servidor. Si el indicador no es de los que el servidor calcula, se dice
    // claramente en vez de dejar creer que vigila.
    const remoto = channels.includes("telegram") || channels.includes("email");
    if (!remoto) {
      setHint("Alerta armada. Avisa en pantalla, en cada cierre de vela.");
      return;
    }

    setHint("Alerta armada. Registrando en el servidor…");
    const res = await trasladarAlServidor(alert);
    setHint(
      res.trasladada
        ? "Alerta armada y vigilada en el servidor: avisará aunque cierres el navegador."
        : res.motivo ?? "Alerta armada (solo en pantalla).",
    );
  }

  return (
    <div className="space-y-3">
      <p className="font-mono text-[10px] leading-4 text-zinc-500">
        Elige BUY o SELL y una regla sobre los indicadores de {ticker} · {interval}.
      </p>
      {options.length === 0 ? (
        <p className="rounded-md border border-[#38384a] bg-[#2e2e48] px-2 py-2 font-mono text-[10px] leading-4 text-zinc-400">
          Añade un indicador al gráfico (RSI, MACD, Supertrend…) para configurar alertas.
        </p>
      ) : (
        <div className="space-y-2 rounded-md border border-[#38384a] bg-[#2e2e48] p-2">
          <label className="block">
            <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Indicador activo</span>
            <select
              value={indicatorId}
              onChange={(event) => setIndicatorId(event.target.value)}
              className="h-8 w-full rounded border border-[#38384a] bg-[#3a3a5c] px-2 font-mono text-[11px] text-white outline-none"
            >
              {options.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} · {item.count} reglas
                </option>
              ))}
            </select>
          </label>
          <div>
            <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Señal</p>
            <div className="grid grid-cols-2 gap-1">
              <SideChip side="buy" active={side === "buy"} onClick={() => setSide("buy")} />
              <SideChip side="sell" active={side === "sell"} onClick={() => setSide("sell")} />
            </div>
          </div>
          <div>
            <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Regla</p>
            <div className="grid grid-cols-2 gap-1">
              <ModeChip label="Predefinida" on={mode === "preset"} onClick={() => setMode("preset")} />
              <ModeChip label="Personalizada" on={mode === "custom"} onClick={() => setMode("custom")} />
            </div>
          </div>
          {mode === "preset" ? (
            <label className="block">
              <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">
                Condición {side.toUpperCase()}
              </span>
              <select
                value={conditionId}
                onChange={(event) => setConditionId(event.target.value)}
                className="h-8 w-full rounded border border-[#38384a] bg-[#3a3a5c] px-2 font-mono text-[11px] text-white outline-none"
              >
                {conditions.length === 0 ? <option value="">Sin reglas para {side.toUpperCase()}</option> : null}
                {conditions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="space-y-1.5 rounded border border-[#2962ff]/25 bg-[#3a3a5c] p-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Cuando el valor…</p>
              <select
                value={customPlot}
                onChange={(event) => setCustomPlot(event.target.value)}
                className="h-8 w-full rounded border border-[#38384a] bg-[#2e2e48] px-2 font-mono text-[11px] text-white outline-none"
              >
                {plots.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-[1fr_4.5rem] gap-1.5">
                <select
                  value={customCompare}
                  onChange={(event) => setCustomCompare(event.target.value as AlertCompare)}
                  className="h-8 rounded border border-[#38384a] bg-[#2e2e48] px-2 font-mono text-[11px] text-white outline-none"
                >
                  <option value="below">{compareLabel("below")}</option>
                  <option value="above">{compareLabel("above")}</option>
                  <option value="cross_above">{compareLabel("cross_above")}</option>
                  <option value="cross_below">{compareLabel("cross_below")}</option>
                </select>
                <input
                  type="number"
                  step="0.1"
                  value={customLevel}
                  onChange={(event) => setCustomLevel(Number(event.target.value))}
                  className="h-8 rounded border border-[#38384a] bg-[#2e2e48] px-2 font-mono text-[11px] text-white outline-none"
                />
              </div>
              {customPreview ? (
                <p className={`font-mono text-[10px] leading-4 ${side === "buy" ? "text-[#C8CCF0]" : "text-red-300"}`}>
                  {customPreview}
                </p>
              ) : null}
            </div>
          )}
          <div>
            <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Canales</p>
            <div className="flex flex-wrap gap-1.5">
              <ChannelChip
                on={channels.includes("screen")}
                onClick={() => toggleChannel("screen")}
                icon={<Volume2 className="h-3 w-3" />}
                label="Pantalla"
              />
              <ChannelChip
                on={channels.includes("telegram")}
                onClick={() => toggleChannel("telegram")}
                icon={<Send className="h-3 w-3" />}
                label="Telegram"
              />
              <ChannelChip
                on={channels.includes("email")}
                onClick={() => toggleChannel("email")}
                icon={<Mail className="h-3 w-3" />}
                label="Email"
              />
            </div>
          </div>
          {channels.includes("telegram") ? (
            <p className="rounded-md bg-indigo-900/30 px-2 py-1.5 font-mono text-[10px] leading-4 text-indigo-300">
              🔔 Se enviará a tu chat personal de Telegram (bot del servidor). Configúralo en Ajustes → Telegram.
            </p>
          ) : null}
          {channels.includes("email") ? (
            <p className="rounded-md bg-indigo-900/30 px-2 py-1.5 font-mono text-[10px] leading-4 text-indigo-300">
              ✉ Se enviará al correo de tu cuenta.
            </p>
          ) : null}
          {(channels.includes("telegram") || channels.includes("email")) && !puedeVigilarseEnServidor({
            id: "", ticker, interval, indicatorId,
            indicatorLabel: options.find((item) => item.id === indicatorId)?.label ?? indicatorId,
            conditionId: "", conditionLabel: "", side,
            custom: mode === "custom" ? customRule : undefined,
            channels, telegramToken: "", telegramChat: "", emailTo: "",
            enabled: true, createdAt: 0, lastFiredBar: null,
          }) ? (
            <p className="rounded-md bg-amber-900/25 px-2 py-1.5 font-mono text-[10px] leading-4 text-amber-300">
              ⚠ El servidor no puede vigilar este indicador o temporalidad: esta alerta
              solo avisará mientras tengas la página abierta.
            </p>
          ) : null}
          <button
            type="button"
            onClick={createAlert}
            className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-[#C8CCF0]/30 bg-[#C8CCF0]/10 font-mono text-[11px] text-[#C8CCF0] hover:bg-[#C8CCF0]/16"
          >
            <Bell className="h-3.5 w-3.5" />
            Armar alerta
          </button>
          {hint ? <p className="font-mono text-[10px] leading-4 text-zinc-500">{hint}</p> : null}
        </div>
      )}
      <div className="overflow-hidden rounded-md border border-[#38384a] bg-[#2e2e48]">
        <button
          type="button"
          onClick={() => setListOpen((open) => !open)}
          className="flex h-8 w-full items-center justify-between gap-2 px-2"
        >
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">
            Activas · {alerts.length}
          </span>
          <ChevronDown className={`h-3 w-3 text-zinc-500 transition ${listOpen ? "rotate-180" : ""}`} />
        </button>
        {listOpen ? (
          <div className="space-y-1.5 border-t border-[#38384a] p-2">
            {alerts.length === 0 ? (
              <p className="font-mono text-[10px] text-zinc-600">Ninguna alerta armada.</p>
            ) : null}
            {groups.map((group) => {
              const key = groupKey(group.ticker, group.interval);
              const open = openGroups.has(key);
              const onChart = key === currentKey;
              return (
                <div key={key} className="overflow-hidden rounded border border-[#38384a]">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenGroups((current) => {
                        const next = new Set(current);
                        if (next.has(key)) next.delete(key);
                        else next.add(key);
                        return next;
                      })
                    }
                    className="flex h-7 w-full items-center gap-2 px-2"
                  >
                    <ChevronDown className={`h-3 w-3 shrink-0 text-zinc-500 transition ${open ? "rotate-180" : ""}`} />
                    <span className={`font-mono text-[11px] ${onChart ? "text-white" : "text-zinc-300"}`}>
                      {group.ticker}
                    </span>
                    <span className="rounded bg-[#38384a] px-1 py-px font-mono text-[9px] uppercase tracking-wide text-zinc-400">
                      {group.interval}
                    </span>
                    <span className="ml-auto font-mono text-[9px] text-zinc-600">{group.alerts.length}</span>
                  </button>
                  {open
                    ? group.alerts.map((alert) => (
                        <AlertCard
                          key={alert.id}
                          alert={alert}
                          quote={onChart ? quote : null}
                          settings={settings}
                          onToggle={() =>
                            persist(
                              alerts.map((item) => (item.id === alert.id ? { ...item, enabled: !item.enabled } : item)),
                            )
                          }
                          onRemove={() => persist(alerts.filter((item) => item.id !== alert.id))}
                        />
                      ))
                    : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AlertCard({
  alert,
  quote,
  settings,
  onToggle,
  onRemove,
}: {
  alert: ChartAlert;
  quote: CandlePayload | null;
  settings: IndicatorSettingsMap;
  onToggle: () => void;
  onRemove: () => void;
}) {
  return (
    <article className="border-t border-[#38384a] bg-[#3a3a5c] px-2 py-1.5">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onToggle}
          className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${alert.enabled ? "bg-[#C8CCF0]" : "bg-zinc-600"}`}
          title={alert.enabled ? "Desarmar" : "Armar"}
        />
        <div className="min-w-0 flex-1">
          <p className={`font-mono text-[11px] ${alert.side === "buy" ? "text-[#C8CCF0]" : "text-red-300"}`}>
            {alert.side.toUpperCase()} · {alert.indicatorLabel}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-zinc-300">
            {alert.ticker} · {alert.interval}
          </p>
          <p className="truncate font-mono text-[10px] text-zinc-400" title={alert.conditionLabel}>
            {alert.conditionLabel}
          </p>
          <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wide text-zinc-600">
            {alert.channels.join(" · ")}
          </p>
          {alert.lastError ? <p className="mt-0.5 font-mono text-[9px] text-amber-300">{alert.lastError}</p> : null}
        </div>
        <button
          type="button"
          title="Probar ahora"
          onClick={() => void testChartAlert(alert, quote, settings)}
          className="rounded p-0.5 text-zinc-500 hover:text-white"
        >
          <Volume2 className="h-3.5 w-3.5" />
        </button>
        <button type="button" title="Eliminar" onClick={onRemove} className="rounded p-0.5 text-zinc-600 hover:text-red-400">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
}

function SideChip({ side, active, onClick }: { side: AlertSide; active: boolean; onClick: () => void }) {
  const buy = side === "buy";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-8 rounded-md border font-mono text-[11px] ${
        active
          ? buy
            ? "border-[#C8CCF0]/40 bg-[#C8CCF0]/10 text-[#C8CCF0]"
            : "border-red-400/40 bg-red-400/10 text-red-300"
          : "border-[#38384a] text-zinc-500 hover:text-zinc-200"
      }`}
    >
      {side.toUpperCase()}
    </button>
  );
}

function ModeChip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-7 rounded-md border font-mono text-[10px] ${
        on ? "border-[#2962ff]/40 text-[#8ab4ff]" : "border-[#38384a] text-zinc-500 hover:text-zinc-200"
      }`}
    >
      {label}
    </button>
  );
}

function ChannelChip({
  on,
  onClick,
  icon,
  label,
}: {
  on: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 font-mono text-[10px] ${
        on ? "border-[#C8CCF0]/35 text-[#C8CCF0]" : "border-[#38384a] text-zinc-500 hover:text-zinc-200"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
  secret = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  secret?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-0.5 block font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">{label}</span>
      <input
        type={secret ? "password" : "text"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-7 w-full rounded border border-[#38384a] bg-[#3a3a5c] px-2 font-mono text-[11px] text-white outline-none"
      />
    </label>
  );
}
