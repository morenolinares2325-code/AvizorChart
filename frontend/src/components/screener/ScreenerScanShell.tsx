"use client";

import type { ReactNode } from "react";
import { useMemo } from "react";
import { FilterAccordion } from "@/components/screener/filters/FilterAccordion";
import type { ScreenerScanSummary } from "@/hooks/useScreenerScan";
import type { FilterVariant, UniverseAsset } from "@/lib/mockScreenerData";
import { filterUniverse, type ScreenerFilters } from "@/lib/screenerEngine";

interface ScreenerScanShellProps {
  variant: FilterVariant;
  universe: UniverseAsset[];
  filters: ScreenerFilters;
  onFiltersChange: (filters: ScreenerFilters) => void;
  scanning: boolean;
  onScan: () => void;
  timeframe: ScreenerFilters["timeframe"];
  headerExtra?: ReactNode;
  scanSummary: ScreenerScanSummary;
}

export function ScreenerScanShell({
  variant,
  universe,
  filters,
  onFiltersChange,
  scanning,
  onScan,
  timeframe,
  headerExtra,
  scanSummary,
}: ScreenerScanShellProps) {
  const previewCount = useMemo(
    () => filterUniverse(universe, filters, variant).length,
    [universe, filters, variant],
  );

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden rounded-lg border border-[#ddd8c4]/50 bg-[var(--background)] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <FilterAccordion
        variant={variant}
        filters={filters}
        onChange={onFiltersChange}
        scanning={scanning}
        onScan={onScan}
        previewCount={previewCount}
        timeframe={timeframe}
        scanSummary={scanSummary}
        headerExtra={headerExtra}
      />
    </div>
  );
}
