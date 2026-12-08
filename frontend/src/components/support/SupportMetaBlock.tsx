import Link from "next/link";
import { LEGAL_LINKS, PLATFORM_BLURB } from "@/lib/footerContent";
import { TEXT_GOLD_HOVER } from "@/lib/uiClasses";

/** Blurb institucional y legal (debajo del panel de atención). */
export function SupportMetaBlock() {
  return (
    <div className="grid gap-8 border-t border-[#ddd8c4]/40 pt-6 md:grid-cols-[1.4fr_1fr]">
      <p className="text-sm leading-relaxed text-[#8a7a60]">{PLATFORM_BLURB}</p>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Legal</p>
        <ul className="mt-3 space-y-2 text-sm text-[#8a7a60]">
          {LEGAL_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={`hover:text-[#2a2418] ${TEXT_GOLD_HOVER}`}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
