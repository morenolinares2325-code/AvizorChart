"use client";

import { SliderInput } from "@/components/screener/filters/SliderInput";
import { inputClass } from "@/components/screener/filters/filterUi";
import {
  parseAccountBalanceUsd,
  type AccountMode,
  type AccountRiskCaps,
  type ScreenerFilters,
} from "@/lib/screenerEngine";

const MODES: { id: AccountMode; label: string; hintPersonal: string; hintFunded: string }[] = [
  {
    id: "personal",
    label: "Personal",
    hintPersonal: "Cuenta propia: solo R:B, riesgo por trade y posiciones. Sin reglas de fondeo.",
    hintFunded: "",
  },
  {
    id: "funded",
    label: "Fondeo",
    hintPersonal: "",
    hintFunded: "Reglas de la prop firm: drawdown total, diario y techo de ganancia.",
  },
];

interface AccountRiskPanelProps {
  accountMode: AccountMode;
  personalAccountBalance: string;
  fundedAccountBalance: string;
  personalRisk: AccountRiskCaps;
  fundedRisk: AccountRiskCaps;
  onChange: (
    patch: Pick<
      ScreenerFilters,
      | "accountMode"
      | "personalAccountBalance"
      | "fundedAccountBalance"
      | "personalRisk"
      | "fundedRisk"
    >,
  ) => void;
}

function fundedRulesCount(caps: AccountRiskCaps): number {
  let n = 0;
  if (caps.enforceTotalDrawdown) n += 1;
  if (caps.enforceDailyDrawdown) n += 1;
  if (caps.enforceMaxProfit) n += 1;
  return n;
}

function formatUsdPreview(raw: string): string | null {
  const n = parseAccountBalanceUsd(raw);
  if (n == null) return null;
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

export function AccountRiskPanel({
  accountMode,
  personalAccountBalance,
  fundedAccountBalance,
  personalRisk,
  fundedRisk,
  onChange,
}: AccountRiskPanelProps) {
  function patchFunded(next: AccountRiskCaps) {
    onChange({
      accountMode,
      personalAccountBalance,
      fundedAccountBalance,
      personalRisk,
      fundedRisk: next,
    });
  }

  const balanceRaw =
    accountMode === "funded" ? fundedAccountBalance : personalAccountBalance;
  const balancePreview = formatUsdPreview(balanceRaw);
  const riskPerTradeHint =
    balancePreview && parseAccountBalanceUsd(balanceRaw) != null
      ? ` · 1% ≈ ${formatUsdPreview(String(parseAccountBalanceUsd(balanceRaw)! * 0.01))}`
      : "";

  const fundedRules = fundedRulesCount(fundedRisk);
  const hint =
    accountMode === "personal"
      ? MODES.find((m) => m.id === "personal")!.hintPersonal
      : MODES.find((m) => m.id === "funded")!.hintFunded;

  function setBalance(value: string) {
    if (accountMode === "funded") {
      onChange({
        accountMode,
        personalAccountBalance,
        fundedAccountBalance: value,
        personalRisk,
        fundedRisk,
      });
    } else {
      onChange({
        accountMode,
        personalAccountBalance: value,
        fundedAccountBalance,
        personalRisk,
        fundedRisk,
      });
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex rounded-md border border-[#ddd8c4]/80 bg-[var(--panel)] p-0.5">
        {MODES.map((mode) => {
          const active = accountMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() =>
                onChange({
                  accountMode: mode.id,
                  personalAccountBalance,
                  fundedAccountBalance,
                  personalRisk,
                  fundedRisk,
                })
              }
              className={`relative flex flex-1 flex-col items-center justify-center rounded-sm px-2 py-1.5 transition-colors ${
                active
                  ? "bg-emerald-100 text-emerald-700 shadow-inner"
                  : "text-zinc-500 hover:bg-[#ddd8c4]/60 hover:text-[#8a7a60]"
              }`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wide">{mode.label}</span>
              {mode.id === "funded" ? (
                fundedRules > 0 ? (
                  <span
                    className={`mt-0.5 text-[8px] font-mono tabular-nums ${
                      active ? "text-emerald-700" : "text-zinc-600"
                    }`}
                  >
                    {fundedRules} regla{fundedRules === 1 ? "" : "s"}
                  </span>
                ) : (
                  <span className="mt-0.5 text-[8px] text-zinc-600">sin límites</span>
                )
              ) : (
                <span className="mt-0.5 text-[8px] text-zinc-600">estándar</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="rounded-md border border-[#ddd8c4]/50 bg-[var(--panel)]/50 px-2.5 py-2">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="text-[10px] uppercase text-zinc-500">Cuenta · saldo</p>
          {balancePreview ? (
            <span className="font-mono text-[10px] tabular-nums text-emerald-700">{balancePreview}</span>
          ) : (
            <span className="text-[10px] text-zinc-600">—</span>
          )}
        </div>
        <div className="relative">
          <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 font-mono text-[10px] text-zinc-600">
            $
          </span>
          <input
            type="text"
            inputMode="decimal"
            value={balanceRaw}
            onChange={(event) => setBalance(event.target.value)}
            placeholder={accountMode === "funded" ? "100000" : "10000"}
            className={`${inputClass} pl-5 py-1 text-[11px]`}
            aria-label={`Saldo cuenta ${accountMode === "funded" ? "fondeo" : "personal"}`}
          />
        </div>
        <p className="mt-1 text-[9px] leading-relaxed text-zinc-600">
          Equity en USD de esta cuenta{accountMode === "funded" ? " de fondeo" : " personal"}.
          {riskPerTradeHint}
        </p>
      </div>

      <p className="text-[10px] leading-relaxed text-zinc-600">{hint}</p>

      {accountMode === "funded" ? (
        <>
          <div className="space-y-3 rounded-md border border-[#ddd8c4]/50 bg-[var(--panel)]/50 px-2.5 py-2.5">
            <SliderInput
              label="Drawdown máximo total"
              value={fundedRisk.maxDrawdownPct}
              min={1}
              max={20}
              step={0.5}
              valueSuffix="%"
              enabled={fundedRisk.enforceTotalDrawdown}
              onEnabledChange={(enforceTotalDrawdown) =>
                patchFunded({ ...fundedRisk, enforceTotalDrawdown })
              }
              onChange={(maxDrawdownPct) => patchFunded({ ...fundedRisk, maxDrawdownPct })}
            />
            <SliderInput
              label="Drawdown máximo diario"
              value={fundedRisk.maxDailyDrawdownPct}
              min={0.5}
              max={10}
              step={0.5}
              valueSuffix="%"
              enabled={fundedRisk.enforceDailyDrawdown}
              onEnabledChange={(enforceDailyDrawdown) =>
                patchFunded({ ...fundedRisk, enforceDailyDrawdown })
              }
              onChange={(maxDailyDrawdownPct) =>
                patchFunded({ ...fundedRisk, maxDailyDrawdownPct })
              }
            />
            <SliderInput
              label="Ganancia máxima (objetivo)"
              value={fundedRisk.maxProfitPct}
              min={2}
              max={20}
              step={0.5}
              valueSuffix="%"
              enabled={fundedRisk.enforceMaxProfit}
              onEnabledChange={(enforceMaxProfit) => patchFunded({ ...fundedRisk, enforceMaxProfit })}
              onChange={(maxProfitPct) => patchFunded({ ...fundedRisk, maxProfitPct })}
            />
          </div>
          <p className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] leading-4 text-amber-400">
            Fondeo activo: la Mesa respeta drawdown y techo de beneficio al dimensionar posición y TP.
          </p>
        </>
      ) : null}
    </div>
  );
}
