"use client";

import { useSearchParams } from "next/navigation";
import { EquityFilterPanel } from "@/components/screener/filters/EquityFilterPanel";
import { ScreenerScanResultsPane } from "@/components/screener/ScreenerScanResultsPane";
import { useScrollAfterScreenerScan } from "@/hooks/useScrollAfterScreenerScan";
import { useScreenerScan } from "@/hooks/useScreenerScan";
import { EQUITY_UNIVERSE } from "@/lib/mockScreenerData";
import { countActiveSidebarFilters } from "@/lib/screenerUiFilters";

export function StockScreenerTab() {
  const searchParams = useSearchParams();
  const restoreFromSession = searchParams.get("restore") === "1";
  const scan = useScreenerScan(EQUITY_UNIVERSE, "equity", { restoreFromSession });

  const activeFilterCount = countActiveSidebarFilters(scan.draft);
  const { scrollRef, triggerScan } = useScrollAfterScreenerScan(
    scan.runScan,
    scan.scanning,
    scan.hasScanned,
  );
  const resultsFocus = scan.hasScanned && !scan.scanning;

  return (
    <div className="flex h-full w-full min-h-0 flex-col overflow-hidden bg-[var(--panel)]">
      <div
        ref={scrollRef}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth"
      >
        <EquityFilterPanel
          variant="equity"
          filters={scan.draft}
          onChange={scan.setDraft}
          scanning={scan.scanning}
          onScan={triggerScan}
          activeFilterCount={activeFilterCount}
          previewCount={scan.previewCount}
          scanSummary={scan.scanSummary}
          postScanFocus={resultsFocus}
        />

        <ScreenerScanResultsPane
          scanSummary={scan.scanSummary}
          scanning={scan.scanning}
          hasScanned={scan.hasScanned}
          rows={scan.ranked}
          selected={scan.selected}
          onToggle={scan.toggle}
          onToggleAll={scan.toggleAll}
          cupo={scan.cupo}
          onMarkTop={scan.markTop}
          meta={scan.meta}
          tableFocus={resultsFocus}
        />
      </div>
    </div>
  );
}
