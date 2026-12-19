"use client";

import type { ReactNode } from "react";
import { EquityFilterSidebar } from "@/components/screener/filters/EquityFilterSidebar";
import type { FilterVariant } from "@/lib/mockScreenerData";
import { countActiveSidebarFilters } from "@/lib/screenerUiFilters";
import type { ScreenerScanSummary } from "@/hooks/useScreenerScan";
import type { ScreenerFilters } from "@/lib/screenerEngine";

interface FilterAccordionProps {
  variant: FilterVariant;
  filters: ScreenerFilters;
  onChange: (next: ScreenerFilters) => void;
  scanning: boolean;
  onScan: () => void;
  previewCount: number;
  timeframe: ScreenerFilters["timeframe"];
  scanSummary: ScreenerScanSummary;
  headerExtra?: ReactNode;
}

export function FilterAccordion({
  variant,
  filters,
  onChange,
  scanning,
  onScan,
  previewCount,
  timeframe,
  scanSummary,
  headerExtra,
}: FilterAccordionProps) {
  const activeFilterCount = countActiveSidebarFilters(filters);

  return (
    <div className="h-full min-h-0">
    <EquityFilterSidebar
      variant={variant}
      filters={filters}
      onChange={onChange}
      scanning={scanning}
      onScan={onScan}
      activeFilterCount={activeFilterCount}
      previewCount={previewCount}
      timeframe={timeframe}
      scanSummary={scanSummary}
      headerExtra={headerExtra}
    />
    </div>
  );
}
