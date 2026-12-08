import { HeroAnimatedScene } from "@/components/home/HeroAnimatedScene";

export function HeroSection() {
  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b border-[#ddd8c4]/50 scroll-mt-[4.5rem] market-glow" style={{ minHeight: "max(500px, calc(100vh - 4.5rem))" }}
    >
      <HeroAnimatedScene />
    </section>
  );
}
