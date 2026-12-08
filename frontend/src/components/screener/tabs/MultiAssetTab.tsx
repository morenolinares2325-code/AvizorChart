"use client";

import { useSearchParams } from "next/navigation";
import { EquityFilterPanel } from "@/components/screener/filters/EquityFilterPanel";
import { ScreenerScanResultsPane } from "@/components/screener/ScreenerScanResultsPane";
import { useScrollAfterScreenerScan } from "@/hooks/useScrollAfterScreenerScan";
import { useScreenerScan } from "@/hooks/useScreenerScan";
import { MULTI_UNIVERSE } from "@/lib/mockScreenerData";
import { MULTI_CATALOG_STATS } from "@/lib/multiScreenerUniverse";
import { countActiveSidebarFilters } from "@/lib/screenerUiFilters";

export function MultiAssetTab() {
  const searchParams = useSearchParams();
  const restoreFromSession = searchParams.get("restore") === "1";
  const scan = useScreenerScan(MULTI_UNIVERSE, "multi", { restoreFromSession });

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
          variant="multi"
          filters={scan.draft}
          onChange={scan.setDraft}
          scanning={scan.scanning}
          onScan={triggerScan}
          activeFilterCount={activeFilterCount}
          previewCount={scan.previewCount}
          scanSummary={scan.scanSummary}
          postScanFocus={resultsFocus}
          headerExtra={
            <span className="rounded-md border border-[#ddd8c4]/50 bg-white/[0.03] px-2 py-1 text-[10px] text-zinc-500">
              {MULTI_CATALOG_STATS.forex} FX · {MULTI_CATALOG_STATS.crypto} cripto · índices · metales
            </span>
          }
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
