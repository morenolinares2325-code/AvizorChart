"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { useDisplayTimeZone } from "@/hooks/useDisplayTimeZone";
import { formatDisplayClock, timeZoneShortLabel } from "@/lib/marketTimezone";
import { timeZoneDisplayLabel } from "@/lib/userPrivateProfile";

export function MarketClock() {
  const timeZone = useDisplayTimeZone();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const tzLabel = now ? timeZoneShortLabel(now, timeZone) : "";
  const place = timeZoneDisplayLabel(timeZone);

  return (
    <div
      className="hidden items-center gap-2 font-mono text-xs tabular-nums text-amber-100/80 lg:flex xl:text-[13px]"
      aria-live="polite"
      title={`Hora de referencia · ${timeZone}`}
    >
      <Clock className="h-4 w-4 text-amber-200/70" aria-hidden />
      <span className="max-w-[7rem] truncate tracking-wide text-amber-50/80">{place}</span>
      {tzLabel ? <span className="text-[11px] text-amber-200/50 xl:text-xs">{tzLabel}</span> : null}
      <span className="tabular-nums font-semibold text-white">
        {now ? formatDisplayClock(now, timeZone) : "--:--:--"}
      </span>
    </div>
  );
}
