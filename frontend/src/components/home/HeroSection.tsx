import { HeroAnimatedScene } from "@/components/home/HeroAnimatedScene";

export function HeroSection() {
  return (
    <section
      id="hero"
      className="relative min-h-[calc(100vh-3.5rem)] overflow-hidden border-b border-zinc-800/80 scroll-mt-14"
    >
      <HeroAnimatedScene />
    </section>
  );
}
