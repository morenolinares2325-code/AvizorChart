/** Enlaces oficiales — actualiza con las URLs reales de la marca. */
export type SocialNetworkId = "x" | "facebook" | "instagram" | "tiktok" | "youtube" | "linkedin";

export interface SocialLink {
  id: SocialNetworkId;
  label: string;
  href: string;
}

export const AVIZOR_SOCIAL_LINKS: readonly SocialLink[] = [
  { id: "x", label: "X", href: "https://x.com/AvizorChart" },
  { id: "facebook", label: "Facebook", href: "https://www.facebook.com/AvizorChart" },
  { id: "instagram", label: "Instagram", href: "https://www.instagram.com/avizorchart" },
  { id: "tiktok", label: "TikTok", href: "https://www.tiktok.com/@avizorchart" },
  { id: "youtube", label: "YouTube", href: "https://www.youtube.com/@AvizorChart" },
  { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/company/avizorchart" },
] as const;
