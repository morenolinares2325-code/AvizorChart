import { HeroSection } from "@/components/home/HeroSection";
import { HomeScrollSpine } from "@/components/home/HomeScrollSpine";
import { StorySections } from "@/components/home/StorySections";

export default function HomePage() {
  return (
    <>
      <HomeScrollSpine />
      <HeroSection />
      <StorySections />
    </>
  );
}
