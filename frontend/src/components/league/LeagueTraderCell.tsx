import {
  countryFlag,
  traderInitial,
  type LeagueGender,
} from "@/lib/tradingLeaguePlayers";

const genderRing: Record<LeagueGender, string> = {
  f: "ring-[#f472b6]/55",
  m: "ring-sky-400/55",
  nb: "ring-violet-400/55",
};

const genderBg: Record<LeagueGender, string> = {
  f: "bg-[#f472b6]/15 text-[#f9a8d4]",
  m: "bg-sky-500/15 text-sky-300",
  nb: "bg-violet-500/15 text-violet-300",
};

interface LeagueTraderCellProps {
  name: string;
  country: string;
  gender: LeagueGender;
  isYou?: boolean;
  compact?: boolean;
  /** Panel arena: más contraste sobre fondo oscuro */
  highContrast?: boolean;
}

export function LeagueTraderCell({
  name,
  country,
  gender,
  isYou,
  compact,
  highContrast,
}: LeagueTraderCellProps) {
  return (
    <span
      className={`flex items-center gap-2 font-medium ${highContrast ? "text-[13px] text-zinc-50" : "text-zinc-100"} ${compact ? "min-w-0" : ""}`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ring-1 ${genderBg[gender]} ${genderRing[gender]} ${isYou ? "ring-2 ring-amber-400/85" : ""}`}
        title={country}
        aria-hidden
      >
        {traderInitial(name)}
      </span>
      <span className={compact ? "min-w-0 truncate" : ""}>
        <span className="mr-1.5" aria-label={country}>
          {countryFlag(country)}
        </span>
        {isYou ? (
          <span
            className={
              highContrast
                ? "font-semibold uppercase tracking-wide text-amber-200"
                : "font-semibold text-amber-200"
            }
          >
            Tú
          </span>
        ) : (
          name
        )}
      </span>
    </span>
  );
}
