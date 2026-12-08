"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ScreenerTabs } from "@/components/screener/ScreenerTabs";
import { DirectSearchTab } from "@/components/screener/tabs/DirectSearchTab";
import { MultiAssetTab } from "@/components/screener/tabs/MultiAssetTab";
import { StockScreenerTab } from "@/components/screener/tabs/StockScreenerTab";
import { SCREENER_TABS, type ScreenerTabId } from "@/lib/mockScreenerData";
import { PL_IMMERSIVE } from "@/lib/immersiveChrome";

export function ScreenerWorkspace() {
  const searchParams = useSearchParams();
  const mesaTicker = searchParams.get("ticker")?.trim() ?? "";
  const mesaDeepLink = searchParams.get("run") === "1" && Boolean(mesaTicker);
  const tabFromUrl = searchParams.get("tab");
  const initialTab: ScreenerTabId = mesaDeepLink
    ? "direct"
    : tabFromUrl === "stocks" || tabFromUrl === "multi" || tabFromUrl === "direct"
      ? tabFromUrl
      : "direct";
  const [tab, setTab] = useState<ScreenerTabId>(initialTab);

  useEffect(() => {
    if (mesaDeepLink) {
      setTab("direct");
      return;
    }
    if (tabFromUrl === "stocks" || tabFromUrl === "multi" || tabFromUrl === "direct") {
      setTab(tabFromUrl);
    }
  }, [tabFromUrl, mesaDeepLink]);
  const activeMeta = SCREENER_TABS.find((item) => item.id === tab);
  const headerTitle = mesaDeepLink
    ? `Mesa · ${searchParams.get("ticker")!.trim().toUpperCase()}`
    : (activeMeta?.title ?? "Cribado cuantitativo");

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Barra de tabs superior */}
      <div className="shrink-0 border-b border-[#ddd8c4]/50 bg-[var(--background)]">
        <div className={`flex items-center gap-3 py-2 pr-4 ${PL_IMMERSIVE}`}>
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-accent-500/70">
            {mesaDeepLink ? "Mesa de agentes" : "Screener · Avizor"}
          </span>
          <span className="text-zinc-700">|</span>
          <span className="text-xs text-zinc-400">{headerTitle}</span>
        </div>
        {mesaDeepLink ? null : (
          <div
            className={`border-t border-[#ddd8c4]/50 bg-[radial-gradient(ellipse_90%_80%_at_50%_0%,rgba(251,191,36,0.08),transparent_55%)] py-4 sm:py-5 ${PL_IMMERSIVE} pr-4`}
          >
            <ScreenerTabs active={tab} onChange={setTab} />
          </div>
        )}
      </div>

      {/* Contenido principal full-screen */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {mesaDeepLink || tab === "direct" ? (
          <DirectSearchTab
            key={mesaDeepLink ? mesaTicker : "direct"}
            deepLinkTicker={mesaTicker}
            deepLinkAutoRun={mesaDeepLink}
          />
        ) : null}
        {!mesaDeepLink && tab === "stocks" ? <StockScreenerTab /> : null}
        {!mesaDeepLink && tab === "multi" ? <MultiAssetTab /> : null}
      </div>
    </div>
  );
}
