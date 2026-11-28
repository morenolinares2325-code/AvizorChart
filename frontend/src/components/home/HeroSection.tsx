import { HeroAnimatedScene } from "@/components/home/HeroAnimatedScene";

export function HeroSection() {
  return (
    <section
      id="hero"
      className="relative min-h-[calc(100vh-4.5rem)] overflow-hidden border-b border-[#6e6ea8]/50 scroll-mt-[4.5rem] market-glow"
    >
      <HeroAnimatedScene />
    </section>
  );
}
