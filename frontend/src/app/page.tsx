import dynamic from "next/dynamic";
import { HeroSection } from "@/components/home/HeroSection";
import { HomeScrollSpine } from "@/components/home/HomeScrollSpine";

// StorySections es enorme: se carga después del hero con ssr:false
// Fondo idéntico al de MacroPulse para evitar el espacio en blanco entre el globo y los paneles
const StorySections = dynamic(
  () => import("@/components/home/StorySections").then((m) => m.StorySections),
  {
    ssr: false,
    loading: () => (
      <div
        style={{
          background: "linear-gradient(160deg,#040812 0%,#070e1e 60%,#040810 100%)",
          minHeight: "4px",
        }}
      />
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
