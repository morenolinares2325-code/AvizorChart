"use client";

import { useEffect, useMemo, useState } from "react";
import { CarteraAssetDetailDrawer } from "@/components/cartera/CarteraAssetDetailDrawer";
import { CarteraListSelector } from "@/components/cartera/CarteraListSelector";
import {
  CarteraTableColumnsPanel,
  useCarteraTableColumns,
} from "@/components/cartera/CarteraTableColumnsPanel";
import { CarteraTickerGrid } from "@/components/cartera/CarteraTickerGrid";
import { buildCarteraRow } from "@/lib/carteraRowModel";
import { searchUniverse } from "@/lib/mockScreenerData";
import {
  newPortfolio,
  type ListCategory,
  type UserPortfolio,
} from "@/lib/userPortfolios";

interface PortfolioDeskProps {
  portfolios: UserPortfolio[];
  onChange: (next: UserPortfolio[]) => void;
}

export function PortfolioDesk({ portfolios, onChange }: PortfolioDeskProps) {
  const [activeId, setActiveId] = useState(portfolios[0]?.id ?? "");
  const [draft, setDraft] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [detailTicker, setDetailTicker] = useState<string | null>(null);
  const [tableColumns, setTableColumns] = useCarteraTableColumns();

  const active = portfolios.find((item) => item.id === activeId) ?? portfolios[0] ?? null;
  const suggestions = useMemo(() => searchUniverse(draft), [draft]);

  const rows = useMemo(
    () => (active?.tickers ?? []).map((ticker) => buildCarteraRow(ticker)),
    [active?.tickers],
  );

  const detailRow = useMemo(
    () => rows.find((row) => row.ticker === detailTicker) ?? null,
    [detailTicker, rows],
  );

  useEffect(() => {
    if (!portfolios.some((item) => item.id === activeId) && portfolios[0]) {
      setActiveId(portfolios[0].id);
    }
  }, [activeId, portfolios]);

  useEffect(() => {
    if (detailTicker && !active?.tickers.includes(detailTicker)) {
      setDetailTicker(null);
    }
  }, [active?.tickers, detailTicker]);

  function patchList(id: string, partial: Partial<UserPortfolio>) {
    onChange(portfolios.map((item) => (item.id === id ? { ...item, ...partial } : item)));
  }

  function addTicker(raw: string) {
    if (!active) {
      return;
    }
    const ticker = raw.trim().toUpperCase();
    if (!ticker || active.tickers.includes(ticker)) {
      setDraft("");
      return;
    }
    patchList(active.id, { tickers: [...active.tickers, ticker] });
    setDraft("");
  }

  function removeTicker(ticker: string) {
    if (!active) {
      return;
    }
    patchList(active.id, {
      tickers: active.tickers.filter((item) => item !== ticker),
    });
    if (detailTicker === ticker) {
      setDetailTicker(null);
    }
  }

  function createList(category: ListCategory) {
    const next = newPortfolio(category);
    onChange([...portfolios, next]);
    setActiveId(next.id);
  }

  function deleteList(id: string) {
    const next = portfolios.filter((item) => item.id !== id);
    onChange(next);
    setDeleteConfirmId(null);
    setActiveId(next[0]?.id ?? "");
    setDetailTicker(null);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <CarteraListSelector
        lists={portfolios}
        activeId={activeId}
        onSelect={setActiveId}
        onRename={(id, name) => patchList(id, { name })}
        onDelete={deleteList}
        onCreate={createList}
        deleteConfirmId={deleteConfirmId}
        onRequestDelete={setDeleteConfirmId}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
        <div className="flex shrink-0 items-center gap-2">
          <form
            className="relative min-w-0 flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              addTicker(draft);
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Añadir a la lista · ticker o nombre…"
              className="h-9 w-full rounded-md border border-slate-800 bg-[#0D1322] px-3 font-mono text-xs text-white outline-none placeholder:text-zinc-600 focus:border-accent-500/40"
            />
          {suggestions.length > 0 ? (
            <ul className="absolute z-20 mt-1 max-h-48 w-full overflow-auto rounded-md border border-slate-800 bg-[#0D1322] shadow-xl">
              {suggestions.map((asset) => (
                <li key={asset.ticker}>
                  <button
                    type="button"
                    onClick={() => addTicker(asset.ticker)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-white/[0.04]"
                  >
                    <span className="font-mono text-sm text-white">{asset.ticker}</span>
                    <span className="truncate pl-3 text-xs text-zinc-500">{asset.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          </form>
          <CarteraTableColumnsPanel prefs={tableColumns} onChange={setTableColumns} />
        </div>

        <CarteraTickerGrid
          rows={rows}
          selectedTicker={detailTicker}
          onSelectRow={setDetailTicker}
          onRemoveTicker={removeTicker}
          columns={tableColumns}
        />
      </div>

      <CarteraAssetDetailDrawer row={detailRow} onClose={() => setDetailTicker(null)} />
    </div>
  );
}
