import dynamic from "next/dynamic";
import { HeroSection } from "@/components/home/HeroSection";
import { HomeScrollSpine } from "@/components/home/HomeScrollSpine";

// StorySections es enorme (699 líneas + sub-componentes): se carga después del hero
const StorySections = dynamic(
  () => import("@/components/home/StorySections").then((m) => m.StorySections),
  {
    ssr: false,
    loading: () => (
      <div className="h-32 w-full animate-pulse bg-[#2e2e48]/40" />
    ),
  },
);

export default function HomePage() {
  return (
    <>
      <HomeScrollSpine />
      <HeroSection />
      <StorySections />
    </>
  );
}
