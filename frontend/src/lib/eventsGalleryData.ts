export type EventGallerySlide = {
  id: string;
  src: string;
  title: string;
  caption: string;
  tag: "Expo" | "Patrocinio" | "Marca" | "Wall Street";
};

export const EVENT_GALLERY_SLIDES: EventGallerySlide[] = [
  {
    id: "booth-team",
    src: "/gallery/events/01-booth-team.jpg",
    title: "Stand AvizorChart",
    caption: "Equipo en feria de trading · presentación del terminal.",
    tag: "Expo",
  },
  {
    id: "expo-stand",
    src: "/gallery/events/02-expo-stand.jpg",
    title: "Experiencia expositor",
    caption: "Atención en el stand y demos del ecosistema Avizor.",
    tag: "Expo",
  },
  {
    id: "cycling",
    src: "/gallery/events/03-cycling.jpg",
    title: "Patrocinio ciclismo",
    caption: "Alcanza tu máximo rendimiento · visibilidad en carrera.",
    tag: "Patrocinio",
  },
  {
    id: "team-parasols",
    src: "/gallery/events/09-expo-team-parasols.jpg",
    title: "Equipo en feria",
    caption: "Promotores AvizorChart con paraguas de marca en la zona expo.",
    tag: "Expo",
  },
  {
    id: "nyse",
    src: "/gallery/events/05-nyse.jpg",
    title: "NYSE · Floor visit",
    caption: "AvizorChart en el corazón del mercado americano.",
    tag: "Wall Street",
  },
  {
    id: "mtb",
    src: "/gallery/events/06-mtb-campaign.jpg",
    title: "Campaña MTB",
    caption: "Tu visión del mercado en tiempo récord.",
    tag: "Patrocinio",
  },
  {
    id: "moto",
    src: "/gallery/events/07-moto-campaign.jpg",
    title: "Velocidad e inversión",
    caption: "La velocidad que tu operativa necesita.",
    tag: "Patrocinio",
  },
  {
    id: "merch",
    src: "/gallery/events/08-merch.jpg",
    title: "Merchandising oficial",
    caption: "Camiseta AvizorChart.dev · identidad de marca.",
    tag: "Marca",
  },
];