"use client";

import { X } from "lucide-react";
import { BuilderIndicatorList } from "@/components/builder/BuilderIndicatorList";
import type { CustomIndicatorRecord } from "@/lib/customIndicatorsLibrary";

interface BuilderLibraryPanelProps {
  open: boolean;
  onClose: () => void;
  items: CustomIndicatorRecord[];
  selectedKey: string | null;
  onSelect: (record: CustomIndicatorRecord) => void;
  onRefresh: () => void;
  onActivate: (record: CustomIndicatorRecord) => void;
  busy: boolean;
}

export function BuilderLibraryPanel({
  open,
  onClose,
  items,
  selectedKey,
  onSelect,
  onRefresh,
  onActivate,
  busy,
}: BuilderLibraryPanelProps) {
  if (!open) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        aria-label="Cerrar biblioteca"
        className="fixed inset-0 z-40 bg-black/50"
        onClick={onClose}
      />
      <aside
        className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-[#ddd8c4] bg-[var(--panel)] shadow-2xl"
        aria-label="Biblioteca de indicadores"
      >
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#ddd8c4] px-4 py-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#848e9c]">Biblioteca personal</p>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[#ddd8c4] p-1.5 text-[#848e9c] hover:text-[#2a2418]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <BuilderIndicatorList
            items={items}
            selectedKey={selectedKey}
            busy={busy}
            onSelect={(record) => {
              onSelect(record);
              onClose();
            }}
            onActivate={onActivate}
            onRefresh={onRefresh}
          />
        </div>
        <footer className="shrink-0 border-t border-[#ddd8c4] px-4 py-2 font-mono text-[10px] text-[#848e9c]">
          {items.length} indicadores en biblioteca
        </footer>
      </aside>
    </>
  );
}
