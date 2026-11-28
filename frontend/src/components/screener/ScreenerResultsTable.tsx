"use client";

import type { ReactNode } from "react";
import { ScreenerAssetRowActions } from "@/components/screener/ScreenerAssetRowActions";
import {
  ChangeCell,
  ScoreBar,
  SqueezeBadge,
  SupertrendBadge,
  TimingBadge,
  formatPrice,
  thClass,
} from "@/components/screener/screenerUi";
import { patternLabel, type UniverseAsset } from "@/lib/mockScreenerData";
import type { CupoSize } from "@/lib/screenerEngine";

interface ScreenerResultsTableProps {
  rows: UniverseAsset[];
  selected: string[];
  onToggle: (ticker: string) => void;
  onToggleAll: () => void;
  scanning: boolean;
  emptyLabel: string;
  cupo: CupoSize;
  onMarkTop: (cupo: CupoSize) => void;
  extraHead?: ReactNode;
  extraCell?: (asset: UniverseAsset) => ReactNode;
}

export function ScreenerResultsTable({
  rows,
  selected,
  onToggle,
  onToggleAll,
  scanning,
  emptyLabel,
  cupo,
  onMarkTop,
  extraHead,
  extraCell,
}: ScreenerResultsTableProps) {
  const allChecked = rows.length > 0 && selected.length === rows.length;
  const extraCount = extraHead ? 1 : 0;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#6e6ea8]/60 px-3 py-2.5">
        <p className="font-mono text-xs tabular-nums text-zinc-300">
          Seleccionadas:{" "}
          <span className="text-accent-400">{selected.length}</span> activos
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[11px] uppercase tracking-wider text-zinc-500">
            Marcar top
            <select
              value={cupo}
              onChange={(event) => onMarkTop(Number(event.target.value) as CupoSize)}
              className="ml-2 rounded-md border border-[#6e6ea8]/60 bg-[#2e2e48] px-2 py-1 font-mono text-xs text-zinc-100"
            >
              <option value={1}>Top 1</option>
              <option value={5}>Top 5</option>
              <option value={10}>Top 10</option>
              <option value={20}>Top 20</option>
            </select>
          </label>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-auto">
        {scanning ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#2e2e48]/70 backdrop-blur-sm">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent-400">
              Escaneando universo…
            </p>
          </div>
        ) : null}
        <table className="min-w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-[#2e2e48] shadow-[0_1px_0_rgba(255,255,255,0.06)]">
            <tr>
              <th className={`${thClass} w-10`}>
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={onToggleAll}
                  aria-label="Seleccionar todas"
                  className="accent-accent-500"
                />
              </th>
              <th className={thClass}>Ticker</th>
              <th className={thClass}>Evento · Contexto</th>
              <th className={thClass}>Score</th>
              <th className={thClass}>Precio</th>
              <th className={thClass}>Cambio</th>
              {extraHead}
              <th className={thClass}>Supertrend</th>
              <th className={thClass}>Squeeze</th>
              <th className={thClass}>Figura</th>
              <th className={thClass}>R:B</th>
              <th className={`${thClass} min-w-[14rem]`}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((asset) => {
              const checked = selected.includes(asset.ticker);
              return (
                <tr
                  key={asset.ticker}
                  className={`border-t border-[#6e6ea8]/60/50 transition-colors hover:bg-zinc-800/40 ${
                    checked ? "bg-accent-950/20" : "bg-[#2e2e48]/40"
                  }`}
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggle(asset.ticker)}
                      aria-label={`Seleccionar ${asset.ticker}`}
                      className="accent-accent-500"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-mono font-semibold tabular-nums text-zinc-100">
                      {asset.ticker}
                    </p>
                    <p className="text-[11px] text-zinc-500">{asset.name}</p>
                  </td>
                  <td className="px-3 py-2">
                    <TimingBadge timing={asset.timing} />
                  </td>
                  <td className="px-3 py-2">
                    <ScoreBar score={asset.score} />
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums text-zinc-200">
                    {formatPrice(asset.last)}
                  </td>
                  <td className="px-3 py-2">
                    <ChangeCell value={asset.changePct} />
                  </td>
                  {extraCell ? extraCell(asset) : null}
                  <td className="px-3 py-2">
                    <SupertrendBadge state={asset.supertrend} />
                  </td>
                  <td className="px-3 py-2">
                    <SqueezeBadge state={asset.squeeze} />
                  </td>
                  <td className="px-3 py-2 text-[11px] text-zinc-400">
                    {patternLabel(asset.pattern)}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums text-zinc-300">
                    1:{asset.setupRR.toFixed(1)}
                  </td>
                  <td className="px-3 py-2">
                    <ScreenerAssetRowActions ticker={asset.ticker} />
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && !scanning ? (
              <tr>
                <td colSpan={11 + extraCount} className="px-3 py-8 text-center text-zinc-500">
                  {emptyLabel}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
