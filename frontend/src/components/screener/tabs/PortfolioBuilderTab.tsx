"use client";

import { ScreenerScanShell } from "@/components/screener/ScreenerScanShell";
import { useScreenerScan } from "@/hooks/useScreenerScan";
import { EQUITY_UNIVERSE } from "@/lib/mockScreenerData";

export function PortfolioBuilderTab() {
  const scan = useScreenerScan(EQUITY_UNIVERSE, "portfolio");

  return (
    <ScreenerScanShell
      variant="portfolio"
      universe={EQUITY_UNIVERSE}
      filters={scan.draft}
      onFiltersChange={scan.setDraft}
      scanning={scan.scanning}
      onScan={scan.runScan}
      timeframe={scan.applied.timeframe}
      scanSummary={scan.scanSummary}
    />
  );
}
