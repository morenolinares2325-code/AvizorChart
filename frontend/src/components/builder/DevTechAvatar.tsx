import { DEV_TECH } from "@/components/builder/devTechAssist";

export function DevTechAvatar({
  size = 44,
  glow = false,
}: {
  size?: number;
  glow?: boolean;
}) {
  return (
    <span
      className={`relative inline-flex shrink-0 overflow-hidden rounded-full border border-[#2962ff]/50 bg-[var(--panel)] ${
        glow ? "ring-2 ring-[#2962ff]/70 shadow-[0_0_18px_rgba(41,98,255,0.35)]" : ""
      }`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={DEV_TECH.avatar}
        alt=""
        width={size}
        height={size}
        className="h-full w-full object-cover object-top"
      />
      <span className="absolute bottom-0.5 right-0.5 h-2 w-2 rounded-full border border-[#0b0e14] bg-[#0ecb81]" />
    </span>
  );
}
