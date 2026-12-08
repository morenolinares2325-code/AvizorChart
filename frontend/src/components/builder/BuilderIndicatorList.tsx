"use client";

import { Trash2, Zap } from "lucide-react";
import { removeCustomIndicator, type CustomIndicatorRecord } from "@/lib/customIndicatorsLibrary";
import { removeSavedScript } from "@/lib/scriptLibrary";

function formatDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat("es-ES", { dateStyle: "short", timeStyle: "short" }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

export function indicatorRecordKey(record: CustomIndicatorRecord): string {
  return `${record.fechaCreacion}-${record.nombre}`;
}

interface BuilderIndicatorListProps {
  items: CustomIndicatorRecord[];
  selectedKey: string | null;
  busy: boolean;
  compact?: boolean;
  onSelect: (record: CustomIndicatorRecord) => void;
  onActivate: (record: CustomIndicatorRecord) => void;
  onRefresh: () => void;
}

export function BuilderIndicatorList({
  items,
  selectedKey,
  busy,
  compact = false,
  onSelect,
  onActivate,
  onRefresh,
}: BuilderIndicatorListProps) {
  function onDelete(record: CustomIndicatorRecord, event: React.MouseEvent) {
    event.stopPropagation();
    removeCustomIndicator(record.fechaCreacion, record.nombre);
    if (record.scriptId) {
      removeSavedScript(record.scriptId);
    }
    onRefresh();
  }

  if (items.length === 0) {
    return (
      <p className="px-2 py-3 font-mono text-[11px] leading-relaxed text-[#848e9c]">
        Compila un script para verlo aquí. Podrás elegirlo y editarlo.
      </p>
    );
  }

  return (
    <ul className={`space-y-1.5 ${compact ? "p-2" : "p-2 pr-1"}`}>
      {items.map((item) => {
        const key = indicatorRecordKey(item);
        const selected = selectedKey === key;
        return (
          <li key={key}>
            <div
              className={`w-full rounded-md border px-2.5 py-2 transition ${
                selected
                  ? "border-[#2962ff]/60 bg-[#2962ff]/15"
                  : "border-[#1e222d] bg-black/25 hover:border-[#848e9c]/40 hover:bg-black/40"
              }`}
            >
              <button type="button" onClick={() => onSelect(item)} className="w-full text-left">
                <p className="truncate font-mono text-[12px] font-semibold text-[#2a2418]">{item.nombre}</p>
                <p className="mt-0.5 truncate font-mono text-[9px] text-[#848e9c]">{formatDate(item.fechaCreacion)}</p>
                {item.activo ? (
                  <span className="mt-1 inline-block font-mono text-[9px] uppercase tracking-wider text-[#0ecb81]">
                    Activo
                  </span>
                ) : null}
              </button>
              {!compact ? (
                <div className="mt-1.5 flex gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onActivate(item)}
                    className="inline-flex items-center gap-1 rounded border border-[#2962ff]/40 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#2962ff] hover:bg-[#2962ff]/10 disabled:opacity-50"
                  >
                    <Zap className="h-3 w-3" />
                    Activar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={(event) => onDelete(item, event)}
                    className="inline-flex items-center gap-1 rounded border border-[#f6465d]/35 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#f6465d] hover:bg-[#f6465d]/10 disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
